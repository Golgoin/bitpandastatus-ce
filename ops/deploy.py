#!/usr/bin/env python3
"""Deploy all four services on the Bitpanda Status CE systemd host."""

import argparse
import fcntl
import json
import os
import re
import shutil
import signal
import stat
import subprocess as sp
import sys
import tempfile
import time
from pathlib import Path
from urllib.request import ProxyHandler, build_opener

SERVICES = {
    'bitpanda-api': 'backend',
    'bitpanda-fetcher': 'backend',
    'bitpanda-notifier': 'backend',
    'bitpandastatus': 'frontend',
}
UNITS = Path('/etc/systemd/system')
SHA = re.compile(r'[0-9a-f]{40}')
HTTP = build_opener(ProxyHandler({}))


def run(*args, capture=False, **kwargs):
    result = sp.run(args, check=True, text=True, capture_output=capture, **kwargs)
    return result.stdout.strip() if capture else None


def systemctl(*args, **kwargs):
    return run('systemctl', *args, **kwargs)


def prop(service, name):
    return systemctl('show', service, '-P', name, capture=True)


def dropin(service):
    return UNITS / f'{service}.service.d' / '90-monorepo-release.conf'


def release_dir(releases, cwd, part):
    if cwd.name != part or cwd.parent.parent != releases or not SHA.fullmatch(cwd.parent.name):
        raise ValueError(f'Unexpected service path: {cwd}')
    if cwd.resolve() != cwd or not cwd.is_dir():
        raise ValueError(f'Missing or redirected service path: {cwd}')
    return cwd.parent


def active(releases, unified=True):
    paths = {}
    for service, part in SERVICES.items():
        systemctl('is-active', '--quiet', service)
        pid = prop(service, 'MainPID')
        cwd = Path(prop(service, 'WorkingDirectory'))
        release_dir(releases, cwd, part)
        if Path(f'/proc/{pid}/cwd').readlink() != cwd:
            raise ValueError(f'{service}: running process does not match systemd WorkingDirectory')
        paths[service] = cwd
    if unified and len({p.parent for p in paths.values()}) != 1:
        raise ValueError('Production services are on different release commits')
    return paths


def http_checks():
    for url in ('http://127.0.0.1:8001/api/settings', 'http://127.0.0.1:8001/api/status',
                'http://127.0.0.1:3002/'):
        for attempt in range(10):
            try:
                with HTTP.open(url, timeout=6) as response:
                    if response.status != 200 or not response.read(1):
                        raise ValueError(f'Unexpected response: HTTP {response.status}')
                break
            except (OSError, ValueError):
                if attempt == 9:
                    raise RuntimeError(f'Health check failed: {url}') from None
                time.sleep(1)


def check(releases, expected=None, settle=False):
    before = active(releases, unified=expected is None)
    if expected is not None and before != expected:
        raise ValueError('Active release paths differ from the expected paths')
    pids = {s: prop(s, 'MainPID') for s in SERVICES}
    http_checks()
    if settle:
        time.sleep(8)
    if active(releases, unified=expected is None) != before or any(
            prop(s, 'MainPID') != pid for s, pid in pids.items()):
        raise ValueError('A service changed or restarted during health checks')
    return before


def atomic_write(path, data):
    mode = stat.S_IMODE(path.stat().st_mode)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        temp = Path(tmp.name)
        try:
            tmp.write(data)
            tmp.flush()
            os.fchmod(tmp.fileno(), mode)
            os.fsync(tmp.fileno())
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)


def cutover(releases, previous, target, receipt):
    originals = {}
    for service, part in SERVICES.items():
        path = dropin(service)
        if not path.is_file() or path.is_symlink():
            raise ValueError(f'Required regular systemd drop-in not found: {path}')
        originals[service] = path.read_bytes()
        (receipt / f'{service}.before').write_bytes(originals[service])
        (receipt / f'{service}.previous').write_text(f'{previous[service]}\n')
        config = originals[service].decode().splitlines(keepends=True)
        directives = ['WorkingDirectory=']
        if part == 'backend':
            directives.append('Environment=PYTHONPATH=')
        for prefix in directives:
            suffix = '/src' if prefix.startswith('Environment=') else ''
            expected = f'{prefix}{previous[service]}{suffix}\n'
            if config.count(expected) != 1 or sum(line.startswith(prefix) for line in config) != 1:
                raise ValueError(f'Unexpected {prefix} in {path}; inspect the drop-in')
            config[config.index(expected)] = f'{prefix}{target[service]}{suffix}\n'
        (receipt / f'{service}.new').write_text(''.join(config))

    (receipt / 'cutover-started').touch(exist_ok=False)
    try:
        # Stop first so old and new code never serve production simultaneously.
        systemctl('stop', *SERVICES)
        for service in SERVICES:
            atomic_write(dropin(service), (receipt / f'{service}.new').read_bytes())
        systemctl('daemon-reload')
        systemctl('start', *SERVICES)
        check(releases, target, settle=True)
        (receipt / 'success').touch(exist_ok=False)
    except BaseException:
        print('Deployment failed; restoring previous service configuration.', file=sys.stderr)
        try:
            (receipt / 'success').unlink(missing_ok=True)
            systemctl('stop', *SERVICES)
            for service, data in originals.items():
                atomic_write(dropin(service), data)
            systemctl('daemon-reload')
            systemctl('start', *SERVICES)
            check(releases, previous, settle=True)
            (receipt / 'rolled-back').touch()
        except BaseException:
            print(f'Automatic rollback failed; restore the drop-ins saved in {receipt}.', file=sys.stderr)
            raise
        raise


def executable(service, name):
    match = re.search(r'\bpath=([^ ;}]+)', prop(service, 'ExecStart'))
    if not match or Path(match[1]).name != name or not Path(match[1]).is_file():
        raise ValueError(f'Unsupported ExecStart for {service}; expected {name}')
    return Path(match[1])


def check_pins(python, requirements):
    pins = []
    for line in requirements.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        match = re.fullmatch(r'([\w.-]+)(?:\[[^]]+\])?==([^\s]+)(?:\s+--hash=\S+)*', line)
        if not match:
            raise ValueError(f'Unsupported dependency pin in {requirements.name}')
        pins.append(match.groups())
    validate = '''
import json, sys
from importlib.metadata import PackageNotFoundError, version
errors = []
for name, expected in json.loads(sys.argv[1]):
    try:
        actual = version(name)
    except PackageNotFoundError:
        actual = 'not installed'
    if actual != expected:
        errors.append(f'{name}: expected {expected}, found {actual}')
if errors:
    sys.exit('Installed runtime does not match the release:\\n' + '\\n'.join(errors))
'''
    run(python, '-m', 'pip', 'check')
    run(python, '-c', validate, json.dumps(pins))


def build(base, sha, stage):
    archive = stage.parent / 'source.tar'
    with archive.open('wb') as output:
        run('git', '-C', base / 'source', 'archive', sha, stdout=output)
    run('tar', '-xf', archive, '-C', stage)
    backend = stage / 'backend'
    ui = stage / 'frontend'
    logs = backend / 'logs'
    if logs.exists() or logs.is_symlink():
        raise ValueError('The source archive must not contain backend/logs')
    workers = executable('bitpanda-fetcher', 'python3')
    if executable('bitpanda-notifier', 'python3') != workers:
        raise ValueError('Expected fetcher and notifier to share a worker environment')
    api = executable('bitpanda-api', 'uvicorn').with_name('python')
    check_pins(api, backend / 'requirements-api.lock')
    check_pins(workers, backend / 'requirements.txt')
    # Use the CI/dev runner, not production credentials or a production database.
    test_env = {key: os.environ[key] for key in ('PATH', 'LANG', 'LC_ALL', 'TZ') if key in os.environ}
    test_env['PYTHONPATH'] = 'src'
    for python, requirements, flags in (
            (api, 'requirements-api.lock', ('--only-binary=:all:', '--require-hashes')),
            (workers, 'requirements.txt', ())):
        with tempfile.TemporaryDirectory(prefix='test-venv-', dir=stage.parent) as tmp:
            run(python, '-m', 'venv', tmp)
            test_python = Path(tmp) / 'bin/python'
            run(test_python, '-m', 'pip', 'install', *flags, '-r', backend / requirements)
            run(test_python, '-m', 'pip', 'install', '-r', backend / 'requirements-dev.txt')
            run(test_python, '-m', 'pip', 'check')
            run(test_python, '-m', 'pytest', '-q', cwd=backend, env=test_env)
    npm = executable('bitpandastatus', 'npm')
    node_env = {**os.environ, 'PATH': f'{npm.parent}:{os.environ["PATH"]}',
                'NEXT_TELEMETRY_DISABLED': '1'}
    run(npm, 'ci', '--include=dev', '--no-audit', '--no-fund', cwd=ui, env=node_env)
    run(npm, 'run', 'lint', cwd=ui, env=node_env)
    run(npm, 'test', cwd=ui, env=node_env)
    (ui / '.env').symlink_to(base / 'shared/frontend.env')
    if logs.is_dir() and not logs.is_symlink():
        shutil.rmtree(logs)  # Only test-generated logs inside the temporary stage.
    logs.symlink_to(base / 'shared/logs')
    run(npm, 'run', 'build', cwd=ui, env=node_env)
    if not (ui / '.next/BUILD_ID').is_file():
        raise ValueError('Next.js build did not produce a BUILD_ID')
    (stage / '.release-sha').write_text(f'{sha}\n')


def known_releases(releases, history):
    """Only prune marked builds or old releases recorded before a successful cutover."""
    known = set()
    for path in releases.iterdir():
        marker = path / '.release-sha'
        if (SHA.fullmatch(path.name) and not path.is_symlink() and path.is_dir()
                and not marker.is_symlink() and marker.is_file()
                and marker.read_text().strip() == path.name):
            known.add(path)
    for receipt in history.iterdir():
        if receipt.is_symlink() or not (receipt / 'success').is_file():
            continue
        for service, part in SERVICES.items():
            record = receipt / f'{service}.previous'
            if record.is_symlink() or not record.is_file():
                continue
            for line in record.read_text().splitlines():
                try:
                    known.add(release_dir(releases, Path(line.removeprefix('WorkingDirectory=')), part))
                except ValueError:
                    continue
    return known


def process_paths():
    for proc in Path('/proc').iterdir():
        if not proc.name.isdecimal():
            continue
        try:
            entries = (proc / 'cwd', proc / 'exe', proc / 'root', *list((proc / 'fd').iterdir()))
        except (FileNotFoundError, ProcessLookupError):
            continue
        for entry in entries:
            try:
                yield entry.readlink()
            except (FileNotFoundError, ProcessLookupError):
                pass
        try:
            with (proc / 'maps').open(errors='replace') as maps:
                for line in maps:
                    columns = line.split(maxsplit=5)
                    if len(columns) == 6 and columns[5].startswith('/'):
                        yield Path(columns[5].strip())
        except (FileNotFoundError, ProcessLookupError):
            pass


def prune(releases, history, target, previous, receipt):
    if not (receipt / 'success').is_file() or active(releases) != target:
        raise ValueError('Refusing to prune without a verified current deployment')
    keep = {p.parent for p in (*target.values(), *previous.values())}
    occupied = set(process_paths())
    occupied.update(Path(p) for p in run('findmnt', '-rn', '-o', 'TARGET', capture=True).splitlines())
    config_dirs = [p for p in (UNITS, Path('/etc/nginx'), Path('/etc/cron.d'),
                              Path('/etc/logrotate.d'), Path('/usr/local/bin'),
                              Path('/usr/local/sbin')) if p.is_dir()]
    for path in sorted(known_releases(releases, history) - keep):
        references = sp.run(['grep', '-rlF', '--', str(path), *config_dirs],
                            stdout=sp.DEVNULL, check=False)
        if references.returncode not in (0, 1):
            raise RuntimeError(f'Could not verify configuration references to {path}')
        if references.returncode == 0 or any(p.is_relative_to(path) for p in occupied):
            print(f'Kept {path.name}: still referenced')
            continue
        # No shell globbing, no crossing filesystem boundaries, no following symlinks.
        if path.is_symlink() or path.parent != releases or not SHA.fullmatch(path.name):
            raise ValueError(f'Unexpected prune target: {path}')
        run('rm', '-rf', '--one-file-system', '--', path)
        with (receipt / 'removed-releases').open('a') as log:
            log.write(f'{path}\n')
        print(f'Removed {path.name}')
    unknown = {p for p in releases.iterdir() if p.is_dir() and SHA.fullmatch(p.name)} - keep
    for path in sorted(unknown - known_releases(releases, history)):
        print(f'Kept {path.name}: not recorded as a managed release; review manually')


def deploy(base):
    releases = base / 'releases'
    history = base / 'shared/deploy-history'
    source = base / 'source'
    with (base / 'shared/deploy.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        previous = check(releases)
        run('git', '-C', source, 'fetch', 'origin', 'refs/heads/main',
            env={**os.environ, 'GIT_TERMINAL_PROMPT': '0'})
        sha = run('git', '-C', source, 'rev-parse', 'FETCH_HEAD^{commit}', capture=True)
        if not SHA.fullmatch(sha):
            raise ValueError('Invalid fetched Git commit')
        rel = releases / sha
        target = {s: rel / p for s, p in SERVICES.items()}
        if target == previous:
            print(f'{sha} is already live and healthy')
            return
        if rel.exists() or rel.is_symlink():
            raise ValueError(f'Release path already exists; inspect it before deploying: {rel}')
        with tempfile.TemporaryDirectory(prefix='.build-', dir=releases) as work:
            stage = Path(work) / 'release'
            stage.mkdir(mode=0o700)
            build(base, sha, stage)
            if active(releases) != previous:
                raise ValueError('Active release changed during staging')
            receipt = Path(tempfile.mkdtemp(prefix=f'{sha}-', dir=history))
            stage.rename(rel)
        try:
            cutover(releases, previous, target, receipt)
        except BaseException:
            safe_to_discard = not (receipt / 'cutover-started').exists() or (receipt / 'rolled-back').exists()
            if safe_to_discard and active(releases) == previous and not any(
                    path.is_relative_to(rel) for path in process_paths()):
                run('rm', '-rf', '--one-file-system', '--', rel)
            raise
        print(f'Live: {sha}; rollback records: {receipt}', flush=True)
        try:
            prune(releases, history, target, previous, receipt)
        except (OSError, RuntimeError, ValueError, sp.CalledProcessError) as exc:
            raise RuntimeError(f'Release is live; cleanup did not complete: {exc}') from exc


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('check', 'deploy'))
    parser.add_argument('--root', type=Path, default=Path('/opt/bitpandastatus-ce'))
    args = parser.parse_args()
    try:
        base = args.root.resolve(strict=True)
        if not re.fullmatch(r'/[\w/.-]+', str(base)):
            raise ValueError('Unsupported deployment root')
        if args.action == 'check':
            for service, path in check(base / 'releases').items():
                print(f'{service}: {path.parent.name}')
        else:
            if os.geteuid() != 0:
                raise ValueError('Deploy must run as root on the systemd host')
            signal.signal(signal.SIGTERM, _interrupt)
            deploy(base)
    except (OSError, RuntimeError, ValueError, sp.CalledProcessError, KeyboardInterrupt) as exc:
        print(f'Error: {exc or "interrupted"}', file=sys.stderr)
        return 1
    return 0


def _interrupt(*_):
    raise KeyboardInterrupt


if __name__ == '__main__':
    sys.exit(main())

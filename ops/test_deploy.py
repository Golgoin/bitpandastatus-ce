import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import deploy


class DeploymentTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name)
        self.releases = self.base / 'releases'
        self.history = self.base / 'deploy-history'
        self.receipt = self.history / 'new-deploy'
        self.receipt.mkdir(parents=True)
        self.old = self.paths('a')
        self.new = self.paths('b')
        self.units = self.base / 'units'
        for service, part in deploy.SERVICES.items():
            path = self.unit(service)
            path.parent.mkdir(parents=True)
            text = f'[Service]\nWorkingDirectory={self.old[service]}\nRestartSec=7\n'
            if part == 'backend':
                text += f'Environment=PYTHONPATH={self.old[service]}/src\n'
            path.write_text(text)
        p = patch.object(deploy, 'dropin', self.unit)
        p.start()
        self.addCleanup(p.stop)

    def paths(self, char):
        paths = {s: self.releases / (char * 40) / p for s, p in deploy.SERVICES.items()}
        for path in paths.values():
            path.mkdir(parents=True, exist_ok=True)
        return paths

    def unit(self, service):
        return self.units / service / '90-monorepo-release.conf'

    def test_cutover_stops_all_before_switching_paths(self):
        with patch.object(deploy, 'systemctl') as ctl, patch.object(deploy, 'check') as check:
            deploy.cutover(self.releases, self.old, self.new, self.receipt)
        self.assertEqual([c.args[0] for c in ctl.call_args_list], ['stop', 'daemon-reload', 'start'])
        check.assert_called_once_with(self.releases, self.new, settle=True)
        for service, path in self.new.items():
            config = self.unit(service).read_text()
            self.assertIn(f'WorkingDirectory={path}\n', config)
            self.assertIn('RestartSec=7\n', config)
            if deploy.SERVICES[service] == 'backend':
                self.assertIn(f'Environment=PYTHONPATH={path}/src\n', config)
        self.assertTrue((self.receipt / 'success').is_file())

    def test_unexpected_dropin_is_rejected_before_stopping_any_service(self):
        unit = self.unit('bitpanda-fetcher')
        unit.write_text(unit.read_text() + 'WorkingDirectory=/elsewhere\n')
        with patch.object(deploy, 'systemctl') as ctl:
            with self.assertRaisesRegex(ValueError, 'Unexpected WorkingDirectory'):
                deploy.cutover(self.releases, self.old, self.new, self.receipt)
        ctl.assert_not_called()

    def test_failed_checks_restore_every_dropin(self):
        before = {s: self.unit(s).read_bytes() for s in deploy.SERVICES}
        with patch.object(deploy, 'systemctl'), patch.object(
                deploy, 'check', side_effect=[RuntimeError('test failure'), self.old]) as check:
            with self.assertRaisesRegex(RuntimeError, 'test failure'):
                deploy.cutover(self.releases, self.old, self.new, self.receipt)
        check.assert_called_with(self.releases, self.old, settle=True)
        self.assertEqual(before, {s: self.unit(s).read_bytes() for s in deploy.SERVICES})
        self.assertTrue((self.receipt / 'rolled-back').is_file())
        self.assertFalse((self.receipt / 'success').exists())

    def test_prune_only_deletes_known_unreferenced_older_release(self):
        paths = {}
        for i in 'cdef':
            paths[i] = next(iter(self.paths(i).values())).parent
        for i in 'cd':
            (paths[i] / '.release-sha').write_text(i * 40)
        receipt = self.history / 'legacy-deploy'
        receipt.mkdir()
        (receipt / 'success').touch()
        (receipt / 'bitpanda-api.previous').write_text(f'WorkingDirectory={paths["e"]}/backend\n')
        (self.receipt / 'success').touch()
        removed = []

        def run(*cmd, **kwargs):
            if cmd[0] == 'findmnt':
                return ''
            self.assertEqual(cmd[:-1], ('rm', '-rf', '--one-file-system', '--'))
            removed.append(cmd[-1])

        with patch.object(deploy, 'active', return_value=self.new), patch.object(
                deploy, 'process_paths', return_value=[paths['d'] / 'backend']), patch.object(
                deploy, 'run', side_effect=run), patch.object(deploy.sp, 'run') as grep:
            grep.return_value.returncode = 1
            deploy.prune(self.releases, self.history, self.new, self.old, self.receipt)
        self.assertEqual(removed, [paths['c'], paths['e']])

    def test_prune_requires_success_and_matching_live_paths(self):
        with self.assertRaisesRegex(ValueError, 'verified current deployment'):
            deploy.prune(self.releases, self.history, self.new, self.old, self.receipt)
        (self.receipt / 'success').touch()
        with patch.object(deploy, 'active', return_value=self.old):
            with self.assertRaisesRegex(ValueError, 'verified current deployment'):
                deploy.prune(self.releases, self.history, self.new, self.old, self.receipt)


if __name__ == '__main__':
    unittest.main()

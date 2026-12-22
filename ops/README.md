# Production deployment

This runbook is for the existing Bitpanda Status CE systemd host. Set the Pi Roam project folder to `/opt/bitpandastatus-ce/source`. The Git checkout is not used to serve traffic. Adjacent `releases/` holds deployed builds, `runtimes/` holds the worker Python environment, and `shared/` holds production configuration, logs and deployment records. Never run Git cleanup from the deployment root or put production credentials in Git.

## Check and deploy

From the Git checkout on the host:

```sh
python3 ops/deploy.py check
sudo python3 ops/deploy.py deploy
python3 ops/deploy.py check
```

Run `deploy` from a reviewed version of the script. It takes the host's deployment lock and fetches `origin/main`. It builds Next.js from the lockfile, tests the frontend and backend, and verifies that the installed API and worker Python environments match the chosen commit's pins. If dependency checks fail, provision separate, validated Python environments before retrying; do not install into a running service's environment. The backend tests do not use production credentials or a production database. The production dashboard build uses the existing frontend environment file; only public settings belong in `NEXT_PUBLIC_*`.

The API, fetcher, notifier and dashboard are stopped together and started from the same commit, so expect a short interruption. Do not start a parallel worker against production. The script confirms all four running working directories, checks the dashboard and read-only API endpoints, and verifies the processes remain up. `check` is read-only and fails if the running paths are mixed, a service is down, or a health check fails. For changes to DB initialization/schema or service configuration, review compatibility and take an appropriate backup first: the script restores service configuration and code, **not** database changes, already delivered notifications, or runtime changes.

## Rollback and retention

A failed cutover automatically restores all four prior service drop-ins and checks the restored services. Before stopping anything, the script saves the originals as `<service>.before` in `shared/deploy-history/<commit>-…/`. For manual recovery (including an interrupted deployment), stop all four services, restore **all** saved drop-ins to `/etc/systemd/system/<service>.service.d/90-monorepo-release.conf`, run `systemctl daemon-reload`, start the services and verify the paths and health. Do not mix drop-ins from different deployment records.

Only after a healthy cutover, the script keeps the active release and the immediate previous deployment. It removes older managed release trees only if no checked configuration, mount or process still refers to them. Unknown directories and referenced releases are reported for manual review, not deleted. The four legacy rollback directories from the initial consolidation can be pruned after the first successful scripted deployment. Retention covers release builds only, not the shared logs, backups, deployment records, or Python environments.

For tooling tests without systemd or credentials: `python3 -B -m unittest discover -s ops -p 'test_*.py'`.

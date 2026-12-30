# Native self-hosting with systemd

This is a template, not an installer. Adapt paths, accounts and executables to your host. Example: Linux x86-64, Node 24, Python 3.12 and PostgreSQL. No Docker required.

1. Create a non-root `status` user and group, a database and a dedicated database role with schema creation rights in that database only. Use a supported PostgreSQL version. Keep PostgreSQL private.
2. Prepare a new release under `/srv/status/releases/<version>` from a reviewed commit. Follow the [backend setup](../backend/README.md#setup) for the two virtual environments and the [frontend setup](../frontend/README.md#configuration) for build settings. Run the [checks](../CONTRIBUTING.md) with disposable configuration, not service credentials. Do not move virtual environments after installation.
3. Prepare `/etc/status/backend.env` and `/etc/status/frontend.env` from the component examples, owned by root with mode `0600`. Replace placeholders or remove unused entries. Keep secrets out of the frontend. Set `STATUS_API_BASE_URL=http://127.0.0.1:8001`, your site URL and legal information. Supply the public `NEXT_PUBLIC_*` values **during the frontend build** as well as at runtime. Run `npm run build` in `frontend/` before activation.
4. Keep a private copy of [config.yaml](../backend/config.yaml) outside Git. [Enable jobs gradually](../backend/README.md#enable-jobs-gradually) and install a snapshot as `backend/config.yaml` in each prepared release. Allow the service account to read the release and write `backend/logs/` and `frontend/.next/cache/`. Point `/srv/status/current` at the prepared release.

## Service units

Use [status-api.service](status-api.service) as the base for **separate** units in `/etc/systemd/system/`. Change `Description` and `ExecStart` in each copy. For the dashboard also change `WorkingDirectory` to `/srv/status/current/frontend`, use `/etc/status/frontend.env` and remove `Environment=PYTHONPATH=src`. Verify the Node and npm paths for the service user.

| Unit | ExecStart |
| --- | --- |
| `status-api.service` | As supplied |
| `status-dashboard.service` | `/usr/bin/npm start -- --hostname 127.0.0.1` |
| `status-fetcher.service` | `/srv/status/current/backend/.venv/workers/bin/python src/fetcher.py` |
| `status-notifier.service` | `/srv/status/current/backend/.venv/workers/bin/python src/notifier.py` |

After reviewing the units, run `sudo systemctl daemon-reload`. Start the API first: it may create or update tables. Then start the dashboard. Enable workers only when configured; never run two copies against the same database.

```sh
sudo systemctl enable --now status-api
curl -fsS http://127.0.0.1:8001/api/status
sudo systemctl enable --now status-dashboard
curl -fsS http://127.0.0.1:3002/ >/dev/null
# Only after opting in:
# sudo systemctl enable --now status-fetcher
# sudo systemctl enable --now status-notifier
```

Terminate HTTPS at a reverse proxy forwarding to `127.0.0.1:3002`. No public API is required for server-rendered pages. If needed, forward only the intended `/api/` routes to `127.0.0.1:8001`, never `/internal/`. Exclude [webhook](../backend/README.md#subscribe-to-official-bitpanda-status-webhooks) paths from access logs and monitoring. Verify asset data and polling timestamps, not just HTTP status codes.

## Updates and rollback

Test a database backup restore before schema changes. Build a fresh release, compare the new configuration keys with your private settings and keep the previous release intact. Stop all enabled application services before switching `current`, then start and verify them in the order above. If checks fail, stop the services and switch back only if the previous code and configuration remain compatible with the database. A code rollback cannot undo schema changes or sent notifications.

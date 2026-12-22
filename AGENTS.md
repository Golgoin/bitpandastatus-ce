# Bitpanda Status — Community Edition

This is an independent, community-run monorepo. The Next.js dashboard lives in `frontend/`; the Python API, fetcher, and notifier live in `backend/`. Use the component directories as working directories.

- Read [frontend/AGENTS.md](frontend/AGENTS.md) before changing the dashboard, and [backend/AGENTS.md](backend/AGENTS.md) before changing the backend. For changes that span both, read both.
- Treat the API as a shared contract. If a response changes, review the consumers in `frontend/lib/api.ts` and run both check suites in [CONTRIBUTING.md](CONTRIBUTING.md).
- Use local fixtures, disposable databases, and separate development credentials. Do not copy production env files, log credentials or webhook URLs, or start a second worker against a live database.
- On the production host, open `/opt/bitpandastatus-ce/source` as the Pi Roam project. It is the Git checkout, not a runtime directory. Keep sibling `releases`, `runtimes`, and `shared` outside Git; never commit production configuration.
- Production deploys all four services from the same verified `origin/main` commit. Use [the deployment runbook](ops/README.md) and `ops/deploy.py`, not per-service releases or an in-place `git pull` in a running release. Do not modify active artifacts, runtimes, or services during normal development.
- Keep the active release and one previous working deployment for rollback. Prune only managed, unreferenced release directories after health checks pass; never clean runtime environments, shared configuration, or data as part of release pruning. Escalate unexpected or still-referenced directories rather than forcing deletion.
- Update the relevant component docs when changing setup commands, configuration, or public behavior.

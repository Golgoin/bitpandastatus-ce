# Bitpanda Status — Community Edition

This is an independent, community-run monorepo. The Next.js dashboard lives in `frontend/`; the Python API, fetcher, and notifier live in `backend/`. Use the component directories as working directories.

- Read [frontend/AGENTS.md](frontend/AGENTS.md) before changing the dashboard, and [backend/AGENTS.md](backend/AGENTS.md) before changing the backend. For changes that span both, read both.
- Treat the API as a shared contract. If a response changes, review the consumers in `frontend/lib/api.ts` and run both check suites in [CONTRIBUTING.md](CONTRIBUTING.md).
- Use local fixtures, disposable databases, and separate development credentials. Do not copy production env files, log credentials or webhook URLs, or start a second worker against a live database.
- Keep host-specific deployment tools, runtime environments, credentials, and data outside the repository. See the [generic deployment guide](deploy/README.md). Consult the operator’s private runbook before any production action; if unavailable, stop and ask. Never modify running services or releases during development.
- Keep polling and notification features opt-in. Preserve API compatibility when updating components separately, and treat API, fetcher, and notifier as one backend release. Retain a working rollback path and verify health before cleanup.
- Update the relevant component docs when changing setup commands, configuration, or public behavior.

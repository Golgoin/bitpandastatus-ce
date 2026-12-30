# Security policy

## Report a vulnerability privately

Email **[admin@bitpandastatus.info](mailto:admin@bitpandastatus.info)** with the subject `Security report — Bitpanda Status CE`. Please do not use public issues, discussions or pull requests for security reports.

Include the affected component, commit or version if known, what you observed, the potential impact and steps to reproduce in an isolated environment. Use synthetic data. Never send credentials, API keys, tokens, full webhook URLs, database exports, unredacted logs or personal data. If a secret was exposed, revoke or rotate it immediately.

Please coordinate disclosure with the maintainer before publishing details. Test only on systems you control or have explicit permission to test. Do not disrupt the live dashboard, trigger real notifications or access anyone else's data.

## Scope and support

This policy covers the Community Edition dashboard, API, fetcher and notifier. Security fixes target the latest `main` branch. Older commits do not receive separate patches.

This project is independent of Bitpanda. For Bitpanda account or platform security issues, contact [Bitpanda directly](https://support.bitpanda.com/). Never send account information to this project.

## Self-hosting

- Use dedicated read-only API keys and separate test and production credentials.
- Keep secrets out of Git, `NEXT_PUBLIC_*`, screenshots and logs. A webhook URL contains its secret in the path. Suppress those paths in proxy, application and monitoring logs.
- Keep PostgreSQL private, terminate HTTPS at a reverse proxy and expose only required routes.
- Review [deployment settings](deploy/README.md) and [worker opt-ins](backend/README.md#enable-jobs-gradually) before starting services.

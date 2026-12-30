# Bitpanda Status — Community Edition

[![Verify](https://github.com/Golgoin/bitpandastatus-ce/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/Golgoin/bitpandastatus-ce/actions/workflows/verify.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-dafd22)](LICENSE)
[![Telegram: Status updates](https://img.shields.io/badge/Telegram-Status_updates-229ED9?logo=telegram&logoColor=white)](https://t.me/Bitpanda_Status_Golgoin)

Check which assets you can buy, sell, deposit or withdraw on Bitpanda. Compare staking rates, see which networks are available and follow changes during maintenance.

**[Open the dashboard](https://bitpandastatus.info) · [Self-host](deploy/README.md) · [Contribute](CONTRIBUTING.md)**

[![Dashboard showing assets filtered by Stakeable and Fusion, with trading and transfer availability](docs/images/dashboard.png)](https://bitpandastatus.info/?stakeable=true&fusion=true)

## Explore the dashboard

- **Compare assets.** [Combine staking and Fusion filters](https://bitpandastatus.info/?stakeable=true&fusion=true), check limit orders and compare Long and Short margin leverage. Share a filtered view by copying its URL.
- **Check a transfer.** Open [Bitcoin details](https://bitpandastatus.info/?details=BTC) to see network availability, minimums, fees and withdrawal limits.
- **Follow changes.** Review recent availability changes and platform incidents, or run the optional Telegram notifier on your own instance.

<details>
<summary>More screenshots: asset details, status updates and mobile view</summary>

Screenshots show public dashboard data at the time of capture. Check the [live dashboard](https://bitpandastatus.info) for current availability.

![Bitcoin network details and associated updates](docs/images/bitcoin.png)

![Recent changes to trading availability and service status](docs/images/updates.png)

<img src="docs/images/mobile.png" width="320" alt="Ethereum networks and updates on a phone">

</details>

## Run locally

### Dashboard only

With Node.js 24 and Git installed, run:

```sh
git clone https://github.com/Golgoin/bitpandastatus-ce.git
cd bitpandastatus-ce/frontend
npm ci --include=dev
npm run dev
```

Open [localhost:3002](http://localhost:3002). The Next.js server uses the hosted community API by default. You do not need a database or API key for this setup.

### Full self-hosting

1. Follow the [backend setup](backend/README.md#setup) for Python 3.12, PostgreSQL and separate API and worker environments.
2. [Start the API](backend/README.md#run). A fresh database has no asset history. Polling and Telegram delivery are off by default. [Enable jobs individually](backend/README.md#enable-jobs-gradually), starting with the Broker asset catalog. Use your own read-only keys.
3. Set `STATUS_API_BASE_URL=http://127.0.0.1:8001` in `frontend/.env.local` and restart the dashboard. Keep backend credentials out of the frontend.
4. For continuous operation, see the [systemd deployment guide](deploy/README.md) and [official status webhook setup](backend/README.md#subscribe-to-official-bitpanda-status-webhooks). Never run a second fetcher or notifier against a live database for testing.

## How data reaches the dashboard

```mermaid
flowchart LR
    Sources[Bitpanda APIs] --> Fetcher
    Page[Bitpanda Statuspage] -->|Incident polling| Fetcher
    Page -->|Webhooks| API[FastAPI]
    Fetcher --> DB[(PostgreSQL)]
    DB <--> API
    API --> UI[Next.js dashboard]
    UI --> Browser
    DB -->|Outbox| Notifier --> Telegram
```

The dashboard also checks Bitpanda's new-asset feed for optional badges. See the [frontend guide](frontend/README.md) for caching, branding and legal notices, and the [API reference](backend/README.md#api) for endpoints.

## Contribute and report issues

[Report a bug or suggest a feature](https://github.com/Golgoin/bitpandastatus-ce/issues/new/choose), star the project or follow the [contribution guide](CONTRIBUTING.md) to submit changes. **Report security issues privately** using the [security policy](SECURITY.md).

[MIT licensed](LICENSE). Independent community project, not affiliated with Bitpanda. Data can be delayed or incomplete and may depend on the account used to fetch it. Verify availability and fees with Bitpanda before acting. This is not financial advice.

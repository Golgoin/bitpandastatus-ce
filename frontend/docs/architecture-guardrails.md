# Architecture & SSR/SEO Guardrails

Single-source contract for runtime boundaries, SSR/SEO guarantees, and validation.

## Non-Negotiable Invariants

1. `app/page.tsx` remains server-rendered and keeps:
   - `export const dynamic = 'force-dynamic'`
   - `generateMetadata()`
   - server `getAssetData()` call
   - server `applyUpdatePinning(...)` before client render
2. `app/layout.tsx` keeps root metadata and organization JSON-LD.
3. `app/page.tsx` keeps page JSON-LD.
4. Primary page data is fetched server-side (no client replacement fetch).
5. URL query keys/semantics stay stable:
   - `search`, `maintenance`, `tradeOnly`, `fullyIntegrated`, `stakeable`, `newAssets`, `fusion`, `limitOrder`, `margin`
6. Filter keys in `features/status/types.ts` remain unchanged unless intentionally versioned.

## Server / Client Boundaries

### Server boundary (must stay server-side)
- `app/page.tsx`: route entry, dynamic mode, metadata generation, data fetch, update pinning, page JSON-LD
- `app/layout.tsx`: root metadata, organization JSON-LD, optional analytics and `CoffeePopup`
- `lib/api.ts`: upstream fetches, normalization, and a 60s in-memory cache. Concurrent requests share a refresh. In opt-in production Node mode, `instrumentation.ts` prewarms one process-wide cache and runs a single 50s timer shared across route bundles. New-asset IDs have a separate five-minute TTL. The new-assets feed is optional; core feed failure falls back to a visibly stale snapshot for up to 15 minutes from the last successful refresh.

### Client boundary
- `app/BitpandaStatusClient.tsx`: client shell
- `components/status/*`: interactive status UI sections
- `features/status/hooks/useStatusUrlState.ts`: URL/query synchronization
- `features/status/hooks/useStatusData.ts`: client-side filtering/grouping/derived views
- `features/status/types.ts`: filter contracts/options

## Server-to-Client Handoff

1. Server route (`app/page.tsx`) fetches `getAssetData()`.
2. Server applies `applyUpdatePinning(...)`.
3. Server compacts asset settings with `encodeAssetSettings(...)` and passes `{ data, searchParams }` to `BitpandaStatusClient`.
4. Asset PIDs stay on the server for new-asset matching. The client expands tuples once with `decodeAssetSettings(...)`. Row keys use symbol, name, type and group, with an occurrence suffix for exact duplicates in the full snapshot. Never derive keys from filtered positions or use them as API identifiers.

Shared handoff types live in `lib/contracts.ts` (`StatusPageTransport`, `StatusPageData`, `UpdateLogWithPin`, `SearchParamsRecord`). The compact tuple codec lives in `lib/asset-transport.ts`.

## Update Pinning Contract (Server)

`applyUpdatePinning(...)` behavior to preserve:

- Deterministic keying (`update_id` preferred, fallback key otherwise)
- Status-token based maintenance and incident selection
- Maintenance grouping by description link when available, otherwise by component
- Pin latest:
  - `scheduled` (except stale scheduled windows)
  - `in_progress` / `in progress`
  - per-component `investigating` / `monitoring`
- Return order: pinned first (`isPinned: true`), then non-pinned (`isPinned: false`). Both groups are newest first; normalization sorts the snapshot once and the client preserves this order when filtering.

## Crawlability Checklist

Must remain present in initial HTML:

- Main heading and supporting text
- Update and asset section headings/table headers
- Links to official status page/external references
- Both JSON-LD scripts (layout + page)

## Validation

Run after architecture-affecting changes:

```bash
npm run verify
```

Quick runtime checks:

1. `npm run build`
2. Route table still includes `ƒ /` (dynamic SSR)
3. View-source contains headings + JSON-LD before hydration

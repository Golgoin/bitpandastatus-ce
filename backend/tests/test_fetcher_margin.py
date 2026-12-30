import json
from contextlib import nullcontext
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import pytest

import fetcher as fetcher_module
from fetcher import BitpandaFetcher, PUBLIC_ASSET_UNSUPPORTED

BTC = "b86c034b-efe3-11eb-b56f-0691764446a7"
NVDA = "1f0ea510-2798-66ca-8218-a75745b0972c"
ETH = "b86c113a-efe3-11eb-b56f-0691764446a7"


def leverage_payload(pid, steps):
    return {"data": {"asset_id": pid, "leverage_multipliers": steps}}


def asset(pid, symbol, maximum=0, last_check=None):
    return {
        "pid": pid, "name": symbol, "symbol": symbol,
        "is_margin_enabled": maximum > 0, "max_leverage": maximum,
        "last_attempt_at": last_check, "last_success_at": last_check,
    }


@pytest.fixture
def fetcher(monkeypatch):
    last_check = datetime.now(timezone.utc) - timedelta(minutes=20)
    db = SimpleNamespace(
        get_margin_poll_candidates=Mock(return_value=[
            asset(NVDA, "NVDA"),
            asset(BTC, "BTC", 10, last_check),
            asset(ETH, "ETH", 5, last_check),
        ]),
        transaction=lambda: nullcontext("transaction-connection"),
        record_margin_poll_attempts=Mock(),
        upsert_assets_batch=Mock(),
        store_updates_batch=Mock(),
        enqueue_notifications_batch=Mock(),
        update_fetcher_status=Mock(),
    )
    monkeypatch.setattr(fetcher_module, "Database", db)
    monkeypatch.setattr(fetcher_module.config.fetchers, "margin", True)
    instance = BitpandaFetcher()
    instance.broker_api_key = "test-key"
    instance.official_api_session = object()
    instance._notify_fetcher_error = Mock()
    instance._notify_fetcher_recovered = Mock()
    return instance


@pytest.mark.asyncio
async def test_silent_initial_values_and_alerts_for_real_changes(fetcher):
    async def lookup(method, url, job, **kwargs):
        assert (method, url, job) == ("GET", "https://api.public.bitpanda.com/v1/margin/leverage-multipliers", "margin")
        assert kwargs["headers"] == {"x-api-key": "test-key"}
        assert kwargs["request_session"] is fetcher.official_api_session
        assert kwargs["allow_redirects"] is False
        assert kwargs["public_read"] is True
        assert kwargs["params"]["direction"] == "LONG"
        pid = kwargs["params"]["margin_asset_id"]
        return {
            BTC: leverage_payload(BTC, [1.2, 2, 2.5]),
            NVDA: leverage_payload(NVDA, [1.2, 20, 2]),
            ETH: PUBLIC_ASSET_UNSUPPORTED,
        }[pid]

    fetcher._request_json = AsyncMock(side_effect=lookup)
    await fetcher.fetch_margin()

    db = fetcher_module.Database
    updates = db.upsert_assets_batch.call_args.args[0]
    assert {row["pid"]: row["updates"] for row in updates} == {
        BTC: {"max_leverage": 2.5},
        NVDA: {"is_margin_enabled": True, "max_leverage": 20},
        ETH: {"is_margin_enabled": False, "max_leverage": 0},
    }
    notifications = {n["component_name"]: n["new_status"] for n in db.enqueue_notifications_batch.call_args.args[0]}
    assert notifications == {
        "BTC (BTC)": {"margin": {"old": 10, "new": 2.5}},
        "ETH (ETH)": {"margin_enabled": {"old": True, "new": False}, "margin": {"old": 5, "new": 0}},
    }
    assert all(attempt is not None and check == attempt for _, attempt, check, _ in db.record_margin_poll_attempts.call_args.args[0])
    db.update_fetcher_status.assert_called_once_with("margin", conn="transaction-connection")
    fetcher._notify_fetcher_error.assert_not_called()


@pytest.mark.parametrize("response", [None, leverage_payload(BTC, []), leverage_payload(ETH, [False]), {"data": {}}])
@pytest.mark.asyncio
async def test_margin_keeps_previous_value_for_failed_lookup(fetcher, response):
    fetcher._request_json = AsyncMock(side_effect=[leverage_payload(BTC, [10]), response, leverage_payload(NVDA, [20])])
    await fetcher.fetch_margin()

    db = fetcher_module.Database
    assert db.upsert_assets_batch.call_args.args[0] == [
        {"pid": NVDA, "updates": {"is_margin_enabled": True, "max_leverage": 20}},
    ]
    attempts = {pid: checked for pid, _, checked, _ in db.record_margin_poll_attempts.call_args.args[0]}
    assert attempts[ETH] is None and attempts[BTC] is not None and attempts[NVDA] is not None
    db.enqueue_notifications_batch.assert_not_called()
    db.update_fetcher_status.assert_not_called()
    fetcher._notify_fetcher_error.assert_called_once()


@pytest.mark.asyncio
async def test_alerts_when_discovery_finds_new_support_after_baseline(fetcher):
    db = fetcher_module.Database
    db.get_margin_poll_candidates.return_value = [asset(NVDA, "NVDA", 0, datetime.now(timezone.utc) - timedelta(minutes=16)) | {"rechecks_left": 2}]
    fetcher._request_json = AsyncMock(return_value=leverage_payload(NVDA, [1.5]))
    await fetcher.fetch_margin()
    assert db.record_margin_poll_attempts.call_args.args[0][0][3] == 0
    notifications = db.enqueue_notifications_batch.call_args.args[0]
    assert notifications[0]["new_status"] == {
        "margin_enabled": {"old": False, "new": True},
        "margin": {"old": 0, "new": 1.5},
    }


@pytest.mark.parametrize("short", [False, True])
@pytest.mark.asyncio
async def test_two_successful_rechecks_after_margin_loss(fetcher, short):
    db = fetcher_module.Database
    now = datetime.now(timezone.utc)
    field = "max_short_leverage" if short else "max_leverage"
    row = asset(BTC, "BTC", 10, now - timedelta(minutes=16)) | {"max_short_leverage": 10}
    db.get_margin_poll_candidates.return_value = [row]
    fetcher._short_margin_ready = True
    for response, expected in [
        (PUBLIC_ASSET_UNSUPPORTED, 2), (None, 2),
        (leverage_payload(BTC, []), 1), (PUBLIC_ASSET_UNSUPPORTED, 0),
    ]:
        fetcher._request_json = AsyncMock(return_value=response)
        await fetcher._fetch_margin(short=short)
        fetcher._request_json.assert_awaited_once()
        (_, attempted, success, left), = db.record_margin_poll_attempts.call_args.args[0]
        assert left == expected
        row.update(rechecks_left=left, last_attempt_at=attempted, last_success_at=success or row["last_success_at"])
        row[field] = 0
        if not short:
            row["is_margin_enabled"] = False
        select = fetcher._select_margin_poll_assets
        assert not select([row], attempted + timedelta(minutes=14), short=short)
        assert bool(select([row], attempted + timedelta(minutes=15), short=short)) == bool(left)
        row["last_attempt_at"] -= timedelta(minutes=16)
        row["last_success_at"] -= timedelta(minutes=16)
    assert select([row], attempted + timedelta(days=1), short=short) == [row]
    db.enqueue_notifications_batch.assert_called_once()


def test_select_margin_poll_assets_bounds_known_and_discovery_independently(monkeypatch):
    now = datetime.now(timezone.utc)
    monkeypatch.setattr(fetcher_module, "MARGIN_ACTIVE_BATCH_SIZE", 1)
    monkeypatch.setattr(fetcher_module, "MARGIN_DISCOVERY_BATCH_SIZE", 2)
    rows = [
        asset("unknown-1", "U1"),
        asset("active-old", "A1", 5, now - timedelta(days=1)),
        asset("unknown-old", "U2", 0, now - timedelta(days=1)),
        asset("active-due", "A2", 5, now - timedelta(minutes=15)),
        asset("unknown-recent", "U3", 0, now - timedelta(hours=1)),
        asset("active-recent", "A3", 5, now - timedelta(minutes=14)),
        asset("unknown-failed", "U4", 0, now - timedelta(minutes=15)) | {"last_success_at": None},
    ]
    chosen = BitpandaFetcher._select_margin_poll_assets(rows, now)
    assert [row["pid"] for row in chosen] == ["active-old", "unknown-1", "unknown-old"]
    monkeypatch.setattr(fetcher_module, "MARGIN_DISCOVERY_BATCH_SIZE", 100)
    assert BitpandaFetcher._select_margin_poll_assets(rows, now)[-1]["pid"] == "unknown-failed"


@pytest.mark.asyncio
async def test_short_margin_probes_then_automatically_polls_on_rollout(fetcher, monkeypatch):
    db = fetcher_module.Database
    db.get_margin_poll_candidates.return_value = [
        asset("other", "OTHER") | {"max_short_leverage": None},
        asset(BTC, "BTC", 10) | {"max_short_leverage": None},
        asset(ETH, "ETH") | {"max_short_leverage": None},
    ]
    monotonic = Mock(return_value=1000)
    monkeypatch.setattr(fetcher_module, "time", SimpleNamespace(
        monotonic=monotonic, perf_counter=fetcher_module.time.perf_counter,
    ))
    release = False

    async def lookup(method, url, job, **kwargs):
        assert (method, url, job) == ("GET", fetcher.MARGIN_URL, "margin_short")
        assert kwargs["headers"] == {"x-api-key": "test-key"}
        assert kwargs["params"]["direction"] == "SHORT"
        assert kwargs["public_read"] is True
        pid = kwargs["params"]["margin_asset_id"]
        if not release:
            assert pid == BTC  # Try the canary, not the whole catalog.
            return fetcher_module.SHORT_MARGIN_UNAVAILABLE
        return {
            BTC: leverage_payload(BTC, [2, 5, 3]),
            ETH: leverage_payload(ETH, [1.5, 2.5]),
            "other": PUBLIC_ASSET_UNSUPPORTED,
        }[pid]

    fetcher._request_json = AsyncMock(side_effect=lookup)
    await fetcher.fetch_margin_short()
    fetcher._request_json.assert_awaited_once()
    db.record_margin_poll_attempts.assert_not_called()
    db.upsert_assets_batch.assert_not_called()
    db.update_fetcher_status.assert_not_called()
    fetcher._notify_fetcher_error.assert_not_called()

    release = True
    monotonic.return_value += fetcher_module.SHORT_MARGIN_PROBE_INTERVAL_SECONDS - 1
    await fetcher.fetch_margin_short()
    fetcher._request_json.assert_awaited_once()

    monotonic.return_value += 1
    await fetcher.fetch_margin_short()
    assert fetcher._request_json.await_count == 4
    db.get_margin_poll_candidates.assert_called_with(short=True)
    assert db.record_margin_poll_attempts.call_args.kwargs == {"conn": "transaction-connection", "short": True}
    assert {row["pid"]: row["updates"] for row in db.upsert_assets_batch.call_args.args[0]} == {
        BTC: {"max_short_leverage": 5},
        ETH: {"max_short_leverage": 2.5},
        "other": {"max_short_leverage": 0},
    }
    db.update_fetcher_status.assert_called_once_with("margin_short", conn="transaction-connection")
    db.enqueue_notifications_batch.assert_not_called()


@pytest.mark.parametrize("payload", [
    fetcher_module.SHORT_MARGIN_UNAVAILABLE, None, {"data": {"leverage_multipliers": [3]}},
])
@pytest.mark.asyncio
async def test_short_margin_does_not_clear_last_good_value_on_failure(fetcher, payload):
    db = fetcher_module.Database
    previous = datetime.now(timezone.utc) - timedelta(minutes=20)
    db.get_margin_poll_candidates.return_value = [asset(BTC, "BTC", 10, previous) | {"max_short_leverage": 5}]
    fetcher._request_json = AsyncMock(return_value=payload)

    await fetcher.fetch_margin_short()

    db.upsert_assets_batch.assert_not_called()
    db.enqueue_notifications_batch.assert_not_called()
    db.update_fetcher_status.assert_not_called()
    fetcher._notify_fetcher_error.assert_not_called()


@pytest.mark.parametrize("payload, maximum", [
    (leverage_payload(BTC, [2.5, 4.5]), 4.5), (leverage_payload(BTC, []), 0), (PUBLIC_ASSET_UNSUPPORTED, 0),
])
@pytest.mark.asyncio
async def test_short_margin_change_has_its_own_update_and_notification(fetcher, payload, maximum):
    db = fetcher_module.Database
    previous = datetime.now(timezone.utc) - timedelta(minutes=20)
    db.get_margin_poll_candidates.return_value = [asset(BTC, "BTC", 10, previous) | {"max_short_leverage": 5}]
    fetcher._request_json = AsyncMock(return_value=payload)

    await fetcher.fetch_margin_short()

    assert db.upsert_assets_batch.call_args.args[0] == [{"pid": BTC, "updates": {"max_short_leverage": maximum}}]
    assert db.store_updates_batch.call_args.args[0][0]["new_status"] == {"short_margin": maximum}
    assert db.enqueue_notifications_batch.call_args.args[0][0]["new_status"] == {
        "short_margin": {"old": 5, "new": maximum},
    }


@pytest.mark.asyncio
async def test_margin_disabled_skips_both_directions(fetcher, monkeypatch):
    monkeypatch.setattr(fetcher_module.config.fetchers, "margin", False)
    fetcher._request_json = AsyncMock()

    await fetcher.fetch_margin()
    await fetcher.fetch_margin_short()

    fetcher._request_json.assert_not_called()
    fetcher_module.Database.get_margin_poll_candidates.assert_not_called()


@pytest.mark.parametrize("status, code, short, expected", [
    (422, "margin_asset_not_supported", False, PUBLIC_ASSET_UNSUPPORTED),
    (404, "margin_asset_not_found", False, PUBLIC_ASSET_UNSUPPORTED),
    (404, "crypto_asset_not_found", False, None),
    (422, "margin_short_not_supported", False, None),
    (401, "margin_asset_not_supported", False, None),
    (422, "margin_short_not_supported", True, fetcher_module.SHORT_MARGIN_UNAVAILABLE),
    (422, "margin_asset_not_supported", True, PUBLIC_ASSET_UNSUPPORTED),
])
@pytest.mark.asyncio
async def test_request_json_only_recognizes_expected_asset_error_codes(fetcher, status, code, short, expected):
    class Response:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            pass

        async def text(self):
            return json.dumps({"error": {"code": code}})

    response = Response()
    response.status = status
    session = SimpleNamespace(request=Mock(return_value=response))
    result = await fetcher._request_json(
        "GET", fetcher.MARGIN_URL, "margin", request_session=session,
        expected_asset_errors=(fetcher_module.SHORT_MARGIN_EXPECTED_ERRORS if short else fetcher_module.MARGIN_UNSUPPORTED_ERRORS),
        report_result=False,
    )
    assert result is expected
    session.request.assert_called_once()
    fetcher._notify_fetcher_error.assert_not_called()


@pytest.mark.asyncio
async def test_public_asset_lookup_honors_retry_after(fetcher, monkeypatch):
    sleep = AsyncMock()
    monkeypatch.setattr(fetcher_module.asyncio, "sleep", sleep)
    fetcher.request_max_attempts = 2
    fetcher._pace_public_read = AsyncMock()
    fetcher.request_backoff_seconds = 1

    limited = AsyncMock()
    limited.__aenter__.return_value = limited
    limited.status = 429
    limited.headers = {"Retry-After": "3"}
    limited.text.return_value = '{"error":{"code":"too_many_requests"}}'
    success = AsyncMock()
    success.__aenter__.return_value = success
    success.status = 200
    success.json.return_value = leverage_payload(BTC, [10])
    session = SimpleNamespace(request=Mock(side_effect=[limited, success]))

    assert await fetcher._request_json(
        "GET", fetcher.MARGIN_URL, "margin", request_session=session,
        expected_asset_errors=fetcher_module.MARGIN_UNSUPPORTED_ERRORS, report_result=False, public_read=True,
    ) == leverage_payload(BTC, [10])
    sleep.assert_awaited_once_with(3)
    assert fetcher._pace_public_read.await_count == 2  # Including the retry.
    assert fetcher._next_public_asset_request >= fetcher_module.time.monotonic() + 2
    fetcher._notify_fetcher_error.assert_not_called()


@pytest.mark.asyncio
@pytest.mark.parametrize('enabled', [True, False])
async def test_margin_switch_schedules_both_directions(fetcher, monkeypatch, enabled):
    import asyncio
    from config import AppConfig

    settings = AppConfig(fetchers={'margin': enabled, 'margin_short': not enabled},
                         intervals={'margin': 75})
    monkeypatch.setattr(fetcher_module, 'config', settings)
    monkeypatch.setattr(fetcher_module.Database, 'initialize', Mock(), raising=False)
    monkeypatch.setattr(fetcher_module.aiohttp, 'ClientSession', Mock())
    monkeypatch.setattr(asyncio, 'sleep', AsyncMock(side_effect=asyncio.CancelledError))
    fetcher.scheduler = Mock()
    fetcher.stop = AsyncMock()

    await fetcher.start()

    jobs = fetcher.scheduler.add_job.call_args_list
    assert len(jobs) == (2 if enabled else 0)
    if enabled:
        for job in (fetcher.fetch_margin, fetcher.fetch_margin_short):
            fetcher.scheduler.add_job.assert_any_call(job, 'interval', seconds=75)

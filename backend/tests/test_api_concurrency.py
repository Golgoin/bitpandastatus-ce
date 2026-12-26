import asyncio
import threading

import pytest

import api


@pytest.mark.asyncio
async def test_db_calls_wait_without_blocking_event_loop(monkeypatch):
    loop = asyncio.get_running_loop()
    started = asyncio.Queue()
    release = threading.Event()

    def read_status():
        loop.call_soon_threadsafe(started.put_nowait, threading.get_ident())
        assert release.wait(timeout=5)
        return []

    monkeypatch.setattr(api.Database, 'get_fetcher_status', read_status)
    tasks = [asyncio.create_task(api.get_fetcher_status()) for _ in range(9)]
    try:
        async with asyncio.timeout(2):
            for _ in range(8):
                assert await started.get() != threading.get_ident()
        assert api._db_limiter.statistics().tasks_waiting == 1
    finally:
        release.set()
        results = await asyncio.gather(*tasks)
    assert results == [[]] * 9
    assert api._db_limiter.borrowed_tokens == 0

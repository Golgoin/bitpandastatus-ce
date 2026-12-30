from config import load_config


def test_missing_config_does_not_enable_jobs(tmp_path):
    settings = load_config(tmp_path / 'missing.yaml')
    assert not any(vars(settings.fetchers).values())
    assert not settings.notifications.enabled
    assert not settings.fetcher_network.recovery_alerts_enabled
    assert settings.scheduler.coalesce

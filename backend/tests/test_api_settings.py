import pytest

import api as api_module
from api import get_settings


class FakeDatabase:
    @staticmethod
    def get_settings_assets():
        return [
            {
                "pid": "asset-1",
                "name": "Asset One",
                "symbol": "A1",
                "asset_type": "crypto",
                "asset_group": "core",
                "buy_active": False,
                "sell_active": True,
                "withdraw_active": False,
                "deposit_active": None,
                "limit_order_enabled": 0,
                "is_maintenance": False,
                "is_stakeable": False,
                "staking_interest": 0,
                "max_leverage": "3",
                "is_fusion_enabled": True,
            }
        ]

    @staticmethod
    def get_settings_networks():
        return {}


@pytest.mark.asyncio
async def test_get_settings_omits_false_and_zero(monkeypatch):
    monkeypatch.setattr(api_module, "Database", FakeDatabase)

    result = await get_settings()

    assert result == [
        {
            "pid": "asset-1",
            "name": "Asset One",
            "symbol": "A1",
            "asset_type": "crypto",
            "asset_group": "core",
            "sell_active": True,
            "max_leverage": 3,
            "is_fusion_enabled": True,
        }
    ]


@pytest.mark.parametrize("maximum, expected", [("2.50", 2.5), ("0", None), (None, None), ("NaN", None)])
@pytest.mark.asyncio
async def test_settings_optional_short_maximum_does_not_change_long(monkeypatch, maximum, expected):
    assets = FakeDatabase.get_settings_assets()
    assets[0]["max_short_leverage"] = maximum
    monkeypatch.setattr(FakeDatabase, "get_settings_assets", lambda: assets)
    monkeypatch.setattr(api_module, "Database", FakeDatabase)

    result = (await get_settings())[0]

    assert result["max_leverage"] == 3
    if expected is None:
        assert "max_short_leverage" not in result
    else:
        assert api_module.AssetSettings(**result).max_short_leverage == expected

from contextlib import nullcontext
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock

from db import Database


def test_fetcher_keeps_full_rows_and_native_types(monkeypatch):
    conn = MagicMock()
    cur = conn.cursor.return_value.__enter__.return_value
    monkeypatch.setattr(Database, 'get_conn', lambda: nullcontext(conn))
    cur.description = [SimpleNamespace(name=name) for name in
                       ('bitpanda_id', 'pid', 'is_margin_enabled', 'max_short_leverage')]
    cur.__iter__.return_value = [('123', 'abc', True, Decimal('2.5')), ('456', 'def', False, None)]

    assert Database.get_assets_map() == {
        'abc': {'bitpanda_id': '123', 'pid': 'abc', 'is_margin_enabled': True,
                'max_short_leverage': Decimal('2.5')},
        'def': {'bitpanda_id': '456', 'pid': 'def', 'is_margin_enabled': False,
                'max_short_leverage': None},
    }
    conn.cursor.assert_called_once_with()
    assert 'SELECT * FROM assets' in cur.execute.call_args.args[0]


def test_settings_selects_only_public_asset_fields(monkeypatch):
    def read(sql):
        projection, source = ' '.join(sql.split()).split(' FROM ')
        assert source == 'assets ORDER BY name ASC'
        assert set(projection.removeprefix('SELECT ').split(', ')) == {
            'pid', 'name', 'symbol', 'asset_type', 'asset_group', 'buy_active',
            'sell_active', 'withdraw_active', 'deposit_active', 'limit_order_enabled',
            'is_maintenance', 'is_stakeable', 'is_fusion_enabled', 'staking_interest',
            'max_leverage', 'max_short_leverage',
        }
        return []

    monkeypatch.setattr(Database, '_fetch_dicts', read)
    assert Database.get_settings_assets() == []

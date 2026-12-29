'use client';

import { useMemo } from 'react';
import type { ClientAssetSetting } from '../../../lib/asset-transport';
import type { StatusPageData } from '../../../lib/contracts';
import { getUpdateStatusToken, statusToText } from '../../../lib/status';
import type { Filters } from '../types';

export interface AssetGroup {
  typeName: string;
  groupName: string;
  assets: ClientAssetSetting[];
}

export type GroupedAssets = Array<[string, AssetGroup]>;

interface UseStatusDataParams {
  data: StatusPageData | null;
  filters: Filters;
  debouncedSearch: string;
}

export const useStatusData = ({ data, filters, debouncedSearch }: UseStatusDataParams) => {
  const term = debouncedSearch.toLowerCase();
  const hasActiveFilters = Object.values(filters).some(Boolean);

  const filteredAssets = useMemo(() => {
    if (!data) return [];
    if (!term && !hasActiveFilters) return data.settings;

    return data.settings.filter(asset => {
      if (term && !asset.name.toLowerCase().includes(term) && !asset.symbol.toLowerCase().includes(term)) {
        return false;
      }

      if (filters.maintenance && !asset.maintenance) return false;
      if (filters.tradeOnly && (asset.withdraw_active || asset.deposit_active)) return false;
      if (filters.fullyIntegrated && !(asset.withdraw_active || asset.deposit_active)) return false;
      if (filters.stakeable && asset.stakeable <= 0) return false;
      if (filters.newAssets && !asset.isNew) return false;
      if (filters.fusion && !asset.fusion) return false;
      if (filters.limitOrder && !asset.limit_order) return false;
      if (filters.margin && asset.margin <= 0 && (asset.short_margin ?? 0) <= 0) return false;

      return true;
    });
  }, [data, filters, hasActiveFilters, term]);

  const groupedAssets = useMemo<GroupedAssets>(() => {
    const grouped: Record<string, AssetGroup> = {};

    const groupNameMap: Record<string, string> = {
      coin: 'Coin/Token',
      token: 'Coin/Token',
      fiat_earn: 'Cash Plus',
      leveraged_token: 'Leverage',
      security_token: 'Security',
      metal: 'Metal',
      stock: 'Stock',
      etf: 'ETF',
      etc: 'ETC',
      index: 'Index',
    };

    const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

    for (const asset of filteredAssets) {
      let typeName = (asset.asset_type_name || '').toLowerCase();
      if (typeName === 'cryptocoin') {
        typeName = 'Crypto';
      } else {
        typeName = capitalize(typeName);
      }

      const rawGroupName = (asset.asset_group_name || '').toLowerCase();
      let groupName = groupNameMap[rawGroupName];

      if (!groupName) {
        groupName = rawGroupName.split('_').map(word => capitalize(word)).join(' ');
      }

      const groupKey = `${typeName}-${groupName}`;
      if (!grouped[groupKey]) {
        grouped[groupKey] = { typeName, groupName, assets: [] };
      }
      grouped[groupKey].assets.push(asset);
    }

    Object.values(grouped).forEach(group => {
      group.assets.sort((a, b) => a.name.localeCompare(b.name));
    });

    return Object.entries(grouped).sort(([keyA], [keyB]) => keyA.localeCompare(keyB));
  }, [filteredAssets]);

  const importantUpdates = useMemo(() => {
    if (!data?.updates) return [];

    const oneYearAgo = new Date();
    const cutoff = oneYearAgo.setDate(oneYearAgo.getDate() - 365);

    // Filtering preserves the server's pinned-first, newest-first order.
    return data.updates.filter(update => {
      if (!(Date.parse(update.changed_at) > cutoff)) {
        const token = getUpdateStatusToken(update.new_status);
        if (!['scheduled', 'in_progress', 'in progress'].includes(token)) return false;
      }
      if (!term && !hasActiveFilters) return true;

      const statusText = statusToText(update.new_status).toLowerCase();
      if (term && !statusText.includes(term)
        && !update.component_name?.toLowerCase().includes(term)
        && !update.description?.toLowerCase().includes(term)) {
        return false;
      }

      if (hasActiveFilters) {
        if (filters.stakeable && !statusText.includes('stakeable') && !statusText.includes('staking')) return false;
        if (filters.fusion && !statusText.includes('fusion')) return false;
        if (filters.newAssets && !statusText.includes('new')) return false;
        if (filters.maintenance && !statusText.includes('maintenance') && !statusText.includes('scheduled') && !statusText.includes('in_progress')) return false;
        if (filters.fullyIntegrated && !statusText.includes('deposit') && !statusText.includes('withdraw')) return false;
        if (filters.limitOrder && !statusText.includes('limit order') && !statusText.includes('limit_order')) return false;
        if (filters.margin && !statusText.includes('margin')) return false;
        if (filters.tradeOnly && !statusText.includes('trade') && !statusText.includes('buy') && !statusText.includes('sell')) return false;
      }

      return true;
    });
  }, [data, filters, hasActiveFilters, term]);

  return {
    matchingAssetCount: filteredAssets.length,
    groupedAssets,
    importantUpdates,
  };
};

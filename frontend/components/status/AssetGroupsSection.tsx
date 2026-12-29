'use client';

import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faChevronDown, faLayerGroup } from '@fortawesome/free-solid-svg-icons';
import { formatAssetCount } from '../../lib/asset-count';
import type { ClientAssetSetting } from '../../lib/asset-transport';
import type { GroupedAssets } from '../../features/status/hooks/useStatusData';
import { formatMarginLeverage, formatStakingInterest, STATUS_SYMBOLS } from './StatusRenderer';

interface AssetGroupsSectionProps {
  groupedAssets: GroupedAssets;
  matchingAssetCount: number;
  debouncedSearch: string;
  expandedGroupAssets: Set<string>;
  onExpandGroup: (groupKey: string) => void;
  onAssetClick: (asset: ClientAssetSetting) => void;
}

export default function AssetGroupsSection({
  groupedAssets,
  matchingAssetCount,
  debouncedSearch,
  expandedGroupAssets,
  onExpandGroup,
  onAssetClick,
}: AssetGroupsSectionProps) {
  return (
    <section aria-labelledby="assets-title" className="status-panel overflow-hidden">
      <h2 id="assets-title" className="panel-heading text-sm font-bold text-ink sm:text-base">
        <FontAwesomeIcon icon={faLayerGroup} className="text-xs text-brand" />
        Assets
        <span className="asset-total text-brand tabular-nums" title="Matching assets">{formatAssetCount(matchingAssetCount)}</span>
      </h2>
      {groupedAssets.length === 0 ? (
        <div className="text-center text-muted py-4">No matching assets found</div>
      ) : (
        groupedAssets.map(([groupKey, group]) => {
          const isCryptoGroup = group.typeName === 'Crypto' && group.groupName === 'Coin/Token';
          const showLimitOrder = isCryptoGroup || group.typeName === 'Equity';
          const shouldAutoExpand = debouncedSearch.length >= 3 && group.assets.length <= 10;
          const showAllAssets = expandedGroupAssets.has(groupKey);
          const visibleAssets = showAllAssets ? group.assets : group.assets.slice(0, 200);
          const hasMoreAssets = group.assets.length > 200 && !showAllAssets;

          return (
            <details key={groupKey} open={shouldAutoExpand} className="group border-t border-edge">
              <summary className="panel-heading">
                <div className="text-sm sm:text-base flex items-center gap-2 min-w-0 wrap-anywhere grow">
                  <span className="text-ink font-bold">{group.typeName}</span>
                  <span className="text-muted">-</span>
                  <span className="text-muted">{group.groupName}</span>
                  <span className="shrink-0 text-xs font-bold tabular-nums text-count">{formatAssetCount(group.assets.length)}</span>
                </div>
                <span className="text-muted text-sm group-open:rotate-180 transition-transform"><FontAwesomeIcon icon={faChevronDown} /></span>
              </summary>

              <div className="overflow-x-auto max-h-80 border-t border-edge" style={{ contentVisibility: 'auto', containIntrinsicSize: '0 500px' }}>
                <table className="status-table asset-table" aria-label={`${group.typeName} ${group.groupName} status`}>
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Name</th>
                      <th>Buy</th>
                      <th>Sell</th>
                      {isCryptoGroup && (
                        <>
                          <th title="Withdraw Active"><FontAwesomeIcon icon={faArrowUp} /></th>
                          <th title="Deposit Active"><FontAwesomeIcon icon={faArrowDown} /></th>
                        </>
                      )}
                      {showLimitOrder && <th aria-label="Limit Order">Limit</th>}
                      {isCryptoGroup && <th>Fusion</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleAssets.map(asset => {
                      const stakingInterestLabel = formatStakingInterest(asset.stakeable);
                      const marginLabel = formatMarginLeverage(asset.margin, asset.short_margin);

                      return (
                        <tr
                          key={asset.rowKey}
                          tabIndex={0}
                          onClick={() => onAssetClick(asset)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              onAssetClick(asset);
                            }
                          }}
                          className={asset.maintenance ? 'maintenance' : undefined}
                        >
                          <td>{asset.symbol}</td>
                          <td>
                            <div className="flex flex-wrap items-center gap-x-2">
                              <span>{asset.name}</span>
                              {marginLabel && <span className="min-w-0 text-xs font-bold">{marginLabel}</span>}
                              {stakingInterestLabel && <span className="ml-2 text-staking text-xs font-semibold tabular-nums">{stakingInterestLabel}</span>}
                              {asset.maintenance && <span title="Maintenance">🚧</span>}
                              {asset.isNew && <span className="text-xs bg-brand/10 text-brand px-1 rounded">NEW</span>}
                            </div>
                          </td>
                          <td>{STATUS_SYMBOLS[String(asset.buy_active)]}</td>
                          <td>{STATUS_SYMBOLS[String(asset.sell_active)]}</td>
                          {isCryptoGroup && (
                            <>
                              <td>{STATUS_SYMBOLS[String(asset.withdraw_active)]}</td>
                              <td>{STATUS_SYMBOLS[String(asset.deposit_active)]}</td>
                            </>
                          )}
                          {showLimitOrder && <td>{STATUS_SYMBOLS[String(asset.limit_order)]}</td>}
                          {isCryptoGroup && <td>{STATUS_SYMBOLS[String(asset.fusion)]}</td>}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {hasMoreAssets && (
                  <button onClick={() => onExpandGroup(groupKey)} className="load-more">
                    Load all ({formatAssetCount(group.assets.length - 200)} more)
                  </button>
                )}
              </div>
            </details>
          );
        })
      )}
    </section>
  );
}

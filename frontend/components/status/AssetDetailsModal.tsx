'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faInfo, faShareNodes, faTimes } from '@fortawesome/free-solid-svg-icons';
import type { ClientAssetSetting } from '../../lib/asset-transport';
import type { AssetNetwork } from '../../lib/api';
import UpdateTime from './UpdateTime';
import type { UpdateLogWithPin } from '../../lib/contracts';
import { renderStatusLines, STATUS_SYMBOLS, formatMarginLeverage, formatStakingInterest } from './StatusRenderer';

interface AssetDetailsModalProps {
  asset: ClientAssetSetting;
  updates: UpdateLogWithPin[];
  onClose: () => void;
  renderDescriptionLine: (line: string) => React.ReactNode;
}

const ASSET_SETTING_ROWS: Array<Array<{ key: keyof ClientAssetSetting; label: string }>> = [
  [
    { key: 'buy_active', label: 'Buy' },
    { key: 'sell_active', label: 'Sell' },
    { key: 'limit_order', label: 'Limit Order' },
    { key: 'stakeable', label: 'Stakeable' },
  ],
  [
    { key: 'deposit_active', label: 'Deposit' },
    { key: 'withdraw_active', label: 'Withdraw' },
    { key: 'fusion', label: 'Fusion' },
    { key: 'margin', label: 'Margin' },
  ],
];

const BOOLEAN_SETTING_KEYS: Array<keyof ClientAssetSetting> = [
  'buy_active',
  'sell_active',
  'withdraw_active',
  'deposit_active',
  'limit_order',
  'fusion',
];

const formatAssetSettingValue = (key: keyof ClientAssetSetting, value: ClientAssetSetting[keyof ClientAssetSetting]) => {
  if (key === 'stakeable' && typeof value === 'number') {
    const formatted = formatStakingInterest(value);
    return formatted ? <span className="text-staking">{formatted}</span> : STATUS_SYMBOLS.false;
  }

  if (BOOLEAN_SETTING_KEYS.includes(key)) {
    if (value === null) return STATUS_SYMBOLS.null;
    if (typeof value === 'boolean') return STATUS_SYMBOLS[String(value)];
    return '-';
  }

  if (value === undefined || value === '') return '-';

  return String(value);
};

const GROUP_NAME_MAP: Record<string, string> = {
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

const formatTypeName = (rawTypeName: string | null | undefined) => {
  const rawType = (rawTypeName || '').trim().toLowerCase();
  if (!rawType) return '-';
  if (rawType === 'cryptocoin') return 'Crypto';
  return capitalize(rawType);
};

const formatGroupName = (rawGroupName: string | null | undefined) => {
  const rawGroup = (rawGroupName || '').trim().toLowerCase();
  if (!rawGroup) return '-';
  return GROUP_NAME_MAP[rawGroup] ?? rawGroup.split('_').map(capitalize).join(' ');
};

const NETWORK_BOOLEAN_SETTING_KEYS: Array<keyof AssetNetwork> = [
  'is_deposit_allowed',
  'is_withdraw_allowed',
];

const formatNetworkSettingValue = (key: keyof AssetNetwork, value: AssetNetwork[keyof AssetNetwork]) => {
  if (NETWORK_BOOLEAN_SETTING_KEYS.includes(key)) {
    if (typeof value === 'boolean') return STATUS_SYMBOLS[String(value)];
    return '-';
  }

  if (value === null || value === undefined || value === '') return '-';

  return String(value);
};

const formatWithdrawalCap = (value: string | null) => {
  if (value === null) {
    return (
      <span title="Not configured">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Not configured</span>
      </span>
    );
  }
  return value === '0' ? 'No limit' : value;
};

export default function AssetDetailsModal({
  asset,
  updates,
  onClose,
  renderDescriptionLine,
}: AssetDetailsModalProps) {
  const [expandedUpdates, setExpandedUpdates] = useState<Set<number>>(new Set());
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const shareFeedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showShareFeedback = useCallback((message: string) => {
    setShareFeedback(message);

    if (shareFeedbackTimeoutRef.current) {
      clearTimeout(shareFeedbackTimeoutRef.current);
    }

    shareFeedbackTimeoutRef.current = setTimeout(() => {
      setShareFeedback(null);
      shareFeedbackTimeoutRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (shareFeedbackTimeoutRef.current) {
        clearTimeout(shareFeedbackTimeoutRef.current);
      }
    };
  }, []);

  const toggleUpdate = useCallback((index: number) => {
    setExpandedUpdates(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }, []);

  const shareDetails = useCallback(async () => {
    const siteName = process.env.NEXT_PUBLIC_SITE_NAME ?? 'Status Dashboard';

    if (navigator.share) {
      try {
        await navigator.share({
          title: siteName,
          url: window.location.href,
        });
      } catch (error) {
        if ((error as DOMException)?.name !== 'AbortError') {
          console.error(error);
        }
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(window.location.href);
      showShareFeedback('URL copied to clipboard.');
    } catch (error) {
      console.error(error);
      showShareFeedback('Could not copy URL.');
    }
  }, [showShareFeedback]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;

    const getFocusableElements = () => {
      if (!dialog) return [] as HTMLElement[];

      return Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ));
    };

    const focusInitialElement = () => {
      if (closeButtonRef.current) {
        closeButtonRef.current.focus();
        return;
      }

      const [firstFocusable] = getFocusableElements();
      if (firstFocusable) {
        firstFocusable.focus();
        return;
      }

      dialog?.focus();
    };

    const frame = requestAnimationFrame(focusInitialElement);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusableElements = getFocusableElements();
      if (focusableElements.length === 0) {
        event.preventDefault();
        dialog?.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey) {
        if (activeElement === firstElement || activeElement === dialog) {
          event.preventDefault();
          lastElement.focus();
        }
        return;
      }

      if (activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const networks = asset.networks ?? [];

  return (
    <div
      className="dialog-overlay"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="asset-details-title"
        tabIndex={-1}
        className="dialog-panel flex max-w-[640px] flex-col overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`flex items-start justify-between gap-2 shrink-0 px-(--inset) py-2 wrap-anywhere border-b border-edge ${asset.maintenance ? 'bg-action/5' : ''}`}>
          <div>
            <h2 id="asset-details-title" className="text-xl sm:text-2xl font-bold text-ink">
              {asset.name} <span className="text-asset">({asset.symbol})</span>
              {asset.maintenance ? <span className="ml-2" title="Maintenance">🚧</span> : null}
              {asset.isNew ? <span className="ml-2 text-xs bg-brand/10 text-brand px-1 rounded align-middle" title="New asset">NEW</span> : null}
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-1">
              Type: <span className="text-ink">{formatTypeName(asset.asset_type_name)}</span>
              <span className="mx-2 text-control">•</span>
              Group: <span className="text-ink">{formatGroupName(asset.asset_group_name)}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Share asset details"
              title="Share"
              className="icon-action"
              onClick={shareDetails}
            >
              <FontAwesomeIcon icon={faShareNodes} />
            </button>

            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close asset details"
              className="icon-action"
              onClick={onClose}
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </div>
        </div>

        {shareFeedback ? (
          <p role="status" aria-live="polite" className="px-(--inset) py-2 text-xs text-brand">
            {shareFeedback}
          </p>
        ) : null}

        <div className="min-h-24 overflow-y-auto">
          <section className="border-b border-edge last:border-b-0">
            {ASSET_SETTING_ROWS.map((rowItems, rowIndex) => (
              <div
                key={`asset-settings-row-${rowIndex}`}
                className={`setting-grid grid grid-cols-2 xs:grid-cols-4 ${rowIndex > 0 ? 'border-t border-divider' : ''}`}
              >
                {rowItems.map(({ key, label }) => (
                  <div
                    key={String(key)}
                    className="border-divider px-2 py-1 text-center"
                  >
                    <div className="text-[11px] uppercase tracking-wide text-muted">{label}</div>
                    <div className="text-sm text-ink">
                      {key === 'margin'
                        ? formatMarginLeverage(asset.margin, asset.short_margin) ?? STATUS_SYMBOLS.false
                        : formatAssetSettingValue(key, asset[key])}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </section>

          {networks.length > 0 ? (
            <section className="border-b border-edge last:border-b-0">
              <div className="panel-heading border-b">
                <span className="count-badge">
                  {networks.length}
                </span>
                <span className="text-sm sm:text-base text-ink font-bold">Available Networks</span>
              </div>

              <div className="overflow-x-auto overflow-y-auto max-h-[28vh]">
                <table className="status-table text-xs sm:text-sm" aria-label="Available asset networks">
                  <thead>
                    <tr>
                      <th className="text-left">Network</th>
                      <th className="text-center" title="Deposit allowed" aria-label="Deposit allowed">Dep</th>
                      <th className="text-center" title="Withdraw allowed" aria-label="Withdraw allowed">Wdr</th>
                      <th className="text-right">Min dep.</th>
                      <th className="text-right">Dep fee</th>
                      <th className="text-right">Free dep.</th>
                      <th className="text-right">Min wdr.</th>
                      <th className="text-right">Wdr fee</th>
                      <th className="text-right whitespace-nowrap" title={`Maximum per withdrawal (${asset.symbol})`} aria-label={`Maximum per withdrawal (${asset.symbol})`}>Max wdr.</th>
                      <th className="text-right whitespace-nowrap" title={`Maximum withdrawal over 24 hours (${asset.symbol})`} aria-label={`Maximum withdrawal over 24 hours (${asset.symbol})`}>24h max</th>
                    </tr>
                  </thead>
                  <tbody>
                    {networks.map((network) => (
                      <tr key={network.id} className="hover:bg-inset transition-colors">
                        <td className="text-ink min-w-[140px]">
                          <div className="flex items-center gap-2">
                            {network.logo_dark ? (
                              <Image
                                src={network.logo_dark}
                                alt=""
                                width={16}
                                height={16}
                                className="rounded-full"
                              />
                            ) : null}
                            <span className="truncate">{network.name}</span>
                            {network.is_default ? (
                              <span className="shrink-0 rounded bg-asset/10 px-1.5 py-0.5 text-xs text-asset">Default</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="text-center">{formatNetworkSettingValue('is_deposit_allowed', network.is_deposit_allowed)}</td>
                        <td className="text-center">{formatNetworkSettingValue('is_withdraw_allowed', network.is_withdraw_allowed)}</td>
                        <td className="text-right text-ink tabular-nums">{formatNetworkSettingValue('minimum_deposit_amount', network.minimum_deposit_amount)}</td>
                        <td className="text-right text-ink tabular-nums">{formatNetworkSettingValue('wallet_deposit_fee', network.wallet_deposit_fee)}</td>
                        <td className="text-right text-ink tabular-nums">{formatNetworkSettingValue('free_deposit_min_threshold', network.free_deposit_min_threshold)}</td>
                        <td className="text-right text-ink tabular-nums">{formatNetworkSettingValue('minimum_withdrawal_amount', network.minimum_withdrawal_amount)}</td>
                        <td className="text-right text-ink tabular-nums">{formatNetworkSettingValue('wallet_withdrawal_fee', network.wallet_withdrawal_fee)}</td>
                        <td className="text-right text-ink tabular-nums whitespace-nowrap">{formatWithdrawalCap(network.max_withdrawal_amount)}</td>
                        <td className="text-right text-ink tabular-nums whitespace-nowrap">{formatWithdrawalCap(network.max_withdrawal_amount_24h)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          <section className="border-b border-edge last:border-b-0">
            <div className="panel-heading border-b">
              <span className="count-badge">
                {updates.length}
              </span>
              <span className="text-sm sm:text-base text-ink font-bold">Associated Updates</span>
            </div>

            <div className="overflow-x-auto overflow-y-auto max-h-[24vh]">
              {updates.length === 0 ? (
                <div className="text-sm text-muted py-4 text-center">No updates found for this asset.</div>
              ) : (
                <table className="status-table updates-table" aria-label="Associated asset updates">
                  <thead>
                    <tr>
                      <th>New Status</th>
                      <th className="text-right">Changed at</th>
                    </tr>
                  </thead>
                  <tbody>
                    {updates.map((update, index) => {
                      const isMultiAssetsUpdate = /^multiple assets/i.test((update.component_name || '').trim());
                      const hasDescription = !isMultiAssetsUpdate && Boolean(update.description && update.description.trim() !== '');

                      return (
                        <React.Fragment key={`${update.update_id ?? 'update'}-${update.changed_at}-${index}`}>
                          <tr
                            className={hasDescription ? 'group/update' : undefined}
                            tabIndex={hasDescription ? 0 : undefined}
                            aria-expanded={hasDescription ? expandedUpdates.has(index) : undefined}
                            onKeyDown={(event) => {
                              if (hasDescription && (event.key === 'Enter' || event.key === ' ')) {
                                event.preventDefault();
                                toggleUpdate(index);
                              }
                            }}
                            onClick={() => hasDescription && toggleUpdate(index)}
                          >
                            <td>
                              {renderStatusLines(update.new_status)}
                              {hasDescription ? (
                                <span className="ml-1 text-muted group-hover/update:text-brand" title="Show description">
                                  <FontAwesomeIcon icon={faInfo} />
                                </span>
                              ) : null}
                            </td>
                            <td>
                              <UpdateTime changedAt={update.changed_at} />
                            </td>
                          </tr>

                          {hasDescription && expandedUpdates.has(index) ? (
                            <tr className="bg-inset">
                              <td colSpan={2} className="text-xs sm:text-sm text-muted text-left">
                                {(update.description || '').split(/<BR>/i).map((line, lineIndex) => (
                                  <React.Fragment key={lineIndex}>
                                    {lineIndex > 0 && <br />}
                                    {renderDescriptionLine(line)}
                                  </React.Fragment>
                                ))}
                              </td>
                            </tr>
                          ) : null}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

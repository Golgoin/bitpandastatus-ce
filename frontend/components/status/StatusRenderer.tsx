'use client';

import React from 'react';
import type { UpdateStatus, UpdateStatusValue } from '../../lib/api';
import { formatStatusText, isMarginLeverage, updateStatusLabel } from '../../lib/status';

function statusIcon(id: string, label: string, color: string) {
  return (
    <span title={label} aria-label={label} role="img">
      <svg className={`svg-inline--fa ${color}`} aria-hidden="true">
        <use href={`#status-${id}`} />
      </svg>
    </span>
  );
}

const unavailable = statusIcon('unavailable', 'Unavailable', 'text-unavailable');

export const STATUS_SYMBOLS: Record<string, React.ReactNode> = {
  true: statusIcon('available', 'Available', 'text-asset'),
  false: unavailable,
  null: unavailable,
};

const MAINTENANCE_SYMBOLS = {
  true: statusIcon('maintenance', 'Maintenance', 'text-action'),
  false: statusIcon('complete', 'Maintenance complete', 'text-asset'),
};

const stakingInterestFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function leverageLabel(direction: 'Long' | 'Short', value: number) {
  const color = direction === 'Long' ? 'text-asset' : 'text-unavailable';
  return (
    <span title={direction} className={`inline-flex items-center gap-1 whitespace-nowrap ${color}`}>
      <svg className="h-[1em] w-[1.125em]" aria-hidden="true">
        <use href={`#status-${direction.toLowerCase()}`} />
      </svg>
      <span className="sr-only">{direction} </span>x{value}
    </span>
  );
}

export const formatMarginLeverage = (long: number, short = 0) => {
  if (!(long > 0 || short > 0)) return null;
  return (
    <span className="inline-flex max-w-full flex-wrap justify-center gap-x-2 align-middle tabular-nums">
      {long > 0 && leverageLabel('Long', long)}
      {short > 0 && leverageLabel('Short', short)}
    </span>
  );
};

export const formatStakingInterest = (value: number) => {
  if (!Number.isFinite(value) || value <= 0) return null;
  return `${stakingInterestFormatter.format(value)}%`;
};

const renderStatusValue = (value: UpdateStatusValue, isMaintenanceLine: boolean, capitalizeText = false) => {
  if (typeof value === 'boolean') {
    return isMaintenanceLine ? MAINTENANCE_SYMBOLS[String(value) as 'true' | 'false'] : STATUS_SYMBOLS[String(value)];
  }
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'string') return formatStatusText(value, capitalizeText);
  return String(value);
};

const renderStatusStringLine = (line: string, index: number) => {
  const isMaintenanceLine = line.toLowerCase().includes('maintenance');
  const text = formatStatusText(line, true);
  const parts = text.split(/(✅|❌)/);

  return (
    <React.Fragment key={index}>
      {index > 0 && <br />}
      {parts.map((part, partIndex) => {
        if (part === '✅') {
          return (
            <React.Fragment key={partIndex}>
              {isMaintenanceLine ? MAINTENANCE_SYMBOLS.true : STATUS_SYMBOLS.true}
            </React.Fragment>
          );
        }
        if (part === '❌') {
          return (
            <React.Fragment key={partIndex}>
              {isMaintenanceLine ? MAINTENANCE_SYMBOLS.false : STATUS_SYMBOLS.false}
            </React.Fragment>
          );
        }
        return <React.Fragment key={partIndex}>{part.replace(/_/g, ' ')}</React.Fragment>;
      })}
    </React.Fragment>
  );
};

export const renderStatusLines = (status: UpdateStatus) => {
  if (typeof status === 'string') {
    return status.split(/<BR>/i).map((line, index) => renderStatusStringLine(line, index));
  }
  if (!Array.isArray(status) || status.length === 0) return null;

  return status.map((line, index) => {
    const isMaintenanceLine = line.key.toLowerCase().includes('maintenance');
    const valueNode = isMarginLeverage(line.key) && typeof line.value === 'number'
      ? `x${line.value}`
      : renderStatusValue(line.value, isMaintenanceLine, line.omitKey && typeof line.value === 'string');
    if (valueNode === null) return null;
    const label = line.omitKey ? '' : `${updateStatusLabel(line.key) ?? formatStatusText(line.key, true)}: `;

    return (
      <React.Fragment key={`${line.key}-${index}`}>
        {index > 0 && <br />}
        {label}
        {valueNode}
      </React.Fragment>
    );
  });
};

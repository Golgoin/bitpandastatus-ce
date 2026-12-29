'use client';

import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faSearch, faShareNodes, faXmark } from '@fortawesome/free-solid-svg-icons';
import Card from '../Card';
import { formatAssetCount } from '../../lib/asset-count';
import { FILTER_OPTIONS, type Filters } from '../../features/status/types';

const compactLabels: Partial<Record<keyof Filters, string>> = {
  maintenance: 'Maint.',
  fullyIntegrated: 'Send/Recv',
  stakeable: 'Stake',
  limitOrder: 'Limit',
};

interface SearchAndFiltersProps {
  search: string;
  filters: Filters;
  onSearchChange: (value: string) => void;
  onSearchCommit: (value: string) => void;
  onClearSearch: () => void;
  onShareSearch: () => void;
  onResetFilters: () => void;
  matchingAssetCount: number;
  onToggleFilter: (key: keyof Filters) => void;
}

export default function SearchAndFilters({
  search,
  filters,
  onSearchChange,
  onSearchCommit,
  onClearSearch,
  onShareSearch,
  onToggleFilter,
  onResetFilters,
  matchingAssetCount,
}: SearchAndFiltersProps) {
  const firstFilter = React.useRef<HTMLInputElement>(null);
  const activeCount = Object.values(filters).filter(Boolean).length;

  return (
    <div>
      <div className="search-bar">
        <div className="relative min-w-0 grow">
          <input
            type="text"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            onBlur={() => onSearchCommit(search)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                onSearchCommit(search);
                (event.target as HTMLInputElement).blur();
              }
            }}
            className="text-sm sm:text-base h-12 w-full bg-transparent pl-10 pr-11 text-ink placeholder:text-muted focus-visible:outline-none"
            placeholder="Search assets or symbols"
            aria-label="Search assets by name or symbol"
          />
          <FontAwesomeIcon icon={faSearch} className="absolute pointer-events-none left-3 top-1/2 -translate-y-1/2 text-brand" />
          {search && (
            <button
              onClick={onClearSearch}
              className="icon-action absolute right-0 top-0.5"
              title="Clear search"
            >
              <FontAwesomeIcon icon={faXmark} />
            </button>
          )}
        </div>

        <button
          onClick={onShareSearch}
          className="icon-action relative text-sm sm:text-base before:absolute before:left-0 before:h-5 before:w-px before:bg-control/50"
          title="Share Search"
        >
          <FontAwesomeIcon icon={faShareNodes} />
        </button>
      </div>

      <Card className="filter-tray">
        <div className="filter-grid">
          {FILTER_OPTIONS.map(({ key, label }, index) => (
            <label
              key={key}
              title={label}
              className="filter-option group flex min-h-8 items-center gap-1 rounded cursor-pointer select-none whitespace-nowrap min-[34rem]:gap-2"
            >
              <input
                ref={index === 0 ? firstFilter : undefined}
                type="checkbox"
                aria-label={label}
                className="sr-only"
                checked={filters[key]}
                onChange={() => onToggleFilter(key)}
              />
              <span
                aria-hidden="true"
                className={`size-4 min-[34rem]:size-5 shrink-0 rounded border flex items-center justify-center transition-colors ${filters[key]
                  ? 'bg-action border-action'
                  : 'bg-inset border-control group-hover:border-action'}`}
              >
                {filters[key] && <FontAwesomeIcon icon={faCheck} className="text-black text-xs" />}
              </span>
              <span
                className={`text-xs sm:text-sm text-center transition-colors ${filters[key] ? 'text-action' : 'text-muted group-hover:text-ink'}`}
              >
                {compactLabels[key] ? (
                  <>
                    <span className="min-[28rem]:hidden">{compactLabels[key]}</span>
                    <span className="hidden min-[28rem]:inline">{label}</span>
                  </>
                ) : label}
              </span>
            </label>
          ))}
        </div>
        {activeCount > 0 && (
          <div className="flex items-center justify-between gap-2 border-t border-divider text-xs sm:text-sm">
            <span role="status" className="text-muted tabular-nums">
              {activeCount} {activeCount === 1 ? 'filter' : 'filters'} · {formatAssetCount(matchingAssetCount)} {matchingAssetCount === 1 ? 'asset' : 'assets'}
            </span>
            <button
              type="button"
              className="min-h-8 cursor-pointer rounded text-action hover:underline"
              onClick={() => {
                onResetFilters();
                firstFilter.current?.focus({ preventScroll: true });
              }}
            >
              Reset filters
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}

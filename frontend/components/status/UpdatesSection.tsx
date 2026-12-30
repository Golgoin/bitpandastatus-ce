'use client';

import TelegramLink from '../TelegramLink';
import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClockRotateLeft, faChevronDown, faInfo } from '@fortawesome/free-solid-svg-icons';
import UpdateTime from './UpdateTime';
import type { UpdateLogWithPin } from '../../lib/contracts';
import { renderStatusLines } from './StatusRenderer';

interface UpdatesSectionProps {
  updates: UpdateLogWithPin[];
  expandedUpdates: Set<number>;
  visibleUpdatesCount: number;
  onToggleUpdate: (index: number) => void;
  onLoadAll: () => void;
  renderDescriptionLine: (line: string) => React.ReactNode;
}

export default function UpdatesSection({
  updates,
  expandedUpdates,
  visibleUpdatesCount,
  onToggleUpdate,
  onLoadAll,
  renderDescriptionLine,
}: UpdatesSectionProps) {
  if (updates.length === 0) return null;

  return (
    <section aria-label="Status Updates" className="status-panel overflow-hidden">
      <details open className="group">
        <summary className="panel-heading">
          <span className="text-xs font-bold">
            <FontAwesomeIcon icon={faClockRotateLeft} className="text-brand" />
          </span>
          <div className="flex items-center gap-2 min-w-0 wrap-anywhere grow">
            <span className="text-sm sm:text-base text-ink font-bold">Status Updates</span>
          </div>
          <TelegramLink placement="updates" />
          <span className="text-muted text-sm group-open:rotate-180 transition-transform"><FontAwesomeIcon icon={faChevronDown} /></span>
        </summary>

        <div className="overflow-x-auto max-h-80 border-t border-edge">
          <table className="status-table updates-table" aria-label="Asset and component status updates">
            <thead>
              <tr>
                <th>Asset/Component</th>
                <th>New Status</th>
                <th>Age</th>
              </tr>
            </thead>
            <tbody>
              {updates.slice(0, visibleUpdatesCount).map((update, index) => {
                const hasDescription = Boolean(update.description && update.description.trim() !== '');

                return (
                  <React.Fragment key={index}>
                    <tr
                      className={hasDescription ? 'group/update' : undefined}
                      tabIndex={hasDescription ? 0 : undefined}
                      aria-expanded={hasDescription ? expandedUpdates.has(index) : undefined}
                      onKeyDown={(event) => {
                        if (hasDescription && (event.key === 'Enter' || event.key === ' ')) {
                          event.preventDefault();
                          onToggleUpdate(index);
                        }
                      }}
                      onClick={() => hasDescription && onToggleUpdate(index)}
                    >
                      <td>
                        {update.isPinned && <span className="mr-1" aria-label="Pinned update">📌</span>}
                        {update.component_name}
                        {hasDescription && (
                          <span className="ml-1 text-muted group-hover/update:text-brand" title="Show description">
                            <FontAwesomeIcon icon={faInfo} />
                          </span>
                        )}
                      </td>
                      <td>
                        {renderStatusLines(update.new_status)}
                      </td>
                      <td>
                        <UpdateTime changedAt={update.changed_at} />
                      </td>
                    </tr>

                    {hasDescription && expandedUpdates.has(index) && (
                      <tr className="update-description bg-inset">
                        <td colSpan={3} className="text-xs sm:text-sm text-muted text-left">
                          {(update.description || '').split(/<BR>/i).map((line, lineIndex) => (
                            <React.Fragment key={lineIndex}>
                              {lineIndex > 0 && <br />}
                              {renderDescriptionLine(line)}
                            </React.Fragment>
                          ))}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>

          {updates.length > visibleUpdatesCount && (
            <button onClick={onLoadAll} className="load-more">
              Load all ({updates.length - visibleUpdatesCount} more)
            </button>
          )}
        </div>
      </details>
    </section>
  );
}

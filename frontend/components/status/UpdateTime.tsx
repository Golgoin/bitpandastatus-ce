'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { formatUpdateAge, formatUpdateTimestamp, updateTimestamp } from '../../lib/update-time';

const Clock = createContext({ now: 0, localized: false });

// Both tables share one timer. Hydrate using the exact same instant as the server.
export function UpdateClock({ initialNow, children }: { initialNow: number; children: ReactNode }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const frame = requestAnimationFrame(refresh);
    const timer = window.setInterval(refresh, 15_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return <Clock.Provider value={{ now: now ?? initialNow, localized: now !== null }}>{children}</Clock.Provider>;
}

export default function UpdateTime({ changedAt }: { changedAt: string }) {
  const { now, localized } = useContext(Clock);
  const instant = useMemo(() => updateTimestamp(changedAt), [changedAt]);
  const title = useMemo(() => localized ? formatUpdateTimestamp(instant) : changedAt, [instant, localized, changedAt]);
  if (!Number.isFinite(instant)) return <span title="Unknown time">—</span>;
  return (
    <time dateTime={changedAt} title={title} className="cursor-help">
      {formatUpdateAge(instant, now)}
      <span className="sr-only"> ({title})</span>
    </time>
  );
}

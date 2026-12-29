import { useSyncExternalStore } from 'react';
import { formatUpdateTimeParts, initialUpdateTimeParts } from '../../lib/update-time';

// Server HTML and the first browser render must agree, even across time zones.
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function UpdateTime({ changedAt }: { changedAt: string }) {
  const localized = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const { date, time } = localized ? formatUpdateTimeParts(changedAt) : initialUpdateTimeParts(changedAt);
  return (
    <time dateTime={changedAt}>
      {date}
      {time && <span className="hidden sm:inline"> - </span>}
      <span className="block sm:inline">{time}</span>
    </time>
  );
}

// Use the runtime's default locale and time zone, as the table did with toLocale*.
const dateFormatter = new Intl.DateTimeFormat();
const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

export function formatUpdateTimeParts(changedAt: string) {
  const date = new Date(changedAt);
  // Intl.format throws for invalid dates, unlike Date.toLocale*.
  if (Number.isNaN(date.getTime())) return { date: 'Invalid Date', time: 'Invalid Date' };
  return { date: dateFormatter.format(date), time: timeFormatter.format(date) };
}

// Keep the API's wall time and offset until the browser locale is known.
export function initialUpdateTimeParts(changedAt: string) {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(changedAt);
  if (!match) return { date: changedAt, time: '' };
  const [, date, time, offset] = match;
  return { date, time: time + (offset ?? '') };
}

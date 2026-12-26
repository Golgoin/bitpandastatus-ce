// Use the runtime's default locale and time zone, as the table did with toLocale*.
const dateFormatter = new Intl.DateTimeFormat();
const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

export function formatUpdateTime(changedAt: string): string {
  const date = new Date(changedAt);
  // Intl.format throws for invalid dates, unlike Date.toLocale*.
  if (Number.isNaN(date.getTime())) return 'Invalid Date - Invalid Date';
  return `${dateFormatter.format(date)} - ${timeFormatter.format(date)}`;
}

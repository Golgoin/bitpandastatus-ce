const timestamp = new Intl.DateTimeFormat(undefined, {
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'shortOffset',
});

export function updateTimestamp(value: string) {
  // Treat zone-less API timestamps as UTC on both the server and client.
  const iso = value.trim().replace(' ', 'T');
  return Date.parse(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(iso) ? `${iso}Z` : iso);
}

export function formatUpdateTimestamp(changedAt: number) {
  return Number.isFinite(changedAt) ? timestamp.format(changedAt) : 'Unknown time';
}

export function formatUpdateAge(changedAt: number, now: number) {
  if (!Number.isFinite(changedAt)) return '—';
  const minutes = Math.floor((now - changedAt) / 60_000);
  if (minutes < 1) return '<1 min';
  if (minutes < 60) return minutes === 1 ? '1 min' : `${minutes} mins`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return hours === 1 ? '1 hr' : `${hours} hrs`;
  return `${Math.floor(hours / 24)} days`;
}

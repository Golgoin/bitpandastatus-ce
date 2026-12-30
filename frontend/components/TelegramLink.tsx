import { faTelegram } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

export default function TelegramLink({ placement }: { placement: 'updates' | 'asset' | 'footer' }) {
  const url = process.env.NEXT_PUBLIC_TELEGRAM_CHANNEL_URL?.trim();
  if (!url || !/^https:\/\/t\.me\/[a-z0-9_]+\/?$/i.test(url)) return null;

  const label = placement === 'asset' ? 'Follow all status updates on Telegram' : 'Get updates on Telegram';
  const styles = {
    footer: 'icon-action text-xl',
    updates: 'inline-flex min-h-10 min-w-10 -my-2 shrink-0 items-center justify-center gap-2 text-sm text-brand hover:underline focus-visible:-outline-offset-2',
    asset: 'flex min-h-11 items-center justify-center gap-2 border-t border-edge px-(--inset) py-2 text-sm text-brand hover:underline focus-visible:-outline-offset-2',
  };

  return (
    <a className={styles[placement]} href={url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>
      <FontAwesomeIcon icon={faTelegram} className="text-lg" aria-hidden="true" />
      {placement === 'updates' && <span className="hidden sm:inline">{label}</span>}
      {placement === 'asset' && label}
    </a>
  );
}

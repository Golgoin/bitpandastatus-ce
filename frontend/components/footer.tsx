import TelegramLink from './TelegramLink';
import { faGithub, faXTwitter } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Link from 'next/link';
import { getLegalInfo } from '../lib/legal';

export default function Footer() {
  const socialXUrl = process.env.NEXT_PUBLIC_SOCIAL_X_URL;
  const socialXHandle = process.env.NEXT_PUBLIC_SOCIAL_X_HANDLE;

  return (
    <footer className="px-2 pb-4">
      <nav aria-label="Footer" className="flex flex-wrap items-center justify-center text-sm text-brand">
        {getLegalInfo() && (
          <div className="flex items-center gap-3 px-2 underline-offset-4 sm:gap-5">
            <Link className="py-3 hover:underline" href="/legal-notice">Legal Notice</Link>
            <Link className="py-3 hover:underline" href="/privacy-policy">Privacy Policy</Link>
          </div>
        )}
        <div className="flex items-center">
          <TelegramLink placement="footer" />
          {socialXUrl && (
            <a className="icon-action text-lg" href={socialXUrl} target="_blank" rel="noopener noreferrer"
              aria-label={socialXHandle ? `${socialXHandle} on X` : 'X profile'}>
              <FontAwesomeIcon icon={faXTwitter} aria-hidden="true" />
            </a>
          )}
          <a className="icon-action text-xl" href="https://github.com/Golgoin/bitpandastatus-ce"
            target="_blank" rel="noopener noreferrer" aria-label="GitHub repository">
            <FontAwesomeIcon icon={faGithub} aria-hidden="true" />
          </a>
        </div>
      </nav>
    </footer>
  );
}

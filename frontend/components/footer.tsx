import Link from 'next/link';
import { getLegalInfo } from '../lib/legal';

import React from 'react';

const Footer: React.FC = () => {
    const socialXUrl = process.env.NEXT_PUBLIC_SOCIAL_X_URL;
    const socialXHandle = process.env.NEXT_PUBLIC_SOCIAL_X_HANDLE;

    return (
        <footer className="w-full space-y-1 px-3 pb-4 text-center text-sm text-ink sm:px-4">
            {socialXUrl && socialXHandle && (
                <p>
                    Created by{' '}
                    <a className="text-brand hover:underline" href={socialXUrl} target="_blank" rel="noopener noreferrer">{socialXHandle}</a>
                </p>
            )}
            <p>
                Want to contribute?{' '}
                <a
                    className="text-brand underline underline-offset-2"
                    href="https://github.com/Golgoin/bitpandastatus-ce"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Visit us on GitHub
                </a>
            </p>
            {getLegalInfo() && (
                <nav lang="de" aria-label="Rechtliches" className="flex justify-center gap-5 text-brand underline underline-offset-2">
                    <Link className="py-2" href="/impressum">Impressum</Link>
                    <Link className="py-2" href="/datenschutz">Datenschutz</Link>
                </nav>
            )}
        </footer>
    );
};

export default Footer;

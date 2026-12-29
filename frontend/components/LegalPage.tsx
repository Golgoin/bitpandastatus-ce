import Link from 'next/link';
import type { ReactNode } from 'react';
import Footer from './footer';

export default function LegalPage({ title, contactTitle, contact, children }: {
  title: string;
  contactTitle: string;
  contact: { name: string; address: string; email: string };
  children: ReactNode;
}) {
  return (
    <>
      <main lang="de" className="mx-auto max-w-3xl space-y-6 px-4 py-10 leading-7 text-count [overflow-wrap:anywhere] [&_p+p]:mt-3 [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink">
        <Link href="/">← Zur Statusübersicht</Link>
        <h1 className="text-3xl font-bold text-ink">{title}</h1>
        <section className="rounded-xl border border-edge bg-panel p-5">
          <h2>{contactTitle}</h2>
          <address className="not-italic">
            {contact.name}<br />{contact.address}<br />
            E-Mail: <a href={`mailto:${contact.email}`}>{contact.email}</a>
          </address>
        </section>
        {children}
      </main>
      <Footer />
    </>
  );
}

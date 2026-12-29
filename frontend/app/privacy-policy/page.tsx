import { notFound } from 'next/navigation';
import LegalPage from '../../components/LegalPage';
import { getLegalInfo } from '../../lib/legal';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Privacy Policy | Bitpanda Status – Community Edition',
  description: 'How this dashboard processes personal data, how long we keep it and how to exercise your rights.',
};

export default function PrivacyPolicy() {
  const info = getLegalInfo();
  if (!info) notFound();
  const donations = process.env.NEXT_PUBLIC_COFFEE_ENABLED === 'true';

  return (
    <LegalPage title="Privacy Policy" contactTitle="Data controller" contact={info}>
      <section>
        <h2>Hosting and technical logs</h2>
        <p>Our server processes your IP address and the requested URL to deliver the page. We rely on our legitimate interest in running a secure and reliable dashboard (Article 6(1)(f) GDPR).</p>
        <p>{info.hosting}</p>
        <p>{info.logs}</p>
      </section>
      <section>
        <h2>Dashboard data sources</h2>
        <p>Our server retrieves status and asset data from the community API and Bitpanda. These requests do not forward your IP address to those sources. You do not need to sign in or connect a Bitpanda account.</p>
      </section>
      <section>
        <h2>Search, filters and essential cookies</h2>
        <p>Search terms, filters and selected assets may appear in the URL, in your browser history and in links you share. Please keep personal information out of searches.</p>
        <p>If we cannot find an asset symbol, the essential <code>bp_asset_not_found</code> cookie stores it for up to 20 seconds so the dashboard can explain the error after redirecting you. We rely on our legitimate interest in providing clear error messages (Article 6(1)(f) GDPR).</p>
      </section>
      {info.analytics && (
        <section>
          <h2>Visitor statistics with Plausible</h2>
          <p>{info.analytics}</p>
        </section>
      )}
      <section>
        <h2>Email enquiries</h2>
        <p>We process your email address and message to respond to your enquiry (Article 6(1)(f) GDPR). Article 6(1)(b) GDPR may apply to contract-related requests.</p>
        {info.mailForwarding && (
          <>
            <p>Squarespace forwards messages sent to {info.email} via Mailgun to a Gmail inbox. This involves processing sender and recipient addresses, message contents, attachments and technical delivery data.</p>
            <p>The providers are Squarespace Ireland Limited, Mailgun Technologies, Inc. and Google Ireland Limited. Squarespace, Inc., Google LLC and other providers may also process data outside the European Economic Area (EEA), particularly in the United States.</p>
            <p>Depending on the recipient, providers cite the EU–US Data Privacy Framework for certified companies or standard contractual clauses as safeguards. See <a href="https://www.squarespace.com/privacy">Squarespace</a>, <a href="https://www.mailgun.com/legal/privacy-policy/">Mailgun</a> and <a href="https://policies.google.com/privacy/frameworks?hl=en">Google</a> for details.</p>
          </>
        )}
        <p>We delete messages when we no longer need them to handle your enquiry, unless we must retain them by law or need them to establish or defend legal claims.</p>
      </section>
      <section>
        <h2>External links{donations && ' and voluntary support'}</h2>
        <p>When you follow an external link, the destination site processes your connection data under its own privacy policy. This may involve processing outside the European Economic Area.</p>
        {donations && (
          <>
            <p>If you support us through Buy Me a Coffee or cryptocurrency, we may receive sender details, a message, the amount and transaction data. We use these details to identify the payment (Article 6(1)(f) GDPR) and meet applicable legal obligations (Article 6(1)(c) GDPR). We keep them only as long as needed for those purposes.</p>
            <p>Wallet addresses, amounts and timestamps may remain public on the blockchain permanently. We cannot delete those records. When you copy our wallet address, the site writes only that address to your clipboard and does not read its previous contents.</p>
          </>
        )}
      </section>
      <section>
        <h2>Your rights</h2>
        <p>You can email us at the address above to request access, correction, erasure, restriction of processing and, where applicable, data portability. You can withdraw consent at any time for future processing. You can also lodge a complaint with a supervisory authority such as the <a href="https://www.dsb.gv.at/">Austrian Data Protection Authority</a>.</p>
        <p className="font-semibold text-ink">You may object at any time to processing based on legitimate interests for reasons relating to your particular situation.</p>
        <p>We do not use automated decision-making that produces legal or similarly significant effects under Article 22 GDPR.</p>
      </section>
      <p className="text-sm text-muted">Last updated: December 2026</p>
    </LegalPage>
  );
}

import { notFound } from 'next/navigation';
import LegalPage from '../../components/LegalPage';
import { getLegalInfo } from '../../lib/legal';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Legal Notice | Bitpanda Status – Community Edition',
  description: 'Who operates this independent dashboard, how to get in touch and what the site covers.',
};

export default function LegalNotice() {
  const info = getLegalInfo();
  if (!info) notFound();

  return (
    <LegalPage title="Legal Notice" contactTitle="Media owner and operator" contact={info}>
      <section>
        <h2>Disclosure under Section 25 of the Austrian Media Act</h2>
        <p>Bitpanda Status – Community Edition is a privately operated information service. It reports on the availability of trading, deposits, withdrawals and other Bitpanda features.</p>
      </section>
      <section>
        <h2>Editorial responsibility</h2>
        <p>{info.name} is responsible for the content of this site. Contact details are listed above.</p>
      </section>
      <section>
        <h2>Independence and risk disclosure</h2>
        <p>This community project is independent of Bitpanda. All trademarks and product names belong to their respective owners.</p>
        <p>Automated updates may be delayed or incomplete. Check the latest information on Bitpanda before making a transaction. This dashboard does not provide investment advice or recommendations to buy or sell. You can lose your entire investment in crypto assets.</p>
      </section>
    </LegalPage>
  );
}

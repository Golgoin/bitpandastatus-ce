import { notFound } from 'next/navigation';
import LegalPage from '../../components/LegalPage';
import { getLegalInfo } from '../../lib/legal';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Impressum | Bitpanda Status – Community Edition',
  description: 'Medieninhaber, Kontakt und redaktionelle Ausrichtung der unabhängigen Statusübersicht.',
};

export default function Impressum() {
  const info = getLegalInfo();
  if (!info) notFound();

  return (
    <LegalPage title="Impressum" contactTitle="Medieninhaber und Betreiber" contact={info}>
      <section>
        <h2>Offenlegung gemäß § 25 Mediengesetz</h2>
        <p>Bitpanda Status – Community Edition ist ein privat betriebenes Informationsangebot. Es informiert über die Verfügbarkeit von Handel, Ein- und Auszahlungen und weiteren Funktionen bei Bitpanda.</p>
      </section>
      <section>
        <h2>Inhaltliche Verantwortung</h2>
        <p>Für die Inhalte verantwortlich: {info.name}, Kontaktdaten wie oben.</p>
      </section>
      <section>
        <h2>Unabhängigkeit und Risikohinweis</h2>
        <p>Dies ist ein unabhängiges Community-Projekt und kein Angebot von Bitpanda. Genannte Marken und Produktnamen gehören ihren jeweiligen Rechteinhabern.</p>
        <p>Die automatisiert aufbereiteten Daten können verzögert oder unvollständig sein. Prüfen Sie vor einer Transaktion die aktuellen Angaben bei Bitpanda. Die Übersicht ist weder eine Anlageberatung noch eine Aufforderung zum Kauf oder Verkauf. Bei Kryptowerten ist ein vollständiger Verlust des eingesetzten Kapitals möglich.</p>
      </section>
    </LegalPage>
  );
}

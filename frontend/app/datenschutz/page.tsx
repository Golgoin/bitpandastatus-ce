import { notFound } from 'next/navigation';
import LegalPage from '../../components/LegalPage';
import { getLegalInfo } from '../../lib/legal';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Datenschutz | Bitpanda Status – Community Edition',
  description: 'Informationen zur Verarbeitung personenbezogener Daten und zu Ihren Rechten.',
};

export default function Datenschutz() {
  const info = getLegalInfo();
  if (!info) notFound();

  return (
    <LegalPage title="Datenschutzerklärung" contactTitle="Verantwortlicher für diese Website" contact={info}>
      <section>
        <h2>Hosting und technische Protokolle</h2>
        <p>Beim Aufruf verarbeitet der Server Ihre IP-Adresse und die angeforderte URL, um die Seite auszuliefern. Unser berechtigtes Interesse ist der sichere und zuverlässige Betrieb der Statusübersicht (Art. 6 Abs. 1 lit. f DSGVO).</p>
        <p>{info.hosting}</p>
        <p>{info.logs}</p>
      </section>
      <section>
        <h2>Datenquellen der Statusübersicht</h2>
        <p>Unser Server ruft Status- und Assetdaten über die Community-API und bei Bitpanda ab. Bei diesen Abrufen übermittelt das Dashboard Ihre IP-Adresse nicht an die Datenquellen. Sie müssen sich für die Übersicht weder anmelden noch ein Bitpanda-Konto verbinden.</p>
      </section>
      <section>
        <h2>Suche, Filter und technische Cookies</h2>
        <p>Suchbegriffe, Filter und ausgewählte Assets können in der URL erscheinen. Sie können damit im Browserverlauf stehen und beim Teilen eines Links für andere sichtbar sein. Geben Sie keine persönlichen Daten in die Suche ein.</p>
        <p>Bei einem unbekannten Asset-Kürzel speichert das technisch notwendige Cookie <code>bp_asset_not_found</code> das Kürzel für höchstens 20 Sekunden. So kann die Übersicht nach der Weiterleitung den passenden Hinweis anzeigen. Rechtsgrundlage ist unser berechtigtes Interesse an einer verständlichen Fehlermeldung (Art. 6 Abs. 1 lit. f DSGVO).</p>
      </section>
      {info.analytics && (
        <section>
          <h2>Besucherstatistik mit Plausible</h2>
          <p>{info.analytics}</p>
        </section>
      )}
      <section>
        <h2>Kontakt per E-Mail</h2>
        <p>Wenn Sie uns schreiben, verarbeiten wir Ihre E-Mail-Adresse und den Inhalt Ihrer Nachricht zur Beantwortung Ihrer Anfrage (Art. 6 Abs. 1 lit. f DSGVO). Bei vertragsbezogenen Anfragen kann Art. 6 Abs. 1 lit. b DSGVO einschlägig sein.</p>
        {info.mailForwarding && (
          <>
            <p>Nachrichten an {info.email} werden über die bei Squarespace eingerichtete Weiterleitung mit Mailgun an ein Gmail-Postfach zugestellt. Dabei werden Absender- und Empfängeradressen, Inhalte, Anhänge und technische Zustelldaten verarbeitet.</p>
            <p>Beteiligt sind Squarespace Ireland Limited, Mailgun Technologies, Inc. und Google Ireland Limited. Auch Squarespace, Inc., Google LLC und weitere Dienstleister können Daten außerhalb des Europäischen Wirtschaftsraums (EWR), insbesondere in den USA, verarbeiten.</p>
            <p>Als Garantien nennen die Anbieter je nach Empfänger den EU-US-Datenschutzrahmen für zertifizierte Unternehmen oder Standardvertragsklauseln. Einzelheiten finden Sie bei <a href="https://www.squarespace.com/privacy">Squarespace</a>, <a href="https://www.mailgun.com/legal/privacy-policy/">Mailgun</a> und <a href="https://policies.google.com/privacy/frameworks?hl=de">Google</a>.</p>
          </>
        )}
        <p>Wir löschen Nachrichten, sobald sie für die Bearbeitung nicht mehr benötigt werden, sofern keine gesetzlichen Aufbewahrungspflichten oder Gründe wie die Geltendmachung oder Abwehr von Ansprüchen entgegenstehen.</p>
      </section>
      <section>
        <h2>Externe Links{process.env.NEXT_PUBLIC_COFFEE_ENABLED === 'true' && ' und freiwillige Unterstützung'}</h2>
        <p>Wenn Sie einem externen Link folgen, verarbeitet der jeweilige Anbieter Ihre Verbindungsdaten nach seinen eigenen Datenschutzbestimmungen. Dabei können Daten auch außerhalb des EWR verarbeitet werden.</p>
        {process.env.NEXT_PUBLIC_COFFEE_ENABLED === 'true' && (
          <>
            <p>Bei freiwilliger Unterstützung über Buy Me a Coffee oder per Kryptowährung können uns Angaben zum Absender, eine Nachricht, der Betrag und Transaktionsdaten bekannt werden. Wir verwenden diese Angaben zur Zuordnung der Zahlung (Art. 6 Abs. 1 lit. f DSGVO) und gegebenenfalls zur Erfüllung gesetzlicher Pflichten (Art. 6 Abs. 1 lit. c DSGVO). Wir bewahren sie nur so lange auf, wie dies dafür erforderlich ist.</p>
            <p>Wallet-Adressen, Beträge und Zeitpunkte können dauerhaft öffentlich auf der Blockchain stehen. Wir können diese Einträge nicht löschen. Wenn Sie die Wallet-Adresse kopieren, schreibt die Website nur diese Adresse in die Zwischenablage. Den bisherigen Inhalt liest sie nicht aus.</p>
          </>
        )}
      </section>
      <section>
        <h2>Ihre Rechte</h2>
        <p>Sie können über die oben genannte E-Mail-Adresse Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und, soweit anwendbar, Datenübertragbarkeit verlangen. Eine erteilte Einwilligung können Sie jederzeit mit Wirkung für die Zukunft widerrufen. Sie können sich bei einer Aufsichtsbehörde beschweren, etwa bei der <a href="https://www.dsb.gv.at/">österreichischen Datenschutzbehörde</a>.</p>
        <p className="font-semibold text-ink">Sie können einer Verarbeitung auf Grundlage berechtigter Interessen aus Gründen, die sich aus Ihrer besonderen Situation ergeben, jederzeit widersprechen.</p>
        <p>Eine automatisierte Entscheidungsfindung mit rechtlicher oder ähnlich erheblicher Wirkung im Sinne von Art. 22 DSGVO findet nicht statt.</p>
      </section>
      <p className="text-sm text-muted">Stand: Dezember 2026</p>
    </LegalPage>
  );
}

// Read at request time. These values are public in the rendered notices.
export function getLegalInfo() {
  const name = process.env.LEGAL_NAME?.trim();
  const address = process.env.LEGAL_ADDRESS?.trim();
  const email = process.env.LEGAL_EMAIL?.trim();
  const mailForwarding = process.env.LEGAL_MAIL_FORWARDING === 'squarespace-mailgun-gmail';
  const hosting = process.env.LEGAL_HOSTING?.trim();
  const logs = process.env.LEGAL_LOGS?.trim();
  const hasAnalytics = process.env.NEXT_PUBLIC_PLAUSIBLE_ENABLED === 'true' &&
    Boolean(process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN);
  const analytics = hasAnalytics ? process.env.LEGAL_ANALYTICS?.trim() : null;

  if (!name || !address || !email || !hosting || !logs || (hasAnalytics && !analytics)) {
    return null;
  }
  return { name, address, email, mailForwarding, hosting, logs, analytics };
}

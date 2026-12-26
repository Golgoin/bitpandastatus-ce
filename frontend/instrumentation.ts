// Run outside the request context, once per long-lived Next.js server process.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production' &&
      process.env.STATUS_API_BACKGROUND_REFRESH === 'true') {
    const { startAssetRefresh } = await import('./lib/api');
    startAssetRefresh();
  }
}

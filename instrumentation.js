// Next.js instrumentation hook — runs once on server startup
// Used to schedule the automatic job scraping cron

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  try {
    const cron = await import('node-cron');

    // Every 6 hours: 0 */6 * * *
    cron.default.schedule('0 */6 * * *', async () => {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const secret = process.env.CRON_SECRET || '';

      console.log('[CRON] Starting automatic job scraping...');

      try {
        const res = await fetch(`${appUrl}/api/jobs/scrape`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${secret}`,
          },
          body: JSON.stringify({ sources: ['indeed', 'stepstone', 'linkedin'] }),
        });

        const data = await res.json();
        console.log(`[CRON] Scraping done — scraped: ${data.scraped}, new: ${data.inserted}`);
      } catch (err) {
        console.error('[CRON] Scraping failed:', err.message);
      }
    });

    console.log('[CRON] Job scraping scheduled every 6 hours');
  } catch (err) {
    console.error('[CRON] Failed to schedule cron:', err.message);
  }
}

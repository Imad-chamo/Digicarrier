#!/usr/bin/env node
/**
 * Standalone scraping script — can be run directly:
 *   node scripts/scrape.js
 * Or scheduled via system cron:
 *   0 * /6 * * * cd /path/to/project && node scripts/scrape.js >> logs/cron.log 2>&1
 */

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const SECRET  = process.env.CRON_SECRET || '';

async function run() {
  console.log(`[${new Date().toISOString()}] Starting scrape via API...`);

  try {
    const res = await fetch(`${APP_URL}/api/jobs/scrape`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SECRET}`,
      },
      body: JSON.stringify({ sources: ['indeed', 'stepstone', 'linkedin'] }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HTTP ${res.status}: ${text}`);
    }

    const data = await res.json();
    console.log(`[OK] Scraped: ${data.scraped}, New: ${data.inserted}`);
  } catch (err) {
    console.error(`[ERROR] ${err.message}`);
    process.exit(1);
  }
}

run();

import { NextResponse } from 'next/server';
import { insertJobs } from '@/lib/db';
import { scrapeIndeed, scrapeStepStone, scrapeLinkedIn } from '@/lib/scraper';

function isAuthorized(request) {
  const auth = request.headers.get('authorization') || '';
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return auth === `Bearer ${secret}`;
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const sources = body.sources || ['indeed', 'stepstone', 'linkedin'];

  const allJobs = [];

  if (sources.includes('indeed')) {
    try {
      allJobs.push(...(await scrapeIndeed()));
    } catch (err) {
      console.error('[Scrape] Indeed failed:', err.message);
    }
  }

  if (sources.includes('stepstone')) {
    try {
      allJobs.push(...(await scrapeStepStone()));
    } catch (err) {
      console.error('[Scrape] StepStone failed:', err.message);
    }
  }

  if (sources.includes('linkedin')) {
    try {
      allJobs.push(...(await scrapeLinkedIn()));
    } catch (err) {
      console.error('[Scrape] LinkedIn failed:', err.message);
    }
  }

  const inserted = insertJobs(allJobs);

  return NextResponse.json({
    success: true,
    scraped: allJobs.length,
    inserted,
    timestamp: new Date().toISOString(),
  });
}

export async function GET() {
  return NextResponse.json({
    message: 'POST to trigger scraping',
    usage: 'POST /api/jobs/scrape with body: { sources: ["indeed","stepstone","linkedin"] }',
  });
}

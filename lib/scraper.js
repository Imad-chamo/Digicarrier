import { parseStringPromise } from 'xml2js';
import path from 'path';
import fs from 'fs';

const LOG_DIR = path.join(process.cwd(), 'logs');
if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  process.stdout.write(line);
  fs.appendFileSync(path.join(LOG_DIR, 'scraper.log'), line);
}

const KEYWORDS = ['Entwickler', 'Developer', 'IT', 'Software', 'Informatik'];
const CITIES = ['Karlsruhe', 'Freiburg', 'Stuttgart', 'Mannheim', 'Kehl', 'Offenburg'];
const MAX_PER_SOURCE = parseInt(process.env.MAX_JOBS_PER_SOURCE || '20', 10);

// Random delay to avoid detection (ms)
function randomDelay(min = 1500, max = 4000) {
  const ms = Math.floor(Math.random() * (max - min) + min);
  return new Promise((r) => setTimeout(r, ms));
}

// ─────────────────────────────────────────────
// MODULE 1 — Indeed.de (RSS feed, no Puppeteer)
// ─────────────────────────────────────────────
export async function scrapeIndeed() {
  const results = [];
  log('[Indeed] Starting RSS scrape...');

  for (const keyword of KEYWORDS.slice(0, 3)) {
    for (const city of CITIES.slice(0, 3)) {
      try {
        await randomDelay(800, 2000);
        const query = encodeURIComponent(keyword);
        const location = encodeURIComponent(city);
        const url = `https://de.indeed.com/rss?q=${query}&l=${location}&radius=30&sort=date`;

        const res = await fetch(url, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'application/rss+xml, application/xml, text/xml, */*',
          },
          signal: AbortSignal.timeout(15000),
        });

        if (!res.ok) {
          log(`[Indeed] HTTP ${res.status} for ${keyword} in ${city}`);
          continue;
        }

        const xml = await res.text();
        const parsed = await parseStringPromise(xml, { explicitArray: false });
        const items = parsed?.rss?.channel?.item;
        if (!items) continue;

        const itemList = Array.isArray(items) ? items : [items];
        for (const item of itemList.slice(0, 5)) {
          results.push({
            title: item.title?.replace(/<[^>]+>/g, '').trim() || 'N/A',
            company: item['indeed:company'] || item.author || 'N/A',
            location: item['indeed:city']
              ? `${item['indeed:city']}, ${item['indeed:state'] || 'DE'}`
              : city,
            salary: item['indeed:salary'] || null,
            url: item.link || item.guid?._ || item.guid || '',
            description: item.description?.replace(/<[^>]+>/g, '').slice(0, 500) || '',
            date_posted: item.pubDate || null,
            source: 'indeed',
          });

          if (results.length >= MAX_PER_SOURCE) break;
        }
        if (results.length >= MAX_PER_SOURCE) break;
      } catch (err) {
        log(`[Indeed] Error for ${keyword}/${city}: ${err.message}`);
      }
    }
    if (results.length >= MAX_PER_SOURCE) break;
  }

  log(`[Indeed] Scraped ${results.length} jobs`);
  return results;
}

// ─────────────────────────────────────────────
// MODULE 1 — StepStone.de (Puppeteer)
// ─────────────────────────────────────────────
export async function scrapeStepStone() {
  let browser;
  const results = [];
  log('[StepStone] Starting Puppeteer scrape...');

  try {
    const puppeteer = await import('puppeteer');
    browser = await puppeteer.default.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--disable-infobars',
        '--window-size=1366,768',
      ],
    });

    const page = await browser.newPage();

    // Anti-detection: spoof navigator properties
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
      Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
      Object.defineProperty(navigator, 'languages', { get: () => ['de-DE', 'de', 'en-US'] });
    });

    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
    );
    await page.setViewport({ width: 1366, height: 768 });

    for (const keyword of ['IT Entwickler', 'Software Developer'].slice(0, 2)) {
      if (results.length >= MAX_PER_SOURCE) break;

      try {
        const searchUrl = `https://www.stepstone.de/jobs/${encodeURIComponent(keyword)}/in-Baden-Württemberg.html?radius=80&sort=2`;
        await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 30000 });
        await randomDelay(2000, 4000);

        // Accept cookies if dialog appears
        try {
          const cookieBtn = await page.$('[data-testid="ccmgt_explicit_accept_btn"]');
          if (cookieBtn) {
            await cookieBtn.click();
            await randomDelay(1000, 2000);
          }
        } catch (_) {}

        // Extract job cards
        const jobs = await page.evaluate(() => {
          const cards = document.querySelectorAll(
            'article[data-at="job-item"], [data-testid="job-item"], .res-1r53tja'
          );
          return Array.from(cards).slice(0, 20).map((card) => ({
            title:
              card.querySelector('[data-at="job-title"], h2, .res-bdzpmm')?.textContent?.trim() ||
              '',
            company:
              card.querySelector('[data-at="job-company-name"], .res-mfn4pb')?.textContent?.trim() ||
              '',
            location:
              card.querySelector('[data-at="job-location"], .res-1bllji4')?.textContent?.trim() ||
              '',
            salary:
              card.querySelector('[data-at="salary-info"]')?.textContent?.trim() || null,
            url: card.querySelector('a')?.href || '',
          }));
        });

        for (const job of jobs) {
          if (!job.title || !job.url) continue;
          results.push({
            ...job,
            description: '',
            date_posted: null,
            source: 'stepstone',
          });
          if (results.length >= MAX_PER_SOURCE) break;
        }

        await randomDelay(3000, 6000);
      } catch (err) {
        log(`[StepStone] Error for "${keyword}": ${err.message}`);
      }
    }
  } catch (err) {
    log(`[StepStone] Fatal error: ${err.message}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  log(`[StepStone] Scraped ${results.length} jobs`);
  return results;
}

// ─────────────────────────────────────────────
// MODULE 1 — LinkedIn (public feed, limited)
// ─────────────────────────────────────────────
export async function scrapeLinkedIn() {
  const results = [];
  log('[LinkedIn] Starting public feed scrape...');

  // LinkedIn public job feeds (no auth required, limited)
  const searches = [
    { keywords: 'software developer', location: 'Karlsruhe, Germany' },
    { keywords: 'IT Entwickler', location: 'Freiburg, Germany' },
  ];

  for (const search of searches) {
    try {
      await randomDelay(2000, 4000);
      const url = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(search.keywords)}&location=${encodeURIComponent(search.location)}&f_WT=1%2C2&sortBy=DD`;

      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        log(`[LinkedIn] HTTP ${res.status} – platform requires login for full results`);
        continue;
      }

      const html = await res.text();

      // Extract job data from the HTML (LinkedIn embeds JSON-LD)
      const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
      if (jsonLdMatch) {
        for (const block of jsonLdMatch) {
          try {
            const json = JSON.parse(block.replace(/<script[^>]*>|<\/script>/g, ''));
            if (json['@type'] === 'JobPosting') {
              results.push({
                title: json.title || '',
                company: json.hiringOrganization?.name || '',
                location: json.jobLocation?.address?.addressLocality || search.location,
                salary: json.baseSalary
                  ? `${json.baseSalary.value?.minValue}–${json.baseSalary.value?.maxValue} ${json.baseSalary.currency}`
                  : null,
                url: json.url || url,
                description: json.description?.slice(0, 500) || '',
                date_posted: json.datePosted || null,
                source: 'linkedin',
              });
            }
          } catch (_) {}
        }
      }

      if (results.length >= MAX_PER_SOURCE) break;
    } catch (err) {
      log(`[LinkedIn] Error: ${err.message}`);
    }
  }

  log(`[LinkedIn] Scraped ${results.length} jobs (limited without auth)`);
  return results;
}

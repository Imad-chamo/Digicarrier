import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import { logApplication, updateJobStatus } from '@/lib/db';

const LOG_DIR = path.join(process.cwd(), 'logs');
if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  process.stdout.write(line);
  fs.appendFileSync(path.join(LOG_DIR, 'apply.log'), line);
}

function loadCandidate() {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'config', 'candidate.json'), 'utf-8'));
}

function randomDelay(min = 800, max = 2500) {
  return new Promise((r) => setTimeout(r, Math.floor(Math.random() * (max - min) + min)));
}

function detectPlatform(url) {
  if (/indeed\.com/i.test(url))     return 'indeed';
  if (/stepstone\.de/i.test(url))   return 'stepstone';
  if (/linkedin\.com/i.test(url))   return 'linkedin';
  if (/greenhouse\.io/i.test(url))  return 'greenhouse';
  if (/workday\.com/i.test(url))    return 'workday';
  if (/lever\.co/i.test(url))       return 'lever';
  return 'generic';
}

/**
 * Résout le bon CV : fr.indeed.com → CV France, sinon → CV Allemagne
 */
function resolveCvPath(candidate, jobUrl) {
  const cvConfig = candidate.cvPath;
  const isFrench = /fr\.indeed|apec\.fr|\.fr\//i.test(jobUrl);
  const key = isFrench ? 'fr' : 'de';

  if (cvConfig && typeof cvConfig === 'object') {
    const rel = cvConfig[key] || cvConfig.de || cvConfig.fr;
    return rel ? path.join(process.cwd(), rel) : null;
  }
  if (typeof cvConfig === 'string') {
    return path.join(process.cwd(), cvConfig);
  }
  return null;
}

async function fillField(page, selectors, value) {
  if (!value) return;
  for (const selector of selectors.split(', ')) {
    try {
      const el = await page.$(selector.trim());
      if (el) {
        await el.fill(value);
        await randomDelay(300, 700);
        return;
      }
    } catch (_) {}
  }
}

async function uploadCV(page, cvPath) {
  if (!cvPath || !fs.existsSync(cvPath)) {
    console.warn('[Apply] CV not found:', cvPath);
    return;
  }
  try {
    const fileInput = await page.$('input[type="file"]');
    if (fileInput) {
      await fileInput.setInputFiles(cvPath);
      await randomDelay(1500, 3000);
    }
  } catch (_) {}
}

async function fillCommonFields(page, candidate, cvPath, jobUrl) {
  const isFrench = /fr\.indeed|apec\.fr|\.fr\//i.test(jobUrl);
  const letterLang = isFrench ? 'fr' : 'de';

  await fillField(page, 'input[name*="first"], #first_name, [autocomplete="given-name"]', candidate.firstName);
  await fillField(page, 'input[name*="last"], #last_name, [autocomplete="family-name"]', candidate.lastName);
  await fillField(page, 'input[type="email"], #email, [autocomplete="email"]', candidate.email);
  await fillField(page, 'input[type="tel"], #phone, [autocomplete="tel"]', candidate.phone || '');
  await fillField(page, 'input[name*="city"], [autocomplete="address-level2"]', candidate.city);
  await fillField(page, 'input[name*="linkedin"]', candidate.linkedinUrl || '');
  await fillField(page,
    'textarea[name*="cover"], textarea[name*="letter"], textarea[id*="cover"]',
    candidate.coverLetter?.[letterLang] || candidate.coverLetter?.de || ''
  );
  await uploadCV(page, cvPath);
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { jobUrl, jobId } = body;

  if (!jobUrl) {
    return NextResponse.json({ error: 'jobUrl is required' }, { status: 400 });
  }

  const candidate = loadCandidate();
  if (!candidate.email) {
    return NextResponse.json(
      { error: 'Fill in config/candidate.json first' },
      { status: 400 }
    );
  }

  const cvPath   = resolveCvPath(candidate, jobUrl);
  const platform = detectPlatform(jobUrl);
  log(`[Apply] ${platform} — ${jobUrl}`);

  let browser;
  try {
    const { chromium } = await import('playwright');
    browser = await chromium.launch({
      headless: false, // visible so the user can review before submitting
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      locale: 'de-DE',
      timezoneId: 'Europe/Berlin',
    });

    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
    });

    const page = await context.newPage();
    await page.goto(jobUrl, { waitUntil: 'networkidle', timeout: 30000 });
    await randomDelay(2000, 4000);

    // Click the apply button (common patterns across platforms)
    const applySelectors = [
      '[data-testid*="apply"]',
      '[id*="apply-btn"]',
      '.ia-IndeedApplyButton',
      '[data-at="apply-button"]',
      'button:has-text("Apply")',
      'button:has-text("Bewerben")',
      'button:has-text("Postuler")',
      'a:has-text("Apply")',
      'a:has-text("Bewerben")',
    ];

    let clicked = false;
    for (const sel of applySelectors) {
      try {
        const btn = await page.$(sel);
        if (btn) {
          await btn.click();
          await randomDelay(2000, 4000);
          clicked = true;
          break;
        }
      } catch (_) {}
    }

    // If a new page/popup opened, switch to it
    const allPages = context.pages();
    const targetPage = allPages[allPages.length - 1];
    await targetPage.waitForLoadState('networkidle').catch(() => {});
    await randomDelay(1000, 2000);

    await fillCommonFields(targetPage, candidate, cvPath, jobUrl);

    const result = {
      status: 'manual_required',
      reason: 'Formulaire pré-rempli. Vérifiez et soumettez manuellement dans le navigateur.',
      platform,
      clickedApplyButton: clicked,
    };

    logApplication({
      job_id: jobId || null,
      method: 'auto',
      status: result.status,
      applied_at: new Date().toISOString(),
      response: JSON.stringify(result),
    });

    if (jobId) updateJobStatus(jobId, 'applied');

    // Auto-close browser after 10 minutes
    setTimeout(() => browser?.close().catch(() => {}), 10 * 60 * 1000);

    log(`[Apply] Done: ${result.status}`);
    return NextResponse.json(result);
  } catch (err) {
    log(`[Apply] Error: ${err.message}`);
    if (browser) await browser.close().catch(() => {});

    return NextResponse.json(
      {
        status: 'error',
        reason: err.message,
        platform,
        suggestion: `Postulez manuellement : ${jobUrl}`,
      },
      { status: 500 }
    );
  }
}

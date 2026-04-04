/**
 * Lightweight JSON file-based "database" — no native modules required.
 * Data is stored in data/jobs.json, data/applications.json, data/email_logs.json
 */
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readCollection(name) {
  ensureDir();
  const file = path.join(DATA_DIR, `${name}.json`);
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (_) {}
  return [];
}

function writeCollection(name, data) {
  ensureDir();
  fs.writeFileSync(path.join(DATA_DIR, `${name}.json`), JSON.stringify(data, null, 2));
}

// ── Jobs ────────────────────────────────────────

export function getJobs() {
  return readCollection('jobs');
}

export function saveJobs(jobs) {
  writeCollection('jobs', jobs);
}

/**
 * Insert jobs, skipping duplicates by URL.
 * Returns number of newly inserted jobs.
 */
export function insertJobs(newJobs) {
  const jobs = getJobs();
  const existingUrls = new Set(jobs.map((j) => j.url));
  let inserted = 0;

  for (const job of newJobs) {
    if (!job.url || existingUrls.has(job.url)) continue;
    jobs.push({
      id: generateId(),
      title: job.title || 'N/A',
      company: job.company || null,
      location: job.location || null,
      salary: job.salary || null,
      url: job.url,
      source: job.source,
      description: job.description || null,
      date_posted: job.date_posted || null,
      date_scraped: new Date().toISOString(),
      status: 'new',
      applied_at: null,
      notes: null,
    });
    existingUrls.add(job.url);
    inserted++;
  }

  saveJobs(jobs);
  return inserted;
}

export function updateJobStatus(id, status, notes) {
  const jobs = getJobs();
  const idx = jobs.findIndex((j) => j.id === id);
  if (idx === -1) return false;
  jobs[idx].status = status;
  if (notes !== undefined) jobs[idx].notes = notes;
  if (status === 'applied') jobs[idx].applied_at = new Date().toISOString();
  saveJobs(jobs);
  return true;
}

export function queryJobs({ status, source, city, page = 1, limit = 20 }) {
  let jobs = getJobs();

  if (status && status !== 'all') jobs = jobs.filter((j) => j.status === status);
  if (source && source !== 'all') jobs = jobs.filter((j) => j.source === source);
  if (city) jobs = jobs.filter((j) => j.location?.toLowerCase().includes(city.toLowerCase()));

  // Sort newest first
  jobs.sort((a, b) => new Date(b.date_scraped) - new Date(a.date_scraped));

  const total = jobs.length;
  const offset = (page - 1) * limit;
  const paged = jobs.slice(offset, offset + limit);

  return { jobs: paged, total };
}

export function getStats() {
  const jobs = getJobs();
  const now = new Date();
  const oneDayAgo  = new Date(now - 86400000).toISOString();
  const sevenDaysAgo = new Date(now - 7 * 86400000).toISOString();

  return {
    total:      jobs.length,
    new_count:  jobs.filter((j) => j.status === 'new').length,
    applied:    jobs.filter((j) => j.status === 'applied').length,
    interview:  jobs.filter((j) => j.status === 'interview').length,
    rejected:   jobs.filter((j) => j.status === 'rejected').length,
    today:      jobs.filter((j) => j.date_scraped >= oneDayAgo).length,
    this_week:  jobs.filter((j) => j.date_scraped >= sevenDaysAgo).length,
  };
}

// ── Applications ────────────────────────────────

export function logApplication(entry) {
  const apps = readCollection('applications');
  apps.push({ ...entry, id: generateId() });
  writeCollection('applications', apps);
}

// ── Email Logs ──────────────────────────────────

export function logEmail(entry) {
  const logs = readCollection('email_logs');
  logs.push({ ...entry, id: generateId() });
  writeCollection('email_logs', logs);
}

export function getEmailLogs() {
  return readCollection('email_logs');
}

// ── Utils ────────────────────────────────────────

export function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

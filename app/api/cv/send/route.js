import { NextResponse } from 'next/server';
import { sendCVEmail } from '@/lib/mailer';
import { logEmail, getEmailLogs } from '@/lib/db';
import fs from 'fs';
import path from 'path';

function loadCandidate() {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'config', 'candidate.json'), 'utf-8'));
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { to, company, position, language = 'en' } = body;

  if (!to) return NextResponse.json({ error: 'recipient email (to) required' }, { status: 400 });

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
  }

  if (!['fr', 'en', 'de'].includes(language)) {
    return NextResponse.json({ error: 'language must be fr, en or de' }, { status: 400 });
  }

  const candidate = loadCandidate();
  if (!candidate.email) {
    return NextResponse.json({ error: 'Fill in config/candidate.json first' }, { status: 400 });
  }

  const baseLog = { recipient: to, company, position, language, sent_at: new Date().toISOString() };

  try {
    const result = await sendCVEmail({ to, company, position, language, candidate });
    logEmail({ ...baseLog, status: 'sent', error: null });
    return NextResponse.json({ success: true, messageId: result.messageId });
  } catch (err) {
    logEmail({ ...baseLog, status: 'error', error: err.message });
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ logs: getEmailLogs() });
}

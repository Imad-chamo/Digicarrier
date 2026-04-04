import { NextResponse } from 'next/server';
import { queryJobs, getStats, updateJobStatus } from '@/lib/db';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status') || 'all';
  const source = searchParams.get('source') || 'all';
  const city   = searchParams.get('city')   || '';
  const page   = parseInt(searchParams.get('page')  || '1',  10);
  const limit  = parseInt(searchParams.get('limit') || '20', 10);

  const { jobs, total } = queryJobs({ status, source, city, page, limit });
  const stats = getStats();

  return NextResponse.json({ jobs, total, page, limit, stats });
}

export async function PATCH(request) {
  const body = await request.json().catch(() => ({}));
  const { id, status, notes } = body;

  if (!id || !status) {
    return NextResponse.json({ error: 'id and status required' }, { status: 400 });
  }

  const validStatuses = ['new', 'applied', 'interview', 'rejected', 'ignored'];
  if (!validStatuses.includes(status)) {
    return NextResponse.json(
      { error: `status must be one of: ${validStatuses.join(', ')}` },
      { status: 400 }
    );
  }

  const updated = updateJobStatus(id, status, notes);
  if (!updated) return NextResponse.json({ error: 'Job not found' }, { status: 404 });

  return NextResponse.json({ success: true });
}

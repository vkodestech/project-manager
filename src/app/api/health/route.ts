import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { errorCodeOf, errorNameOf, logEvent } from '@/server/logger';
import { NO_STORE } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { status: 'ok', database: 'ok', timestamp: new Date().toISOString() },
      { headers: { 'Cache-Control': NO_STORE } },
    );
  } catch (error) {
    logEvent('error', 'health.database_failed', {
      errorName: errorNameOf(error),
      errorCode: errorCodeOf(error),
    });
    return NextResponse.json(
      { status: 'error', database: 'error', timestamp: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': NO_STORE } },
    );
  }
}

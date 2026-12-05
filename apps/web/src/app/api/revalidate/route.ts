import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const secret = request.headers.get('x-revalidate-secret');
  if (!secret || secret !== process.env.INTERNAL_REVALIDATE_SECRET) {
    return NextResponse.json({ code: 'forbidden' }, { status: 403 });
  }
  const body = (await request.json()) as { tags?: string[] };
  for (const tag of body.tags ?? []) revalidateTag(tag, 'max');
  return NextResponse.json({ ok: true });
}

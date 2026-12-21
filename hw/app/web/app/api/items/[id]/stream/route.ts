import db from '@/lib/db';
import { readSession, canAccess, visibleUnit, SESSION_COOKIE } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Item = { status: string; reply_partial: string; ttft_ms: number | null; category: string | null; intent: string | null; conf_pct: number | null; reply_len: number | null; last_error: string | null };
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) return new Response('not found', { status: 404 });
  const raw = (request.headers.get('cookie') || '').split(';').map(v => v.trim()).find(v => v.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  let user = null;
  try { user = readSession(raw ? decodeURIComponent(raw) : undefined); } catch { /* invalid cookie */ }
  if (!user) return new Response('unauthorized', { status: 401 });
  if (!canAccess(user, 'results')) return new Response('forbidden', { status: 403 });
  const unit = visibleUnit(user);
  if (unit) {
    const own = (await db.query<{ unit: string }>('SELECT unit FROM items WHERE id=$1', [Number(id)])).rows[0];
    if (own && own.unit !== unit) return new Response('forbidden', { status: 403 });
  }
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: string, data: unknown) => controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      let priorDraft: string | null = null;
      try {
        while (!request.signal.aborted) {
          const item = (await db.query<Item>('SELECT status,reply_partial,ttft_ms,category,intent,conf_pct,reply_len,last_error FROM items WHERE id=$1', [Number(id)])).rows[0];
          if (!item) { send('final', { status: 'NOT_FOUND' }); break; }
          if (item.reply_partial !== priorDraft) {
            priorDraft = item.reply_partial;
            send('draft', { reply_partial: item.reply_partial, ttft_ms: item.ttft_ms });
          }
          if (!['QUEUED', 'PROCESSING'].includes(item.status)) {
            send('final', { status: item.status, category: item.category, intent: item.intent, conf_pct: item.conf_pct, reply_len: item.reply_len, error: item.last_error, ttft_ms: item.ttft_ms });
            break;
          }
          await sleep(100);
        }
      } catch { /* connection closed or database ended */ }
      finally { try { controller.close(); } catch { /* already cancelled */ } }
    },
    cancel() { /* request.signal also ends the poll loop */ },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' } });
}

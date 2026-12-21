import defaultDb, { LOCK_CLAIM, type Db, type Queryable } from '@/lib/db';
import { classifyAnswer, type Answer } from '@/lib/rules';
import { selectNext } from '@/lib/selection';

export type Claimed = { id: number; seq: number; attempts: number; textRaw: string; textLen: number; filename: string };
type Candidate = { id: number; urgent: boolean; created_at: Date; next_try_at: Date | null };
type TokenLogprob = { token: string; logprob: number };
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
let started = false;

/** Claim under G4's advisory lock; the lock and conditional row update prevent duplicate work. */
export async function claimOne(db: Db = defaultDb): Promise<Claimed | null> {
  return db.tx(async q => {
    await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_CLAIM]);
    const state = (await q.query<{ paused: boolean; urgent_streak: number; next_seq: number; now: Date }>(
      'SELECT paused,urgent_streak,next_seq,now() AS now FROM dispatcher_state WHERE id=1 FOR UPDATE')).rows[0];
    if (!state || state.paused) return null;
    const rows = (await q.query<Candidate>("SELECT id,urgent,created_at,next_try_at FROM items WHERE status='QUEUED'")).rows;
    const decision = selectNext(rows.map(r => ({ id: r.id, urgent: r.urgent, createdAt: r.created_at.toISOString(), nextTryAt: r.next_try_at?.toISOString() ?? null })), state.urgent_streak, state.now.toISOString());
    if (!decision.item) return null;
    const picked = (await q.query<{ id: number; seq: number | null; attempts: number; text_raw: string; text_len: number }>(
      "SELECT id,seq,attempts,text_raw,text_len FROM items WHERE id=$1 AND status='QUEUED' FOR UPDATE SKIP LOCKED", [decision.item.id])).rows[0];
    if (!picked) return null;
    const seq = picked.seq ?? state.next_seq;
    await q.query("UPDATE items SET status='PROCESSING',attempts=attempts+1,seq=$2 WHERE id=$1", [picked.id, seq]);
    await q.query('UPDATE dispatcher_state SET urgent_streak=$1,next_seq=$2 WHERE id=1', [decision.urgentStreak, picked.seq === null ? state.next_seq + 1 : state.next_seq]);
    return { id: picked.id, seq, attempts: picked.attempts + 1, textRaw: picked.text_raw, textLen: picked.text_len, filename: picked.text_raw };
  });
}

/** §6.4: for a comma-separated failover header, every address before the last failed. */
export async function recordUpstreams(db: Queryable, header: string | null, ok: boolean): Promise<void> {
  if (!header) return;
  const addresses = header.split(',').map(s => s.trim()).filter(Boolean);
  for (const [i, address] of addresses.entries()) {
    const answered = ok && i === addresses.length - 1;
    await db.query(`INSERT INTO upstream_stats(upstream,count_ok,last_ok_at,last_fail_at,last_failed)
      VALUES($1,$2,CASE WHEN $3 THEN now() END,CASE WHEN $3 THEN NULL ELSE now() END,NOT $3)
      ON CONFLICT (upstream) DO UPDATE SET count_ok=upstream_stats.count_ok+excluded.count_ok,
      last_ok_at=COALESCE(excluded.last_ok_at,upstream_stats.last_ok_at),last_fail_at=COALESCE(excluded.last_fail_at,upstream_stats.last_fail_at),last_failed=excluded.last_failed`,
    [address, answered ? 1 : 0, answered]);
  }
}

export async function completeItem(db: Queryable, id: number, answer: Answer, raw: unknown, upstream: string | null, requestId: string | null, ttftMs: number | null = null): Promise<void> {
  const status = classifyAnswer(answer);
  await db.query(`UPDATE items SET status=$2,original_status=$2,category=$3,intent=$4,conf_pct=$5,reply_len=$6,
    raw=$7::jsonb,upstream=$8,request_id=$9,ttft_ms=$10,last_error=NULL,next_try_at=NULL,finished_at=now()
    WHERE id=$1 AND status='PROCESSING'`, [id, status, answer.category, answer.intent, answer.conf_pct, answer.reply_len, JSON.stringify(raw), upstream, requestId, ttftMs]);
}

/** JSON completed but malformed is terminal per §6.3; transport/HTTP failures use G5 retries. */
export async function errorItem(db: Queryable, id: number, message: string, raw: unknown, upstream: string | null, requestId: string | null, ttftMs: number | null): Promise<void> {
  await db.query(`UPDATE items SET status='ERROR',original_status='ERROR',raw=$2::jsonb,upstream=COALESCE($3,upstream),request_id=COALESCE($4,request_id),ttft_ms=$5,last_error=$6,finished_at=now(),next_try_at=NULL WHERE id=$1 AND status='PROCESSING'`, [id, JSON.stringify(raw), upstream, requestId, ttftMs, message.slice(0, 500)]);
}

export async function failItem(db: Queryable, id: number, message: string, upstream: string | null = null, requestId: string | null = null): Promise<void> {
  await db.query(`UPDATE items SET reply_partial='',upstream=COALESCE($2,upstream),request_id=COALESCE($3,request_id),
    status=CASE WHEN attempts>=3 THEN 'ERROR' ELSE 'QUEUED' END,
    original_status=CASE WHEN attempts>=3 THEN 'ERROR' ELSE original_status END,
    next_try_at=CASE WHEN attempts>=3 THEN NULL ELSE now()+interval '1 second' END,
    last_error=$4,finished_at=CASE WHEN attempts>=3 THEN now() ELSE NULL END WHERE id=$1 AND status='PROCESSING'`, [id, upstream, requestId, message.slice(0, 500)]);
}

function parseAnswer(text: string, logs: TokenLogprob[], textLen: number, completionTokens: number): { answer: Answer; raw: { text: string; logprobs: TokenLogprob[]; completion_tokens: number } } {
  const payload = JSON.parse(text) as Record<string, unknown>;
  if (typeof payload.category !== 'string' || typeof payload.intent !== 'string' || typeof payload.reply !== 'string') throw new Error('bad_json');
  const category = payload.category.trim().toUpperCase();
  const match = /"category"\s*:\s*"([^"]*)"/.exec(text);
  if (!match) throw new Error('bad_json');
  const start = match.index + match[0].lastIndexOf(match[1]);
  const end = start + match[1].length;
  const logText = logs.map(entry => entry.token).join('');
  let categoryLogs: TokenLogprob[];
  if (logText === match[1]) categoryLogs = logs; // mock emits only category logprobs (§5.3)
  else {
    let offset = 0;
    categoryLogs = logs.filter(entry => {
      const tokenStart = offset; offset += entry.token.length;
      return tokenStart < end && offset > start;
    });
  }
  if (!categoryLogs.length || categoryLogs.some(x => !Number.isFinite(x.logprob))) throw new Error('bad_logprobs');
  const conf = Math.exp(categoryLogs.reduce((sum, x) => sum + x.logprob, 0));
  const answer: Answer = { category, intent: payload.intent.trim().toLowerCase(), conf_pct: Math.max(0, Math.min(100, Math.floor(conf * 100))), reply_len: Array.from(payload.reply.trim()).length, text_len: textLen };
  return { answer, raw: { text, logprobs: categoryLogs, completion_tokens: completionTokens } };
}

async function processOne(db: Db, item: Claimed) {
  let upstream: string | null = null;
  let requestId: string | null = null;
  const sentAt = Date.now();
  let ttftMs: number | null = null;
  let text = '';
  const logs: TokenLogprob[] = [];
  let completionTokens = 0;
  let completed = false;
  let response: Response | undefined;
  try {
    const prompt = process.env.AI_SYSTEM_PROMPT || `You are a customer-support triage assistant. Classify the customer's message and write a concise helpful reply.
Choose exactly one category: ACCOUNT, ORDER, REFUND, CONTACT, INVOICE, PAYMENT, FEEDBACK, DELIVERY, SHIPPING, SUBSCRIPTION, CANCEL.
Choose exactly one matching intent:
ACCOUNT: create_account, delete_account, edit_account, recover_password, registration_problems, switch_account
ORDER: cancel_order, change_order, place_order, track_order
REFUND: check_refund_policy, get_refund, track_refund
CONTACT: contact_customer_service, contact_human_agent
INVOICE: check_invoice, get_invoice
PAYMENT: check_payment_methods, payment_issue
FEEDBACK: complaint, review
DELIVERY: delivery_options, delivery_period
SHIPPING: change_shipping_address, set_up_shipping_address
SUBSCRIPTION: newsletter_subscription
CANCEL: check_cancellation_fee
Return only one valid JSON object with keys in this exact order: {"category":"...","intent":"...","reply":"..."}. Do not include markdown or other text.`;
    response = await fetch(`${process.env.AI_BASE_URL || 'http://nginx:8080'}/v1/chat/completions`, {
      method: 'POST', signal: AbortSignal.timeout(60_000),
      headers: { Authorization: `Bearer ${process.env.AI_API_KEY || ''}`, 'Content-Type': 'application/json', 'X-Attempt': String(item.attempts) },
      body: JSON.stringify({ model: 'trained', messages: [{ role: 'system', content: prompt }, { role: 'user', content: item.textRaw }], stream: true, stream_options: { include_usage: true }, temperature: 0, max_tokens: 256, logprobs: true, top_logprobs: 1 }),
    });
    upstream = response.headers.get('X-Upstream'); requestId = response.headers.get('X-Request-Id');
    if (!response.ok) throw new Error(`http_${response.status}`);
    if (!response.body) throw new Error('empty_stream');
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      const frames = buffer.split('\n\n'); buffer = frames.pop() || '';
      for (const frame of frames) {
        const data = frame.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).join('\n');
        if (!data) continue;
        if (data === '[DONE]') { completed = true; break; }
        const event = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string }; logprobs?: { content?: TokenLogprob[] } }>; usage?: { completion_tokens?: number } };
        if (event.usage?.completion_tokens !== undefined) completionTokens = event.usage.completion_tokens;
        const choice = event.choices?.[0];
        const chunk = choice?.delta?.content || '';
        if (chunk) {
          if (ttftMs === null) ttftMs = Math.max(1, Date.now() - sentAt);
          text += chunk;
          if (!text.includes('"reply"')) await db.query('UPDATE items SET ttft_ms=$2 WHERE id=$1 AND status=\'PROCESSING\'', [item.id, ttftMs]);
          const replyMatch = /"reply"\s*:\s*"((?:\\.|[^"\\])*)/.exec(text);
          if (replyMatch) {
            let partial = replyMatch[1];
            try { partial = JSON.parse(`"${partial}"`); } catch { /* wait for next SSE fragment */ }
            await db.query('UPDATE items SET reply_partial=$2,ttft_ms=$3 WHERE id=$1 AND status=\'PROCESSING\'', [item.id, partial, ttftMs]);
          }
        }
        for (const log of choice?.logprobs?.content || []) logs.push(log);
      }
      if (completed) break;
    }
    if (!completed) throw new Error('stream_broken');
  } catch (error) {
    await recordUpstreams(db, upstream, false);
    await failItem(db, item.id, error instanceof Error ? error.message : 'request_failed', upstream, requestId);
    return;
  }
  await recordUpstreams(db, upstream, true);
  const raw = { text, logprobs: logs, completion_tokens: completionTokens };
  try {
    const parsed = parseAnswer(text, logs, item.textLen, completionTokens);
    await completeItem(db, item.id, parsed.answer, parsed.raw, upstream, requestId, ttftMs);
  } catch (error) {
    await errorItem(db, item.id, error instanceof Error ? error.message : 'bad_json', raw, upstream, requestId, ttftMs);
  }
}

async function worker(db: Db) {
  while (true) {
    let item: Claimed | null = null;
    try { item = await claimOne(db); if (!item) { await wait(200); continue; } await processOne(db, item); }
    catch (error) { console.error('dispatcher worker error', error); if (item) await failItem(db, item.id, 'dispatcher_error').catch(() => undefined); await wait(1000); }
  }
}

export function startDispatcher(db: Db = defaultDb) {
  if (started) return;
  started = true;
  for (let i = 0; i < 10; i++) void worker(db);
}

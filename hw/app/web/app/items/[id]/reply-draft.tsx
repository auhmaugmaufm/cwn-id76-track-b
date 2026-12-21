'use client';
import { useEffect, useState } from 'react';

const FINAL = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];
type Props = { itemId: number; initialDraft: string; initialTtft: number | null; initialStatus: string; category: string | null; intent: string | null; confPct: number | null };

export default function ReplyDraft(p: Props) {
  const [draft, setDraft] = useState(p.initialDraft);
  const [ttft, setTtft] = useState<number | null>(p.initialTtft);
  const [status, setStatus] = useState(p.initialStatus);
  const [info, setInfo] = useState({ category: p.category, intent: p.intent, conf: p.confPct });
  useEffect(() => {
    if (FINAL.includes(p.initialStatus)) return;
    const es = new EventSource(`/api/items/${p.itemId}/stream`);
    es.addEventListener('draft', e => {
      const d = JSON.parse((e as MessageEvent).data);
      setDraft(d.reply_partial ?? ''); if (d.ttft_ms != null) setTtft(d.ttft_ms);
    });
    es.addEventListener('final', e => {
      const d = JSON.parse((e as MessageEvent).data);
      setStatus(d.status); if (d.ttft_ms != null) setTtft(d.ttft_ms);
      setInfo({ category: d.category ?? null, intent: d.intent ?? null, conf: d.conf_pct ?? null });
      es.close();
    });
    es.onerror = () => { /* EventSource retries; server closes after final */ };
    return () => es.close();
  }, [p.itemId, p.initialStatus]);
  return <section>
    <p>สถานะ: <span data-testid="item-status">{status}</span> · หมวด {info.category ?? '–'} · เจตนา {info.intent ?? '–'} · conf {info.conf ?? '–'}</p>
    <p>TTFT: {ttft ?? '–'} ms</p>
    <div data-testid="reply-draft" data-ttft-ms={ttft ?? ''}>{draft}</div>
  </section>;
}

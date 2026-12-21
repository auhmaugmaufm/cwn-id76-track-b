'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

const STATUSES = ['OK', 'WARN', 'ALERT', 'INVALID'];
export default function OverrideButton({ itemId, current }: { itemId: number; current: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(current);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  async function submit() {
    setError('');
    const res = await fetch(`/api/items/${itemId}/override`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status, reason }) });
    if (!res.ok) { setError((await res.json().catch(() => ({}))).error || 'แก้ผลไม่สำเร็จ'); return; }
    setOpen(false); setReason(''); router.refresh();
  }
  return <>
    <button type="button" data-testid="override-open" onClick={() => { setStatus(current); setError(''); setOpen(true); }}>แก้ผล</button>
    {open && <div role="dialog" aria-modal="true">
      <select data-testid="override-status" value={status} onChange={e => setStatus(e.target.value)}>{STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select>
      <input data-testid="override-reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="เหตุผล (อย่างน้อย 10 ตัวอักษร)" />
      <button type="button" data-testid="override-submit" onClick={submit}>บันทึก</button>
      <button type="button" onClick={() => setOpen(false)}>ยกเลิก</button>
      {error && <p data-testid="override-error" role="alert">{error}</p>}
    </div>}
  </>;
}

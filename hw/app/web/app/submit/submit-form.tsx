'use client';
import { useState } from 'react';

export default function SubmitForm() {
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [accepted, setAccepted] = useState('');
  const [sending, setSending] = useState(false);
  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(''); setAccepted(''); setSending(true);
    const form = event.currentTarget;
    try {
      const response = await fetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines: text.split('\n'), urgent: (form.elements.namedItem('urgent') as HTMLInputElement).checked }) });
      const result = await response.json();
      if (response.ok) { setAccepted(`รับชุดงานแล้ว (ชุด ${result.batchId})`); setText(''); form.reset(); }
      else setMessage(`${result.error || 'ส่งงานไม่สำเร็จ'}${response.status === 429 ? ` · ลองใหม่ใน ${response.headers.get('Retry-After')} วินาที` : ''}`);
    } catch { setMessage('ส่งงานไม่สำเร็จ กรุณาลองใหม่'); }
    finally { setSending(false); }
  }
  return <form onSubmit={send} className="submit-form">
    <label htmlFor="submit-text">ข้อความลูกค้า (1 บรรทัดต่อ 1 ข้อความ · 1–30 ข้อความ · ไม่เกิน 500 ตัวอักษรต่อข้อความ)</label>
    <textarea id="submit-text" name="submit-text" rows={10} value={text} onChange={event => setText(event.target.value)} data-testid="submit-text" />
    <label className="urgent-label"><input name="urgent" type="checkbox" data-testid="submit-urgent" /> ส่งด่วน (สูงสุด 5 ข้อความ)</label>
    <button type="submit" disabled={sending} data-testid="submit-send">{sending ? 'กำลังส่ง…' : 'ส่งชุดข้อความ'}</button>
    <p role="alert" data-testid="submit-error">{message}</p>
    <p role="status">{accepted}</p>
  </form>;
}

'use client';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
export default function LoginPage() {
  const [error, setError] = useState('');
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    const form = new FormData(event.currentTarget);
    const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: form.get('username'), password: form.get('password') }) });
    if (!response.ok) { const data = await response.json().catch(() => ({})); setError(data.error || 'เข้าสู่ระบบไม่สำเร็จ'); return; }
    const { user } = await response.json();  // admin can only open /telemetry (G12); everyone else lands on /results
    router.push(user?.role === 'admin' ? '/telemetry' : '/results'); router.refresh();
  }
  return <main className="login-page"><form onSubmit={submit} aria-label="เข้าสู่ระบบ">
    <h1>เข้าสู่ระบบ SupportTriage</h1>
    <label htmlFor="username">ชื่อผู้ใช้</label><input id="username" name="username" autoComplete="username" required data-testid="login-username" />
    <label htmlFor="password">รหัสผ่าน</label><input id="password" name="password" type="password" autoComplete="current-password" required data-testid="login-password" />
    <button type="submit" data-testid="login-submit">เข้าสู่ระบบ</button>
    <p role="alert" data-testid="login-error">{error}</p>
  </form></main>;
}

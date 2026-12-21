import type { ReactNode } from 'react';
import './globals.css';
export const metadata = { title: 'SupportTriage', description: 'ระบบคัดแยกข้อความลูกค้า SupportTriage' };
// build-stamp shows the server's current UTC time on every page (DESIGN §7) → no static prerender
export const dynamic = 'force-dynamic';
function buildStamp() {
  const tag = process.env.STUDENT_TAG || 'hw-76b-g4jy8g';
  const mode = process.env.AI_MODE || 'mock';
  let commit = 'unknown';
  try { commit = process.env.COMMIT_SHORT || process.env.NEXT_PUBLIC_COMMIT_SHORT || 'unknown'; } catch { /* build stamp remains available without git metadata */ }
  const gpu = mode === 'gpu' ? ` · ${process.env.VAST_INSTANCE_ID || 'unknown'}` : '';
  return `${tag} · ${mode} · ${commit} · ${new Date().toISOString()}${gpu}`;
}
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="th"><body>{children}<footer data-testid="build-stamp">{buildStamp()}</footer></body></html>;
}

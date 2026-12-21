// แหล่งเดียวของ session signing secret · ใช้ทั้ง lib/auth.ts (Node) และ middleware.ts (Edge) จึงห้าม import โมดูล Node
// ไม่มีค่า fallback: ถ้าไม่ได้ตั้ง SESSION_SECRET จะคืน null และผู้เรียกต้องปฏิเสธการออก/ตรวจ session
export function getSessionSecret(): string | null {
  const value = process.env.SESSION_SECRET;
  return value && value.trim() ? value : null;
}

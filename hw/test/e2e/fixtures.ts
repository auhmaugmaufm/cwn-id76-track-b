/** ข้อมูลทดสอบตาม docs/TEST-DATA.md (ใช้ส่วนนำ [[CAT:conf:len]]) · status = สถานะที่คาด */
export type Case = { tc: string; text: string; status: string };

const c = (tc: string, text: string, status: string): Case => ({ tc, text, status });

export const R1: Case[] = [
  c('TC-R1-1', '[[REFUND:74:120]] refund please', 'WARN'),
  c('TC-R1-2', '[[REFUND:75:120]] refund please', 'ALERT'),
  c('TC-R1-3', '[[REFUND:76:120]] refund please', 'ALERT'),
  c('TC-R1-4', '[[CANCEL:75:120]] cancel fee please', 'ALERT'),
  c('TC-R1-5', '[[PAYMENT:75:120]] payment failed', 'ALERT'),
  c('R1-เพิ่ม', '[[REFUND:60:120]] refund please', 'WARN'),
];
export const R2: Case[] = [
  c('TC-R2-1', '[[ORDER:59:120]] where is it', 'WARN'),
  c('TC-R2-2', '[[ORDER:60:120]] where is it', 'OK'),
  c('TC-R2-3', '[[ORDER:61:120]] where is it', 'OK'),
];
export const R3: Case[] = [
  c('TC-R3-1', '[[ORDER:90:19]] where is it', 'WARN'),
  c('TC-R3-2', '[[ORDER:90:20]] where is it', 'OK'),
  c('TC-R3-3', '[[ORDER:90:21]] where is it', 'OK'),
];
export const R4: Case[] = [
  c('TC-R4-1', 'help', 'INVALID'),
  c('TC-R4-2', 'helps', 'OK'),
  c('TC-R4-3', 'help!!', 'OK'),
  c('TC-R4-4', '[[BILLING:90:120]] refund please', 'INVALID'),
  c('R4-เพิ่ม', '   helps   ', 'OK'),
];
export const G7: Case[] = [
  c('TC-PRI-1', '[[PAYMENT:90:10]] card declined', 'ALERT'),
  c('TC-PRI-2', '[[REFUND:90:120]] hi', 'INVALID'),
  c('TC-R4-4', '[[BILLING:90:120]] refund please', 'INVALID'),
];

export const lines = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix} ${i + 1}`);

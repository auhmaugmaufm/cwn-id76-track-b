import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { acceptsItemCount, acceptsTextLength, acceptsUrgentBatch } from './rules';

const prefixPattern = (JSON.parse(readFileSync(join(process.cwd(), '../shared/mock_prefix.json'), 'utf8')) as { pattern: string }).pattern;
const prefix = new RegExp(prefixPattern);

export type ParsedText = { text: string; textLen: number };
export type TextValidation = { items?: ParsedText[]; error?: string };

export function parseSubmitText(value: string): TextValidation {
  const lines = value.replace(/\r/g, '').split('\n');
  // DESIGN §6.1: drop only the single empty line produced by the final Enter; any other blank line is rejected.
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  if (!acceptsItemCount(lines.length)) return { error: 'ส่งได้ 1–30 ข้อความต่อชุด' };
  const items: ParsedText[] = [];
  for (const raw of lines) {
    if (raw.trim() === '') return { error: 'ห้ามมีบรรทัดว่างแทรกระหว่างข้อความ' };
    let text = raw.trim();
    text = text.replace(prefix, '').trim();
    const textLen = Array.from(text).length;
    if (!acceptsTextLength(textLen)) return { error: 'แต่ละข้อความต้องยาว 1–500 ตัวอักษรหลังตัดส่วนนำ' };
    // Preserve trimmed original including mock prefix for upstream processing.
    items.push({ text: raw.trim(), textLen });
  }
  return { items };
}

export function validateUrgentCount(count: number, urgent: boolean): boolean {
  return !urgent || acceptsUrgentBatch(count);
}

export type Answer = { rbc: number; wbc: number; plt: number };

/** DESIGN §5.3: count boxes per class with conf ≥ conf_threshold. null = response is not a valid detect payload. */
export function answerFromDetect(payload: unknown): Answer | null {
  if (!payload || typeof payload !== 'object') return null;
  const { boxes, conf_threshold: threshold } = payload as { boxes?: unknown; conf_threshold?: unknown };
  if (!Array.isArray(boxes) || typeof threshold !== 'number' || !Number.isFinite(threshold)) return null;
  const count = (cls: string) => boxes.filter(b => b && b.cls === cls && typeof b.conf === 'number' && b.conf >= threshold).length;
  return { rbc: count('RBC'), wbc: count('WBC'), plt: count('Platelets') };
}

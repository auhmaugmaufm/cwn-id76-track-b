export type QueueCandidate = { id: number; urgent: boolean; createdAt: string; nextTryAt: string | null };
export type Selection = { item: QueueCandidate | null; urgentStreak: number };

/** Pure G4 decision. `has_normal` includes delayed retries. */
export function selectNext(candidates: QueueCandidate[], urgentStreak: number, now: string): Selection {
  const normals = candidates.filter(x => !x.urgent);
  const urgents = candidates.filter(x => x.urgent && (!x.nextTryAt || x.nextTryAt <= now));
  const readyNormals = normals.filter(x => !x.nextTryAt || x.nextTryAt <= now);
  const oldest = (rows: QueueCandidate[]) => rows.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id)[0] ?? null;
  if (urgents.length && (!normals.length || urgentStreak < 4)) return { item: oldest(urgents), urgentStreak: urgentStreak + 1 };
  if (readyNormals.length) return { item: oldest(readyNormals), urgentStreak: 0 };
  return { item: null, urgentStreak };
}

import { describe, expect, it } from 'vitest';
import { selectNext, type QueueCandidate } from '@/lib/selection';

const NOW = '2026-12-21 12:00:00';
function item(id: number, urgent: boolean, nextTryAt: string | null = null): QueueCandidate {
  return { id, urgent, createdAt: `2026-12-21 11:${String(id).padStart(2, '0')}:00`, nextTryAt };
}

describe('G4 outbox selection (TC-G4-1 and TC-G4-2)', () => {
  it('dispatches urgent four, normal one, urgent four, normal one, then remaining urgent and normals', () => {
    const queue = [...Array.from({ length: 10 }, (_, i) => item(i + 1, false)), ...Array.from({ length: 10 }, (_, i) => item(i + 11, true))];
    let streak = 0;
    const picked: number[] = [];
    while (queue.length) {
      const selection = selectNext(queue, streak, NOW);
      expect(selection.item).not.toBeNull();
      streak = selection.urgentStreak;
      picked.push(selection.item!.id);
      queue.splice(queue.findIndex(x => x.id === selection.item!.id), 1);
    }
    expect(picked).toEqual([11, 12, 13, 14, 1, 15, 16, 17, 18, 2, 19, 20, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(picked.slice(0, 12).filter(id => id > 10)).toHaveLength(10);
  });

  it('allows five consecutive urgent items when no normal item is queued', () => {
    const queue = Array.from({ length: 5 }, (_, i) => item(i + 1, true));
    let streak = 0;
    const picked: number[] = [];
    while (queue.length) {
      const selection = selectNext(queue, streak, NOW);
      streak = selection.urgentStreak;
      picked.push(selection.item!.id);
      queue.splice(queue.findIndex(x => x.id === selection.item!.id), 1);
    }
    expect(picked).toEqual([1, 2, 3, 4, 5]);
  });

  it('counts a delayed normal retry as has_normal and waits once four urgent items ran', () => {
    const delayedNormal = item(1, false, '2026-12-21 12:00:01');
    const urgent = item(2, true);
    const result = selectNext([delayedNormal, urgent], 4, NOW);
    expect(result.item).toBeNull();
    expect(result.urgentStreak).toBe(4);
  });

  it('takes a ready normal after four urgent items, then resumes urgent work', () => {
    const normal = item(1, false);
    const urgent = item(2, true);
    const result = selectNext([normal, urgent], 4, NOW);
    expect(result).toEqual({ item: normal, urgentStreak: 0 });
    expect(selectNext([urgent], result.urgentStreak, NOW)).toEqual({ item: urgent, urgentStreak: 1 });
  });

  it('chooses oldest ready item within each priority and ignores not-yet-ready urgent retries', () => {
    const rows = [item(8, false), item(7, false), item(1, true, '2026-12-21 12:00:01'), item(2, true)];
    expect(selectNext(rows, 0, NOW)).toEqual({ item: rows[3], urgentStreak: 1 });
    expect(selectNext(rows.slice(0, 2), 0, NOW)).toEqual({ item: rows[1], urgentStreak: 0 });
  });

  it('returns empty when all candidates are waiting for retry time', () => {
    expect(selectNext([item(1, false, '2026-12-21 12:00:01'), item(2, true, '2026-12-21 12:00:01')], 0, NOW))
      .toEqual({ item: null, urgentStreak: 0 });
  });
});

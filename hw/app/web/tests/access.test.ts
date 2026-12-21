import { describe, expect, it } from 'vitest';
import { canAccess, createSession, readSession, visibleUnit, type SessionUser } from '../lib/auth';
const staff1: SessionUser = { id: 1, username: 'staff1', role: 'staff', unit: 'U1' };
const staff2: SessionUser = { id: 2, username: 'staff2', role: 'staff', unit: 'U2' };
const reviewer: SessionUser = { id: 3, username: 'reviewer1', role: 'reviewer', unit: null };
const admin: SessionUser = { id: 4, username: 'admin1', role: 'admin', unit: null };
describe('G12 access rules', () => {
  it('restricts staff to their own unit and allows reviewer visibility across units', () => {
    expect(staff1.unit).toBe('U1'); expect(staff2.unit).toBe('U2');
    expect(canAccess(staff1, 'results')).toBe(true); expect(canAccess(reviewer, 'results')).toBe(true);
    expect(canAccess(admin, 'results')).toBe(false);
  });
  it('allows staff submission, reviewer override and admin telemetry only', () => {
    expect(canAccess(staff1, 'submit', 'write')).toBe(true);
    expect(canAccess(reviewer, 'submit', 'write')).toBe(false);
    expect(canAccess(reviewer, 'override', 'write')).toBe(true);
    expect(canAccess(staff1, 'override', 'write')).toBe(false);
    expect(canAccess(admin, 'telemetry')).toBe(true);
    expect(canAccess(staff1, 'telemetry')).toBe(false);
    expect(canAccess(admin, 'submit', 'write')).toBe(false);
    expect(canAccess(admin, 'override', 'write')).toBe(false);
    expect(canAccess(admin, 'report')).toBe(false);
    expect(canAccess(admin, 'unknown')).toBe(false);
    expect(canAccess(null, 'telemetry')).toBe(false);
  });
  it('limits staff visibility to their unit and gives reviewers cross-unit visibility', () => {
    expect(visibleUnit(staff1)).toBe('U1');
    expect(visibleUnit(staff2)).toBe('U2');
    expect(visibleUnit(reviewer)).toBeNull();
    expect(visibleUnit(admin)).toBeNull();
  });
  it('restricts daily reports and CSV access to reviewers', () => {
    expect(canAccess(staff1, 'report')).toBe(false);
    expect(canAccess(staff2, 'report')).toBe(false);
    expect(canAccess(reviewer, 'report')).toBe(true);
    expect(canAccess(admin, 'report')).toBe(false);
  });
  it('rejects invalid and expired sessions', () => {
    const token = createSession(staff1, 1_000_000);
    expect(readSession(token, 1_001_000)).toMatchObject({ username: 'staff1', role: 'staff', unit: 'U1' });
    expect(readSession(token, 1_000_000 + 9 * 60 * 60 * 1000)).toBeNull();
    expect(readSession(`${token}x`)).toBeNull(); expect(readSession(undefined)).toBeNull();
  });
});

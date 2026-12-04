import { describe, expect, it } from 'vitest';
import { blockAt, currentBlock, eraOf, eraText, hasUpdate } from '../src/lib/versions';

/** the shape of regulation-s1 after the 12.02 balance update */
const S = {
  versions: [
    { id: 'V3_1', from: '2026-11-08T16:00:00+08:00', until: '2026-12-02T06:59:59+08:00', label: '开放' },
    { id: 'V3_1_1', from: '2026-12-02T07:00:00+08:00', until: null, label: '12.02 调整' },
  ],
} as never;
const OPEN = { versions: [{ id: 'V3_1', from: '2026-11-08T16:00:00+08:00', until: null, label: '开放' }] } as never;

describe('version blocks', () => {
  it('the block in force is the newest one', () => {
    expect(currentBlock(S)?.id).toBe('V3_1_1');
    expect(hasUpdate(S)).toBe(true);
    expect(hasUpdate(OPEN)).toBe(false);
    expect(hasUpdate(null)).toBe(false);
  });

  it('a day-only post date is before, on, or after the update day', () => {
    expect(eraOf(S, '2026-12-01')).toBe('before');
    expect(eraOf(S, '2026-11-20')).toBe('before');
    expect(eraOf(S, '2026-12-02')).toBe('sameDay');
    expect(eraOf(S, '2026-12-03')).toBe('current');
  });

  it('a timestamp is compared to the moment the block started', () => {
    expect(eraOf(S, '2026-12-02T06:30:00+08:00')).toBe('before');
    expect(eraOf(S, '2026-12-02T07:00:00+08:00')).toBe('current');
    expect(eraOf(S, '2026-12-01T23:30:00Z')).toBe('current'); // 12-02 07:30 China time
  });

  it('missing dates are unknown, and nothing is old before the first update', () => {
    expect(eraOf(S, null)).toBe('unknown');
    expect(eraOf(S, 'undated')).toBe('unknown');
    expect(eraOf(OPEN, '2026-11-09')).toBe('current');
    expect(eraText(OPEN, 'before')).toBeNull();
    expect(eraText(S, 'before')).toBe('12.02 调整前');
  });

  it('blockAt names the block a post was written in, except on a change day', () => {
    expect(blockAt(S, '2026-11-20')?.id).toBe('V3_1');
    expect(blockAt(S, '2026-12-03')?.id).toBe('V3_1_1');
    expect(blockAt(S, '2026-12-02')).toBeNull();
    expect(blockAt(S, '2026-11-08')?.id).toBe('V3_1');
  });
});

describe('era of player content (regulation-s1, after 12.02)', async () => {
  const { dateOfRef, eraOfItem, tally } = await import('../src/lib/eras');
  const { sourceMap } = await import('../src/lib/view');
  const players = [...sourceMap().values()].filter((s) => s.type.startsWith('player') && /^\d{4}-\d{2}-\d{2}/.test(s.version ?? ''));
  const old = players.find((s) => s.version! < '2026-12-02');
  const fresh = players.find((s) => s.version! > '2026-12-02');

  it('a player source gives its post date; official sources give none', () => {
    expect(old).toBeTruthy();
    expect(dateOfRef(old!.id)).toBe(old!.version!.slice(0, 10));
    const official = [...sourceMap().values()].find((s) => s.type === 'official');
    if (official) expect(dateOfRef(official.id)).toBeNull();
  });

  it('an item resting only on pre-update posts is before; one that also cites a newer post is mixed', () => {
    expect(eraOfItem('regulation-s1', { claims: [{ sourceId: old!.id }] })).toBe('before');
    if (fresh) expect(eraOfItem('regulation-s1', [{ sourceId: old!.id }, { sourceId: fresh.id }])).toBe('mixed');
    expect(eraOfItem('regulation-s1', { note: 'no sources' })).toBe('unknown');
  });

  it('a tally counts every item once', () => {
    const items = [{ sourceId: old!.id }, { date: '2026-12-03' }, { date: '2026-12-02' }, {}];
    const t = tally('regulation-s1', items);
    expect(t.total).toBe(4);
    expect(t.before + t.mixed + t.current + t.sameDay + t.unknown).toBe(4);
    expect([t.before, t.current, t.sameDay, t.unknown]).toEqual([1, 1, 1, 1]);
  });
});

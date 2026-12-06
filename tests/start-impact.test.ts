import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { archetypeNotes, loadStartData } from '../src/lib/start';
import { leftRoster } from '../src/lib/impact';
import { updateLabel } from '../src/lib/eras';
import { loadSeason } from '../src/lib/data';
import { loadRunGuides } from '../src/lib/research';

/**
 * The 开局 flow and 挑指令 quote the same community writing as the 攻略 pages (stacking posts, archetypes, lineups), so
 * after a balance update they must say the same thing about it: which of it predates the update and what the update
 * changed that it relies on. Checked against whatever the season's latest update changed.
 */
const sid = (JSON.parse(fs.readFileSync(path.join('data', 'index.json'), 'utf8')) as { current: string }).current;
const changesPath = path.join('data', 'derived', sid, 'changes.json');
const changes = fs.existsSync(changesPath) ? JSON.parse(fs.readFileSync(changesPath, 'utf8')) as { new: string; kinds: Record<string, { removed: { id: string; name: string }[] }> } : null;
const adjusted = !!changes && changes.new === sid;

describe.runIf(adjusted)('开局 carries the update notes of the 攻略 pages', () => {
  const start = loadStartData(sid)!;

  it('names the update', () => {
    expect(start.label).toBe(updateLabel(sid));
    expect(start.label).toBeTruthy();
  });

  it('each archetype has the era and impact the community list shows', () => {
    const notes = archetypeNotes(sid);
    expect(start.archetypes.length).toBe(notes.size);
    for (const a of start.archetypes) expect({ era: a.era, impact: a.impact }, a.id).toEqual(notes.get(a.id));
    for (const a of start.archetypes) if (a.era === 'current') expect(a.impact, a.id).toBeNull();
  });

  it('every core bond with stacking posts has a note', () => {
    for (const id of Object.keys(start.stacks)) expect(start.stackNotes[id], id).toBeDefined();
  });

  it('final lineups flag the operators the update took out of the roster, and only those', () => {
    const left = leftRoster(sid);
    const roster = new Set(loadSeason(sid).operators.map((o) => o.name));
    for (const n of left.keys()) expect(roster.has(n), n).toBe(false);
    const runs = new Map((loadRunGuides(sid)?.archetypes ?? []).map((a) => [a.archetypeId, a.finalLineup?.operators ?? []]));
    for (const a of start.archetypes) {
      for (const n of a.left) expect(left.has(n), `${a.id} ${n}`).toBe(true);
      expect(a.left, a.id).toEqual((runs.get(a.id) ?? []).filter((n) => left.has(n)));
    }
    // a removed operator still written into a final lineup is caught
    const named = [...runs.values()].flat().filter((n) => left.has(n));
    if (named.length) expect(start.archetypes.flatMap((a) => a.left)).toEqual(expect.arrayContaining(named));
  });
});

import { describe, expect, it } from 'vitest';
import sitemap from '../src/app/sitemap';
import { getIndex } from '../src/lib/data';
import { getView, seasonIds } from '../src/lib/view';

describe('sitemap', () => {
  const urls = sitemap().map((u) => new URL(u.url).pathname);
  it('leaves out archived versions (their pages are noindex) and keeps every season', () => {
    for (const id of seasonIds()) {
      const listed = urls.some((u) => u.startsWith('/' + id + '/'));
      expect(listed, id).toBe(!getView(id).d.season.archive);
    }
    expect(urls).toContain('/' + getIndex().current + '/calculator/');
  });
});

/**
 * Page descriptions: the line a search result shows under a page's title. Every number and every effect text comes
 * from the data the page itself shows, so a game update changes them together. A page that has nothing for a
 * season says so instead of describing content it does not have.
 */
import type { Metadata } from 'next';
import type { Season } from './schema';
import { getView, type View } from './view';

const MAX = 110;

/** “卫戍协议·规程”, and for an archived version its label too. */
export const seasonName = (s: Pick<Season, 'name' | 'archive'>) => (s.archive ? s.name + ' ' + s.archive.label : s.name);

/** PRTS templates → the words a reader sees: {{修正|新字|原文=…}} → 新字, {{color|#hex|字}} → 字, {{popup|…}} (a footnote) → nothing. */
function template(body: string): string {
  const [name, ...args] = body.split('|');
  if (name.trim() === 'popup') return '';
  const words = args.filter((a) => !/^[\w\u4e00-\u9fff]+=/.test(a));
  return (name.trim() === 'color' ? words[1] : words[0]) ?? '';
}

/** Game text on one line, without the notes after <hr>; conditions and runtime values written as GameText shows them. */
export function plain(text: string | null | undefined): string {
  let t = (text ?? '').split(/<hr\s*\/?>/)[0];
  for (let prev = ''; prev !== t;) { prev = t; t = t.replace(/\{\{([^{}]*)\}\}/g, (_, body: string) => template(body)); }
  return t.replace(/\{[a-z_0-9]+\}/g, 'N').replace(/<([^<>]+)>/g, '‹$1›')
    .trim().replace(/\s*\n\s*/g, '；').replace(/([。；：！？])；/g, '$1').replace(/\s+/g, ' ');
}

/** Cut at a punctuation mark near the limit, so a description does not end in the middle of a word. */
export function clip(text: string, max = MAX): string {
  const chars = [...text];
  if (chars.length <= max) return text;
  const cut = chars.slice(0, max - 1).join('');
  const stop = Math.max(...['。', '；', '，', '、'].map((p) => cut.lastIndexOf(p)));
  return (stop > cut.length * 0.6 ? cut.slice(0, stop) : cut) + '…';
}

export const bonds = (names: (string | undefined)[]) => names.filter(Boolean).map((n) => '【' + n + '】').join('');
export const aka = (names: string[]) => (names.length ? '（又名' + names.slice(0, 3).join('、') + '）' : '');

/** generateMetadata of a page that exists once per season. */
export const seasonMeta = (title: string, describe: (v: View, name: string) => string) =>
  async ({ params }: { params: Promise<{ season: string }> }): Promise<Metadata> => {
    const v = getView((await params).season);
    return { title, description: clip(describe(v, seasonName(v.d.season))) };
  };

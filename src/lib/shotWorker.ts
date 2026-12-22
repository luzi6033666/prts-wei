/** Reads a screenshot off the page's own thread, so the page keeps responding while it is compared. */
import { makeReader, readShot, type Pixels, type Reader, type ShotRefs } from './shotRead';

export interface ShotJob { refs: string; pixels: Pixels }
let reader: { url: string; r: Promise<Reader> } | null = null;
const load = async (url: string) => { const x = await fetch(url); if (!x.ok) throw new Error('HTTP ' + x.status); return makeReader((await x.json()) as ShotRefs); };

const ctx = self as unknown as { onmessage: (e: MessageEvent<ShotJob>) => void; postMessage: (m: unknown) => void };
ctx.onmessage = async ({ data }) => {
  try {
    if (reader?.url !== data.refs) reader = { url: data.refs, r: load(data.refs) };
    ctx.postMessage({ result: readShot(data.pixels, await reader.r) });
  } catch (e) { reader = null; ctx.postMessage({ error: String(e) }); }
};

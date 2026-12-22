'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ShotResult } from '@/lib/shotRead';
import type { ShotJob } from '@/lib/shotWorker';

/** what the reader compares at: finer detail does not help it, and a phone's 1440p picture would only take longer */
const HEIGHT = 1080;
export interface ShotRead { result: ShotResult; /** the cards of the screenshot, to compare by eye */ cards: string | null; /** one card */ crop: (slot: number) => string | null }

/** the picture's own cards, cut out as small images; the picture itself is not kept */
function cutter(cv: HTMLCanvasElement, r: ShotResult) {
  const { u, x5, y1 } = r.place;
  const cut = (x: number, y: number, w: number, h: number, width: number) => {
    const out = document.createElement('canvas'); out.width = width; out.height = Math.round((width * h) / w);
    const c = out.getContext('2d'); if (!c) return null;
    c.imageSmoothingQuality = 'high'; c.drawImage(cv, x, y, w, h, 0, 0, out.width, out.height);
    return out.toDataURL('image/webp', 0.85);
  };
  const small = new Map(r.cards.map((c) => { const lower = c.slot > 4; return [c.slot, cut(x5 - ((4 - (c.slot % 5)) * 183.35 + (lower ? 27.9 : 0) + 18) * u, y1 + (lower ? 339.2 : 0) * u, 202 * u, 290 * u, 101)]; }));
  return { cards: cut(x5 - (4 * 183.35 + 52) * u, y1 - 12 * u, (4 * 183.35 + 246) * u, 640 * u, 900), crop: (slot: number) => small.get(slot) ?? null };
}

async function pixelsOf(file: Blob): Promise<{ cv: HTMLCanvasElement; data: ImageData }> {
  const im = await createImageBitmap(file), h = Math.min(HEIGHT, im.height), cv = document.createElement('canvas');
  cv.height = h; cv.width = Math.round((im.width * h) / im.height);
  const c = cv.getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('canvas');
  c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, cv.width, cv.height); im.close();
  return { cv, data: c.getImageData(0, 0, cv.width, cv.height) };
}

/** 从截图导入: pick, paste or drop a picture of the result screen. It is read in this browser and never sent anywhere. */
export default function BuilderShot({ season, onRead, onFail }: { season: string; onRead: (x: ShotRead) => void; onFail: (why: string) => void }) {
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null), worker = useRef<Worker | null>(null), working = useRef(false);
  useEffect(() => () => worker.current?.terminate(), []);

  const read = useCallback(async (file: Blob) => {
    if (working.current) return;
    working.current = true; setBusy(true);
    try {
      const { cv, data } = await pixelsOf(file).catch(() => { throw new Error('这个文件打不开，换一张图片试试。'); });
      const w = (worker.current ??= new Worker(new URL('../lib/shotWorker.ts', import.meta.url)));
      const result = await new Promise<ShotResult>((ok, no) => {
        const fail = () => { w.terminate(); worker.current = null; no(new Error('识别没跑起来，刷新后再试一次。')); };
        w.onmessage = (e: MessageEvent<{ result?: ShotResult }>) => (e.data.result ? ok(e.data.result) : fail());
        w.onerror = fail;
        w.postMessage({ refs: `/shot/${season}.json`, pixels: { data: data.data, width: data.width, height: data.height } } satisfies ShotJob, [data.data.buffer]);
      });
      if (!result.ok) throw new Error('没在图里找到阵容。要用结算画面（模拟完成或模拟结束）的整张截图，不要裁剪，也别用手机拍屏幕。');
      onRead({ result, ...cutter(cv, result) });
    } catch (e) { onFail((e as Error).message); }
    working.current = false; setBusy(false);
  }, [season, onRead, onFail]);

  useEffect(() => {
    const image = (l: DataTransfer | null) => [...(l?.files ?? [])].find((f) => f.type.startsWith('image/'));
    const paste = (e: ClipboardEvent) => { const f = image(e.clipboardData); if (f) { e.preventDefault(); void read(f); } };
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); };
    const drop = (e: DragEvent) => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); const f = image(e.dataTransfer); if (f) void read(f); };
    document.addEventListener('paste', paste); document.addEventListener('dragover', over); document.addEventListener('drop', drop);
    return () => { document.removeEventListener('paste', paste); document.removeEventListener('dragover', over); document.removeEventListener('drop', drop); };
  }, [read]);

  return (
    <>
      <button type="button" id="builder-shot" className="btn h-8 min-h-0 text-xs disabled:opacity-60" disabled={busy} title="结算画面的截图，也可以直接粘贴或拖进来。图片只在你的浏览器里处理，不上传" onClick={() => input.current?.click()}>{busy ? '正在识别…' : '从截图导入'}</button>
      <input ref={input} type="file" accept="image/*" hidden aria-label="选结算画面的截图" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f); }} />
    </>
  );
}

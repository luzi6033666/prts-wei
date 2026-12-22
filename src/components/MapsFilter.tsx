'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FilterBar, ResultCount, Select, useFilters } from './filters';

/** Mode and device filter over the server-rendered map cards: cards that do not match are hidden, the rest stay as they are. */
export default function MapsFilter({ modes, devices, total, children }: { modes: { id: string; name: string; n: number }[]; devices: string[]; total: number; children: ReactNode }) {
  const [f, set, clear] = useFilters({ mode: '', device: '' }, (k, v) => (k === 'mode' ? modes.some((m) => m.id === 'mode.' + v) : devices.includes(String(v))));
  const box = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(total);
  useEffect(() => {
    let k = 0;
    box.current?.querySelectorAll<HTMLElement>('[data-map-modes]').forEach((el) => {
      const ok = (!f.mode || el.dataset.mapModes!.split(' ').includes('mode.' + f.mode)) && (!f.device || el.dataset.mapDevices!.split('|').includes(f.device));
      el.hidden = !ok; if (ok) k += 1;
    });
    setN(k);
  }, [f]);
  return (
    <>
      <div className="mb-4" id="maps-filter"><FilterBar>
        <Select label="模式" value={f.mode} onChange={set('mode')} options={[{ v: '', label: '不限' }, ...modes.map((m) => ({ v: m.id.slice(5), label: `${m.name}（${m.n}）` }))]} />
        {devices.length > 0 && <Select label="装置" value={f.device} onChange={set('device')} options={[{ v: '', label: '不限' }, ...devices.map((x) => ({ v: x, label: x }))]} />}
        {n < total && <><ResultCount n={n} total={total} /><button type="button" className="enter mini" onClick={() => clear([])}>清除筛选</button></>}
      </FilterBar></div>
      <div ref={box} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 [&>[hidden]]:hidden">{children}</div>
      {n === 0 && <p className="text-sm text-muted">没有同时满足这两个条件的战场。</p>}
    </>
  );
}

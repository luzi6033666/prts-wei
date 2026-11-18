import { assetPath } from '@/lib/assets';

/** Small artwork thumbnail; renders nothing when the asset is missing (text label stays the identifier). */
export function Thumb({ season, kind, id, size = 20, className = '' }: { season: string; kind: 'op' | 'strat' | 'enemy' | 'equip' | 'map'; id: string; size?: number; className?: string }) {
  const src = assetPath(season, kind, id);
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return size === 20 && !className ? <img src={src} alt="" loading="lazy" className="th" /> : <img src={src} alt="" width={size} height={size} loading="lazy" className={'th ' + className} style={{ width: size, height: size }} />;
}

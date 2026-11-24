import type { CSSProperties } from 'react';
import { PROF_NAME } from '@/lib/format';

/** Professions with a self-hosted icon (scripts/build/fetch_prof_icons.mjs; PRTS 图标_职业_*_大图_白, credited on /sources/). */
const HAS_ICON = new Set(['PIONEER', 'WARRIOR', 'TANK', 'SNIPER', 'CASTER', 'MEDIC', 'SUPPORT', 'SPECIAL']);

/** The in-game profession silhouette, drawn through a CSS mask in the current text colour (so it follows the theme). */
export function ProfIcon({ prof, size = 14, className = '' }: { prof: string | null | undefined; size?: number; className?: string }) {
  if (!prof || !HAS_ICON.has(prof)) return null;
  return <i aria-hidden="true" className={'pic ' + className} style={{ '--i': `url(/img/prof/${prof}.webp)`, width: size, height: size } as CSSProperties} />;
}

/** Icon + name; the name stays for screen readers and for anyone who does not know the icons yet. */
export function ProfLabel({ prof, name, size, className = '' }: { prof: string | null | undefined; name?: string | null; size?: number; className?: string }) {
  const label = name ?? (prof ? PROF_NAME[prof] : null);
  return <span className={'inline-flex items-center gap-1 ' + className}><ProfIcon prof={prof} size={size} />{label ?? '—'}</span>;
}

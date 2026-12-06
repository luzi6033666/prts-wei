'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/**
 * The same page in another season or version: swaps the first path segment (/regulation-s1-1108/bonds/x/ -> /regulation-s1/bonds/x/).
 * An entity can be gone in the target version (12.02: 矩 and 乌有 left, two enemies stopped appearing), so a detail page
 * asks once whether the target exists and otherwise links the list it belongs to, saying so. Section pages exist in
 * every version and are linked as they are.
 */
export default function VersionLink({ to, children, className = '' }: { to: string; children: React.ReactNode; className?: string }) {
  const path = usePathname() ?? '/';
  const rest = path.split('/').filter(Boolean).slice(1);
  const same = '/' + to + '/' + (rest.length ? rest.join('/') + '/' : '');
  const [gone, setGone] = useState<string | null>(null);
  useEffect(() => {
    setGone(null);
    if (rest.length < 2) return;
    let off = false;
    fetch(same, { method: 'HEAD' }).then((r) => { if (!off && r.status === 404) setGone('/' + to + '/' + rest.slice(0, -1).join('/') + '/'); }).catch(() => {});
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [same]);
  return gone
    ? <a href={gone} className={className} id="version-link" data-gone="">现行版本已经没有这一项，看列表 →</a>
    : <a href={same} className={className} id="version-link">{children}</a>;
}

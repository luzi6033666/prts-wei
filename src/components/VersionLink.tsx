'use client';
import { usePathname } from 'next/navigation';

/** The same page in another season or version: swaps the first path segment (/regulation-s1-1108/bonds/x/ -> /regulation-s1/bonds/x/). */
export default function VersionLink({ to, children, className = '' }: { to: string; children: React.ReactNode; className?: string }) {
  const path = usePathname() ?? '/';
  const rest = path.split('/').filter(Boolean).slice(1).join('/');
  return <a href={'/' + to + '/' + (rest ? rest + '/' : '')} className={className} id="version-link">{children}</a>;
}

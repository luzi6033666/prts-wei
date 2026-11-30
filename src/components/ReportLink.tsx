'use client';
import { usePathname } from 'next/navigation';
import { REPO, SITE } from '@/lib/site';

/** “这一页有错？”: opens the data-error issue form on GitHub with this page's address filled in. */
export default function ReportLink({ className = '' }: { className?: string }) {
  const path = usePathname() ?? '/';
  const href = REPO + '/issues/new?template=data-error.yml&page=' + encodeURIComponent(SITE + path);
  return <a href={href} target="_blank" rel="noopener noreferrer" className={className} id="report-link">这一页有错？</a>;
}

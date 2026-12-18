import type { Metadata } from 'next';
import SearchClient from '@/components/SearchClient';
import { PageHead } from '@/components/ui';
import { getIndex } from '@/lib/data';
import { TAG_RULES } from '@/lib/search';

export const metadata: Metadata = { title: '全站搜索', description: '搜卫戍协议的盟约、干员、策略、装备和机变，可以打名字、效果里的词，也可以按机制标签筛。' };

export default function Page() {
  const idx = getIndex();
  return (
    <div>
      <PageHead kicker="SEARCH" title="全站搜索" sub="搜盟约、干员、策略、装备和机变，可以打名字、效果里的词，也可以按机制标签筛。" />
      <SearchClient seasons={idx.seasons.map((s) => ({ id: s.id, name: s.name + (s.label ? ' ' + s.label : ''), isCurrent: s.isCurrent }))} current={idx.current} tags={TAG_RULES.map((t) => ({ tag: t.tag, desc: t.desc }))} />
    </div>
  );
}

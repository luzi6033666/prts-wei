import type { Metadata } from 'next';
import SearchClient from '@/components/SearchClient';
import { PageHead } from '@/components/ui';
import { getIndex } from '@/lib/data';
import { TAG_RULES } from '@/lib/search';

export const metadata: Metadata = { title: '全站搜索' };

export default function Page() {
  const idx = getIndex();
  return (
    <div>
      <PageHead kicker="SEARCH" title="全站搜索" sub="覆盖盟约、干员、策略、装备、机变；支持中文子串匹配与机制标签筛选。" />
      <SearchClient seasons={idx.seasons.map((s) => ({ id: s.id, name: s.name, isCurrent: s.isCurrent }))} current={idx.current} tags={TAG_RULES.map((t) => ({ tag: t.tag, desc: t.desc }))} />
    </div>
  );
}

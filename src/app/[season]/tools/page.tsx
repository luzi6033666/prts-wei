import { seasonMeta } from '@/lib/pageMeta';
import Link from 'next/link';
import { PageHead, Tag } from '@/components/ui';
import { loadCommunityTools } from '@/lib/communityTools';
import { seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('社区工具', (_, name) => `玩家自己做的卫戍协议工具：实时输出、伤害估算、开局自动识别等，附作者和链接。和本站无关。（${name}）`);

type P = { params: Promise<{ season: string }> };

/** Player-made tools (data/community-tools.json): the things this site does not do (live battle data, damage, screen recognition). */
export default async function Page({ params }: P) {
  const { season } = await params;
  const f = loadCommunityTools();
  return (
    <div>
      <PageHead kicker="TOOLS · 社区工具" title="社区工具"
        sub={<>玩家自己做的卫戍协议工具，和本站无关。本站只算盟约和叠层（<Link href={`/${season}/calculator/`} className="lnk">阵容计算器</Link>、<Link href={`/${season}/builder/`} className="lnk">手动配队</Link>），不读对局、不算伤害；要实时输出、伤害估算或开局自动识别，可以看下面这些。</>} />
      <div className="grid gap-3 lg:grid-cols-2">
        {f.tools.map((t) => (
          <article key={t.id} id={t.id} data-tool={t.id} className="scroll-mt-28 rounded-[var(--r-lg)] border border-line bg-panel p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-medium text-ink">{t.name}</h2>
              <Tag tone="accent">{t.kind}</Tag>
            </div>
            <p className="mt-1 text-xs text-dim">{[t.author, t.aka, t.platforms.join(' / '), t.license].filter(Boolean).join('，')}</p>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {t.links.map((l) => <a key={l.url} className="lnk" href={l.url} target="_blank" rel="noopener noreferrer nofollow">{l.label} ↗</a>)}
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-4 text-sm leading-relaxed">{t.does.map((x, i) => <li key={i}>{x}</li>)}</ul>
            <dl className="mt-3 grid grid-cols-[5em_1fr] gap-x-2 gap-y-1.5 border-t border-line pt-3 text-xs leading-relaxed">
              <dt className="text-muted">数据从哪来</dt><dd>{t.dataFrom}</dd>
              <dt className="text-muted">本站看过</dt><dd className="text-muted">{t.seen}</dd>
              <dt className="text-muted">和本站比</dt><dd>{t.vsSite}</dd>
            </dl>
          </article>
        ))}
      </div>
      <p className="mt-4 text-xs text-dim">核对于 <span className="num">{f._meta.checkedAt}</span>，功能按作者公开的说明整理，更新快的以作者页面为准。要下载的程序请从作者给的渠道下，装之前自己判断。</p>
    </div>
  );
}

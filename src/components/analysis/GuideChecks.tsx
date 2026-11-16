import { Prov } from '@/components/ui';
import { checksForGuide } from '@/lib/research';

export function GuideChecks({ season, no }: { season: string; no: string }) {
  const checks = checksForGuide(season, no);
  if (!checks.length) return null;

  return (
    <section id="guide-checks" className="mb-4 border-l-2 border-conf-b bg-panel px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-medium text-ink">与游戏数据对照（{checks.length} 条）</h3>
        <Prov k="data" title="用解包数据与 PRTS 原文核对攻略里的说法" />
      </div>
      <p className="mt-0.5 text-[11px] text-muted">攻略里能用游戏数据核对的说法中，以下几条与数据不符或查不到。攻略其余部分仍是玩家经验。</p>
      {checks.map((item) => (
        <div key={item.id} className="mt-2" data-check-id={item.id}>
          <div>
            {item.verdict === '矛盾' ? (
              <span className="mr-1.5 tg w">与数据不符</span>
            ) : (
              <span className="mr-1.5 tg y">数据里查不到</span>
            )}
            <span>{item.claims.map((c) => `「${c}」`).join(' / ')}</span>
          </div>
          <div className="text-xs text-muted">游戏数据：{item.data}</div>
          <div className="text-xs">{item.conclusion}</div>
        </div>
      ))}
    </section>
  );
}

export default GuideChecks;

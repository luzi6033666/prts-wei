import type { Operator } from '@/lib/schema';
import { loadOpStats } from '@/lib/derived';
import { devourRows, egirDistinct } from '@/engine/bondEffects';
import { TableWrap, Prov } from '@/components/ui';
import { names, OpLink } from './common';

export interface DevourTableProps {
  season: string;
  opIds: string[];
  pairs: { back: string; front: string }[];
}

export function DevourTable({ season, opIds, pairs }: DevourTableProps) {
  const { op } = names(season);
  const board: Operator[] = opIds.map((id) => op.get(id)).filter((o): o is Operator => Boolean(o));
  if (egirDistinct(board) < 3) return null;

  const stat = loadOpStats(season);
  if (!stat) return null;

  const { planned, options, revivesUsed, chains } = devourRows(board, pairs, new Set(), stat);

  return (
    <div className="mt-3" id="devour-table">
      <div className="flex items-center gap-2">
        <h4 className="text-sm font-medium text-ink">吞噬明细</h4>
        <Prov k="data" title="游戏数据：吞噬转移被吞者的原始攻击力（最终加算）与阻挡数，并叠加等于其等阶的层数（解包模板 act1autochess_bond_eff_egir）" />
      </div>

      <TableWrap>
        <table className="tbl">
          <thead>
            <tr>
              <th>谁吞</th>
              <th>被吞者</th>
              <th className="text-right">层数</th>
              <th className="text-right">攻击力</th>
              <th className="text-right">阻挡</th>
              <th>复活</th>
            </tr>
          </thead>
          <tbody>
            {planned.length ? planned.map((r) => (
              <tr key={r.eaterId + '-' + r.eatenId}>
                <td><OpLink season={season} id={r.eaterId} /></td>
                <td><OpLink season={season} id={r.eatenId} /></td>
                <td className="num text-right">{r.layers != null ? `+${r.layers}` : '—'}</td>
                <td className="num text-right">{r.atk != null ? `+${r.atk}` : '—'}</td>
                <td className="num text-right">{r.block != null ? `+${r.block}` : '—'}</td>
                <td>{r.usesRevive ? '用掉 1 次' : '—'}</td>
              </tr>
            )) : (
              <tr>
                <td colSpan={6} className="text-dim">无安排</td>
              </tr>
            )}
          </tbody>
        </table>
      </TableWrap>

      {chains.length > 0 && (
        <ul className="mt-2 list-disc pl-4 text-xs text-muted">
          {chains.map((c) => {
            const headName = op.get(c.headId)?.name ?? c.headId;
            const eatenNames = c.eatenIds.map((id) => op.get(id)?.name ?? id).join(' ← ');
            const atkStr = c.atk != null ? `+${c.atk}` : '—';
            const blockStr = c.block != null ? `+${c.block}` : '—';
            return (
              <li key={c.headId}>
                链：{headName} ← {eatenNames}：共 +{c.layers} 层；若{headName}先吞，它拿到攻击力 {atkStr}、阻挡 {blockStr}
              </li>
            );
          })}
        </ul>
      )}

      {revivesUsed > 0 && (
        <p className="mt-1 text-[11px] text-muted">
          这 {revivesUsed} 次吞噬会用掉 {revivesUsed} 次复活（每场共 3 次），之后再被击倒的阿戈尔{revivesUsed >= 3 ? '不会再复活' : `只剩 ${3 - revivesUsed} 次复活`}。
        </p>
      )}

      {options.length > 0 && (
        <div className="mt-3">
          <h5 className="mb-1 text-xs font-medium text-ink">也可以吞（本站不替你安排）</h5>
          <TableWrap>
            <table className="tbl">
              <thead>
                <tr>
                  <th>被吞者</th>
                  <th className="text-right">层数</th>
                  <th className="text-right">攻击力</th>
                  <th className="text-right">阻挡</th>
                </tr>
              </thead>
              <tbody>
                {options.map((r) => (
                  <tr key={r.eatenId}>
                    <td><OpLink season={season} id={r.eatenId} /></td>
                    <td className="num text-right">{r.layers != null ? `+${r.layers}` : '—'}</td>
                    <td className="num text-right">{r.atk != null ? `+${r.atk}` : '—'}</td>
                    <td className="num text-right">{r.block != null ? `+${r.block}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
          <p className="text-[11px] text-dim">被吞者开战受 5000 物理伤害，这场基本无法作战；值不值得是战斗上的取舍，本站不做战斗模拟。</p>
        </div>
      )}

      <p className="mt-1 text-[11px] text-dim">
        被吞的阿戈尔会让吞噬沿它的朝向继续，所以按模板，整条链的攻击力与阻挡都加到链头；多名阿戈尔谁先吞未知，链中间的阿戈尔若先吞，属性会落在它身上。层数不受影响。
      </p>
      <p className="mt-1 text-[11px] text-dim">
        攻击力与阻挡按卫戍协议初始养成（精英化与等级插值）计算，未计潜能、信赖、模组；多名阿戈尔谁先吞、连锁时的先后未知。
      </p>
    </div>
  );
}

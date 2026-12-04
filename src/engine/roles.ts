/**
 * Role tags for operators, derived only from parsed component kinds and bond membership.
 */
import type { Operator } from '@/lib/schema';

export type Role = 'activator' | 'stacker' | 'carry' | 'support' | 'economy' | 'generic_stacker';
export const ROLE_LABEL: Record<Role, string> = {
  activator: '激活组件', stacker: '叠层组件', carry: '输出组件', support: '辅助组件', economy: '经济组件', generic_stacker: '泛用叠层',
};

const GENERIC_MODES = new Set(['most_layers', 'deck_each', 'all_active_core', 'all_active_additional', 'all_active', 'target_unit_bonds', 'random_unit_bonds']);

export function operatorRoles(op: Operator, targetBondIds: string[] = []): Role[] {
  const comps = [...op.trait.components.base, ...op.trait.components.elite];
  const roles = new Set<Role>();
  if (targetBondIds.some((b) => op.bondIds.includes(b))) roles.add('activator');
  for (const c of comps) {
    if (c.kind === 'add_layers' || c.kind === 'convert_temp_layers') {
      if (c.target && GENERIC_MODES.has(c.target.mode)) roles.add('generic_stacker');
      else if (!targetBondIds.length) roles.add('stacker');
      else {
        const ex = c.target?.mode === 'explicit' ? c.target.bondIds : op.bondIds;
        if (ex.some((b) => targetBondIds.includes(b)) || c.target?.mode === 'self_and_front' || c.target?.mode === 'self_and_behind') roles.add('stacker');
      }
    }
    if (/^scale_|damage_type|stat_bonus/.test(c.kind)) roles.add('carry');
    if (/sp_support|debuff|redeploy|stack_cap_modifier|stack_amount_modifier|copy_trait|retrigger_on_gain|grant_trait|summon_from_deck|bond_enhance/.test(c.kind)) roles.add('support');
    if (/economy_|equipment_gain|unit_gain|merge_rule/.test(c.kind)) roles.add('economy');
  }
  if (op.tier >= 5 && !roles.has('economy') && !roles.has('stacker')) roles.add('carry');
  return [...roles];
}

export function isGenericStacker(op: Operator) {
  return [...op.trait.components.base].some((c) => c.target && GENERIC_MODES.has(c.target.mode));
}

"""Unit tests for the trait-text parser (python3 -m unittest discover -s scripts/build -p 'test_*.py')."""
import json
import os
import re
import unittest
from traits import parse_trait

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def kinds(t):
    return [c['kind'] for c in parse_trait(t)]


class TraitParserTest(unittest.TestCase):
    def test_explicit_multi_bond_with_cap(self):
        c = parse_trait('<战斗中>每次开启技能时使已激活的【萨尔贡】【精准】层数+4（每回合至多叠加16层）')[0]
        self.assertEqual(c['kind'], 'add_layers')
        self.assertEqual(c['target']['bonds'], ['萨尔贡', '精准'])
        self.assertEqual(c['amount'], {'kind': 'fixed', 'value': 4})
        self.assertEqual(c['cap'], {'scope': 'round', 'value': 16})
        self.assertEqual(c['event'], 'skill_start')
        self.assertTrue(c['requiresActive'])

    def test_on_gain_one_shot(self):
        c = parse_trait('<获得时>【精准】层数+2')[0]
        self.assertEqual(c['triggers'], ['on_gain'])
        self.assertFalse(c['requiresActive'])

    def test_relative_target(self):
        c = parse_trait('<休整期结束时>使自身以及身前一格干员已激活的盟约层数+9')[0]
        self.assertEqual(c['target']['mode'], 'self_and_front')
        self.assertEqual(c['amount']['value'], 9)

    def test_battle_cap(self):
        c = parse_trait('<战斗中>部署时使已激活的【卡西米尔】【不屈】层数+2（每场战斗至多叠加12层）')[0]
        self.assertEqual(c['cap'], {'scope': 'battle', 'value': 12})
        self.assertEqual(c['event'], 'deploy')

    def test_temporary_layers(self):
        c = parse_trait('<战斗开始时>使已激活的【乌萨斯】临时层数+4')[0]
        self.assertTrue(c['temporary'])

    def test_scaled_amount(self):
        c = parse_trait('<获得时>获得等同于当前调度中心等级的【炎】层数')[0]
        self.assertEqual(c['amount']['kind'], 'scaled')

    def test_granted_trait_is_not_own_stacking(self):
        k = kinds('<战斗开始时>使身前一格干员获得特质“<开启技能时>使自身已激活的盟约层数+1（每回合至多叠加7层）”')
        self.assertEqual(k, ['grant_trait'])

    def test_amiya_is_amount_modifier(self):
        self.assertIn('stack_amount_modifier', kinds('<战斗中>身前一格干员提升盟约层数时，每次提升的层数额外+1（不受叠层上限影响）'))

    def test_cap_modifier(self):
        self.assertIn('stack_cap_modifier', kinds('<战斗中>周围八格干员每场战斗的叠层上限+30%'))

    def test_equipment_plain_trigger(self):
        c = parse_trait('装备时销毁，并使携带者所属盟约层数+3（无需激活盟约）')[0]
        self.assertEqual(c['triggers'], ['on_equip'])
        self.assertEqual(c['target']['mode'], 'carrier_bonds')
        self.assertFalse(c['requiresActive'])


class BlackboardAgreement(unittest.TestCase):
    """/methodology says the parsed amounts and caps are checked against the game's own trait parameters before every
    release: for each operator (normal and elite) of every version block in the pinned game data, each garrison's
    bond_add_count must be one of the fixed amounts parsed from the trait text, and max_add_count_per_battle one of the
    caps. A balance update that rewords a trait the parser misreads fails here."""

    def test_parsed_traits_match_blackboard(self):
        with open(os.path.join(ROOT, 'raw', 'gamedata', 'autochess_current.json'), encoding='utf-8') as f:
            blocks = json.load(f)['season']
        strip = lambda t: re.sub(r'<@[^>]*>|</>', '', t or '')
        for ver, V in blocks.items():
            gar, chess, n, bad = V.get('garrisonDataDict', {}), V['charChessDataDict'], 0, []
            for cid, sh in V['charShopChessDatas'].items():
                if sh.get('chessType') == 'DIY' or not sh.get('charId'):
                    continue
                for x in (chess.get(cid), chess.get(sh.get('goldenChessId') or '')):
                    if not x:
                        continue
                    text = strip(x.get('desc')) or strip('\n'.join(gar[g]['garrisonDesc'] for g in x.get('garrisonIds') or [] if g in gar))
                    comps = [c for c in parse_trait(text) if c['kind'] == 'add_layers']
                    amounts = {c['amount']['value'] for c in comps if c['amount']['kind'] == 'fixed'}
                    caps = {c['cap']['value'] for c in comps if c.get('cap')}
                    for g in x.get('garrisonIds') or []:
                        bb = {b['key']: b['value'] for b in gar.get(g, {}).get('blackboard', []) if b.get('valueStr') is None}
                        add, cap = bb.get('bond_add_count'), bb.get('max_add_count_per_battle')
                        if add is None and cap is None:
                            continue
                        n += 1
                        if (add is not None and int(add) not in amounts) or (cap is not None and int(cap) not in caps):
                            bad.append(f'{x["chessId"]} {g}: game {add}/{cap}, parsed {sorted(amounts)}/{sorted(caps)}: {text[:60]}')
            self.assertGreater(n, 30, ver)
            self.assertEqual(bad, [], ver)


if __name__ == '__main__':
    unittest.main()

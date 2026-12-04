"""Parse Stronghold Protocol operator trait text into structured mechanism components.

Text comes from game data (charChessDataDict.desc). Every component keeps its raw text; fields that
cannot be derived from the text are left None so downstream code treats them as unknown.
"""
import re

TRIGGERS = [
    ('被动效果', 'passive'), ('拖拽使用', 'active_use'), ('点击使用', 'active_use'),
    ('获得时', 'on_gain'), ('休整期结束时', 'prep_end'), ('进入休整期时', 'prep_start'),
    ('休整期开始时', 'prep_start'), ('战斗开始时', 'battle_start'), ('战斗结束时', 'battle_end'),
    ('战斗中', 'in_battle'), ('售出时', 'on_sell'), ('刷新时', 'on_refresh'), ('开启技能时', 'in_battle'),
]

EVENTS = [  # (regex, event id) — order matters, first match wins
    (r'攻击范围内每有一名我方干员部署', 'ally_deploy_in_range'),
    (r'攻击范围内每有一名敌人(被击倒)', 'enemy_killed_in_range'),
    (r'周围12格每有一名敌人被击倒', 'enemy_killed_around12'),
    (r'每击倒一名敌人或我方干员', 'self_kill_any'),
    (r'每击倒一名敌人', 'self_kill_enemy'),
    (r'(进入|陷入)?冻结', 'enemy_frozen_in_range'),
    (r'触发元素损伤爆发', 'element_burst'),
    (r'陷入恐惧', 'enemy_feared_in_range'),
    (r'沉睡或眩晕', 'sleep_or_stun_around'),
    (r'被击倒(或与(傀儡|替身)发生替换)?', 'self_down'),
    (r'开启技能', 'skill_start'),
    (r'每次造成伤害时', 'deal_damage'),
    (r'部署时|部署后', 'deploy'),
    (r'本回合每获得过一名干员', 'per_char_gained_this_round'),
    (r'本回合每进行过1次刷新', 'per_refresh_this_round'),
    (r'本回合首次主动刷新', 'first_manual_refresh'),
    (r'本回合每消耗3资金', 'per_3_gold_spent'),
    (r'场上每有一名携带装备的干员', 'per_equipped_on_board'),
    (r'整备区每有一名干员', 'per_deck_char'),
    (r'同一行每有1名干员', 'per_char_in_row'),
    (r'场上每有一名不同阶的', 'per_distinct_tier_bond_char'),
    (r'每有一名存活的我方干员', 'per_alive_ally'),
    (r'场上每有一名【[^】]+】干员', 'per_bond_char_on_board'),
    (r'售出价格', 'sell_price'),
    (r'调度中心等级', 'shop_level'),
]

CORE_BONDS = ['炎', '萨尔贡', '维多利亚', '谢拉格', '阿戈尔', '叙拉古', '卡西米尔', '乌萨斯', '伊比利亚', '莱塔尼亚']


PLAIN_TRIGGERS = [('装备时', 'on_equip'), ('休整期结束时', 'prep_end'), ('进入休整期时', 'prep_start'),
                  ('战斗开始时', 'battle_start'), ('每次造成伤害时', 'in_battle'), ('被击倒时', 'in_battle'),
                  ('部署时', 'in_battle'), ('部署后', 'in_battle')]


def triggers_of(line):
    tr = []
    for m in re.finditer(r'<([^<>]+)>', line):
        for k, v in TRIGGERS:
            if m.group(1) == k and v not in tr:
                tr.append(v)
    if not tr:  # equipment / strategy text has no <...> markers
        for k, v in PLAIN_TRIGGERS:
            if k in line and v not in tr:
                tr.append(v)
                break
    return tr or ['passive']


def event_of(line, trig):
    for rx, ev in EVENTS:
        if re.search(rx, line):
            return ev
    return {'on_gain': 'gain', 'prep_end': 'prep_end', 'prep_start': 'prep_start',
            'battle_start': 'battle_start', 'battle_end': 'battle_end', 'on_sell': 'sell',
            'on_refresh': 'refresh'}.get(trig[0], None)


CAP = r'(?:（(每回合|每场战斗|每名干员每回合)(?:至多|最多)叠加(\d+)层）)?'


def stack_components(line):
    """Return list of stacking components found in one trait line."""
    comps = []
    trig = triggers_of(line)
    ev = event_of(line, trig)
    base = {'triggers': trig, 'event': ev, 'raw': line}
    taken = []

    def cap(m, i):
        if m.group(i):
            return {'scope': {'每回合': 'round', '每场战斗': 'battle', '每名干员每回合': 'per_unit_round'}[m.group(i)],
                    'value': int(m.group(i + 1))}
        return None

    # explicit bonds: 【A】【B】(临时)层数+N
    for m in re.finditer(r'((?:【[^】]+】)+)(盟约)?(临时)?层数\+(\d+)' + CAP, line):
        bonds = re.findall(r'【([^】]+)】', m.group(1))
        pre = line[max(0, m.start() - 4):m.start()]
        comps.append({**base, 'kind': 'add_layers', 'target': {'mode': 'explicit', 'bonds': bonds},
                      'amount': {'kind': 'fixed', 'value': int(m.group(4))}, 'cap': cap(m, 5),
                      'temporary': bool(m.group(3)), 'requiresActive': '已激活' in line[:m.start()] or '已激活' in pre})
        taken.append(m.span())
    # relative targets
    REL = [(r'自身(?:以)?及身前一格干员(?:的)?已激活(?:的)?盟约(?:分别)?(?:各)?', 'self_and_front'), (r'自身及身后一格干员(?:的)?已激活(?:的)?盟约(?:分别)?(?:各)?', 'self_and_behind'),
           (r'自身正前方的所有干员所属已激活盟约分别各', 'self_and_front'),
           (r'整备区中?每名干员所在的已激活盟约分别', 'deck_each'),
           (r'当前(?:已)?激活且层数最多的盟约', 'most_layers'),
           (r'随机一个已激活的盟约', 'random_unit_bonds'),
           (r'自身及被召唤干员已激活的盟约', 'self_and_summoned'), (r'整备区每名干员已激活的盟约', 'deck_each'),
           (r'当前已激活且层数最多的盟约', 'most_layers'), (r'已激活的核心盟约', 'all_active_core'), (r'已激活的附加盟约', 'all_active_additional'),
           (r'自身已激活的盟约', 'self_bonds'), (r'自身所属已激活盟约', 'self_bonds'), (r'自身所属盟约', 'self_bonds'),
           (r'携带者所属的已激活盟约', 'carrier_bonds'), (r'携带者所属盟约', 'carrier_bonds'),
           (r'该干员已激活的所有盟约', 'target_unit_bonds'), (r'所有已激活盟约', 'all_active'),
           (r'随机我方干员所属的已激活盟约', 'random_unit_bonds')]
    for rx, mode in REL:
        for m in re.finditer(rx + r'(临时)?(?:叠加)?(?:层数)?\+(\d+)' + CAP, line):
            if any(a <= m.start() < b for a, b in taken):
                continue
            comps.append({**base, 'kind': 'add_layers', 'target': {'mode': mode, 'bonds': CORE_BONDS if mode == 'all_active_core' else []},
                          'amount': {'kind': 'fixed', 'value': int(m.group(2))}, 'cap': cap(m, 3),
                          'temporary': bool(m.group(1)), 'requiresActive': '无需激活' not in line})
            taken.append(m.span())
        # "叠加等同于...的层数"
        for m in re.finditer(rx + r'叠加等同于(.+?)的层数' + CAP, line):
            if any(a <= m.start() < b for a, b in taken):
                continue
            comps.append({**base, 'kind': 'add_layers', 'target': {'mode': mode, 'bonds': []},
                          'amount': {'kind': 'scaled', 'by': m.group(1)}, 'cap': cap(m, 2),
                          'temporary': False, 'requiresActive': True})
            taken.append(m.span())
    for m in re.finditer(r'((?:【[^】]+】)+)(?:盟约)?叠加等同于(.+?)的层数' + CAP, line):
        comps.append({**base, 'kind': 'add_layers', 'target': {'mode': 'explicit', 'bonds': re.findall(r'【([^】]+)】', m.group(1))},
                      'amount': {'kind': 'scaled', 'by': m.group(2)}, 'cap': cap(m, 3), 'temporary': False, 'requiresActive': True})
    m = re.search(r'获得(?:等同于|等于)(.+?)的((?:【[^】]+】)+)层数', line)
    if m:
        comps.append({**base, 'kind': 'add_layers', 'target': {'mode': 'explicit', 'bonds': re.findall(r'【([^】]+)】', m.group(2))},
                      'amount': {'kind': 'scaled', 'by': m.group(1)}, 'cap': None, 'temporary': False, 'requiresActive': False})
    m = re.search(r'转化(\d+)层((?:【[^】]+】)+)临时层数为固定层数', line)
    if m:
        comps.append({**base, 'kind': 'convert_temp_layers', 'target': {'mode': 'explicit', 'bonds': re.findall(r'【([^】]+)】', m.group(2))},
                      'amount': {'kind': 'fixed', 'value': int(m.group(1))}, 'cap': None, 'temporary': False, 'requiresActive': False})
    # per-event scaling marker
    for c in comps:
        c['perEvent'] = bool(re.search(r'每(有|击倒|获得|进行|消耗|次)', line)) or c['event'] in ('skill_start', 'deploy')
        c['worksInDeck'] = '整备区也生效' in line
    return comps


OTHER = [
    (r'每叠加(\d+)层，本干员(攻击力|攻击速度|技力自然回复速度)', 'scale_self_by_layers'),
    (r'每叠加(\d+)层，使自身及周围', 'scale_area_by_layers'),
    (r'每叠加(\d+)层，(本干员部署后|自身及周围|使场上所有敌人)', 'scale_by_layers'),
    (r'每次提升的层数额外', 'stack_amount_modifier'),
    (r'叠层上限', 'stack_cap_modifier'),
    (r'盟约获得强化', 'bond_enhance'),
    (r'触发身前.*“获得时”类效果', 'retrigger_on_gain'),
    (r'特质与其相同', 'copy_trait'),
    (r'获得特质', 'grant_trait'),
    (r'免费刷新|特殊刷新', 'economy_refresh'),
    (r'资金', 'economy_gold'),
    (r'购买价格|售出价格', 'economy_price'),
    (r'获得(一|两|1|2)件|获得一枚|获得两枚|随机装备|精锐版本', 'equipment_gain'),
    (r'特殊招募|随机获得一名|获得1个|获得一名|获得一个|获得两个|获得2个|获得1名|获取当前调度中心', 'unit_gain'),
    (r'最大可部署人数', 'board_size'),
    (r'合成精锐', 'merge_rule'),
    (r'召唤整备区', 'summon_from_deck'),
    (r'弱点伤害', 'damage_type'),
    (r'寒冷|移动速度|侵蚀损伤', 'debuff'),
    (r'回复\d+点技力|技力', 'sp_support'),
    (r'再部署时间', 'redeploy'),
    (r'攻击力和生命上限', 'stat_bonus'),
]


def parse_trait(text):
    """Split trait text into lines and classify. Returns list of components."""
    if not text:
        return []
    out = []
    # a new clause starts at a line break, or at “；” followed by the next trigger tag (哈洛德, 12.02:
    # “<获得时>自身所属盟约层数+4（无需激活盟约）；<战斗中>…”) — merging them would give the on-gain part in_battle too
    lines = [l.strip(' ；;') for l in re.split(r'\n|；\s*\n|；\s*(?=<)', text) if l.strip(' ；;')]
    # merge "（晋升为精锐状态时…）" note lines into the previous one
    merged = []
    for l in lines:
        if merged and l.startswith('（'):
            merged[-1] += l
        elif merged and not re.match(r'<', l) and merged[-1].startswith('<') and not stack_components(l) and '获得时' not in l:
            merged[-1] += ' ' + l
        else:
            merged.append(l)
    for l in merged:
        # text inside “…” describes an effect granted to ANOTHER unit (e.g. 华法琳): never parse it as own stacking
        own = re.sub(r'“[^”]*”', '“…”', l) if '获得特质' in l else l
        sc = stack_components(own)
        out.extend(sc)
        for rx, kind in OTHER:
            m = re.search(rx, l)
            if m and not (sc and kind in ('economy_price', 'unit_gain')):
                c = {'kind': kind, 'triggers': triggers_of(l), 'event': event_of(l, triggers_of(l)), 'raw': l}
                bonds = re.findall(r'【([^】]+)】', l)
                if bonds: c['bonds'] = bonds
                if kind.startswith('scale') and m.groups():
                    c['perLayers'] = int(m.group(1))
                out.append(c)
                break
    return out
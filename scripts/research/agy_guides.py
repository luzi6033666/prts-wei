#!/usr/bin/env python3
"""Turn community material into ONE coherent playbook per archetype with agy, then verify against originals.

Material: one-image-guide transcripts (skimg:, primary), Skland post text, top Bilibili descriptions.
Every item must carry >=1 citation {post_id, quote}; quote must be a verbatim (whitespace/punct-insensitive)
substring of that post, otherwise the item is dropped. Operator names belonging only to earlier seasons are flagged.
Example videos are attached below each guide: videos cited in the body first, then other videos only if their
title/description carries the archetype's core strategy/bond terms (variant-only videos are labelled), by play count.

verify also applies raw/community/guides/overrides.json (manual corrections, each with reason + evidence; quotes and
game-data refs are re-checked) and runs automated checks (see check_guide); results go to guides.json (_meta.checks)
and raw/community/guides/checks.json.

usage: agy_guides.py run [--model M] [--shard i/n] [--only community.002,...]   -> raw/community/guides/<id>.out
       agy_guides.py verify [--no-overrides] [--dry]                           -> data/curated/<season>/guides.json
"""
import glob, json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SEASON = 'regulation-s1'
COM = os.path.join(ROOT, 'raw', 'community')
OUTD = os.path.join(COM, 'guides')
CUR = os.path.join(ROOT, 'data', 'curated', SEASON)
SD = os.path.join(ROOT, 'data', 'seasons', SEASON)
MAX_CHARS = 32000

# Mechanism note (B, unpacked). Module-level so tests import the SAME source of truth instead of a
# drifting hardcoded literal (review-phase9-visual S1). ISO_LONG_RE matches the canonical note AND
# override-rewritten variants that append section-specific facts before 「——解包数据，B）」,
# e.g. 「；转萨尔贡用「萨尔贡浓茶」、转精准用「精准狙击镜」」.
ISO_NOTE = '（机制注：单件主题装备不提供盟约，须与「变形同构体」同时携带才视为对应盟约成员——解包数据，B）'
ISO_SHORT = '（单件不提供盟约，须与「变形同构体」同装）'
# `.*?` (not `[^）]*?`): a rewritten note may contain a full-width ） before the closing anchor (review-phase10-data S5)
ISO_LONG_RE = re.compile(r'（机制注：单件主题装备不提供盟约.*?——解包数据，B）')


def cap_full_notes(strings):
    """Deduplicate full mechanism notes per guide WITHOUT dropping sourced facts (data > readability).

    `strings`: ordered prose fields of one guide; returns a same-length list.
    - Match BOTH the canonical ISO_NOTE and override-rewritten long notes via ISO_LONG_RE
      (review-phase9-data finding 1: exact-string cap_full missed rewritten variants).
    - Every kept note is preserved byte-for-byte (the original matched substring), NEVER rebuilt
      from ISO_NOTE — so a rewritten variant keeps its unique 「装备→盟约」 mapping facts
      (general-purpose-1 caveat: `head + ISO_NOTE` reconstruction would silently delete them).
    - Choose ONE survivor, preferring a rewritten (fact-carrying) note: the first rich note if any,
      else the first pure note. Keep it verbatim.
    - All non-survivor PURE canonical duplicates collapse to ISO_SHORT. A second rich note, if one
      ever appears, is kept verbatim too (data accuracy wins over the ≤1 readability invariant);
      the pattern-based test then flags it for human review instead of mangling data.
    - Order-independent: a pure note appearing before a rich note cannot cause data loss.
    """
    occ = []
    for i, s in enumerate(strings):
        if isinstance(s, str):
            for m in ISO_LONG_RE.finditer(s):
                occ.append((i, m.group(0)))
    if len(occ) <= 1:
        return list(strings)
    rich = [k for k, (_, t) in enumerate(occ) if t != ISO_NOTE]
    pure = [k for k, (_, t) in enumerate(occ) if t == ISO_NOTE]
    keep = rich[0] if rich else pure[0]
    decision = [t if (k == keep or t != ISO_NOTE) else ISO_SHORT for k, (_, t) in enumerate(occ)]
    it = iter(decision)
    return [ISO_LONG_RE.sub(lambda m: next(it), s) if isinstance(s, str) else s for s in strings]


def jl(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def norm(s):
    return re.sub(r'[\s，。、；：！？,.;:!?“”"\'（）()【】\[\]～~·…—\-*#|>]+', '', s or '')


def sid_to_pid(sid):
    x = sid[4:]
    a, b = x.split('-', 1)
    return a + ':' + b


def strat_initiators():
    return {x['id']: (x.get('initiator') or '').strip('“”') for x in jl(os.path.join(SD, 'strategies.json'))}


SUFFIX = re.compile(r'[（(].*?[)）]|流派$|体系$|流$')


def keywords(item, strat_init):
    ks = [SUFFIX.sub('', k) for k in [item['name']] + list(item.get('aliases') or [])]
    inits = [strat_init.get(s['id'], '') for s in item.get('strategies', []) if s.get('id')]
    bonds_ = [b['raw'] for b in item.get('bonds', []) if b.get('id')]
    return [k for k in ks if len(k) >= 2], [i for i in inits if len(i) >= 2], bonds_[:3]


def matches(title, item, strat_init):
    ks, inits, bonds_ = keywords(item, strat_init)
    t = title or ''
    if any(k in t for k in ks):
        return True
    return any(i in t for i in inits) and any(b in t for b in bonds_)


def material(item, idx, strat_init):
    pids = [sid_to_pid(s['sourceId']) for s in item['sources'] if s['sourceId'].startswith(('src-bili-', 'src-skland-', 'src-skimg-'))]
    pids += [k for k, v in idx.items() if k.startswith(('skland:', 'skimg:')) and matches(v['title'], item, strat_init)]
    pids = [p for p in dict.fromkeys(pids) if p in idx]
    extra = []
    for p in pids:
        if p.startswith('skland:'):
            extra += [k for k in idx if k.startswith('skimg:' + p[7:] + '_')]
        if p.startswith('skimg:'):
            q = 'skland:' + p[6:].rsplit('_', 1)[0]
            if q in idx:
                extra.append(q)
    pids = list(dict.fromkeys(pids + extra))
    bili = sorted([p for p in pids if p.startswith('bili:')], key=lambda p: -len(idx[p]['text']))[:8]
    pids = [p for p in pids if not p.startswith('bili:')] + bili
    pids.sort(key=lambda p: (0 if p.startswith('skimg:') else 1 if p.startswith('skland:') else 2, -len(idx[p]['text'])))
    out, used, size = [], [], 0
    for p in pids:
        d = idx[p]
        block = f"<<<POST id={p} date={d['date']} author={d['author']} title={d['title']}>>>\n{d['text'][:9000]}\n<<<END {p}>>>\n"
        if size + len(block) > MAX_CHARS and out:
            continue
        out.append(block); used.append(p); size += len(block)
    return ''.join(out), used


PROMPT = """你是明日方舟「卫戍协议·规程」（2026-11-08 开放）攻略作者。只阅读当前目录的 material.txt（用 read_file 完整读取，长文件分段读完），不要联网，不要使用文件以外的知识。
目标打法：{NAME}（又称：{ALIASES}）。素材以“一图流”攻略图片的 AI 转录（id 以 skimg: 开头，最重要）为主，另有帖子正文和视频简介。
任务：先吃透这些一图流的思路，再写出一套【完整、可照着打】的玩法攻略——是一套统一的打法，而不是把各作者观点逐条罗列。写法要求：
- 以一图流为主线组织内容；其他素材只用来补充细节；
- 用你自己的话讲清楚：核心思路 → 每个阶段上什么人 → 每个回合/几本做什么（升本时机、留钱、D牌、冻结、找谁卖谁、何时转型）→ 关键干员与替代 → 装备 → 站位；
- 作者间明显分歧时，在 cautions 里用一两句话说明，不要在正文里反复对比；
- 不写素材里没有的内容；没有依据的字段给空数组；
- 每个条目都必须附 cites（post_id 为素材中的 id；quote 为该帖原文中连续出现的原句片段，逐字复制，8~80 字），用于出处核对；
- 若素材显示有不同变种（同一策略转不同核心盟约、不同升本节奏），写入 variants；
- 玩家常用昵称（来自本站昵称词典 aliases.json；同一干员的昵称与正式名是【同一个人】，不要当成两名干员、两种变种或两种观点）：{NICKNAMES}
- 以下名字在本赛季是策略发起人、不是可上场的干员：{INITIATORS}。写阵容/干员时不要把它们当干员（写策略名）；
- operators/name/substitutes 字段请写【正式名】；不确定昵称指谁时保留原文写法，并在正文注明“对应干员未确认”，不要自行扩写全称；替代干员不能是该干员本人；
- 一图流里的表格列（如“栏位 1/2/3”）、罗马数字（阶级）和数字（等级等）是 AI 转录的排版，不代表站位；
- 只写干员确实属于的盟约（以素材原文为准，不确定就不写）；
- 有些阵容需要“自选干员”（玩家自带的 5/6 星干员，如火陈），写干员名时在后面加“（自选）”。
只输出一个 JSON 对象（不要 markdown 代码块）：
{"summary":"<=80字，这套打法是什么、靠什么赢","applicable":"适用条件（策略/开局/难度）或 null",
 "core_idea":[{"text":"...","cites":[{"post_id":"...","quote":"..."}]}],
 "lineups":[{"stage":"前期|中期|成型（可写回合/本数）","operators":["干员名"],"note":"这一阶段的要点","cites":[]}],
 "timeline":[{"when":"如 第1-3回合 / 一本","do":"具体操作","cites":[]}],
 "key_operators":[{"name":"干员名","role":"作用","substitutes":["替代干员名"],"cites":[]}],
 "equipment":[{"text":"...","cites":[]}],
 "placement":[{"text":"...","cites":[]}],
 "variants":[{"name":"变种名","difference":"与主线打法的区别","cites":[]}],
 "cautions":[{"text":"注意事项/分歧/ban位应对","cites":[]}]}"""


def _nick():
    sys.path.insert(0, os.path.join(ROOT, 'scripts', 'build'))
    import nicknames
    return nicknames


def nickname_hints():
    """Prompt text generated from data/curated/<season>/aliases.json via scripts/build/nicknames.py."""
    nm = _nick()
    rv = nm._get()
    groups = {}
    for it in jl(os.path.join(CUR, 'aliases.json')).get('items', []):
        if it.get('basis') == 'name-part':
            continue
        ids = it.get('entityIds') or ([it['entityId']] if it.get('entityId') else [])
        if not ids:
            continue
        label = '+'.join(rv.label.get(i, i) for i in ids)
        groups.setdefault(label, []).extend(a for a in it.get('aliases', []) if a not in groups.get(label, []))
    nk = '，'.join('/'.join(v) + '=' + k for k, v in groups.items())
    unres = jl(os.path.join(CUR, 'aliases.json')).get('_meta', {}).get('unresolved', [])
    if unres:
        nk += '；对应干员未确认（保留原文写法）：' + '、'.join(u['alias'] for u in unres)
    op_names = {norm(o['name']) for o in jl(os.path.join(SD, 'operators.json'))}
    if os.path.exists(os.path.join(SD, 'diy.json')):  # 自选候选 (百炼嘉维尔、陈…) are operators too
        op_names |= {norm(c['name']) for c in jl(os.path.join(SD, 'diy.json'))['candidates']}
    ini = '，'.join(f"{(s.get('initiator') or '').strip('“”')}=策略「{s['name']}」的发起人"
                   for s in jl(os.path.join(SD, 'strategies.json'))
                   if s.get('initiator') and norm(s['initiator'].strip('“”')) not in op_names)
    return nk, ini


def run(model, shard, only):
    os.makedirs(OUTD, exist_ok=True)
    idx = jl(os.path.join(COM, 'corpus', 'corpus_index.json'))
    items = jl(os.path.join(CUR, 'community.json'))['items']
    si = strat_initiators()
    i, n = map(int, shard.split('/'))
    for k, it in enumerate(items):
        if k % n != i or (only and it['id'] not in only):
            continue
        out = os.path.join(OUTD, it['id'] + '.out')
        mat, pids = material(it, idx, si)
        if len(mat) < 400:
            print(it['id'], 'too little material', flush=True); continue
        sig = '\n'.join(pids)
        if os.path.exists(out) and '"core_idea"' in open(out, encoding='utf-8').read() and os.path.exists(out + '.pids') and open(out + '.pids', encoding='utf-8').read() == sig:
            continue
        with tempfile.TemporaryDirectory() as td:
            open(os.path.join(td, 'material.txt'), 'w', encoding='utf-8').write(mat)
            nk, ini = nickname_hints()
            prompt = (PROMPT.replace('{NAME}', it['name']).replace('{ALIASES}', '、'.join(it.get('aliases') or []) or '无')
                      .replace('{NICKNAMES}', nk).replace('{INITIATORS}', ini))
            if not (it.get('aliases') or []):
                prompt = prompt.replace('（又称：无）', '')
            try:
                r = subprocess.run(['agy', '-p', prompt, '--model', model, '--output-format', 'text', '--dangerously-skip-permissions'],
                                   cwd=td, capture_output=True, text=True, timeout=1800)
            except subprocess.TimeoutExpired:
                print(it['id'], 'timeout', flush=True); continue
        open(out, 'w', encoding='utf-8').write(r.stdout)
        open(out + '.pids', 'w', encoding='utf-8').write(sig)
        print(it['id'], it['name'], len(r.stdout), r.stderr.strip()[-120:], flush=True)


def extract(text):
    i = text.find('{')
    while i >= 0:
        for j in range(len(text), i, -1):
            if text[j - 1] != '}':
                continue
            try:
                d = json.loads(text[i:j])
                if isinstance(d, dict) and 'core_idea' in d:
                    return d
            except json.JSONDecodeError:
                continue
        i = text.find('{', i + 1)
    return None


OVR_P = os.path.join(OUTD, 'overrides.json')
CHECKS_P = os.path.join(OUTD, 'checks.json')
SECTIONS = ['core_idea', 'lineups', 'timeline', 'key_operators', 'equipment', 'placement', 'variants', 'cautions']
TEXT_FIELDS = {'core_idea': ['text'], 'lineups': ['stage', 'note'], 'timeline': ['when', 'do'], 'key_operators': ['role'],
               'equipment': ['text'], 'placement': ['text'], 'variants': ['name', 'difference'], 'cautions': ['text']}
RESIDUE = re.compile(r'[（(]\s*又称[:：]\s*无\s*[)）]')
# single-character faction abbreviations that only count right after a number ("3卡", "6乌", "两叙")
BOND_ABBR = {'卡': 'bond.kazimierzShip', '乌': 'bond.ursusShip', '叙': 'bond.siracusaShip', '莱': 'bond.lethaniaShip',
             '萨': 'bond.sargonShip', '谢': 'bond.kjeragShip', '维': 'bond.victoriaShip', '伊': 'bond.iberiaShip',
             '阿': 'bond.egirShip', '协防': 'bond.emptyShip', '奥数': 'bond.arcaneShip', '卡西': 'bond.kazimierzShip',
             '莱塔': 'bond.lethaniaShip'}
CN_NUM = {'一': 1, '二': 2, '两': 2, '双': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9}
CLAIM_VERB = re.compile(r'(同时具备|同时属于|具备|属于|自带|兼具|拥有|身兼|双户口|户口|同时提供|提供|凑齐|补齐|补足)')
TEAM_VERB = {'凑齐', '补齐', '补足'}  # only a membership claim when the key operator itself is the subject
CONVERT = re.compile(r'转|装备|同构|变形|小鼓|呼吸器|竞技旗|正装|浓茶|骨刺刀|重刃|重锤|短刀|不融冰|狙击镜|手雷|调和')
ALIAS_OK_BEFORE = re.compile(r'(原文|写作|又称|也叫|也写|昵称|即|简称)[^，。；]{0,4}$')


def _get_path(obj, path):
    for k in path.split('.'):
        obj = obj.get(k) if isinstance(obj, dict) else None
    return obj


def load_overrides(idx, game):
    """Each edit: guide, section, op (delete|edit|append|set|replace|replaceAll), match, reason, evidence[].
    evidence = corpus post ids (must exist) and/or entity ids (op./strat./bond./alias.). Fails hard if malformed."""
    if not os.path.exists(OVR_P):
        return []
    edits = jl(OVR_P).get('edits', [])
    alias_ids = {a['id'] for a in jl(os.path.join(CUR, 'aliases.json')).get('items', [])}
    bad = []
    for i, e in enumerate(edits):
        if not e.get('guide') or not e.get('op') or not e.get('reason') or not e.get('evidence'):
            bad.append(f'#{i} missing guide/op/reason/evidence')
            continue
        for ev in e['evidence']:
            if not (ev in idx or ev in game or ev in alias_ids):
                bad.append(f'#{i} {e["guide"]}: unknown evidence {ev}')
        new_cites = list(e.get('addCites') or []) + list((e.get('set') or {}).get('cites') or []) + list((e['value'] if isinstance(e.get('value'), dict) else {}).get('cites') or [])
        for c in new_cites:  # quotes added by hand must be verbatim, like agy's
            pid = c.get('post_id')
            if pid not in idx or len(norm(c.get('quote'))) < 6 or norm(c.get('quote')) not in norm(idx[pid]['text']):
                bad.append(f'#{i} {e["guide"]}: cite not verbatim in {pid}: {c.get("quote")}')
    if bad:
        raise SystemExit('overrides.json invalid:\n  ' + '\n  '.join(bad))
    return edits


def load_video_overrides(vids, idx):
    """Video-level manual fixes (drop / clearVariant / setVariant / setBranch). Videos are picked after
    the text overrides, so they live in a separate list. setBranch marks a video as belonging to a
    DIFFERENT playstyle (branch), shown as a 分支 badge. guide uses community.NNN, same as edits.
    Evidence must be a corpus post id (or a bvid present in bili_videos.json). Fails hard if malformed."""
    if not os.path.exists(OVR_P):
        return []
    out = []
    for i, e in enumerate(jl(OVR_P).get('videoOverrides', [])):
        if not e.get('guide') or not e.get('reason') or not e.get('evidence'):
            raise SystemExit(f'videoOverrides #{i}: missing guide/reason/evidence')
        if not any(e.get(k) for k in ('drop', 'clearVariant', 'setVariant', 'setBranch')):
            raise SystemExit(f'videoOverrides #{i}: no drop/clearVariant/setVariant/setBranch')
        for ev in e['evidence']:
            if not (ev in idx or ev in vids or 'bili:' + ev in idx):
                raise SystemExit(f'videoOverrides #{i}: unknown evidence {ev}')
        bs = (list(e.get('drop') or []) + list(e.get('clearVariant') or [])
              + list((e.get('setVariant') or {}).keys()) + list((e.get('setBranch') or {}).keys()))
        for b in bs:
            if b not in vids:
                raise SystemExit(f'videoOverrides #{i}: bvid not in bili_videos.json: {b}')
        out.append(e)
    return out


def apply_overrides(gid, d, edits, stale):
    applied = []

    def hit(x, m):
        for k, v in (m or {}).items():
            xv = x.get(k)
            if isinstance(xv, list):
                if v not in xv:
                    return False
            elif not isinstance(xv, str) or v not in xv:
                return False
        return True

    def walk(o, pairs, cnt):
        if isinstance(o, str):
            for a, b in pairs:
                if a in o:
                    cnt[0] += o.count(a); o = o.replace(a, b)
            return o
        if isinstance(o, list):
            return [walk(v, pairs, cnt) for v in o]
        if isinstance(o, dict):
            return {k: (v if k == 'cites' else walk(v, pairs, cnt)) for k, v in o.items()}
        return o

    for e in edits:
        if e['guide'] != gid:
            continue
        op, sec, rec = e['op'], e.get('section'), {'section': e.get('section'), 'op': e['op'], 'reason': e['reason'], 'evidence': e['evidence']}
        if e.get('match'):
            rec['match'] = e['match']
        if op == 'replaceAll':
            cnt = [0]
            for k in list(d.keys()):
                d[k] = walk(d[k], e['replace'], cnt)
            if not cnt[0]:
                stale.append({'guide': gid, 'edit': e, 'why': 'no occurrence'}); continue
            rec['count'] = cnt[0]
        elif sec in ('summary', 'applicable'):
            if op == 'set':
                d[sec] = e['value']
            else:
                miss = [a for a, b in e['replace'] if a not in (d.get(sec) or '')]
                if miss:
                    stale.append({'guide': gid, 'edit': e, 'why': 'text not found: ' + miss[0]}); continue
                for a, b in e['replace']:
                    d[sec] = d[sec].replace(a, b)
        elif op == 'append':
            d.setdefault(sec, []).append(dict(e['value'], _corrected=True))
        else:
            lst = d.get(sec) or []
            hits = [x for x in lst if hit(x, e.get('match'))]
            if len(hits) != 1:
                stale.append({'guide': gid, 'edit': e, 'why': f'{len(hits)} items match'}); continue
            x = hits[0]
            if op == 'delete':
                lst.remove(x)
            else:
                miss = [r for r in e.get('replace', []) if r[1] not in (x.get(r[0]) or '')]
                if miss:
                    stale.append({'guide': gid, 'edit': e, 'why': 'text not found: ' + miss[0][1]}); continue
                for f, a, b in e.get('replace', []):
                    x[f] = x[f].replace(a, b)
                for k, v in (e.get('set') or {}).items():
                    x[k] = v
                for k, vals in (e.get('listRemove') or {}).items():
                    x[k] = [n for n in x.get(k) or [] if n not in vals]
                for k, vals in (e.get('listAdd') or {}).items():
                    x[k] = (x.get(k) or []) + [v for v in vals if v not in (x.get(k) or [])]
                if e.get('dropCites'):
                    x['cites'] = [c for c in x.get('cites') or [] if not any(s == c.get('post_id') or s in (c.get('quote') or '') for s in e['dropCites'])]
                if e.get('addCites'):
                    x['cites'] = (x.get('cites') or []) + e['addCites']
                if e.get('gameRefs'):
                    x['gameRefs'] = e['gameRefs']
                x['_corrected'] = True
        applied.append(rec)
    return applied


def verify(use_overrides=True, dry=False):
    idx = jl(os.path.join(COM, 'corpus', 'corpus_index.json'))
    ntext = {k: norm(v['text']) for k, v in idx.items()}
    items = {it['id']: it for it in jl(os.path.join(CUR, 'community.json'))['items']}
    ops_cur = jl(os.path.join(SD, 'operators.json'))
    strats = jl(os.path.join(SD, 'strategies.json'))
    diy_c = jl(os.path.join(SD, 'diy.json'))['candidates'] if os.path.exists(os.path.join(SD, 'diy.json')) else []
    game = {o['id']: o for o in ops_cur} | {s['id']: s for s in strats} | {c['id']: c for c in diy_c}
    bond_ids_of = {o['id']: set(o.get('bondIds') or []) for o in ops_cur}
    bond_ids_of.update({c['id']: set(c.get('bondIds') or []) | set(c.get('altBondIds') or []) for c in diy_c})
    cur_names = {o['name'] for o in ops_cur}
    old = set()
    for s in ('alliance-1', 'alliance-2'):
        p = os.path.join(ROOT, 'data', 'seasons', s, 'operators.json')
        if os.path.exists(p):
            old |= {o['name'] for o in jl(p)}
    _pp = os.path.join(ROOT, 'raw', 'prts_operator_pages.json')
    all_ops = set(jl(_pp)['titles']) if os.path.exists(_pp) else set()  # PRTS 分类:干员 (all operators ever)
    old_only = [n for n in sorted(old - cur_names, key=len, reverse=True) if len(n) >= 2]
    _dn = {c['name'] for c in diy_c}
    old_only = [n for n in old_only if n not in _dn]  # valid 自选 6★ are not 'old season' names
    old_only = [n for n in old_only if not any(n in r and n != r for r in cur_names)]  # e.g. 格雷伊 ⊂ 承曦格雷伊
    strip_names = sorted(cur_names | _dn | {v['author'] for v in idx.values() if v.get('author')} | {'号角鸽'}, key=len, reverse=True)

    def old_names(text):
        t = text or ''
        for n in strip_names:
            if n:
                t = t.replace(n, '　')
        return [n for n in old_only if n in t]

    nick = _nick()
    rv = nick._get()
    op_by_name = {o['name']: o['id'] for o in ops_cur}
    op_by_name.update({o['name'].strip('“”'): o['id'] for o in ops_cur})
    vids = {v['bvid']: v for v in jl(os.path.join(COM, 'bili_videos.json'))['videos']}
    si = strat_initiators()
    stats = {'guides': 0, 'items': 0, 'kept': 0}
    checks = {k: 0 for k in ['overrides_applied', 'overrides_stale', 'self_substitute_removed', 'duplicate_key_operator_merged',
                             'alias_as_distinct_variant_dropped', 'alias_as_distinct_flagged', 'bond_claim_contradicted_dropped',
                             'bond_count_short_flagged', 'strategy_name_as_operator', 'strategy_unit', 'old_or_offroster_names',
                             'unresolved_names', 'official_name_backfilled', 'residue_removed', 'videos_dropped_irrelevant',
                             'videos_variant_labelled', 'game_refs_invalid', 'conversion_isomorph_noted', 'headcount_flagged']}
    report = []
    game_err = []
    # Mechanism (B, unpacked): only 变形同构体 (trap_1073_acarm073) has canGiveBond=true; a themed item such as
    # 莱塔尼亚小鼓 only decides WHICH bond the 同构体 grants when both are carried (skimg:6467449_2「变形同构体盟约条件」).
    _eq = jl(os.path.join(ROOT, 'data', 'seasons', 'regulation-s1', 'equipment.json'))
    _eq = _eq if isinstance(_eq, list) else _eq.get('equipment', [])
    _theme = sorted({e['name'] for e in _eq if e.get('themeBondId') and '同构' not in e['name']}, key=len, reverse=True)
    _short = ['小鼓', '狙击镜', '转职球', '转职道具', '转职装备']
    _conv = re.compile('(' + '|'.join(map(re.escape, _theme + _short)) + ')[^；。;]{0,16}?转(职|成|为|奥术|精准|莱塔|灵巧|炎|乌萨斯)|转职[^；。;]{0,12}?(' + '|'.join(map(re.escape, _theme + _short)) + ')')
    # ISO_NOTE / ISO_SHORT / ISO_LONG_RE are module-level (see top): shared with test_guides.py,
    # so the invariant test cannot silently drift from what verify() emits.
    # Community garbles the official item name 变形同构体 as 变形异构体 / 同构异形体. Normalize it in
    # our own prose, but NEVER inside a verbatim quote (「…」/“…”/"…") — those must stay as the source wrote them.
    QUOTE_SPAN = re.compile(r'「[^」]*」|“[^”]*”|"[^"]*"')
    GARBLE = [('同构异形体', '变形同构体'), ('变形异构体', '变形同构体')]

    def norm_item_names(t):
        res, last = [], 0
        for m in QUOTE_SPAN.finditer(t):
            seg = t[last:m.start()]
            for a, b in GARBLE:
                seg = seg.replace(a, b)
            res.append(seg); res.append(m.group(0))  # quoted span untouched
            last = m.end()
        tail = t[last:]
        for a, b in GARBLE:
            tail = tail.replace(a, b)
        res.append(tail)
        # e.g. raw "变形异构体（变形同构体/转职蛋）" -> "变形同构体（转职蛋）"
        return re.sub(r'变形同构体（变形同构体[/／]', '变形同构体（', ''.join(res))

    def isomorph_note(t, short=False):
        if '同构' in t or ISO_NOTE in t or ISO_SHORT in t or not _conv.search(t):
            return t
        return t + (ISO_SHORT if short else ISO_NOTE)
    edits = load_overrides(idx, game) if use_overrides else []
    video_ov = load_video_overrides(vids, idx) if use_overrides else []
    checks['video_overrides_applied'] = 0
    stale = []

    def ok_cites(cites):
        good = []
        for c in cites or []:
            pid, q = c.get('post_id'), norm(c.get('quote'))
            if pid in idx and len(q) >= 6 and q in ntext[pid]:
                good.append({'postId': pid, 'quote': c['quote']})
        return good

    def ok_game_refs(refs, gid):
        good = []
        for r in refs or []:
            ent = game.get(r.get('entityId'))
            val = _get_path(ent, r.get('field', '')) if ent else None
            if isinstance(val, str) and norm(r.get('quote')) and norm(r['quote']) in norm(val):
                good.append({'entityId': r['entityId'], 'field': r['field'], 'quote': r['quote']})
            else:
                checks['game_refs_invalid'] += 1; game_err.append({'guide': gid, 'ref': r})
        return good

    diy_names = {c['name']: c['id'] for c in diy_c}
    # OCR / spelling corrections against the current roster: unique 1-char substitution (same length),
    # or unique containment (格雷伊 ⊂ 承曦格雷伊). Explicit map for the rest; all corrections are shown in the UI.
    MANUAL = {'罗比多': '罗比菈塔', '克里斯汀': 'Miss.Christine', '克里斯汀小姐': 'Miss.Christine'}
    roster = [o['name'] for o in ops_cur]
    unres_alias = {norm(u['alias']): u for u in jl(os.path.join(CUR, 'aliases.json')).get('_meta', {}).get('unresolved', [])}

    def correct(n):
        if n in MANUAL: return MANUAL[n]
        same = [r for r in roster if len(r) == len(n) and len(n) >= 2 and sum(a != b for a, b in zip(r, n)) == 1]
        if len(same) == 1: return same[0]
        cont = [r for r in roster if len(n) >= 3 and n in r and r != n]
        if len(cont) == 1: return cont[0]
        return None

    def strat_of(n):
        """Strategy name / '<发起人>策略' / bare initiator (芬) -> strategy id, unless the name is an operator."""
        r = nick.resolve(n) or {}
        ids = r.get('entityIds') or []
        if ids and all(i.startswith('strat.') for i in ids) and len(ids) == 1:
            return ids[0]
        return rv.initiators.get(nick.norm(n))

    def opref(n):
        raw = (n or '').strip()
        mark_diy = '自选' in raw
        n = re.sub(r'[（(].*?[)）]', '', raw).strip()
        eid, fixed = op_by_name.get(n), None
        if not eid:
            rr = nick.resolve(n) or {}
            if (rr.get('entityId') or '').startswith(('op.', 'diy.')):
                eid = rr['entityId']
        if not eid and n in diy_names:
            eid = diy_names[n]
        if not eid:
            c = correct(n)
            if c:
                fixed, eid = c, op_by_name.get(c)
        if not eid:
            sid = strat_of(n)
            if sid:
                s = game[sid]
                unit = '特殊干员' in (s.get('effect') or '')
                out = {'name': s['name'] if not unit else n, 'id': None, 'diy': False, 'entityId': sid,
                       'kind': 'strategy-unit' if unit else 'strategy'}
                if not unit and nick.norm(n) != nick.norm(s['name']):
                    out['original'] = n
                out['note'] = (f"策略「{s['name']}」（发起人{(s.get('initiator') or '').strip('“”')}）赠送的特殊干员；该单位的正式名未确认" if unit
                               else f"策略「{s['name']}」（发起人{(s.get('initiator') or '').strip('“”')}），不是干员")
                return out
        eid = eid if (eid or '').startswith(('op.', 'diy.')) else None
        if eid:
            label = rv.label.get(eid)
            if label and label != (fixed or n):
                fixed = label
        out = {'name': fixed or n, 'id': eid if (eid or '').startswith('op.') else None,
               'diy': (eid or '').startswith('diy.') or (mark_diy and not (eid or '').startswith('op.')), 'entityId': eid}
        if fixed and nick.norm(fixed) != nick.norm(n):
            out['original'] = n
        if out['diy'] and not (eid or '').startswith('diy.'): out['diyUnverified'] = True
        if not eid:
            if n in all_ops or n in old:
                out['offRoster'] = True  # a real operator name that is not in this season's roster
            else:
                out['unresolved'] = True
                out['note'] = '原文昵称，对应干员未确认' if nick.norm(n) in unres_alias or len(n) <= 3 else '原文写法，对应干员未确认'
        return out

    def keep(lst, fields, gid):
        out = []
        for x in lst or []:
            stats['items'] += 1
            cites = ok_cites(x.get('cites'))
            if not cites:
                continue
            y = {k: x.get(k) for k in fields}
            for k, v in list(y.items()):
                if isinstance(v, str) and RESIDUE.search(v):
                    y[k] = RESIDUE.sub('', v); checks['residue_removed'] += 1
            blob = ' '.join(str(v) for v in y.values() if isinstance(v, str)) + ' ' + ' '.join(x.get('operators') or []) + ' ' + ' '.join(x.get('substitutes') or [])
            flags = old_names(blob)
            y['cites'] = cites
            if x.get('gameRefs'):
                y['gameRefs'] = ok_game_refs(x['gameRefs'], gid)
            if x.get('_corrected'):
                y['corrected'] = True
            if flags:
                y['oldSeasonNames'] = flags
            out.append(y); stats['kept'] += 1
        return out

    def mentions(text):
        return [(i, j, s, r) for i, j, s, r in nick.find_mentions(text or '')]

    def item_texts(sec, x):
        return [(f, x.get(f)) for f in TEXT_FIELDS[sec] if isinstance(x.get(f), str)]

    def bond_claims(text, subject):
        """Clauses like 'X 属于/具备/自带 <bonds>' or 'X（<bonds>）' -> [(opId, bondId)]"""
        out = []
        for clause in re.split(r'[，。；;！!？?\n]', text or ''):
            if not clause or CONVERT.search(clause):
                continue
            ms = mentions(clause)
            m = CLAIM_VERB.search(clause)
            if m and re.search(r'(不|非|没|无|并不)$', clause[:m.start()]):
                m = None  # '不属于…' is a negative statement
            if m:
                before = [(i, j, r['entityId']) for i, j, s, r in ms if j <= m.start() and (r.get('entityId') or '').startswith(('op.', 'diy.'))]
                group = []
                if before:  # '流明、华法琳凑齐…' -> the claim is about the listed operators together
                    group = [before[-1]]
                    for x in reversed(before[:-1]):
                        if re.fullmatch(r'[\s、/与和及,，]*', clause[x[1]:group[0][0]]):
                            group.insert(0, x)
                        else:
                            break
                sub = tuple(x[2] for x in group) if group else (
                    (subject,) if subject and not any((r.get('entityId') or '').startswith(('op.', 'diy.')) for i, j, s, r in ms) else None)
                if group and m.group(1) in TEAM_VERB:
                    sub = None
                if sub:
                    pos = m.end()
                    for i, j, s, r in ms:  # bonds directly after the verb, separated only by list punctuation
                        if i < m.end():
                            continue
                        gap = clause[pos:i]
                        if not (re.fullmatch(r'[\s、/与和及,，+＋【】“”「」0-9一二三四五六两双]*', gap) or (pos == m.end() and re.fullmatch(r'[了着有为是\s【“「]{0,2}', gap))):
                            break
                        ids = r.get('entityIds') or []
                        if not ids or not all(b.startswith('bond.') for b in ids):
                            break
                        out += [(sub, b, clause) for b in ids]
                        pos = j
                        if re.match(r'[^，。；]{0,2}盟约', clause[j:]):
                            pass
            for i, j, s, r in ms:
                if (r.get('entityId') or '').startswith(('op.', 'diy.')) and j < len(clause) and clause[j] in '（(':
                    k = clause.find('）' if clause[j] == '（' else ')', j)
                    inner = clause[j + 1:k] if k > j else ''
                    ims = mentions(inner)
                    rest = inner
                    for a, b_, s2, r2 in ims:
                        rest = rest.replace(s2, '')
                    if ims and all(all(b.startswith('bond.') for b in r2.get('entityIds') or ['x']) for *_, r2 in ims) and not re.sub(r'[、，,/与和及\s+＋]', '', rest):
                        for *_, r2 in ims:
                            for b in r2['entityIds']:
                                out.append(((r['entityId'],), b, clause))
        return out

    bond_names = sorted([(b['name'], b['id']) for b in jl(os.path.join(SD, 'bonds.json'))] + list(BOND_ABBR.items()) + [('协防', 'bond.emptyShip')],
                        key=lambda x: -len(x[0]))
    BOND_COUNT = re.compile(r'(?<![0-9])([2-9一二两三四五六七八九双])\s*(?:个|名)?(' + '|'.join(re.escape(n) for n, _ in bond_names) + ')(?!本|回合|级|阶|星|层)')
    bond_by_name = dict(bond_names)

    def check_guide(g, gid):
        issues = []
        # 1. key operators: substitute == the operator itself; duplicates of the same entity
        seen = {}
        for k in list(g['key_operators']):
            e = k['op'].get('entityId')
            before = len(k['substitutes'])
            k['substitutes'] = [s for s in k['substitutes'] if not (s.get('entityId') and s['entityId'] == e)]
            ss, dd = set(), []
            for s in k['substitutes']:
                key = s.get('entityId') or s['name']
                if key not in ss:
                    ss.add(key); dd.append(s)
            k['substitutes'] = dd
            if len(dd) < before:
                checks['self_substitute_removed'] += before - len(dd)
                issues.append({'check': 'self-substitute', 'section': 'key_operators', 'name': k['name'], 'action': 'removed'})
            if e and e in seen:
                tgt = seen[e]
                tgt['substitutes'] += [s for s in k['substitutes'] if s.get('entityId') not in {x.get('entityId') for x in tgt['substitutes']}]
                tgt['cites'] += [c for c in k['cites'] if c not in tgt['cites']]
                g['key_operators'].remove(k)
                checks['duplicate_key_operator_merged'] += 1
                issues.append({'check': 'duplicate-key-operator', 'section': 'key_operators', 'name': k['name'], 'action': 'merged'})
            elif e:
                seen[e] = k
        # 2. nickname and official name of the same operator treated as two different things
        def alias_dupes(text):
            """Two surfaces of the same operator (nickname + official name, or two nicknames) presented as alternatives
            ('砾/石乐', '砾（或石乐）', '砾、石乐') or contrasted in one sentence ('不找砾，转而找石乐'). '大丑（暴躁铁皮）' is fine."""
            hits = []
            for sent in re.split(r'[。；;！!？?\n]', text or ''):
                ms = [x for x in mentions(sent) if (x[3].get('entityId') or '').startswith(('op.', 'diy.'))]
                # single-character official names (砾、遥) are not returned by find_mentions: add them for entities already seen
                for e in {x[3]['entityId'] for x in ms}:
                    lab = rv.label.get(e, '')
                    if len(lab) == 1:
                        for mm in re.finditer(re.escape(lab), sent):
                            if not any(a <= mm.start() < b for a, b, *_ in ms):
                                ms.append((mm.start(), mm.end(), lab, {'entityId': e, 'via': 'name'}))
                ms.sort()
                for p in range(len(ms)):
                    for q in range(p + 1, len(ms)):
                        a, b = ms[p], ms[q]
                        if a[3]['entityId'] != b[3]['entityId'] or nick.norm(a[2]) == nick.norm(b[2]):
                            continue
                        if 'alias' not in (a[3].get('via'), b[3].get('via')):
                            continue
                        gap = sent[a[1]:b[0]]
                        if ALIAS_OK_BEFORE.search(sent[max(0, b[0] - 8):b[0]]):
                            continue
                        # Contrast words must be BETWEEN the two surfaces (the gap), not anywhere in the
                        # sentence — a label like 「替代方案」 at the start of a variant must not make two
                        # legitimate surfaces of one unit (暴躁铁皮/铁皮) look like an alias collision.
                        if re.fullmatch(r'\s*[/、,，]\s*|\s*[（(]?\s*(或|或者|和|与|及|以及)\s*', gap) or (
                                re.search(r'不找|转而|而是|而非|替代|代替|取代|换成|改用|不稳定', gap) and not re.fullmatch(r'\s*[（(]\s*', gap)):
                            hits.append((a[2], b[2]))
            return hits

        for sec in SECTIONS:
            for x in list(g[sec]):
                for f, t in item_texts(sec, x):
                    dup = alias_dupes(t)
                    if not dup:
                        continue
                    if sec == 'variants':
                        g[sec].remove(x); checks['alias_as_distinct_variant_dropped'] += 1
                        issues.append({'check': 'alias-as-distinct', 'section': sec, 'item': x.get('name'), 'names': dup[0], 'action': 'dropped'})
                    else:
                        x.setdefault('issues', []).append({'check': 'alias-as-distinct', 'names': list(dup[0])})
                        checks['alias_as_distinct_flagged'] += 1
                        issues.append({'check': 'alias-as-distinct', 'section': sec, 'field': f, 'text': t[:80], 'names': dup[0], 'action': 'flagged'})
                    break
        for f in ('summary', 'applicable'):
            dup = alias_dupes(g.get(f) or '')
            if dup:
                checks['alias_as_distinct_flagged'] += 1
                issues.append({'check': 'alias-as-distinct', 'section': f, 'text': (g.get(f) or '')[:80], 'names': dup[0], 'action': 'flagged'})
        # 3. 'X 属于/具备 某盟约' contradicted by game data -> drop the item
        for sec in SECTIONS:
            for x in list(g[sec]):
                subj = x['op'].get('entityId') if sec == 'key_operators' else None
                bad = []
                for f, t in item_texts(sec, x):
                    for grp, b, clause in bond_claims(t, subj):
                        if all(o in bond_ids_of for o in grp) and not any(b in bond_ids_of[o] for o in grp):
                            bad.append({'operator': '、'.join(rv.label.get(o, o) for o in grp), 'bond': rv.label.get(b), 'clause': clause})
                if bad:
                    g[sec].remove(x); checks['bond_claim_contradicted_dropped'] += 1
                    issues.append({'check': 'bond-claim', 'section': sec, 'item': x.get('name') or x.get('stage') or (x.get('text') or '')[:40], 'bad': bad, 'action': 'dropped'})
        # 4. staged lineup claims N members of a bond that the listed operators cannot provide
        for l in g['lineups']:
            t = (l.get('stage') or '') + ' ' + (l.get('note') or '')
            # A note mentioning 转职/同构体 often describes target counts reached by conversion in an
            # adjacent clause ("给 X 转精准，凑成 3精准"); the listed operators cannot show those members.
            short = []
            for m in ([] if CONVERT.search(t) else BOND_COUNT.finditer(t)):
                if re.search(r'(不|避免|舍弃|舍去|放弃|无需|不用|别|或|可)[^，。；]{0,6}$', t[max(0, m.start() - 8):m.start()]):
                    continue
                n = int(m.group(1)) if m.group(1).isdigit() else CN_NUM[m.group(1)]
                b = bond_by_name[m.group(2)]
                have = sum(1 for o in l['operators'] if b in bond_ids_of.get(o.get('entityId'), set()))
                if have < n and not any(s['bond'] == rv.label.get(b) and s['claimed'] == n for s in short):
                    short.append({'bond': rv.label.get(b), 'claimed': n, 'counted': have})
            if short:
                l['issues'] = l.get('issues', []) + [{'check': 'bond-count', 'short': short, 'note': '列出的干员凑不出正文声称的盟约人数（可能依赖转职装备或未列出的干员）'}]
                checks['bond_count_short_flagged'] += 1
                issues.append({'check': 'bond-count', 'section': 'lineups', 'stage': l.get('stage'), 'short': short, 'action': 'flagged'})
            # a lineup listing more units than the 8 board cells is a candidate pool, not a deployment plan
            n_ops = sum(1 for o in l['operators'] if o.get('entityId'))
            cap = 9 if re.search(r'人事部(文档|档案)|部署位\s*\+|增加部署位', t) else 8
            if n_ops > cap:
                l['issues'] = l.get('issues', []) + [{'check': 'headcount', 'note': f'本阶段列出 {n_ops} 名干员，多于战场 {cap} 格；可能是可选/替补名单，原文未逐一说明'}]
                checks['headcount_flagged'] += 1
                issues.append({'check': 'headcount', 'section': 'lineups', 'stage': l.get('stage'), 'n': n_ops, 'cap': cap, 'action': 'flagged'})
        return issues

    # entity -> searchable surface terms (normalized) for video relevance
    ent_terms = {}
    for k, (eid, _, _) in rv.names.items():
        for e in rv.same.get(k, [eid]):
            ent_terms.setdefault(e, set()).add(k)
    for k, (ids, _) in rv.alias.items():
        for e in ids:
            ent_terms.setdefault(e, set()).add(k)
    for k, sid in rv.initiators.items():
        ent_terms.setdefault(sid, set()).add(k)
    for k, es in rv.same.items():  # strategy that shares its name with a unit (暴躁铁皮): unit's nicknames count too
        if any(e.startswith('strat.') for e in es):
            for e in es:
                if e.startswith('op.'):
                    for s in es:
                        if s.startswith('strat.'):
                            ent_terms[s] |= ent_terms.get(e, set())
    ent_terms = {e: {t for t in ts if len(t) >= 2} for e, ts in ent_terms.items()}

    def terms_of(ids):
        out = set()
        for i in ids:
            out |= ent_terms.get(i, set())
        return out

    def ents_in(text):
        return {e for *_, r in mentions(text) for e in (r.get('entityIds') or [])}

    def pick_videos(g, it, cited_bv, gid, vo):
        name_n = nick.norm(it['name'] + ' ' + ' '.join(it.get('aliases') or []))
        st = terms_of([s['id'] for s in it.get('strategies', []) if s.get('id')])
        bt = terms_of([b['id'] for b in it.get('bonds', []) if b.get('id')])
        kt = terms_of([k['op'].get('entityId') for k in g['key_operators'][:4] if k['op'].get('entityId')])
        groups = [x for x, need in ((st, any(t in name_n for t in st)), (bt, any(t in name_n for t in bt))) if need]
        main_ents = set()
        for sec in ('core_idea', 'lineups', 'timeline', 'key_operators'):
            for x in g[sec]:
                for f, t in item_texts(sec, x):
                    main_ents |= ents_in(t)
        main_ents |= ents_in(g.get('summary') or '')
        item_bonds = {b['id'] for b in it.get('bonds', []) if b.get('id')}
        vterms = []
        for v in g['variants']:
            ve = ents_in((v.get('name') or '') + ' ' + (v.get('difference') or '')) - main_ents - item_bonds
            ts = terms_of(ve)
            vn = nick.norm(re.sub(r'[（(].*?[)）]|流$|变种$|打法$', '', v.get('name') or ''))
            vterms.append((v['name'], ts, vn if len(vn) >= 3 else None))
        main_terms = terms_of({e for e in main_ents if not e.startswith('bond.')}) | st | {nick.norm(k) for k in keywords(it, si)[0]}
        main_terms -= bt
        cand = {sid_to_pid(s_['sourceId'])[5:] for s_ in it['sources'] if s_['sourceId'].startswith('src-bili-')}
        cand |= {bv for bv, v in vids.items() if matches(v['title'], it, si)}
        cand |= set(cited_bv)
        for e in vo:  # manual fix: drop videos that belong to another archetype or have unconfirmed relevance
            for b in e.get('drop') or []:
                if b in cited_bv:
                    stale.append({'guide': gid, 'edit': e, 'why': 'cannot drop a body-cited video: ' + b}); continue
                if b in cand:
                    cand.discard(b); checks['video_overrides_applied'] += 1
                else:
                    stale.append({'guide': gid, 'edit': e, 'why': 'drop bvid not a candidate: ' + b})
        picked = []
        for b in cand:
            v = vids.get(b)
            if not v or v['date'] < '2026-11-08':
                continue
            title_n, all_n = nick.norm(v['title']), nick.norm(v['title'] + ' ' + (v.get('desc_search') or ''))
            rec = {'bvid': v['bvid'], 'title': v['title'], 'author': v['author'], 'date': v['date'], 'play': v.get('play'), 'url': v['url']}
            if b in cited_bv:
                rec['cited'] = True
            elif not (matches(v['title'], it, si) or (groups and all(any(t in all_n for t in grp) for grp in groups))
                      or (not groups and any(t in all_n for t in st | bt) and any(t in all_n for t in kt))):
                checks['videos_dropped_irrelevant'] += 1
                continue
            main_in_title = any(t in title_n for t in main_terms)
            for vn, ts, vkey in vterms:
                if (vkey and vkey in title_n) or (not main_in_title and any(t in title_n for t in ts)):
                    rec['variant'] = vn
                    break
            picked.append(rec)
        picked.sort(key=lambda r: (0 if r.get('cited') else 1, -(r.get('play') or 0)))
        out = picked[:5]
        vnames = {v['name'] for v in g['variants']}
        for e in vo:
            for b in e.get('clearVariant') or []:
                r = next((r for r in out if r['bvid'] == b), None)
                if not r or 'variant' not in r:
                    stale.append({'guide': gid, 'edit': e, 'why': 'clearVariant: no labelled video ' + b}); continue
                r.pop('variant'); checks['video_overrides_applied'] += 1
            for b, lab in (e.get('setVariant') or {}).items():
                r = next((r for r in out if r['bvid'] == b), None)
                if not r:
                    stale.append({'guide': gid, 'edit': e, 'why': 'setVariant: video not in top5 ' + b}); continue
                if lab not in vnames:
                    stale.append({'guide': gid, 'edit': e, 'why': 'setVariant label is not a variant name: ' + lab}); continue
                r['variant'] = lab; checks['video_overrides_applied'] += 1
            for b, lab in (e.get('setBranch') or {}).items():
                r = next((r for r in out if r['bvid'] == b), None)
                if not r:
                    stale.append({'guide': gid, 'edit': e, 'why': 'setBranch: video not in top5 ' + b}); continue
                r['branch'] = lab; checks['video_overrides_applied'] += 1
        checks['videos_variant_labelled'] += sum(1 for r in out if r.get('variant'))
        return out

    guides = []
    for f in sorted(glob.glob(os.path.join(OUTD, 'community.*.out'))):
        gid = os.path.basename(f)[:-4]
        if gid not in items:
            continue
        d = extract(open(f, encoding='utf-8').read())
        if not d:
            continue
        it = items[gid]
        corrections = apply_overrides(gid, d, edits, stale)
        checks['overrides_applied'] += len(corrections)
        g = {s: keep(d.get(s), fields, gid) for s, fields in
             [('core_idea', ['text']), ('lineups', ['stage', 'operators', 'note']), ('timeline', ['when', 'do']),
              ('key_operators', ['name', 'role', 'substitutes']), ('equipment', ['text']), ('placement', ['text']),
              ('variants', ['name', 'difference']), ('cautions', ['text'])]}

        def flag_names(x, refs):
            offr = [o.get('original') or o['name'] for o in refs if o.get('offRoster')]
            unr = [o['name'] for o in refs if o.get('unresolved')]
            if offr:
                x['oldSeasonNames'] = sorted(set(x.get('oldSeasonNames', []) + offr)); checks['old_or_offroster_names'] += len(offr)
            if unr:
                x['unresolvedNames'] = sorted(set(unr)); checks['unresolved_names'] += len(unr)
            for o in refs:
                if o.get('kind') == 'strategy': checks['strategy_name_as_operator'] += 1
                if o.get('kind') == 'strategy-unit': checks['strategy_unit'] += 1
                if o.get('original') and o.get('entityId') and not o.get('kind'): checks['official_name_backfilled'] += 1

        for l in g['lineups']:
            seen_, ops_, strs_ = set(), [], []
            for n in l.get('operators') or []:
                o = opref(n)
                k = o.get('entityId') or o['name']
                if k in seen_: continue
                seen_.add(k)
                (strs_ if o.get('kind') == 'strategy' else ops_).append(o)
            l['operators'] = ops_
            if strs_:
                l['strategies'] = strs_
            flag_names(l, ops_ + strs_)
        for k in g['key_operators']:
            k['op'] = opref(k['name']); k['substitutes'] = [opref(n) for n in k.get('substitutes') or []]
            if k['op']['name'] != k['name'] and not k['op'].get('kind'):
                k['name'] = k['op']['name']
            flag_names(k, [k['op']] + k['substitutes'])
        if not (g['core_idea'] or g['timeline'] or g['lineups']):
            continue
        summary, applicable = d.get('summary'), d.get('applicable')
        for nm_ in ('summary', 'applicable'):
            v = locals()[nm_]
            if isinstance(v, str) and RESIDUE.search(v):
                checks['residue_removed'] += 1
        summary = RESIDUE.sub('', summary).strip() if isinstance(summary, str) else summary
        applicable = RESIDUE.sub('', applicable).strip() if isinstance(applicable, str) else applicable
        g2 = {'summary': summary, 'applicable': applicable, **g}
        issues = check_guide(g2, gid)
        g = {s: g2[s] for s in SECTIONS}
        # Normalize garbled item names in our prose (never inside verbatim quotes / cites).
        for sec in SECTIONS:
            for x in g[sec]:
                for k, v in list(x.items()):
                    if isinstance(v, str) and k not in ('name', 'cites', 'postId', 'quote'):
                        x[k] = norm_item_names(v)
        summary = norm_item_names(summary) if isinstance(summary, str) else summary
        applicable = norm_item_names(applicable) if isinstance(applicable, str) else applicable
        # Mechanism note: emit the full B-grade explanation ONCE per guide (on the longest qualifying
        # prose string), short cross-references elsewhere. Repeating the same paragraph 8 times in one
        # guide is noise; the fact itself must stay on every conversion claim.
        iso_spots = []
        for sec in SECTIONS:
            for x in g[sec]:
                for k, v in list(x.items()):
                    if isinstance(v, str) and k not in ('name',) and '同构' not in v and ISO_NOTE not in v and ISO_SHORT not in v and _conv.search(v):
                        iso_spots.append([x, k, v])
        iso_full = max(iso_spots, key=lambda s: len(s[2])) if iso_spots else None
        for spot in iso_spots:
            x, k, v = spot
            nv = isomorph_note(v, short=spot is not iso_full)
            if nv != v:
                x[k] = nv; checks['conversion_isomorph_noted'] += 1
        if isinstance(summary, str):
            ns = isomorph_note(summary, short=iso_full is not None)
            if ns != summary:
                summary = ns; checks['conversion_isomorph_noted'] += 1
        # Enforce "one FULL mechanism note per guide": full notes added by hand via overrides are
        # not seen by isomorph_note's dedup. cap_full_notes matches BOTH canonical and rewritten
        # long notes, keeps the chosen one verbatim (never reconstructs it, so unique 「装备→盟约」
        # facts survive) and collapses only pure duplicates to the short cross-reference. summary
        # is included so a full note there is deduped too.
        slots = [(x, k) for sec in SECTIONS for x in g[sec] for k in list(x.keys())
                 if k not in ('name',) and isinstance(x[k], str)]
        vals = [x[k] for x, k in slots]
        sum_i = None
        if isinstance(summary, str):
            sum_i = len(vals)
            vals.append(summary)
        vals = cap_full_notes(vals)
        for (x, k), nv in zip(slots, vals):
            if nv != x[k]:
                x[k] = nv
        if sum_i is not None:
            summary = vals[sum_i]
        used = sorted({c['postId'] for v in g.values() for x in v for c in x['cites']})
        credits = []
        for pid in used:
            m = idx[pid]
            credits.append({'postId': pid, 'author': m['author'], 'title': m['title'], 'date': m['date'], 'url': m['url'],
                            'platform': 'B站' if pid.startswith('bili:') else '森空岛',
                            'kind': '一图流图片（AI 转录）' if pid.startswith('skimg:') else ('视频简介/置顶评论' if pid.startswith('bili:') else '帖子正文')})
        cited_bv = [p[5:] for p in used if p.startswith('bili:')]
        videos = pick_videos(g2, it, cited_bv, gid, [x for x in video_ov if x['guide'] == gid])
        has_lineup = any(any(o.get('entityId') for o in l['operators']) for l in g['lineups'])
        why = [w for w, bad in (('来源少于 2 个', len(used) < 2), ('没有阶段阵容', not has_lineup), ('没有时间线', not g['timeline'])) if bad]
        entry = {'id': 'guide.' + gid.split('.', 1)[1], 'archetypeId': gid, 'name': it['name'], 'summary': summary,
                 'applicable': applicable, **g, 'videos': videos, 'credits': credits, 'confidence': 'D',
                 'sources': [{'sourceId': 'src-' + p.replace(':', '-', 1)} for p in used],
                 'completeness': 'partial' if why else 'full',
                 'generatedBy': 'agy（Antigravity CLI）据一图流与帖子理解后整理成套打法；引句已逐字核对；正文为整理改写，可能有理解偏差'}
        if why:
            entry['completenessReasons'] = why
        if corrections:
            entry['corrections'] = corrections
        if issues:
            entry['checkIssues'] = [i for i in issues if i['action'] == 'flagged']
        guides.append(entry)
        report.append({'guide': entry['id'], 'name': it['name'], 'completeness': entry['completeness'], 'issues': issues,
                       'corrections': len(corrections)})
        stats['guides'] += 1
    checks['overrides_stale'] = len(stale)
    comp = {'full': sum(1 for g in guides if g['completeness'] == 'full'), 'partial': sum(1 for g in guides if g['completeness'] == 'partial')}
    print(stats)
    print(json.dumps(checks, ensure_ascii=False))
    print('completeness', comp)
    for s in stale:
        print('STALE override', s['guide'], s['edit'].get('section'), s['edit'].get('match'), '-', s['why'])
    for e in game_err:
        print('INVALID gameRef', e)
    if dry:
        json.dump({'checks': checks, 'stale': stale, 'guides': report}, open(os.path.join(tempfile.gettempdir(), 'agy_guides_checks_dry.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        return
    json.dump({'_meta': {'note': '整理攻略：本站依据所列原作者的公开内容（以一图流为主）理解后整理成套打法，非原文转载；每条附原文出处。版权归原作者，如需删除请联系。',
                         'stats': stats, 'checks': checks, 'completeness': comp,
                         'completenessRule': 'full = 至少 2 个来源，且有阶段阵容（含已识别干员）和时间线；否则 partial（线索/不完整）',
                         'overrides': os.path.relpath(OVR_P, ROOT) if use_overrides else None}, 'items': guides},
              open(os.path.join(CUR, 'guides.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump({'checks': checks, 'completeness': comp, 'stale': stale, 'invalidGameRefs': game_err, 'guides': report},
              open(CHECKS_P, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if stale or game_err:
        raise SystemExit('overrides stale or invalid game refs (see above); guides.json written, fix overrides.json')


if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == 'run':
        model = a[a.index('--model') + 1] if '--model' in a else 'gemini-3.8-flash-medium'
        shard = a[a.index('--shard') + 1] if '--shard' in a else '0/1'
        only = set(a[a.index('--only') + 1].split(',')) if '--only' in a else None
        run(model, shard, only)
    else:
        verify(use_overrides='--no-overrides' not in a, dry='--dry' in a)
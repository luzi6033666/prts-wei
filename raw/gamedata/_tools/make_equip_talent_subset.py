#!/usr/bin/env python3
"""Extract the talents of shop equipment (trap_*) from the full character_table.json.

Only 变形同构体 has one in 规程 S1: its talent lists which bond-themed equipment turns the carrier into a member of which
bond (“与特定装备一同装备时装备者将视为特定盟约成员”). build_data.py parses it into Equipment.isomorph / isomorphBondId.

usage: make_equip_talent_subset.py <path to zh_CN/gamedata/excel/character_table.json at the pinned commit>
"""
import glob
import hashlib
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, 'raw', 'gamedata', 'equip_talent_subset.json')
COMMIT = '6f63c14e27b847ef74b53b00fe51fc322b3cd7ff'


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    raw = open(sys.argv[1], 'rb').read()
    ct = json.loads(raw)
    traps = set()
    for f in glob.glob(os.path.join(ROOT, 'data', 'seasons', '*', 'equipment.json')):
        traps |= {e['trapId'] for e in json.load(open(f, encoding='utf-8'))}
    talents = {}
    for tid in sorted(traps):
        rows = [{'name': c.get('name'), 'description': c.get('description')}
                for t in (ct.get(tid) or {}).get('talents') or [] for c in t.get('candidates') or [] if c.get('description')]
        if rows:
            talents[tid] = rows
    out = {
        '_meta': {
            'repo': 'https://github.com/Kengxxiao/ArknightsGameData', 'commit': COMMIT,
            'file': 'zh_CN/gamedata/excel/character_table.json',
            'raw_url': f'https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData/{COMMIT}/zh_CN/gamedata/excel/character_table.json',
            'full_file_sha256': hashlib.sha256(raw).hexdigest(), 'full_file_bytes': len(raw),
            'subset_rule': 'talents[*].candidates[*].{name,description} of every trapId listed in data/seasons/*/equipment.json',
            'equipment_checked': len(traps), 'with_talents': len(talents),
        },
        'talents': talents,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print('wrote', OUT, 'equipment with talents:', sorted(talents))


if __name__ == '__main__':
    main()

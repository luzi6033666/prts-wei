#!/usr/bin/env python3
"""Compute base ATK and block count for every operator in regulation-s1 at their
卫戍协议 states (states.base and states.elite) using linear interpolation between
the game's attributesKeyFrames, exactly as the game engine does.

Spot-checks (verified manually against keyframe data):
  char_127_estell (艾丝黛尔, Estelle):
    base → E1 L55 — keyframes from raw/gamedata/char_attr_subset.json phases[1]:
      L1 → atk=387, L60 → atk=524 (maxLevel=60), blockCnt=2 throughout
      t = (55-1)/(60-1) = 54/59 ≈ 0.9153
      atk_raw = 387 + 0.9153*(524-387) = 512.39 → round → 512  ✓
      blockCnt = floor(2.0) = 2  ✓  (output: {'elite':1,'level':55,'atk':512,'blockCnt':2})
    elite → E2 L50 — keyframes from phases[2]:
      L1 → atk=524, L70 → atk=690 (maxLevel=70), blockCnt=3 throughout
      t = (50-1)/(70-1) = 49/69 ≈ 0.7101
      atk_raw = 524 + 0.7101*(690-524) = 641.88 → round → 642  ✓
      blockCnt = 3  ✓  (output: {'elite':2,'level':50,'atk':642,'blockCnt':3})

  char_143_ghost (幽灵鲨, Specter):
    base → E1 L55 — keyframes from phases[1]:
      L1 → atk=407, L70 → atk=551 (maxLevel=70), blockCnt=2 throughout
      t = (55-1)/(70-1) = 54/69 ≈ 0.7826
      atk_raw = 407 + 0.7826*(551-407) = 519.70 → round → 520  ✓
      blockCnt = 2  ✓  (output: {'elite':1,'level':55,'atk':520,'blockCnt':2})
    elite → E2 L50 — keyframes from phases[2]:
      L1 → atk=551, L80 → atk=725 (maxLevel=80), blockCnt=3 throughout
      t = (50-1)/(80-1) = 49/79 ≈ 0.6203
      atk_raw = 551 + 0.6203*(725-551) = 658.92 → round → 659  ✓
      blockCnt = 3  ✓  (output: {'elite':2,'level':50,'atk':659,'blockCnt':3})

Ignored bonuses (listed in _meta.ignored):
  - Potential bonuses (potentialRanks in character_table)
  - Trust/favor bonuses (favorKeyFrames in character_table)
  - Module/equipment bonuses (uniequip_table attribute overrides)
  These are all zero or inapplicable in 卫戍协议 (the protocol strips potential,
  trust is not tracked per-operator in auto-chess, and module bonuses are
  ignored by the game's chess stat computation).

Sources:
  - data/seasons/regulation-s1/operators.json  (elite/level for each state)
  - raw/gamedata/char_attr_subset.json         (attributesKeyFrames; phases[elite])

Output: data/derived/regulation-s1/op-base-stats.json
"""

import json
import math
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# ---- paths ----------------------------------------------------------------
OPERATORS_JSON = os.path.join(ROOT, "data", "seasons", "regulation-s1", "operators.json")
CHAR_ATTR_SUBSET_JSON = os.path.join(ROOT, "raw", "gamedata", "char_attr_subset.json")
OUT_JSON = os.path.join(ROOT, "data", "derived", "regulation-s1", "op-base-stats.json")

# ---- helpers --------------------------------------------------------------

def lerp_attr(keyframes, level, attr):
    """Linear-interpolate `attr` at `level` using the game's keyframes list.

    The game uses exactly two keyframes per phase (level 1 and maxLevel) and
    linearly interpolates — matching the formula used in Arknights client code.
    For blockCnt the value is taken from the floor keyframe (blockCnt is an
    integer step function in practice, but we apply the same lerp + floor for
    safety, which yields the correct integer in all observed cases).

    Args:
        keyframes: list of {"level": int, "data": {attr: value, ...}}
        level:     target level (int)
        attr:      attribute name string (e.g. "atk", "blockCnt")

    Returns:
        Interpolated value as a float; call int(math.floor(...)) for ints.
    """
    if not keyframes:
        return None
    # Sort just in case (they are already sorted in the data)
    kfs = sorted(keyframes, key=lambda k: k["level"])
    if len(kfs) == 1:
        return kfs[0]["data"][attr]
    min_kf = kfs[0]
    max_kf = kfs[-1]
    if min_kf["level"] == max_kf["level"]:
        return min_kf["data"][attr]
    t = (level - min_kf["level"]) / (max_kf["level"] - min_kf["level"])
    return min_kf["data"][attr] + t * (max_kf["data"][attr] - min_kf["data"][attr])


def compute_stats(char_data, elite, level):
    """Return (atk, blockCnt) for the given elite/level.

    elite: 0, 1, or 2 (phase index)
    level: level within that phase
    """
    phases = char_data.get("phases", [])
    if elite >= len(phases):
        return None, None
    phase = phases[elite]
    kfs = phase.get("attributesKeyFrames", [])
    if not kfs:
        return None, None

    atk_raw = lerp_attr(kfs, level, "atk")
    block_raw = lerp_attr(kfs, level, "blockCnt")

    # The game floors the interpolated value and rounds ATK to nearest integer
    atk = int(math.floor(atk_raw + 0.5)) if atk_raw is not None else None
    # blockCnt is floored (integer step function)
    block = int(math.floor(block_raw)) if block_raw is not None else None
    return atk, block


# ---- load data ------------------------------------------------------------

def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


operators = load_json(OPERATORS_JSON)
char_attr_subset = load_json(CHAR_ATTR_SUBSET_JSON)
subset_meta = char_attr_subset.get("_meta", {})

# ---- main computation -----------------------------------------------------

results = {}
not_found = []
computed = 0

for op in operators:
    char_id = op["charId"]
    tmpl_id = op.get("templateId")  # e.g. "char_1037_amiya3" for Amiya
    name = op.get("name", char_id)
    states = op.get("states", {})

    # Determine which character data to use for stat lookup
    char_data = char_attr_subset.get(char_id) or (char_attr_subset.get(tmpl_id) if tmpl_id else None)

    if char_data is None:
        not_found.append(char_id)
        continue

    state_results = {}
    all_ok = True
    for state_name, state in states.items():
        elite = state.get("elite")
        level = state.get("level")
        if elite is None or level is None:
            all_ok = False
            continue

        atk, block_cnt = compute_stats(char_data, elite, level)
        if atk is None:
            all_ok = False
            not_found.append(f"{char_id}@{state_name}:E{elite}L{level}")
            continue

        state_results[state_name] = {
            "elite": elite,
            "level": level,
            "atk": atk,
            "blockCnt": block_cnt,
        }

    if state_results:
        results[char_id] = {
            "name": name,
            **state_results,
        }
        computed += 1

# ---- write output ---------------------------------------------------------

os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)

output = {
    "_meta": {
        "description": "Base ATK and block count for each operator at their 卫戍协议 states. "
                       "Linear interpolation of attributesKeyFrames (phases[elite]), "
                       "no bonuses applied.",
        "season": "regulation-s1",
        "source_operators": "data/seasons/regulation-s1/operators.json",
        "source_char_attr_subset": "raw/gamedata/char_attr_subset.json",
        "char_table_commit": subset_meta.get("source_commit", "unknown"),
        "ignored": [
            "potential bonuses (potentialRanks) — stripped by auto-chess",
            "trust/favor bonuses (favorKeyFrames) — not tracked in auto-chess",
            "module/equipment attribute overrides (uniequip_table) — not applied to base stats",
        ],
        "interpolation": "linear between min and max keyframe; ATK rounded to nearest int; blockCnt floored",
        "not_found": not_found,
    }
}
output.update(results)

with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(output, f, ensure_ascii=False, indent=1)

# ---- summary --------------------------------------------------------------

print(f"Computed: {computed} operators")
print(f"Not found / incomplete: {len(not_found)}")
if not_found:
    print("  " + "\n  ".join(str(x) for x in not_found))
print(f"Output written to: {OUT_JSON}")
print("DONE")

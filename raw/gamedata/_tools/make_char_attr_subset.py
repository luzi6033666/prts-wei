#!/usr/bin/env python3
"""Extract minimal character attribute subset for operators in all seasons.

Reads character_table.json and char_patch_table.json.
For every charId found in data/seasons/*/operators.json, keeps only maxLevel
and phases[*].attributesKeyFrames (level, data.atk, data.blockCnt).
"""

import glob
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT_JSON = os.path.join(ROOT, "raw", "gamedata", "char_attr_subset.json")


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def main():
    if len(sys.argv) < 3:
        print(f"Usage: {sys.argv[0]} <path_to_character_table.json> <path_to_char_patch_table.json>")
        sys.exit(1)

    char_table_path = sys.argv[1]
    patch_table_path = sys.argv[2]

    char_table = load_json(char_table_path)
    raw_patch = load_json(patch_table_path)
    patch_chars = raw_patch.get("patchChars", raw_patch)

    # Collect operator info across all seasons
    ops_pattern = os.path.join(ROOT, "data", "seasons", "*", "operators.json")
    ops_files = sorted(glob.glob(ops_pattern))

    char_lookup_map = {}
    for p in ops_files:
        ops = load_json(p)
        for op in ops:
            cid = op["charId"]
            tid = op.get("templateId")
            if cid not in char_lookup_map or tid:
                char_lookup_map[cid] = tid

    results = {}
    not_found = []

    for cid in sorted(char_lookup_map.keys()):
        tid = char_lookup_map[cid]
        lookup_id = tid if tid else cid

        # Preference: patch_chars when there (as scripts/build/op_base_stats.py does)
        char_data = patch_chars.get(lookup_id) or char_table.get(lookup_id)
        if not char_data:
            char_data = patch_chars.get(cid) or char_table.get(cid)

        if not char_data:
            not_found.append(cid)
            continue

        pruned_phases = []
        for phase in char_data.get("phases", []):
            pruned_kfs = []
            for kf in phase.get("attributesKeyFrames", []):
                data = kf.get("data", {})
                pruned_kfs.append({
                    "level": kf.get("level"),
                    "data": {
                        "atk": data.get("atk"),
                        "blockCnt": data.get("blockCnt"),
                    },
                })
            pruned_phases.append({
                "maxLevel": phase.get("maxLevel"),
                "attributesKeyFrames": pruned_kfs,
            })

        results[cid] = {
            "phases": pruned_phases,
        }

    output = {
        "_meta": {
            "source_commit": "6f63c14e27b847ef74b53b00fe51fc322b3cd7ff",
            "source_files": [
                os.path.basename(char_table_path),
                os.path.basename(patch_table_path),
            ],
            "generated_date": "2026-11-16",
            "description": "Subset of character attributes (maxLevel, phases[*].attributesKeyFrames: level, data.atk, data.blockCnt) for operators in data/seasons/*/operators.json.",
            "operator_count": len(results),
        }
    }
    output.update(results)

    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=1)

    print(f"Extracted {len(results)} operators into {OUT_JSON}")
    if not_found:
        print(f"Not found: {not_found}")


if __name__ == "__main__":
    main()

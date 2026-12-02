#!/usr/bin/env python3
"""Extract Stronghold Protocol (autochess) data from Kengxxiao/ArknightsGameData.

Usage: python3 scripts/extract_autochess.py [cache_dir]
Downloads (if not cached) activity_table.json / character_table.json at pinned
commits and writes raw/gamedata/*.json. Read-only w.r.t. upstream data: subtrees
are copied verbatim, only wrapped with a _meta header.
"""
import json, os, sys, urllib.request, datetime

REPO = "Kengxxiao/ArknightsGameData"
# the commit to pin; scripts/build/refresh_gamedata.py passes the new one in AGD_COMMIT / AGD_COMMIT_MESSAGE
CUR = os.environ.get("AGD_COMMIT", "6f63c14e27b847ef74b53b00fe51fc322b3cd7ff")
CUR_MESSAGE = os.environ.get("AGD_COMMIT_MESSAGE", "[CN UPDATE] Client:2.7.91 Data:26-11-06-12-56-09-07186384")
OLD = "fe7d8d05ed"                                  # last commit still containing act1/act2autochess (盟约)
ARGS = [x for x in sys.argv[1:] if not x.startswith("--")]
CACHE = ARGS[0] if ARGS else os.environ.get("AGD_CACHE", "/tmp/agd")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "raw", "gamedata")
ACCESSED = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).strftime("%Y-%m-%d %H:%M UTC+8")


def url(commit, name):
    return f"https://raw.githubusercontent.com/{REPO}/{commit}/zh_CN/gamedata/excel/{name}"


def load(commit, name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, f"{commit[:10]}_{name}")
    if not os.path.exists(path):
        req = urllib.request.Request(url(commit, name), headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=120) as r, open(path, "wb") as f:
            f.write(r.read())
    with open(path, encoding="utf-8") as f:
        return f.read() if name.endswith(".txt") else json.load(f)


def ts(t):
    return datetime.datetime.fromtimestamp(t, datetime.timezone(datetime.timedelta(hours=8))).strftime("%Y-%m-%d %H:%M UTC+8")


def meta(commit, act, extra=None):
    m = {"source_repo": f"https://github.com/{REPO}", "commit": commit,
         "file": "zh_CN/gamedata/excel/activity_table.json",
         "raw_url": url(commit, "activity_table.json"), "accessed": ACCESSED,
         "activity_basicInfo": act}
    m.update(extra or {})
    return m


def char_rows(season, ct):
    bond_name = {k: v["name"] for k, v in season["bondInfoDict"].items()}
    chess = season["charChessDataDict"]
    rows = []
    for cid, s in season["charShopChessDatas"].items():
        c = ct.get(s["charId"] or "", {})
        cd = chess.get(cid, {})
        rows.append({
            "chessId": cid, "goldenChessId": s.get("goldenChessId"),
            "charId": s["charId"], "name": c.get("name"), "appellation": c.get("appellation"),
            "rarity": c.get("rarity"), "profession": c.get("profession"),
            "tmplId": s.get("tmplId"), "chessLevel": s["chessLevel"], "chessType": s["chessType"],
            "isHidden": s.get("isHidden"), "defaultSkillIndex": s.get("defaultSkillIndex"),
            "defaultUniEquipId": s.get("defaultUniEquipId"),
            "bondIds": cd.get("bondIds"), "bondNames": [bond_name.get(b, b) for b in cd.get("bondIds") or []],
        })
    return rows


def trap_rows(season, ct):
    tc = season["trapChessDataDict"]
    rows = []
    for iid, s in season["trapShopChessDatas"].items():
        t = tc.get(iid, {})
        rows.append({"itemId": iid, "goldenItemId": s.get("goldenItemId"), "trapId": s["trapId"],
                     "name": ct.get(s["trapId"], {}).get("name"), "itemLevel": s["itemLevel"],
                     "itemType": s["itemType"], "hideInShop": s.get("hideInShop"),
                     "purchasePrice": t.get("purchasePrice"), "giveBondId": t.get("giveBondId"),
                     "effectId": t.get("effectId")})
    return rows


def dump(name, obj):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def main():
    os.makedirs(OUT, exist_ok=True)
    # current season (规程)
    a = load(CUR, "activity_table.json")
    ct = load(CUR, "character_table.json")
    ver = load(CUR, "data_version.txt")
    acts = {k: v for k, v in a["basicInfo"].items() if "AUTOCHESS" in v.get("type", "")}
    cur = a["activity"]["AUTOCHESS"]["act3autochess"]
    for v in acts.values():
        v["startTime_cn"], v["endTime_cn"] = ts(v["startTime"]), ts(v["endTime"])
    dump("autochess_current.json", {
        "_meta": meta(CUR, acts["act3autochess"], {
            "commit_message": CUR_MESSAGE,
            "data_version_txt": ver, "paths": {
                "season": "activity.AUTOCHESS.act3autochess (keyed by versionId, e.g. V3_1)",
                "global": "autoChessData"}}),
        "season": cur, "global": a["autoChessData"]})
    char_map = {"_meta": meta(CUR, acts["act3autochess"], {"note": "charShopChessDatas of each versionId joined with character_table names"})}
    for vid, s in cur.items():
        char_map[vid] = {"chars": char_rows(s, ct), "equips": trap_rows(s, ct)}
    dump("char_map.json", char_map)
    if "--current-only" in sys.argv:  # the 盟约 seasons are pinned to an older commit and do not change
        return

    # previous season (盟约), from last snapshot that still contains it
    o = load(OLD, "activity_table.json")
    oct_ = load(OLD, "character_table.json")
    old_acts = {k: v for k, v in o["basicInfo"].items() if "AUTOCHESS" in v.get("type", "")}
    for v in old_acts.values():
        v["startTime_cn"], v["endTime_cn"] = ts(v["startTime"]), ts(v["endTime"])
    old_map = {"_meta": meta(OLD, old_acts, {"note": "盟约 (act1autochess=上半, act2autochess=下半)"})}
    for aid in ("act1autochess", "act2autochess"):
        s = o["activity"]["AUTOCHESS_SEASON"][aid]
        dump(f"autochess_mengyue_{aid}.json", {
            "_meta": meta(OLD, old_acts[aid], {"paths": {"season": f"activity.AUTOCHESS_SEASON.{aid}", "global": "autoChessData"}}),
            "season": s, "global": o["autoChessData"] if aid == "act2autochess" else "see autochess_mengyue_act2autochess.json"})
        old_map[aid] = {"chars": char_rows(s, oct_), "equips": trap_rows(s, oct_)}
    dump("char_map_mengyue.json", old_map)


if __name__ == "__main__":
    main()

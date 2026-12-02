"""Which version block of the current season the PRTS parse in raw/parsed describes.

PRTS is edited by players and catches up some days after a game update. Until raw/parsed is re-fetched, the builds
compare the game's newest version block with this one: where they differ, PRTS's text or numbers are out of date and
the game's own are used (build_data.py: bonds, equipment, events; build_enemies.py: leader HP).
Set to None once raw/parsed matches the newest version again.
"""
PRTS_VERSION = 'V3_1'   # 规程序列Ⅰ before the 2026-12-02 adjustment (archived as regulation-s1-1108)

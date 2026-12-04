"""10/29 改版（DropRevision）怪物：反查資料 rate=None，補上改版前（舊客戶端 DropItem）機率 prev。

data/monsters.json 的 DropItem 仍是改版前的掉落表（新版客戶端沒有這些怪的掉落資料），
用 build_data.build_drop_reverse 算出同一份機率，寫到 drop_reverse.json / .bundle.js / shards 的 'prev'。
之後的每週更新腳本（update_1202.py 起）在 rebuild_drop_reverse 時就會一起寫 prev。

用法：python3 tools/add_prev_drop_rates.py
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import build_data as b  # noqa: E402


def main():
    monsters = json.loads((ROOT / 'data/monsters.json').read_text('utf-8'))
    fresh = b.build_drop_reverse(monsters)
    old = {(iid, str(e['monsterId'])): e.get('rate') for iid, rows in fresh.items() for e in rows}
    reverse = json.loads((ROOT / 'data/drop_reverse.json').read_text('utf-8'))
    n = 0
    for iid, rows in reverse.items():
        for e in rows:
            if e.get('revision') and e.get('rate') is None:
                r = old.get((iid, str(e['monsterId'])))
                if r is not None:
                    e['prev'] = r; n += 1
    b.write_json(ROOT / 'data/drop_reverse.json', reverse)
    b.write_data_bundle_js(ROOT / 'data/drop_reverse.bundle.js', 'drop_reverse', reverse)
    b.write_drop_reverse_shards(reverse)
    print('prev rates', n)


if __name__ == '__main__':
    main()

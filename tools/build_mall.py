"""神州商城（MALL.INI）→ data/mall.json，給「神州商城」頁面使用。

Usage: python3 tools/build_mall.py <SETTING dir 含 MALL.INI>
每週匯入更新時一起跑；限時商品的 StartTime/EndTime 是 yyMMddHHmm。
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import build_data as b  # noqa: E402

TYPES = {'MALL_TYPE_NORMAL': 1, 'MALL_TYPE_MEDICINE': 2, 'MALL_TYPE_SPECIAL': 3, 'MALL_TYPE_MIXBAG': 4, 'MALL_TYPE_HOT': 5}
FLAGS = {'MALL_FLAG_NEW': 'new', 'MALL_FLAG_HOT': 'hot', 'MALL_FLAG_TIMELIMIT': 'limit'}


def when(v):
    v = str(v or '').strip()
    return f'20{v[0:2]}-{v[2:4]}-{v[4:6]}T{v[6:8]}:{v[8:10]}' if len(v) == 10 and v.isdigit() else ''


def main():
    src = Path(sys.argv[1]) / 'MALL.INI'
    items = {r['ID']: r for r in json.loads((ROOT / 'data/items.json').read_text('utf-8'))}
    rows = []
    for rec in b.parse_ini_records(src.read_bytes().decode('cp950')):
        r = b.record_to_plain(rec)
        if not r.get('Item') or r.get('Type') not in TYPES:
            continue
        it = items.get(r['Item'], {})
        row = {'id': int(r['ID']), 't': TYPES[r['Type']], 's': int(r.get('Sort') or 0), 'item': int(r['Item']),
               'name': it.get('Name') or f"道具 {r['Item']}", 'icon': it.get('Icon', ''), 'itype': it.get('Type', ''),
               'n': int(r.get('Number') or 1), 'p': int(r.get('Price') or 0)}
        if r.get('SpecialPrice'):
            row['sp'] = int(r['SpecialPrice'])
        flag = FLAGS.get(str(r.get('Flag') or '').strip())
        if flag:
            row['f'] = flag
        if when(r.get('StartTime')):
            row['from'], row['to'] = when(r['StartTime']), when(r.get('EndTime'))
        rows.append(row)
    cfg = ROOT / 'tools/mall_ended.json'
    if cfg.exists():
        for e in json.loads(cfg.read_text('utf-8')).get('ended', []):
            for row in rows:
                if row['item'] in e['items'] and not row.get('to'):
                    row['to'] = e['to']
    rows.sort(key=lambda x: (x['t'], x['s'], x['id']))
    out = ROOT / 'data/mall.json'
    out.write_text(json.dumps({'rows': rows}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print('mall rows', len(rows))


if __name__ == '__main__':
    main()

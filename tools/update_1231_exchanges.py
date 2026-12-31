"""2026-12-31（27.0.1.0）：秘境晶幣　第13季兌換清單對齊客戶端。

EXCHANGE.INI group 214（月服）／215（免服）現在各只剩 8 項道具；網站 data/exchanges.json 的
「S13大秘境・月服／免服」還留著 12/24 已下架的新絕代雙驕聯動寶物（武魂 8、封魂晶 3、秘笈 16）
和今天下架的降神之魂 7 種，這裡一併拿掉。
經驗／名聲／靈氣三列不在 EXCHANGE.INI（道具編號 0），照舊保留。

Usage: python3 tools/update_1231_exchanges.py <SETTING dir>
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
src = Path(sys.argv[1])
text = (src / 'EXCHANGE.INI').read_bytes().decode('cp950').replace('\r', '')
recs = [dict(re.findall(r'^(\w+)\s*=\s*(.*)$', blk, re.M)) for blk in text.split('[EXCHANGE]')[1:]]
GROUP = {'S13大秘境・月服': '214', 'S13大秘境・免服': '215'}
allowed = {h: {int(r['Reward1']) for r in recs if r.get('Group') == g and r.get('Reward1')} for h, g in GROUP.items()}
assert all(len(v) == 8 for v in allowed.values()), allowed

path = ROOT / 'data/exchanges.json'
data = json.loads(path.read_text('utf-8'))
removed = {h: [] for h in GROUP}
keep = []
for row in data['rows']:
    h = row.get('h')
    if h in GROUP and row['r'][0][2] and row['r'][0][2] not in allowed[h]:
        removed[h].append(row['r'][0][0])
        continue
    keep.append(row)
data['rows'] = keep
path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
for h, names in removed.items():
    print(h, 'removed', len(names), '、'.join(names))
    print('  left', [r['r'][0][0] for r in keep if r.get('h') == h])

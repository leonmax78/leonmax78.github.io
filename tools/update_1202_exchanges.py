"""2026-12-02: 新絕代雙驕聯動結束前的限時換購（12/02 更新後～12/17 維護前）→ data/exchanges_limited.json。

- 達叔（京城）：EXCHANGE.INI group 212，黃金紋章／皇龍材料換聯動寶物，照遊戲順序。
- 錢莊出納：SHOP.INI shop 19 新增黃金紋章、金葉子、7 種絕代錦囊（價格 = ITEM.INI Value × 100%）。
資料來源：客戶端 27.0.0.6 與官方 12/02 更新公告。

Usage: python3 tools/update_1202_exchanges.py <SETTING dir>
"""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import build_data as b  # noqa: E402

src = Path(sys.argv[1])
items = {r['ID']: r for r in json.loads((ROOT / 'data/items.json').read_text('utf-8'))}
name = lambda i: items[str(i)]['Name']
rows = [b.record_to_plain(r) for r in b.parse_ini_records((src / 'EXCHANGE.INI').read_bytes().decode('cp950'))]

LABEL = '新絕代雙驕聯動寶物（12/02～12/17）'
out = []
# 錢莊出納 (shop 19): 限時販售
for iid in ('29776', '32877', '32837', '32838', '32839', '32840', '32841', '32842', '32843'):
    out.append({'k': '兌換', 'p': 0, 'g': '錢莊出納限時販售', 'm': [['銀兩', int(items[iid]['Value']), 0]], 'r': [[name(iid), 1, int(iid)]]})
out[0]['l'] = '黃金紋章無法換回銀兩，購入前請評估用途'
GROUPS = [(300, '稀有限定款武魂（擇一）'), (200, '武魂／封魂晶（擇一）'), (50, '秘笈（擇一）')]
for r in rows:
    if r.get('Group') != '212':
        continue
    mats = [[name(r[k]), int(r.get(k + 'Count', 1)), int(r[k])] for k in sorted(r) if k.startswith('Material') and k[8:].isdigit() and r[k] != '0']
    rew = [[name(r[k]), int(r.get(k + 'Count', 1)), int(r[k])] for k in sorted(r) if k.startswith('Reward') and k[6:].isdigit() and r[k] != '0']
    m0 = mats[0]
    if m0[0] == '黃金紋章':
        g = dict(GROUPS).get(m0[1]) or ('降神魂魄（擇一）' if '之魂' in rew[0][0] else '錦囊禮券（擇一）')
    elif rew[0][0].endswith('禮券'):
        g = '錦囊禮券（擇一）'
    else:
        g = '絕代英雄錦囊（擇一）'
    out.append({'k': '兌換', 'p': 1, 'g': g, 'm': mats, 'r': rew})

P = ROOT / 'data/exchanges_limited.json'
data = json.loads(P.read_text('utf-8'))
event = {
    'ver': '限定 12/02～12/17', 'from': '2026-12-02', 'to': '2026-12-17', 'label': LABEL,
    'note': '新絕代雙驕聯動結束前開放：到各地錢莊出納（或煉金師梅樂莉）買「黃金紋章」（每面約 10 億兩，可堆疊、可交易，但無法換回銀兩），'
            '再到京城達叔換聯動寶物；絕代英雄錦囊可用皇龍材料換，也可在錢莊出納以 9900 萬兩直接購買。'
            '「金葉子」於錢莊出納限時販售（500 萬兩），12/04 伺服器維護後各地當鋪已停止收購金葉子，12/17 更新後恢復；金葉子換經驗值與降神的機制已結束。'
            '12/17 更新後聯動活動結束，聯動寶物暫不再提供取得管道（資料來源：官方 12/02 更新公告；請以官網最新公告為準）。',
    'npcs': [
        {'n': '錢莊出納', 'p': [[6, 6866, '祁州城', 119, 62], [7, 6866, '京城', 98, 80], [8, 6866, '玄州城', 100, 58]]},
        {'n': '達叔', 'p': [[7, 11601, '京城', 72, 88]]},
    ],
    'rows': out,
}
data['events'] = [e for e in data['events'] if e.get('label') != LABEL]
data['events'].insert(0, event)
P.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
print('rows', len(out))

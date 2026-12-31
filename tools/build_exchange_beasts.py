"""常用兌換 → 封獸兌換：哪裡、用什麼換得到封獸禮券（data/exchanges.json + items.json 說明）→ data/exchange_beasts.json

只收「憑券可換取…封獸」的禮券，以及整包都是封獸禮券／封獸卡的錦囊（劫獸三兇錦囊、舊典封獸禮券錦囊、群星封獸驚奇包）。
混了神兵、神裝的大錦囊不算。資料片照 exchanges.json 的 vers（新到舊），中原（常駐）放最後。
"""
import json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
items = {x['ID']: x for x in json.loads((ROOT / 'data/items.json').read_text(encoding='utf-8'))}
ex = json.loads((ROOT / 'data/exchanges.json').read_text(encoding='utf-8'))
PACKS = {'劫獸三兇錦囊', '舊典封獸禮券錦囊', '群星封獸驚奇包'}  # 劫獸三兇錦囊目前只有侯利品搖獎，會被下面排除

def beast_of(iid, name):
    x = items.get(str(iid)) or {}
    h = x.get('Help', '')
    if name in PACKS:
        return {'pack': 1, 'desc': re.sub(r'%\w+%|[，,]?開啟後.*$|[，,]?打開後將.*$', '', h).strip('，。 ')}
    if '憑券可換取' in h and '封獸' in h or ('憑券可換取' in h and '神獸' in h):
        m = re.search(r'([一二三四五六七八九十]+星半?)(?:封獸|神獸)「([^」]+)」', h)
        if m: return {'stars': m.group(1), 'beast': m.group(2)}
    return None

order = [v for v in ex['vers'] if v != '中原（常駐）'] + ['中原（常駐）']
out = {v: [] for v in order}
for r in ex['rows']:
    if r.get('dup') or r['v'] not in out or '搖獎' in r['g']: continue   # 搖獎是抽中才有，不算兌換
    for name, qty, iid in r['r']:
        b = beast_of(iid, name)
        if not b: continue
        npc = ex['npcs'][r['p']]
        out[r['v']].append({'id': iid, 'name': name, 'qty': qty, **b, 'mats': r['m'], 'npc': npc['n'], 'places': npc['p'],
                            'opt': r['g'], 'h': r.get('h') or '', 'more': len(r['r']) > 1})
sections = [{'v': v, 'list': sorted(L, key=lambda e: (e.get('pack', 0), e['name']))} for v, L in out.items() if L]
(ROOT / 'data/exchange_beasts.json').write_text(json.dumps({'note': '由 tools/build_exchange_beasts.py 從 exchanges.json 產生', 'sections': sections}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
for s in sections: print(s['v'], [f"{e['name']}({e.get('beast','包')})" for e in s['list']])

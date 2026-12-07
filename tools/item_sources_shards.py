"""道具「取得方式」用的分批資料 data/item_sources/<ID 前三碼>.json（發布時由 build_pages_site.py 產生，不進 git）。

道具預覽的「取得方式」原本要一次載入全部商店（shop_all.json）、NPC 給予（npc_item_talk.json）、
兌換（exchanges.json）、任務（quests.json），解開後約 6 MB。這裡按道具 ID 前三碼（跟掉落反查分批的規則一樣）
把跟那批道具有關的部分挑出來，結構跟原檔相同，只是內容變少：
  shops:     {shops: [只留那批道具的商品]}
  talk:      {items: {道具名稱: …}, npcs: {用到的 NPC}}
  exchanges: {npcs: {編號: NPC}, rows: [換得到那批道具的列]}
  quests:    {quests: [獎勵有那批道具的任務（只留 i/n/c/g/lv/ri）]}
qa-page.js 的 itemSources 讀不到這些檔時（本機測試），會照舊讀完整的原檔。
"""
import json
from pathlib import Path


def prefix(item_id):
    p = ''.join(ch for ch in str(item_id)[:3] if ch.isalnum() or ch in '_-')
    return p or 'misc'


def build(root: Path):
    data = root / 'data'
    items = json.loads((data / 'items.json').read_text('utf-8'))
    shops = json.loads((data / 'shop_all.json').read_text('utf-8'))
    talk = json.loads((data / 'npc_item_talk.json').read_text('utf-8'))
    ex = json.loads((data / 'exchanges.json').read_text('utf-8'))
    quests = json.loads((data / 'quests.json').read_text('utf-8'))
    out = {}

    def shard(p):
        return out.setdefault(p, {'shops': {'shops': []}, 'talk': {'items': {}, 'npcs': {}},
                                  'exchanges': {'npcs': {}, 'rows': []}, 'quests': {'quests': []}})

    for it in items:
        iid, name = str(it.get('ID', '')).strip(), str(it.get('Name', '')).strip()
        if not iid:
            continue
        s = shard(prefix(iid))
        if name and name in talk.get('items', {}) and name not in s['talk']['items']:
            rows = talk['items'][name]
            s['talk']['items'][name] = rows
            for r in rows:
                npc = str(r[0])
                if npc in talk.get('npcs', {}):
                    s['talk']['npcs'][npc] = talk['npcs'][npc]
    for shop in shops.get('shops', []):
        by = {}
        for it in shop.get('items', []):
            by.setdefault(prefix(it.get('itemId')), []).append(it)
        for p, lst in by.items():
            shard(p)['shops']['shops'].append({**shop, 'items': lst})
    for row in ex.get('rows', []):
        for p in {prefix(x[2]) for x in row.get('r', []) if len(x) > 2 and x[2] not in (None, '')}:
            s = shard(p)
            s['exchanges']['rows'].append(row)
            s['exchanges']['npcs'][str(row['p'])] = ex['npcs'][row['p']]
    for q in quests.get('quests', []):
        lite = {k: q[k] for k in ('i', 'n', 'c', 'g', 'lv', 'ri') if k in q}
        for p in {prefix(rid) for rid, *_ in q.get('ri', [])}:
            shard(p)['quests']['quests'].append(lite)
    return out


def write_shards(root: Path, dst: Path):
    dst.mkdir(parents=True, exist_ok=True)
    total = 0
    for p, s in build(root).items():
        f = dst / f'{p}.json'
        if f.exists():
            f.unlink()
        f.write_text(json.dumps(s, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        total += f.stat().st_size
    return total


if __name__ == '__main__':
    import sys
    root = Path(__file__).resolve().parents[1]
    print(write_shards(root, Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'tmp/item_sources'))

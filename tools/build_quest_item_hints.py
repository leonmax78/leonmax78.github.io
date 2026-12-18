"""任務道具取得提示 data/quest_item_hints.json。

很多任務要繳的道具（例如藍鵲尾羽）是打怪掉的，但掉落寫在伺服器端，客戶端資料查不到。
NPC 對話和任務步驟通常會交代「去哪裡、打什麼怪」，這裡把它整理出來：
  1. 找出任務會用到（繳交 ho、任務道具 it）、但網站查不到任何取得方式的道具
     （沒有掉落、商店、NPC 給予、兌換、開箱）。
  2. 在 NPC 對話（data/npc-talk/）和任務步驟裡找提到這個道具名稱的句子，
     從句子裡認出怪物名稱（地圖上有的）和地圖名稱。
輸出 {道具ID: {n: 名稱, mo: [[怪物名, [地圖ID…]], …], st: [地圖ID…], t: 原句, q: [任務ID…]}}
只收有認出怪物或地圖的；原句保留，網站上照原文顯示，不自己編。

用法：python3 tools/build_quest_item_hints.py
"""
import glob
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
LINK = re.compile(r'⟦(-?\d+),(\d+),(-?\d+),(-?\d+),([^⟧]*)⟧')


def plain(s):
    return LINK.sub(lambda m: m.group(5), str(s or ''))


def load(name):
    return json.loads((DATA / name).read_text('utf-8'))


def walk_msgs(d):
    for k, v in d.items():
        if isinstance(v, dict):
            if isinstance(v.get('m'), str):
                yield v['m']
            else:
                yield from walk_msgs(v)


def main():
    items = {str(r['ID']): str(r.get('Name') or '').strip() for r in load('items.json')}
    quests = load('quests.json')['quests']
    stages = load('stage_maps.json')['stages']
    reverse = load('drop_reverse.json')
    shops = load('shop_all.json')
    talk = load('npc_item_talk.json')
    ex = load('exchanges.json')

    # 地圖上有的怪物 → 出現在哪些地圖
    mon_maps, stage_names = {}, {}
    for s in stages:
        stage_names[str(s['stageId'])] = s.get('stageName') or ''
        for m in s.get('monsters') or []:
            n = str(m.get('name') or '').strip()
            if n:
                mon_maps.setdefault(n, [])
                if str(s['stageId']) not in mon_maps[n]:
                    mon_maps[n].append(str(s['stageId']))
    mon_names = sorted([n for n in mon_maps if len(n) >= 2], key=len, reverse=True)
    st_by_name = {}
    for sid, n in stage_names.items():
        if len(n) >= 2:
            st_by_name.setdefault(n, sid)
    st_names = sorted(st_by_name, key=len, reverse=True)

    # 網站已經查得到取得方式的道具
    sourced = {i for i, rows in reverse.items() if rows}
    sourced |= {str(it['itemId']) for sh in shops.get('shops', []) for it in sh.get('items', []) if it.get('sellPrice') not in (None, '')}
    by_name = {}
    for i, n in items.items():
        by_name.setdefault(n, []).append(i)
    for n, rows in talk.get('items', {}).items():
        if any(r[3] == 'g' for r in rows):
            sourced |= set(by_name.get(n, []))
    for r in ex.get('rows', []):
        for x in r.get('r', []):
            if len(x) > 2 and x[2] not in (None, ''):
                sourced.add(str(x[2]))

    # 每個任務會去的地圖（步驟裡的 NPC／地點連結、任務起點、任務怪物所在地圖）
    qmaps = {}
    for q in quests:
        ids = {m.group(1) for t in [q.get('d') or ''] + (q.get('s') or []) for m in LINK.finditer(str(t))}
        ids |= {str(x[1]) for x in q.get('mo') or [] if len(x) > 1}
        if q.get('m') is not None:
            ids.add(str(q['m']))
        qmaps[q['i']] = {i for i in ids if i in stage_names}
    need = {}
    for q in quests:
        for row in (q.get('ho') or []) + (q.get('it') or []):
            iid = str(row[0] or '')
            if iid and iid not in sourced and items.get(iid):
                need.setdefault(iid, set()).add(q['i'])

    texts = []          # (來源, 句子)
    for q in quests:
        for s in q.get('s') or []:
            texts.append(('step', plain(s)))
    for f in sorted(glob.glob(str(DATA / 'npc-talk' / '*.json'))):
        try:
            d = json.loads(Path(f).read_text('utf-8'))
        except Exception:
            continue
        for m in walk_msgs(d):
            texts.append(('talk', m))

    def find(names, text):
        found, rest = [], text
        for n in names:
            if n in rest:
                found.append(n)
                rest = rest.replace(n, '　')
        return found

    out = {}
    for iid, qids in sorted(need.items(), key=lambda kv: int(kv[0]) if kv[0].isdigit() else 0):
        name = items[iid]
        if len(name) < 2:
            continue
        best = None
        for src, t in texts:
            if name not in t:
                continue
            # 先看提到道具的那一小句（逗號切開），沒有怪物或地圖再看整句（句號切開），最後才看整段。
            # 一句話交代好幾樣道具時（例如「藍鵲尾羽」在 A 地打甲、「風元素寶珠」在 B 地打乙），才不會混在一起。
            allowed = set().union(*(qmaps.get(i, set()) for i in qids))
            for level, (pieces, quote) in enumerate((
                    (re.split(r'[，,；;]', t), False),
                    (re.split(r'(?<=[。！？!?])', t), True))):   # 整段對話太鬆（會抓到別句的怪），只看小句與整句
                part = next((x for x in pieces if name in x), '')
                maps = find(st_names, part.replace(name, '　'))
                near = allowed | {st_by_name[m] for m in maps}
                # 怪物要真的在這個任務會去的地圖（或句子提到的地圖）上，而且不是更長的詞的一部分（例如「蒼狼族」不是蒼狼）
                mons = [n for n in find(mon_names, part.replace(name, '　')) if n != name
                        and set(mon_maps[n]) & near and not re.search(re.escape(n) + r'[族國軍幫派部眾民]', part)]
                if mons:
                    break
            # 2026-12-07：只有地點、沒有怪物的提示太含糊（常把交貨地點當成打怪地點），不收
            if not mons:
                continue
            sentence = next((x for x in re.split(r'(?<=[。！？!?])', t) if name in x), t)
            score = (len(mons) > 0, -level, src == 'talk', -len(sentence))
            if best is None or score > best[0]:
                best = (score, mons, maps, sentence)
        if not best:
            continue
        _, mons, maps, t = best
        near = set().union(*(qmaps.get(i, set()) for i in qids)) | {st_by_name[m] for m in maps}
        out[iid] = {
            'n': name,
            'mo': [[m, [x for x in mon_maps[m] if x in near] or mon_maps[m]] for m in mons],
            'st': [st_by_name[s] for s in maps],
            't': t.strip(),
            'q': sorted(qids),
        }
    # 站長確認、客戶端資料沒寫的（幻玄八層天：四聖祭台五種真修者各掉對應的修之証）
    for name, mon, qid in [('劍修之証', '真劍修者', 215), ('勇修之証', '真勇修者', 215), ('術修之証', '真術修者', 215),
                           ('道修之証', '真道修者', 215), ('僧修之証', '真禪修者', 215)]:
        iid = next((i for i, n in items.items() if n == name), None)
        if iid and mon in mon_maps:
            out[iid] = {'n': name, 'mo': [[mon, mon_maps[mon]]], 'st': mon_maps[mon][:1],
                        't': f'在四聖祭台打「{mon}」取得「{name}」（站長確認）', 'q': [qid]}
    # 2026-12-10 站長確認：五轉劍俠「龍劍天晶」不是太初劍魄掉的。帶著 25 片天晶破片到神兵塚最底層（stage 153）打萬年魑魅
    # （萬年魑魅非我旁邊）；STAGE153.MPC 怪物死亡事件 264：任務 232 在第 3 步時給「龍劍天晶」×1。
    # 萬年魑魅出生點的重生欄位是 0（由伺服器控制）；官方 21.0.0.6 公告（szo.uj.com.tw news=197）：重生 40 分鐘、破關 NPC 停駐 30 分鐘。
    # 2026-12-18 站長回報：每次隨機出萬年魑魅（Lv90／Lv100）或真萬年魑魅其中一隻，真萬年魑魅一天只有一隻。
    iid = next((i for i, n in items.items() if n == '龍劍天晶'), None)
    if iid:
        mons = [m for m in ('萬年魑魅', '真萬年魑魅') if '153' in mon_maps.get(m, [])]
        out[iid] = {'n': '龍劍天晶', 'mo': [[m, ['153']] for m in mons], 'st': ['153'],
                    't': '身上帶著 25 片「天晶破片」，到地靈穴深處神兵塚最底層打倒「萬年魑魅」（萬年魑魅非我旁，約 (85,107)），打完合成「龍劍天晶」（站長確認）',
                    'x': '需攜帶天晶破片×25；王「萬年魑魅非我」在神兵塚最底層 (85,107) 附近（地圖怪物名：萬年魑魅、真萬年魑魅）。一定要自己打倒王（拿到尾刀）才會合成龍劍天晶，破關 NPC 停留期間對話不算（站長確認）。王約 40 分鐘重生一次（官方 21.0.0.6 公告），每次隨機出「萬年魑魅」Lv90／Lv100 或「真萬年魑魅」Lv120 其中一隻（出真萬年就沒有萬年），真萬年魑魅一天最多一隻（站長回報）',
                    'q': [232]}
    # 2026-12-11 決戰萬年魑魅非我：「非我」這隻王就是神兵塚最底層的萬年魑魅（Lv90／Lv100）、真萬年魑魅（Lv120），
    # STAGE153.MPC 死亡事件 264：任務 111 進行中打倒任一隻給「破裂籤爻筒」×1（步驟文字寫的是籤爻筒）。
    for name in ('籤爻筒',):
        iid = next((i for i, n in items.items() if n == name), None)
        mons = [m for m in ('萬年魑魅', '真萬年魑魅') if '153' in mon_maps.get(m, [])]
        if iid and mons:
            out[iid] = {'n': name, 'mo': [[m, ['153']] for m in mons], 'st': ['153'],
                        't': '「非我」= 神兵塚最底層的王「萬年魑魅」（Lv90／Lv100）或「真萬年魑魅」（Lv120），打倒任一隻得到「破裂籤爻筒」',
                        'x': '王：萬年魑魅非我（地圖怪物名：萬年魑魅 Lv90／Lv100、真萬年魑魅 Lv120），在神兵塚最底層 (85,107) 附近；打倒得到「破裂籤爻筒」。約 40 分鐘重生一次，每次只出一隻（萬年魑魅或真萬年魑魅隨機其一，出真萬年就沒有萬年），真萬年魑魅一天最多一隻（站長回報）；打倒後破關 NPC 停留 30 分鐘（官方 21.0.0.6 公告），停留期間找它對話也能完成這一步（站長確認）',
                        'q': [111], 'stp': [0]}   # 只放在「打敗非我」那一步，交件那步不重複
    # 2026-12-11 重組器靈現神兵：三種器靈各由固定位置的晶石巨怪掉落（STAGE151.MPC 死亡事件 261／262／263，
    # 任務 109 進行中且身上沒有該器靈才給 1 個；晶石巨怪重生欄位 1500 = 150 秒）。座標 = raw/32、rows − raw/32。
    qiling = {'劍鋒器靈': ([[42, 119], [46, 148], [74, 128]], '地圖西側 3 隻'),
              '劍身器靈': ([[140, 50], [180, 26]], '東側偏上 2 隻'),
              '劍柄器靈': ([[147, 117], [182, 122]], '東側中段 2 隻')}
    for name, (pts, where) in qiling.items():
        iid = next((i for i, n in items.items() if n == name), None)
        if iid:
            out[iid] = {'n': name, 'mo': [['晶石巨怪', ['151']]], 'st': ['151'], 'pt': {'151': pts},
                        't': f'只有特定位置的晶石巨怪會掉「{name}」：' + '、'.join(f'({x},{y})' for x, y in pts),
                        'x': f'{where}：' + '、'.join(f'({x},{y})' for x, y in pts) + '。點按鈕會在地圖上標出這幾隻；重生約 2 分半',
                        'q': [109]}
    (DATA / 'quest_item_hints.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('需要提示的任務道具', len(need), '找到提示', len(out), '有怪物', sum(1 for v in out.values() if v['mo']))


if __name__ == '__main__':
    main()

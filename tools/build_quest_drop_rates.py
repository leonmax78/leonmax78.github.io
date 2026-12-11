"""任務道具的掉落機率（依遊戲地圖事件）→ data/quest_drop_rates.json

地圖 MPC 的怪物死亡事件：條件「任務 X 進行中」＋條件 33（隨機，值 1～100 視為百分比）→ 動作 8 給道具。
條件 33 的意思是從全部地圖的數值分布推定（1～100，幾乎都接在給道具前），站長以實際手感核對過幾個任務。
沒有條件 33 的事件 = 打到就給，不列。

用法：python3 tools/build_quest_drop_rates.py <遊戲資料夾（含 data1.pak、update.pak）或已解出的 MAP 資料夾>
輸出：{任務ID: [[道具ID, 道具名, 數量, 百分比, [[怪物名, 地圖ID], …], 步驟（0 起算，-1 不明）], …]}
"""
import collections
import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
_src = (ROOT / 'tools/npc_shop_dialogs.py').read_text(encoding='utf-8')
_env = {'__file__': str(ROOT / 'tools/npc_shop_dialogs.py')}
exec(_src[:_src.index("if __name__ == '__main__':")], _env)
parse_mpc, extract_install = _env['parse_mpc'], _env['extract_install']


# 同名的真／假道具（站長說明；騰雲飛只收 21360 ×10，21361 當假墨囊收回，見 STGMSG92 226011／226012）
LABEL = {'21360': '章魚墨囊（真）', '21361': '章魚墨囊（假，會被收回）'}


# 地圖上沒有任何怪物掛著、但站長確認是「打任務怪」機率掉的事件（2026-12-11）：
# 任務ID: [(道具ID, 機率, [(怪物, 地圖ID)], 步驟)]；機率仍取自該事件的條件 33。
EXTRA = {
    88: [('21764', 25, [('阿修羅戰士', 271)], 0)],                                  # 異時界‧修羅窟 STAGE271 事件 258
    10359: [('31012', 60, [('曹軍水師士兵', 353), ('曹軍水師槍兵', 353)], 0)],       # 赤壁水戰 STAGE353 事件 257
    10390: [('31667', 45, [('道觀內四周敵人', 375)], 0)],                          # 真平道觀 STAGE375 事件 260
}
# 站長確認是一般掉落（怪物掉落表，機率取 data/drop_reverse.json）：任務ID: [(道具ID, 步驟)]
NORMAL = {82: [('21645', 0), ('21646', 0)]}   # 戰火遺孤：草原的山羊、黃牛


def map_dir(arg):
    p = Path(arg)
    if (p / 'data1.pak').exists():
        tmp = tempfile.mkdtemp()
        extract_install(str(p), tmp)
        return Path(tmp) / 'MAP'
    return p / 'MAP' if (p / 'MAP').is_dir() else p


def main(arg):
    mons = {m['ID']: m['Name'] for m in json.load(open(ROOT / 'data/monsters.json', encoding='utf-8'))}
    items = {str(i['ID']): i['Name'] for i in json.load(open(ROOT / 'data/items.json', encoding='utf-8'))}
    quests = json.load(open(ROOT / 'data/quests.json', encoding='utf-8'))['quests']
    qids = {q['i'] for q in quests}
    rows = collections.defaultdict(dict)   # quest -> (item, qty, pct) -> {(monster, stage)}
    for f in sorted(map_dir(arg).glob('*.MPC')) + sorted(map_dir(arg).glob('*.mpc')):
        try:
            sid = int(f.stem[5:])
            objs, ev = parse_mpc(str(f))
        except Exception:
            continue
        by_event = collections.defaultdict(set)
        for o in objs:
            if o[7] == 7001 and o[8] and str(o[9]) in mons:
                by_event[o[8]].add(mons[str(o[9])])
        for eid, branches in ev.items():
            for b in branches:
                pct = [c[3] for c in b['cond'] if c[0] == 33 and 1 <= c[3] <= 100]
                # 多數事件用條件 27（第 N 步未完成）指定任務；少數只寫 28～30（任務進度／時限），一樣算
                quest = [c[3] for c in b['cond'] if c[0] == 27] or [c[3] for c in b['cond'] if c[0] in (28, 29, 30)]
                step = next((c[5] for c in b['cond'] if c[0] == 27 and c[1] == 0), -1)   # 「第 N 步未完成」= 這一步掉
                give = [a for a in b['act'] if a[0] == 8 and str(a[3]) in items]
                # 沒有掛在任何怪物身上的事件（可能由對話或其他機制觸發）來源不明，不列
                if not (pct and quest and give and by_event.get(eid)) or quest[0] not in qids:
                    continue
                src = by_event[eid]
                for a in give:
                    key = (str(a[3]), max(1, a[5]), pct[0], step)
                    rows[quest[0]].setdefault(key, set()).update((m, sid) for m in src)
    for q, extra in EXTRA.items():
        for iid, p, ms, st in extra:
            rows[q].setdefault((iid, 1, p, st), set()).update(ms)
    drev = json.load(open(ROOT / 'data/drop_reverse.json', encoding='utf-8'))
    stages = {s['stageId']: s for s in json.load(open(ROOT / 'data/stage_maps.json', encoding='utf-8'))['stages']}
    for q, lst in NORMAL.items():
        for iid, st in lst:
            for x in drev.get(iid) or []:
                if not x.get('rate'): continue
                where = {(x['monsterName'], s['stageId']) for s in stages.values() for m in s.get('monsters', []) if m.get('name') == x['monsterName']}
                rows[q].setdefault((iid, 1, x['rate'], st), set()).update(where or {(x['monsterName'], 0)})
    out = {}
    for q, d in sorted(rows.items()):
        out[str(q)] = [[iid, LABEL.get(iid, items[iid]), qty, p, sorted([m, s] for m, s in ms), st]
                       for (iid, qty, p, st), ms in sorted(d.items(), key=lambda kv: (items[kv[0][0]], -kv[0][2]))]
    (ROOT / 'data/quest_drop_rates.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(out), 'quests,', sum(len(v) for v in out.values()), 'drops -> data/quest_drop_rates.json')


if __name__ == '__main__':
    main(sys.argv[1])

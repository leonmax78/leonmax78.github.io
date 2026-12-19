"""副本流程（地圖頁「副本流程」）：從地圖事件檔讀出魔君天都一類的波次關卡。

用法：python3 tools/build_stage_flows.py <遊戲 MAP 資料夾>
輸出：data/stage_flows.json  {stageId: {title, intro, waves, boxes, notes}}

魔君天都（272）與修羅級魔君天都（273）的事件結構：
- 開場事件：產生第 1 波（count 5）與一個「四象晶鎖」當進度標記，並開啟魔君對話。
- 「倒數65秒」計時事件：某個進度鎖存在 → 產生下一波＋下一個鎖；
  若同時某一波還活著（落後 4 波以上）→ 失敗：不出魔君、不給寶箱。
- 最後一個進度鎖存在且 1～9 波全清 → 出魔君並產生「全清」鎖；打倒魔君時有全清鎖給最好的寶箱。
- 「倒數900秒」：時間到魔君消失，給安慰寶箱。
座標：網站地圖座標＝raw/8，遊戲座標＝(raw/32, 地圖高 − raw/32)。
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
from npc_shop_dialogs import parse_mpc  # noqa: E402

STAGES = [272, 273]
A_GENERATE, A_SAY, A_FAME = 48, 84, 101
C_ALIVE, C_ON_DEAD, C_FAME, C_FREE = 37, 32, 11, 85


def s32(v):
    return v - (1 << 32) if v >= 1 << 31 else v


def build(stage_id, map_dir, mons, stage_meta):
    objs, recs = parse_mpc(str(Path(map_dir) / f'STAGE{stage_id:03d}.MPC'))
    hgt = stage_meta['height'] * 8 // 32  # 遊戲座標高度
    gens, gen_event = {}, {}
    for o in objs:
        if o[7] != 7001:
            continue
        gens.setdefault(o[5], []).append(o)
        gen_event.setdefault(o[5], o[8])

    def name(mid):
        return (mons.get(mid, {}).get('Name') or str(mid)).strip('<>')

    def points(gen):
        out = []
        for o in gens.get(gen, []):
            out.append({'id': o[9], 'name': name(o[9]), 'level': mons.get(o[9], {}).get('Level'),
                        'pic': mons.get(o[9], {}).get('Pic'), 'n': o[13] or 1,
                        'x': round(o[1] / 8, 1), 'y': round(o[2] / 8, 1),
                        'gx': round(o[1] / 32), 'gy': round(hgt - o[2] / 32)})
        return out

    def is_lock(gen):
        return all(name(o[9]) == '四象晶鎖' for o in gens.get(gen, [])) and gen in gens

    def gens_of(br):
        return [a[3] for a in br['act'] if a[0] == A_GENERATE]

    # 開場：產生 5 隻的波＋鎖＋對話
    start = None
    for eid, brs in recs.items():
        for b in brs:
            g = gens_of(b)
            if any(a[0] == 42 for a in b['act']) and any(not is_lock(x) and x in gens and gens[x][0][13] == 5 for x in g):
                start = next(x for x in g if not is_lock(x) and x in gens and gens[x][0][13] == 5)
    # 進度鏈：只有一個「鎖存在」條件、產生一波＋下一個鎖
    chain = {}
    for eid, brs in recs.items():
        for b in brs:
            if len(b['cond']) == 1 and b['cond'][0][0] == C_ALIVE and b['cond'][0][3] == 2 and is_lock(b['cond'][0][7]):
                g = [x for x in gens_of(b) if not is_lock(x) and x in gens]
                if g:
                    chain[b['cond'][0][7]] = g[0]
    order = [start] + [chain[k] for k in sorted(chain)]
    boss = order[-1]

    # 寶箱：魔君死亡事件產生的兩種＋倒數 900 秒產生的一種
    boss_ev = gen_event[boss]
    best = normal = None
    for b in recs.get(boss_ev, []):
        g = [x for x in gens_of(b) if not is_lock(x) and x in gens]
        if not g:
            continue
        if any(c[0] == C_ALIVE and c[3] == 2 for c in b['cond']):
            best = g[0]
        else:
            normal = g[0]
    timeout = None
    for eid, brs in recs.items():
        for b in brs:
            if any(a[0] == 47 and a[3] == boss for a in b['act']):
                g = [x for x in gens_of(b) if not is_lock(x) and x in gens and x not in order]
                if g:
                    timeout = g[0]

    def fame(gen):
        for b in recs.get(gen_event[gen], []):
            if any(c[0] == C_FAME and c[3] == 4 for c in b['cond']):
                for a in b['act']:
                    if a[0] == A_FAME:
                        return s32(a[3])
        return None

    def box(gen, cond):
        p = points(gen)[0]
        return dict(p, cond=cond, fame=fame(gen))

    cooldown = {}
    for b in recs.get(boss_ev, []):
        for a in b['act']:
            if a[0] == 35:  # ACT_QUEST_INTERVAL（分鐘）
                free = next((c for c in b['cond'] if c[0] == C_FREE), None)
                if free:
                    cooldown['免服' if free[1] == 0 else '月服'] = a[5] / 60

    waves = []
    for i, g in enumerate(order, 1):
        pts = points(g)
        waves.append({'label': f'第 {i} 波' if g != boss else f'第 {i} 波・{name(pts[0]["id"])}', 'points': pts})
    first = waves[0]['points']
    cx = sum(p['gx'] for p in first) / len(first)
    return {
        'stageId': stage_id,
        'waves': waves,
        'boxes': [
            box(best, f'輪到{name(gens[boss][0][9])}出場時，第 1～{len(order) - 1} 波已全部清光，打倒魔君'),
            box(normal, '魔君出場時前面還有怪沒清完，打倒魔君'),
            box(timeout, '15 分鐘倒數到時還沒打倒魔君（魔君消失），安慰獎'),
        ],
        'cooldown': cooldown,
    }


def main():
    map_dir = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/work/new/MAP'
    mons = {int(m['ID']): m for m in json.loads((ROOT / 'data/monsters.json').read_text(encoding='utf-8'))}
    stages = {s['stageId']: s for s in json.loads((ROOT / 'data/stage_maps.json').read_text(encoding='utf-8'))['stages']}
    out = {}
    for sid in STAGES:
        f = build(sid, map_dir, mons, stages[sid])
        f['title'] = stages[sid]['stageName'] + '　副本流程'
        n = len(f['waves'])
        f['intro'] = [
            '走到中間魔君座前觸發，魔君講完話第 1 波出現，同時開始 15 分鐘倒數。',
            '之後由「倒數65秒」計時怪推進，下一波照時間出，不用等上一波清完（約 65 秒一波是依計時怪名稱推測）。',
            f'不能落後超過 4 波：第 6 波要出時第 1 波必須清光，第 7 波時第 2 波要清光……魔君要出時第 {n - 5} 波要清光；沒清光就失敗，不出魔君、也沒有寶箱。',
            f'魔君出場時 1～{n - 1} 波已全清，打倒魔君給最好的寶箱。',
        ]
        out[str(sid)] = f
    dst = ROOT / 'data/stage_flows.json'
    dst.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    for sid, f in out.items():
        print(sid, [len(w['points']) for w in f['waves']], [(b['name'], b['fame']) for b in f['boxes']], f['cooldown'])


if __name__ == '__main__':
    main()

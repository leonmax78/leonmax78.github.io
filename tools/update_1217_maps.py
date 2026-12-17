"""2026-12-17（27.0.0.8）地圖標記更新：只動標記，不重畫地圖圖檔。

新增（MPC 新放的物件）：
  京城 7：聖誕老人
  塞北關 10、猢猻嶺 18：故障空投機（聖誕村入村任務）
  聖誕村 87：聖誕活動怪物、NPC、極光聖誕寶箱
移除（MPC 已拿掉）：
  祁州城 6、洞府／大營 38–40、138–140（絕代血盟高峰決英雄與寶箱）、玄武宮外林 396（新絕代聯動）
沒有動：虛空大秘境 300（第 13 季結束，怪物暫時撤掉；等下季再一起更新）、406（地圖整個改版，需要重畫圖檔）

只看新舊 MPC 的差異：舊版有、新版沒有的才移除；新版才有的才新增（倒數、廣播這類系統用的假怪不標）。
Usage: python3 tools/update_1217_maps.py <舊版 MAP 資料夾> <新版 MAP 資料夾> <新版 SETTING 資料夾>
之後執行 python3 tools/apply_game_coords.py <新版 MAP 資料夾> 補上遊戲座標。
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
src = (ROOT / 'tools/npc_shop_dialogs.py').read_text(encoding='utf-8')
exec(src[:src.index("if __name__ == '__main__':")])   # parse_mpc

ADD = (7, 10, 18, 87)
REMOVE = (6, 38, 39, 40, 138, 139, 140, 396)


def main(old_dir, map_dir, setting_dir):
    monsters = {int(m['ID']): m for m in json.loads((ROOT / 'data/monsters.json').read_text(encoding='utf-8'))}
    npcs = {}
    t = (Path(setting_dir) / 'NPC.INI').read_bytes().decode('cp950', 'replace')
    for b in t.split('[NPC]')[1:]:
        d = dict(re.findall(r'^(\w+) = ([^\r\n]*)', b, re.M))
        if d.get('ID', '').isdigit() and d.get('Name'):
            npcs[int(d['ID'])] = d
    chest = {mid for mid, m in monsters.items() if re.search(r'寶箱|寶盒|寶匣', m.get('Name', '')) or m.get('Sound4') == 'openbox'}
    path = ROOT / 'data/stage_maps.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    for stage in data['stages']:
        sid = int(stage['stageId'])
        if sid not in ADD + REMOVE:
            continue
        objs, _ = parse_mpc(str(Path(map_dir) / f'STAGE{sid:03d}.MPC'))
        old, _ = parse_mpc(str(Path(old_dir) / f'STAGE{sid:03d}.MPC'))
        key = lambda o: (o[9] if o[7] == 7001 else -o[7])
        new_keys, old_keys = {key(o) for o in objs}, {key(o) for o in old}
        gone = old_keys - new_keys                       # 舊版有、新版沒有
        fresh = [o for o in objs if key(o) not in old_keys]   # 新版才有
        mon_ids = {k for k in new_keys if k > 0} | {k for k in (old_keys - gone) if k > 0}
        npc_ids = None
        report = []
        if sid in REMOVE:
            for kk, sign in (('monsters', 1), ('chests', 1), ('npcs', -1)):
                before = stage.get(kk) or []
                kept = [p for p in before if sign * int(p['id']) not in gone]
                if len(kept) != len(before):
                    report.append(f"-{kk} {len(before) - len(kept)}（{'、'.join(sorted({p['name'] for p in before if p not in kept}))}）")
                    stage[kk] = kept
        if sid in ADD:
            have = {(int(p['id']), p.get('rawX'), p.get('rawY')) for k in ('monsters', 'chests', 'npcs') for p in stage.get(k) or []}
            for o in fresh:
                rx, ry = o[1], o[2]
                if o[7] == 7001 and o[9] in monsters:
                    m = monsters[o[9]]
                    if (o[9], rx, ry) in have or re.search(r'倒數|廣播', m.get('Name', '')):
                        continue
                    row = {'kind': 'monster', 'id': o[9], 'name': m.get('Name', ''), 'pic': int(m.get('Pic') or 0), 'level': int(m.get('Level') or 1),
                           'x': round(rx / 8), 'y': round(ry / 8), 'rawX': rx, 'rawY': ry, 'source': 'STAGE%03d.MPC 1217' % sid}
                    stage.setdefault('chests' if o[9] in chest else 'monsters', []).append(row)
                    report.append(f"+{row['name']}")
                elif o[7] in npcs and (o[7], rx, ry) not in have and not any(int(p['id']) == o[7] for p in stage.get('npcs') or []):
                    n = npcs[o[7]]
                    stage.setdefault('npcs', []).append({'kind': 'npc', 'id': o[7], 'name': n['Name'], 'pic': int(n.get('Pic') or 0), 'level': '',
                                                         'x': round(rx / 8), 'y': round(ry / 8), 'rawX': rx, 'rawY': ry, 'role': '', 'shop': ''})
                    report.append(f"+NPC {n['Name']}")
        if report:
            from collections import Counter
            print(sid, stage['stageName'], dict(Counter(report)))
    # 官方公告：各洞府、大營的英雄碑設施撤除 → 拿掉 add_hero_stele_1126.py 加的標籤
    for stage in data['stages']:
        if stage.get('areas') and any(a.get('key') == 'hero-stele' for a in stage['areas']):
            stage['areas'] = [a for a in stage['areas'] if a.get('key') != 'hero-stele']
            print(stage['stageId'], stage['stageName'], '-英雄碑')
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3])

"""Add each monster spawn point's respawn time and monster count to data/stage_maps.json.

From the MPC objects (19 x uint16): field 11 = respawn time in 1/10 s (300 = 30 s, confirmed by the
site owner), field 13 = how many monsters that point keeps alive. A marker is matched to its MPC
object by (monster id, rawX, rawY). Points written by hand or from other sources keep no value.

Usage: python tools/add_monster_respawn.py <MAP folder with STAGE*.MPC>
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from npc_shop_dialogs import parse_mpc  # noqa: E402


# 地圖檔重生欄位是 0、實際由伺服器控制的特例：(stageId, 怪物 id) → 說明文字
FEIWO = '三個點共用：約 40 分鐘出一隻，萬年魑魅（Lv90／Lv100）或真萬年魑魅隨機其一，真萬年一天最多一隻'
NOTES = {
    # 神兵塚最底層王「萬年魑魅非我」：官方 21.0.0.6 公告重生 40 分鐘；三個點每次只出一隻，
    # 出真萬年魑魅就沒有萬年魑魅，真萬年魑魅一天最多一隻（站長回報）
    (153, 9100): FEIWO,
    (153, 9101): FEIWO,
    (153, 5868): FEIWO,
}


MAP_FILE = {228: 224}   # 228 修羅級飛昇大廳 用 stage224.mpc


def main():
    mapdir = Path(sys.argv[1])
    path = ROOT / 'data/stage_maps.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    hit = miss = 0
    for stage in data['stages']:
        fid = MAP_FILE.get(stage['stageId'], stage['stageId'])   # 借用別張地圖檔的地圖（STAGE.INI 的 Map）
        mpc = next((p for p in (mapdir / f"STAGE{fid:03d}.MPC", mapdir / f"stage{fid:03d}.mpc") if p.exists()), None)
        if not mpc:
            continue
        objs, _ = parse_mpc(str(mpc))
        spot = {(o[9], o[1], o[2]): o for o in objs if o[7] == 7001}
        for key in ('monsters', 'chests'):
            for m in stage.get(key) or []:
                o = spot.get((m.get('id'), m.get('rawX'), m.get('rawY')))
                if not o:
                    miss += 1
                    continue
                hit += 1
                if o[11]:
                    m['respawn'] = o[11] / 10 if o[11] % 10 else o[11] // 10
                else:
                    m.pop('respawn', None)
                m['perPoint'] = o[13] or 1
                note = NOTES.get((stage['stageId'], m.get('id')))
                if note:
                    m['respawnNote'] = note
                else:
                    m.pop('respawnNote', None)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('matched', hit, 'unmatched', miss)


if __name__ == '__main__':
    main()

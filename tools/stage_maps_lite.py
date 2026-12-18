"""data/stage_maps.json → 網站用的精簡版 data/stage_maps.lite.json（發布時由 build_pages_site.py 產生，不進 git）。

stage_maps.json 有九成是怪物出生點座標（壓縮後約 570 KB），但搜尋、商店、掉落反查、怪物查詢只需要
「哪張地圖有哪些怪」。精簡版拿掉 monsters，改成：
  monsterIds:    這張地圖出現的怪物與寶箱 ID（照第一次出現的順序，不重複；寶箱也是怪物 ID）
  monsterFloors: 終末之塔這類分樓層的地圖，{樓層: [怪物 ID…]}
地圖查詢頁仍然讀完整的 stage_maps.json。工具（tools/）讀寫的 stage_maps.json 格式不變。
網站讀不到精簡版時（例如本機測試），app-core 的 szoLoadStageMapsLite 會從完整版算出一樣的內容。
"""
import json
from pathlib import Path


def lite(data):
    out = {k: v for k, v in data.items() if k != 'stages'}
    stages = []
    for stage in data.get('stages', []):
        s = {k: v for k, v in stage.items() if k != 'monsters'}
        ids, floors = [], {}
        for m in (stage.get('monsters') or []) + (stage.get('chests') or []):
            if m.get('id') is None:
                continue
            mid = str(m['id'])
            if mid not in ids:
                ids.append(mid)
            if m.get('floor') is not None:
                f = floors.setdefault(str(m['floor']), [])
                if mid not in f:
                    f.append(mid)
        s['monsterIds'] = ids
        if floors:
            s['monsterFloors'] = floors
        stages.append(s)
    out['stages'] = stages
    return out


def write_lite(src: Path, dst: Path):
    data = json.loads(src.read_text('utf-8'))
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() or dst.is_symlink():
        dst.unlink()          # build 用硬連結複製檔案，先拿掉再寫，才不會改到原始檔
    dst.write_text(json.dumps(lite(data), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    return dst.stat().st_size


# ── 地圖查詢頁用：目錄＋每張地圖一個怪物座標檔 ──────────────────────────────
# data/stage_maps.index.json：每張圖的怪物只留「每一組一筆」（同 map-page 的 monsterGroupKey 分組），
#   帶 _n＝這組有幾個出生點、_partial＝座標另外載；搜尋、建議、找怪在哪張圖都夠用。
# data/stage_maps/<stageId>.json：{"monsters": [...完整出生點...]}，打開那張地圖時才下載。
# 平西府（15）有依座標分區的特殊處理，整張保留在目錄裡。
KEEP_FULL = {15}
COORD = ('x', 'y', 'rawX', 'rawY', 'coordX', 'coordY')


def group_key(m):
    area = m.get('areaKey') or m.get('areaName') or m.get('areaLabel') or (f"tower-floor-{m['floor']}" if m.get('floor') else '') or m.get('groupSignature') or ''
    return f"{m.get('id', '')}:{area}"


def write_split(src: Path, out_dir: Path):
    data = json.loads(src.read_text('utf-8'))
    per = out_dir / 'stage_maps'
    per.mkdir(parents=True, exist_ok=True)
    stages = []
    for stage in data.get('stages', []):
        mons = stage.get('monsters') or []
        if stage.get('stageId') in KEEP_FULL or not mons:
            stages.append(stage)
            continue
        groups = {}
        for m in mons:
            k = group_key(m)
            if k in groups:
                groups[k]['_n'] += 1
            else:
                groups[k] = dict({kk: v for kk, v in m.items() if kk not in COORD}, _n=1)
        s = dict(stage, monsters=list(groups.values()), _partial=True)
        stages.append(s)
        f = per / f"{stage['stageId']}.json"
        if f.exists() or f.is_symlink():
            f.unlink()
        f.write_text(json.dumps({'monsters': mons}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    idx = out_dir / 'stage_maps.index.json'
    if idx.exists() or idx.is_symlink():
        idx.unlink()
    idx.write_text(json.dumps(dict(data, stages=stages), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    return idx.stat().st_size


if __name__ == '__main__':
    import sys
    root = Path(__file__).resolve().parents[1]
    if len(sys.argv) > 1 and sys.argv[1] == '--split':   # 本機測試：python tools/stage_maps_lite.py --split data
        print(write_split(root / 'data/stage_maps.json', Path(sys.argv[2])))
    else:
        print(write_lite(root / 'data/stage_maps.json', Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'tmp/stage_maps.lite.json'))

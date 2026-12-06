"""data/stage_maps.json → 網站用的精簡版 data/stage_maps.lite.json（發布時由 build_pages_site.py 產生，不進 git）。

stage_maps.json 有九成是怪物出生點座標（壓縮後約 570 KB），但搜尋、商店、掉落反查、怪物查詢只需要
「哪張地圖有哪些怪」。精簡版拿掉 monsters，改成：
  monsterIds:    這張地圖出現的怪物 ID（照第一次出現的順序，不重複）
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
        for m in stage.get('monsters') or []:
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


if __name__ == '__main__':
    import sys
    root = Path(__file__).resolve().parents[1]
    print(write_lite(root / 'data/stage_maps.json', Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'tmp/stage_maps.lite.json'))

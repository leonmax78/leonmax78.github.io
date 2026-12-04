"""只重算 data/training_walk.json（山壁補擋，見 build_training_spots.terrain_walk），不動 training_spots.json。

用法：python3 tools/patch_walk_terrain.py <解出的 MAP 資料夾（STAGEnnn.MPC）>
"""
import json, struct, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import build_training_spots as t  # noqa: E402


def main():
    src = Path(sys.argv[1])
    spots = json.loads((ROOT / 'data/training_spots.json').read_text('utf-8'))['spots']
    wp = ROOT / 'data/training_walk.json'
    old = json.loads(wp.read_text('utf-8'))
    out, changed = {}, 0
    for sid in sorted(int(k) for k in old):
        data = (src / f'STAGE{sid:03d}.MPC').read_bytes()
        h = struct.unpack_from('<16I', data)
        W, H = h[1], h[2]
        tiles = np.frombuffer(data[64:64 + W * H * 8], dtype=np.uint8).reshape(H, W, 8)
        base = t.coarse_walk(tiles[:, :, 3] == 0)
        if base != old[str(sid)]:
            raise SystemExit(f'stage {sid}: MPC 跟目前的 training_walk.json 不一致，請用同一版地圖檔')
        pts = [(x, y) for sp in spots if sp['s'] == sid for _, x, y in sp['p']]
        out[str(sid)] = t.coarse_walk(t.terrain_walk(tiles[:, :, 3] == 0, tiles[:, :, 4], pts))
        changed += out[str(sid)] != old[str(sid)]
    wp.write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
    print('stages', len(out), 'changed', changed, 'bytes', wp.stat().st_size)


if __name__ == '__main__':
    main()

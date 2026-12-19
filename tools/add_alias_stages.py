r"""補上地圖檔借用別張圖的地圖（STAGE.INI 的 Map 不是 stage<ID>.mpc）。

目前：228 修羅級飛昇大廳 → map\stage224.mpc（網站原本照編號找檔案，所以漏掉）。
背景圖由 map_fix_1126 流程算（add_stage228.py 把 stage224.mpc 複製成 stage228.mpc）。
以下沿用 update_1218_maps.py 的做法。
Original notes:
Add the three new Abyss maps 404 狂信者歧路 / 405 糾葛泥澤 / 406 溺世之邦 (client 27.0.0.8).

The maps are in the client but not open in game yet. Backgrounds were rendered with the site's
map pipeline (圖表與測試素材/map_fix_1126/rebuild_site_maps.py: ground + scenery + exit arrows,
site size = MPC / 8); the same run reproduces the site's stage400.webp. Markers come from the MPC
objects (monsters 7001, NPCs), exits from import_map_exits.py run on a copy and merged for these
three maps only; every other map is left as it is.

Usage: python tools/update_1218_maps.py <rendered out/ folder> <MAP folder (STAGE*.MPC)> <SETTING folder>
"""
import json, re, shutil, struct, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from npc_shop_dialogs import parse_mpc  # noqa: E402

NEW = {228: 224}          # 地圖編號 → 使用的地圖檔編號
GROUP = {228: '波斯聖域'}  # 地圖分類（資料片）
AFTER = {228: 222}         # 分類表裡排在哪張後面


def ini_blocks(path, tag):
    t = path.read_bytes().replace(b'\r\n', b'\n').decode('cp950', 'replace')
    out = {}
    for b in re.split(r'\n(?=\[' + tag + r'\])', t, flags=re.I):
        m = re.search(r'^ID\s*=\s*(\d+)', b, re.M)
        if m:
            out[int(m.group(1))] = dict(re.findall(r'^\s*(\w+)\s*=\s*(.*?)\s*$', b, re.M))
    return out


def main():
    rendered, mapdir, setting = (Path(a) for a in sys.argv[1:4])
    stages = ini_blocks(setting / 'STAGE.INI', 'STAGE')
    npcs = ini_blocks(setting / 'NPC.INI', 'NPC')
    mons = {int(m['ID']): m for m in json.loads((ROOT / 'data/monsters.json').read_text(encoding='utf-8'))}
    P = ROOT / 'data/stage_maps.json'
    data = json.loads(P.read_text(encoding='utf-8'))
    for sid in NEW:
        for sub, ext in (('stage-maps', 'png'), ('stage-maps-webp', 'webp')):
            shutil.copyfile(rendered / sub / f'stage{sid}.{ext}', ROOT / f'assets/test-media/{sub}/stage{sid}.{ext}')
        mpc = mapdir / f'STAGE{NEW[sid]:03d}.MPC'
        raw = mpc.read_bytes()
        w, h = struct.unpack_from('<16I', raw)[1:3]
        objs, _ = parse_mpc(str(mpc))
        out = {'monsters': [], 'npcs': []}
        for o in objs:
            if o[7] == 7001 and o[9] in mons:
                kind, oid = 'monster', o[9]
                if any(k in mons[oid]['Name'] for k in ('倒數', '廣播')):
                    continue
            elif o[7] in npcs:
                kind, oid = 'npc', o[7]
            else:
                continue
            pos = {'x': round(o[1] / 8), 'y': round(o[2] / 8), 'rawX': o[1], 'rawY': o[2],
                   'coordX': round(o[1] / 32), 'coordY': h - round(o[2] / 32)}
            if kind == 'monster':
                m = mons[oid]
                row = {'kind': 'monster', 'id': oid, 'name': m['Name'], 'pic': int(m.get('Pic') or 0), 'level': int(m.get('Level') or 0), **pos}
            else:
                n = npcs[oid]
                row = {'kind': 'npc', 'id': oid, 'name': n['Name'], 'pic': int(n.get('Pic') or 0), 'level': '', **pos,
                       'role': 'mission' if 'CHAR_MISSIONNPC' in n.get('Flag', '') else 'talk', 'shop': ''}
            out[kind + 's'].append(row)
        st = stages[sid]
        entry = {'stageId': sid, 'stageName': st['Name'], 'image': f'assets/test-media/stage-maps-webp/stage{sid}.webp',
                 'width': w * 4, 'height': h * 4, 'monsters': out['monsters'], 'npcs': out['npcs'], 'scale': 2,
                 'flags': [f.strip() for f in st.get('Flag', '').split(',') if f.strip() and f.strip() != '0']}
        data['stages'] = sorted([s for s in data['stages'] if s['stageId'] != sid] + [entry], key=lambda s: s['stageId'])
        data['excludedStageIds'] = [i for i in data.get('excludedStageIds', []) if i != sid]
        print(sid, st['Name'], len(out['monsters']), 'monsters', len(out['npcs']), 'npcs')
    P.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    # exits: run the importer on a throw-away copy, keep only the new maps' exits
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        shutil.copytree(ROOT / 'tools', t / 'tools')
        (t / 'data').mkdir()
        shutil.copyfile(P, t / 'data/stage_maps.json')
        low = t / 'mpc'; low.mkdir()
        for f in mapdir.glob('STAGE*.MPC'):
            (low / f.name.lower()).symlink_to(f.resolve())
        for sid, src in NEW.items():
            (low / f'stage{sid:03d}.mpc').unlink(missing_ok=True)
            (low / f'stage{sid:03d}.mpc').symlink_to((mapdir / f'STAGE{src:03d}.MPC').resolve())
        subprocess.run([sys.executable, str(t / 'tools/import_map_exits.py'), str(low)], check=True, cwd=t, capture_output=True)
        got = {s['stageId']: s.get('exits') for s in json.loads((t / 'data/stage_maps.json').read_text('utf-8'))['stages']}
    data = json.loads(P.read_text(encoding='utf-8'))
    for s in data['stages']:
        if s['stageId'] in NEW and got.get(s['stageId']):
            s['exits'] = got[s['stageId']]
            print(s['stageId'], 'exits', [(e['destination'], e['label']) for e in s['exits']])
    P.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    X = ROOT / 'data/stage_map_index.json'
    ix = json.loads(X.read_text(encoding='utf-8'))
    have = {s['stageId'] for s in ix['stages']}
    ix['stages'] = sorted(ix['stages'] + [{'stageId': sid, 'stageName': stages[sid]['Name']} for sid in NEW if sid not in have], key=lambda s: s['stageId'])
    X.write_text(json.dumps(ix, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    # map list category (深淵) + monster locations, same as maps_1029.py did for 400–403
    T = ROOT / 'data/map-taxonomy.js'
    tx = T.read_text(encoding='utf-8')
    for sid in NEW:
        if f'"{sid}": {{' not in tx:
            anchor = f'    "{AFTER[sid]}": {{\n      "section": "一般地圖",\n      "group": "{GROUP[sid]}"\n    }}'
            assert anchor in tx, anchor
            tx = tx.replace(anchor, anchor + f',\n    "{sid}": {{\n      "section": "一般地圖",\n      "group": "{GROUP[sid]}"\n    }}', 1)
    T.write_text(tx, encoding='utf-8')
    G = ROOT / 'tools/exchange/map_group.json'
    mg = json.loads(G.read_text(encoding='utf-8'))
    for sid in NEW:
        mg[stages[sid]['Name']] = GROUP[sid]
    G.write_text(json.dumps(mg, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    import build_data as b
    locations = json.loads((ROOT / 'data/locations.json').read_text('utf-8'))
    for s in json.loads(P.read_text(encoding='utf-8'))['stages']:
        if s['stageId'] in NEW:
            for m in s['monsters']:
                places = locations.get(m['name'], '').split('、')
                locations[m['name']] = '、'.join(dict.fromkeys([p for p in places if p] + [s['stageName']]))
    b.write_json(ROOT / 'data/locations.json', locations)
    b.write_data_bundle_js(ROOT / 'data/locations.bundle.js', 'locations', locations)
    b.write_runtime_data_js(ROOT / 'data/runtime-data.js', {k: json.loads((ROOT / f'data/{k}.json').read_text('utf-8')) for k in ('items', 'monsters', 'magic', 'status', 'locations')})


if __name__ == '__main__':
    main()

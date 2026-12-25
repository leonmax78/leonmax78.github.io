#!/usr/bin/env python3
"""Build the GitHub Pages artifact: copy only what the live site needs into an output folder.

Nothing in the repository is deleted or moved. Files left out stay in git; they are just not published.

Left out of the published site:
  - development folders: planning/, reports/, tools/, .github/
  - Windows helper scripts at the root (*.bat)
  - assets/test-media/stage-maps/ (PNG originals; the site uses stage-maps-webp/)
  - older desktop-tool downloads: each tool keeps its newest KEEP_RECENT versions, and any file
    named by a download manifest is always kept

Usage:
  python3 tools/build_pages_site.py                 # dry run: print what would be published
  python3 tools/build_pages_site.py --out _site     # build the folder
  python3 tools/build_pages_site.py --out _site --check   # build, then verify key references
"""
import argparse
import json
import os
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KEEP_RECENT = 3

EXCLUDED_DIRS = {'.git', '.github', 'planning', 'reports', 'tools', 'tmp', '_site', 'node_modules', 'outputs', 'docs'}
EXCLUDED_PREFIXES = ('assets/test-media/stage-maps/',)
EXCLUDED_FILES = {'data/runtime-data.js'}
EXCLUDED_SUFFIXES_AT_ROOT = ('.bat',)

# Download families: (pattern on the path relative to the repo, sort key from the match).
# Files matching no family are always published.
DOWNLOAD_FAMILIES = {
    # 武冠正式版從 2026-12 起改由 GitHub Releases 下載（version.json 的 download_url），網站不再放 ZIP
    'wuguan': (re.compile(r'^downloads/Wuguan_(\d{6})-(\d+)\.zip$'), None),
    'wuguan-demo': (re.compile(r'^downloads/(?:Wuguan|武冠判讀)_DEMO_.+\.zip$'), None),  # superseded test builds
    'launcher': (re.compile(r'^downloads/SZOnline_Launcher_ByNikoko_(\d+)\.(\d+)\.(\d+)\.7z$'), lambda m: tuple(int(g) for g in m.groups())),
    'appearance': (re.compile(r'^downloads/appearance-changer/SZOAppearance-v(\d+)\.(\d+)\.(\d+)\.zip$'), lambda m: tuple(int(g) for g in m.groups())),
}

DOWNLOAD_MANIFESTS = [
    'downloads/version.json',
    'downloads/szo-launcher-version.json',
    'downloads/szo-launcher-version.ini',
    'downloads/collectbook-version.json',
    'downloads/appearance-changer/latest.json',
]
SITE_PREFIX = 'https://leonmax78.github.io/'


def all_files():
    for dirpath, dirnames, filenames in os.walk(ROOT):
        rel_dir = Path(dirpath).relative_to(ROOT).as_posix()
        dirnames[:] = sorted(d for d in dirnames if not (rel_dir == '.' and d in EXCLUDED_DIRS) and d != '__pycache__')
        for name in sorted(filenames):
            rel = (Path(rel_dir) / name).as_posix() if rel_dir != '.' else name
            yield rel


def manifest_targets():
    """Paths named by the desktop-tool download manifests; these are always published."""
    targets = set()
    for rel in DOWNLOAD_MANIFESTS:
        path = ROOT / rel
        if not path.exists():
            continue
        text = path.read_text(encoding='utf-8', errors='replace')
        for url in re.findall(r'https://leonmax78\.github\.io/[^\s"\'?]+', text):
            targets.add(url[len(SITE_PREFIX):])
        try:
            data = json.loads(text)
        except ValueError:
            continue
        name = data.get('file_name')
        url = str(data.get('download_url') or '')
        if url.startswith('http') and not url.startswith(SITE_PREFIX):
            name = None  # 檔案放在別處（例如 GitHub Releases），網站不用帶
        if name:
            targets.add((Path(rel).parent / name).as_posix())
    return targets


def plan():
    files = list(all_files())
    keep_always = manifest_targets()
    excluded = {}
    families = {}
    for rel in files:
        if rel in EXCLUDED_FILES or rel.startswith(EXCLUDED_PREFIXES) or ('/' not in rel and rel.endswith(EXCLUDED_SUFFIXES_AT_ROOT)):
            excluded[rel] = 'development or source file'
            continue
        for fam, (pattern, key) in DOWNLOAD_FAMILIES.items():
            m = pattern.match(rel)
            if m:
                families.setdefault(fam, []).append((key(m) if key else None, rel))
                break
    for fam, rows in families.items():
        if DOWNLOAD_FAMILIES[fam][1] is None:
            drop = [rel for _, rel in rows]
        else:
            rows.sort(reverse=True)
            drop = [rel for _, rel in rows[KEEP_RECENT:]]
        for rel in drop:
            if rel not in keep_always:
                excluded[rel] = f'older {fam} download'
    published = [rel for rel in files if rel not in excluded]
    return published, excluded, keep_always


def size(rels):
    return sum((ROOT / rel).stat().st_size for rel in rels)


def build(out, published):
    out = Path(out).resolve()
    if out == ROOT or ROOT in out.parents and out.name not in EXCLUDED_DIRS:
        sys.exit(f'refusing to write to {out}: use a folder such as _site')
    if out.exists():
        shutil.rmtree(out)
    for rel in published:
        dest = out / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        try:
            os.link(ROOT / rel, dest)
        except OSError:
            shutil.copy2(ROOT / rel, dest)
    # 網站用的精簡地圖資料（拿掉怪物座標，只留哪張圖有哪些怪），見 tools/stage_maps_lite.py
    sys.path.insert(0, str(ROOT / 'tools'))
    from stage_maps_lite import write_lite, write_split
    write_lite(ROOT / 'data/stage_maps.json', out / 'data/stage_maps.lite.json')
    # 地圖查詢頁：目錄＋每張地圖一個出生點檔（data/stage_maps.index.json、data/stage_maps/<id>.json）
    write_split(ROOT / 'data/stage_maps.json', out / 'data')
    # 道具「取得方式」分批資料，見 tools/item_sources_shards.py
    from item_sources_shards import write_shards
    write_shards(ROOT, out / 'data/item_sources')
    # 頭像類 PNG 轉成無損 WebP（網站改抓 .webp，沒有時退回 .png），見 tools/webp_assets.py
    from webp_assets import write_webp
    n, png_bytes, webp_bytes = write_webp(out)
    if n:
        print(f'webp: {n} images, PNG {png_bytes / 1e6:,.1f} MB -> WebP {webp_bytes / 1e6:,.1f} MB')
    write_search_icons(out)
    write_item_lite(out)
    write_file_versions(out)
    return out


# 搜尋建議的縮圖表（道具 Icon／怪物 Pic）以前只在 build_data.py 產生，每週匯入不會更新，新道具就沒圖；
# 改成每次發布都從當下的 items.json／monsters.json 重算。
# 精簡版道具表：每個道具只有 [名稱, Icon, Type]。兌換頁、寶石試算只需要顯示名稱和圖示，
# 不必載入整份 5MB 的 items.bundle.js（完整資料仍在點開道具詳細時才載）。
def write_item_lite(out):
    items = json.loads((ROOT / 'data/items.json').read_text(encoding='utf-8'))
    table = {str(x['ID']): [x.get('Name', ''), str(x.get('Icon') or ''), x.get('Type', '')] for x in items}
    dest = out / 'data/item_lite.json'
    if dest.exists():
        dest.unlink()
    dest.write_text(json.dumps({'items': table}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def write_search_icons(out):
    from build_data import search_icons
    items = json.loads((ROOT / 'data/items.json').read_text(encoding='utf-8'))
    monsters = json.loads((ROOT / 'data/monsters.json').read_text(encoding='utf-8'))
    dest = out / 'data/search_icons.json'
    if dest.exists():
        dest.unlink()  # 硬連結，先拆掉
    dest.write_text(json.dumps(search_icons(items, monsters), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


# 每個檔案用自己的內容雜湊當 ?v= 版本號（js/file-versions.js）。
# 以前所有 JS／資料都帶整站版本號，每發布一次，回訪的人就要把全部重新下載一遍；
# 改成各檔各自的雜湊後，只有真的有變的檔案才會重抓。沒列在表裡的（NPC 對話等小檔）照舊用整站版本號。
FILE_VERSION_DIRS = ('data', 'js', 'css', 'sim')
FILE_VERSION_SKIP = ('data/npc-talk/',)


def write_file_versions(out):
    import hashlib
    table = {}
    for top in FILE_VERSION_DIRS:
        for f in sorted((out / top).rglob('*')):
            rel = f.relative_to(out).as_posix()
            if not f.is_file() or f.suffix not in ('.js', '.json', '.css') or rel.startswith(FILE_VERSION_SKIP):
                continue
            if rel == 'js/file-versions.js':
                continue
            table[rel] = hashlib.sha1(f.read_bytes()).hexdigest()[:10]
    dest = out / 'js/file-versions.js'
    if dest.exists():
        dest.unlink()  # 發布資料夾裡是硬連結，先拆掉，免得改到 repo 裡的檔案
    body = 'window.SZO_FILE_V=' + json.dumps(table, separators=(',', ':')) + ';\n'
    dest.write_text(body, encoding='utf-8')
    table['js/file-versions.js'] = hashlib.sha1(body.encode('utf-8')).hexdigest()[:10]
    # index.html 裡手寫的 ?v=（shell.js、main.css…）也換成內容雜湊，改了檔案就一定會重抓
    index = out / 'index.html'
    html = index.read_text(encoding='utf-8')
    def swap(m):
        rel = m.group(2)
        return f'{m.group(1)}="{rel}?v={table[rel]}"' if rel in table else m.group(0)
    html2 = re.sub(r'\b(src|href)="([^"?#]+)\?v=[^"]*"', swap, html)
    index.unlink()
    index.write_text(html2, encoding='utf-8')
    print(f'file versions: {len(table)} files')


def check(out, keep_always):
    out = Path(out)
    problems = []
    for rel in ['index.html', '.nojekyll', 'js/shell.js', 'js/script-manifest.js', 'js/script-loader.js', 'js/file-versions.js']:
        if not (out / rel).exists():
            problems.append(f'missing {rel}')
    manifest = (ROOT / 'js/script-manifest.js').read_text(encoding='utf-8')
    for rel in re.findall(r'"((?:js|data)/[^"]+\.js)"', manifest):
        if not (out / rel).exists():
            problems.append(f'script-manifest.js lists a missing file: {rel}')
    for rel in sorted(keep_always):
        if (ROOT / rel).exists() and not (out / rel).exists():
            problems.append(f'download named by a manifest is missing: {rel}')
    if not list((out / 'data/item_sources').glob('*.json')):
        problems.append('missing data/item_sources/*.json')
    if not (out / 'data/stage_maps.lite.json').exists():
        problems.append('missing data/stage_maps.lite.json')
    if not (out / 'data/item_lite.json').exists():
        problems.append('missing data/item_lite.json')
    if not (out / 'data/stage_maps.index.json').exists():
        problems.append('missing data/stage_maps.index.json')
    try:
        import PIL  # noqa: F401
        from webp_assets import missing_webp, verify_samples
        gone = missing_webp(out)
        if gone:
            problems.append(f'{len(gone)} portrait PNGs have no webp, e.g. {gone[0]}')
        else:
            problems.extend(f'webp differs from png: {rel}' for rel in verify_samples(out))
    except ImportError:
        print('WARNING: Pillow missing, webp portraits not checked')
    stage_maps = json.loads((ROOT / 'data/stage_maps.json').read_text(encoding='utf-8'))
    for stage in stage_maps.get('stages', []):
        image = stage.get('image')
        if image and not (out / image).exists():
            problems.append(f'stage {stage.get("stageId")} image missing: {image}')
    return problems


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', help='output folder (omit for a dry run)')
    ap.add_argument('--check', action='store_true', help='verify key references after building')
    ap.add_argument('--list-excluded', action='store_true', help='print every excluded file')
    args = ap.parse_args()

    published, excluded, keep_always = plan()
    print(f'published: {len(published)} files, {size(published) / 1e6:,.1f} MB')
    print(f'left out:  {len(excluded)} files, {size(excluded) / 1e6:,.1f} MB')
    reasons = {}
    for rel, why in excluded.items():
        n, b = reasons.get(why, (0, 0))
        reasons[why] = (n + 1, b + (ROOT / rel).stat().st_size)
    for why, (n, b) in sorted(reasons.items(), key=lambda kv: -kv[1][1]):
        print(f'  - {why}: {n} files, {b / 1e6:,.1f} MB')
    if args.list_excluded:
        for rel in sorted(excluded):
            print(f'    {rel}')
    if not args.out:
        return
    out = build(args.out, published)
    print(f'built {out}')
    if args.check:
        problems = check(out, keep_always)
        if problems:
            print('CHECK FAILED:')
            for p in problems[:50]:
                print('  ' + p)
            sys.exit(1)
        print('check passed')


if __name__ == '__main__':
    main()

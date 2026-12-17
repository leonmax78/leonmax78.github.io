"""Add the 2026-12-17 item icons I6959–I6961 (聖夜布丁塔、聖誕快遞箱、聖誕村餐券).

Rendered from update.pak SHAPE/ITEM/I####.SHP with the SHP decoder of SHP_Rebuilder.py (decode_tlhs);
the same decoder reproduces the site's existing i6958.png pixel for pixel.
Only images the site does not have yet are copied.

Usage: python tools/assets_1217.py <folder with i####.png>
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ICONS = ['6959', '6960', '6961']
VERSION = 'assets-1217'


def main():
    source = Path(sys.argv[1])
    media = ROOT / 'assets/test-media/item-icons'
    added = []
    for n in ICONS:
        dest = media / f'i{n}.png'
        if not dest.exists():
            shutil.copyfile(source / f'i{n}.png', dest)
            added.append(n)
    path = ROOT / 'data/asset_manifest.json'
    manifest = json.loads(path.read_text(encoding='utf-8'))
    manifest['itemIcons'] = sorted(set(manifest['itemIcons']) | set(ICONS))
    manifest['counts']['itemIcons'] = len(manifest['itemIcons'])
    manifest['version'] = VERSION
    text = json.dumps(manifest, ensure_ascii=False, separators=(',', ':'))
    path.write_text(text, encoding='utf-8')
    (ROOT / 'data/asset_manifest.bundle.js').write_text(
        'window.SZO_DATA_BUNDLES=window.SZO_DATA_BUNDLES||{};window.SZO_DATA_BUNDLES["asset_manifest"]=' + text + ';\n', encoding='utf-8')
    print(f'{len(added)} new icons {added}')


if __name__ == '__main__':
    main()

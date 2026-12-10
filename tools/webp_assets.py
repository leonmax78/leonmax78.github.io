"""發布時把頭像類 PNG 轉成無損 WebP（畫質逐像素不變，檔案約小一半）。

repo 裡仍只放 PNG（各更新工具照舊產生 PNG），轉檔只發生在發布包 _site 裡；
網站程式改抓 .webp，萬一某張沒有 webp，js/shell.js 會自動退回抓 .png。

由 tools/build_pages_site.py 呼叫；也可以單獨跑來量大小：
  python tools/webp_assets.py --stats
"""
import argparse
import io
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEBP_DIRS = [
    'assets/test-media/monster-portraits',
    'assets/test-media/npc-portraits',
    'assets/test-media/npc-faces',
    'assets/test-media/item-icons',
    'assets/test-media/skill-icons',
    'assets/test-media/soul-portraits',
    'assets/beast-portraits',
]


def sources(root=ROOT):
    for d in WEBP_DIRS:
        folder = Path(root) / d
        if folder.is_dir():
            yield from sorted(p for p in folder.iterdir() if p.suffix.lower() == '.png')


def encode(png_path):
    from PIL import Image
    with Image.open(png_path) as im:
        im.load()
        if im.mode not in ('RGB', 'RGBA'):
            im = im.convert('RGBA' if ('A' in im.getbands() or 'transparency' in im.info) else 'RGB')
        buf = io.BytesIO()
        # lossless + exact：透明處的顏色也原樣保留，解碼後和 PNG 逐像素相同
        im.save(buf, 'WEBP', lossless=True, method=4, exact=True)
        return buf.getvalue()


def _job(args):
    src, dest = args
    data = encode(src)
    Path(dest).parent.mkdir(parents=True, exist_ok=True)
    Path(dest).write_bytes(data)
    return os.path.getsize(src), len(data)


def write_webp(out, root=ROOT):
    """Convert every PNG under WEBP_DIRS into <out>/<same path>.webp. Returns (count, png_bytes, webp_bytes)."""
    try:
        import PIL  # noqa: F401
    except ImportError:
        print('WARNING: Pillow is not installed; portraits are published as PNG only (pip install pillow)')
        return 0, 0, 0
    jobs = []
    for src in sources(root):
        rel = src.relative_to(root).with_suffix('.webp')
        if (Path(root) / rel).exists():
            continue  # a hand-made webp already in the repo is published as-is
        jobs.append((str(src), str(Path(out) / rel)))
    with ProcessPoolExecutor() as ex:
        sizes = list(ex.map(_job, jobs, chunksize=32))
    return len(sizes), sum(a for a, _ in sizes), sum(b for _, b in sizes)


def missing_webp(out, root=ROOT):
    return [src.relative_to(root).as_posix() for src in sources(root)
            if not (Path(out) / src.relative_to(root).with_suffix('.webp')).exists()]


def verify_samples(out, root=ROOT, every=97):
    """Decode a sample of the published webp files and compare pixels with the PNG."""
    from PIL import Image, ImageChops
    bad = []
    for i, src in enumerate(sources(root)):
        if i % every:
            continue
        webp = Path(out) / src.relative_to(root).with_suffix('.webp')
        with Image.open(src) as a, Image.open(webp) as b:
            a = a.convert('RGBA')
            b = b.convert('RGBA')
            if a.size != b.size or ImageChops.difference(a, b).getbbox():
                bad.append(src.relative_to(root).as_posix())
    return bad


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--stats', action='store_true')
    a = ap.parse_args()
    if a.stats:
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            n, p, w = write_webp(tmp)
            print(f'{n} images: PNG {p / 1048576:.1f} MB -> WebP {w / 1048576:.1f} MB ({w / max(p, 1):.0%})')
            print('pixel mismatches in sample:', verify_samples(tmp) or 'none')
    else:
        sys.exit(ap.format_help())

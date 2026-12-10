"""把武冠判讀正式版 ZIP 發布到 GitHub Releases，並更新 downloads/version.json。

為什麼：GitHub 一般檔案上限 100 MiB，武冠 ZIP 已約 97 MiB。改放 Releases
（單檔上限 2 GiB、不佔 repo 與 Pages 容量），repo 只留 version.json。

需要：已登入且有 repo 寫入權的 gh CLI（在自己的電腦上執行；雲端工作階段不能建立 Release）。

用法（在 repo 根目錄）：
  # 發布新版（ZIP 放在 repo 外即可，不要 git add）
  python tools/publish_wuguan_release.py D:\\path\\Wuguan_261201-57.zip --notes "這版的更新說明"

  # 把 repo 裡現有的正式版搬上 Releases（不刪 repo 檔案、不改 version.json）
  python tools/publish_wuguan_release.py --migrate-existing

  # 只看會做什麼
  python tools/publish_wuguan_release.py ... --dry-run

完成後只需要 commit downloads/version.json。舊版玩家的程式讀 version.json 後，
會跟著 GitHub 的轉址下載（urllib 預設跟隨轉址），SHA256 不變。
"""
import argparse
import datetime as dt
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = 'leonmax78/leonmax78.github.io'
MANIFEST = ROOT / 'downloads' / 'version.json'
NAME_RE = re.compile(r'^Wuguan_(\d{6}-\d+)\.zip$')
MAX_ASSET = 2 * 1024 ** 3


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def run(cmd, dry, check=True):
    print('>', ' '.join(cmd))
    if dry:
        return subprocess.CompletedProcess(cmd, 0, '', '')
    return subprocess.run(cmd, check=check, text=True, capture_output=True, encoding='utf-8')


def asset_url(tag, name):
    return f'https://github.com/{REPO}/releases/download/{tag}/{name}'


def release_exists(tag):
    r = subprocess.run(['gh', 'release', 'view', tag, '-R', REPO, '--json', 'assets'], text=True,
                       capture_output=True, encoding='utf-8')
    if r.returncode != 0:
        return None
    return {a['name']: a for a in json.loads(r.stdout)['assets']}


def publish(zip_path, notes, dry):
    zip_path = Path(zip_path)
    m = NAME_RE.match(zip_path.name)
    if not m:
        sys.exit(f'檔名必須是 Wuguan_YYMMDD-NN.zip：{zip_path.name}')
    if not zip_path.is_file():
        sys.exit(f'找不到檔案：{zip_path}')
    size = zip_path.stat().st_size
    if size >= MAX_ASSET:
        sys.exit('檔案超過 GitHub Release 單檔 2 GiB 上限')
    version = m.group(1)
    tag = f'wuguan-{version}'
    digest = sha256(zip_path)
    print(f'{zip_path.name}  {size / 1048576:.1f} MiB  sha256={digest}')

    assets = None if dry else release_exists(tag)
    if assets and zip_path.name in assets:
        if assets[zip_path.name]['size'] != size:
            sys.exit(f'Release {tag} 已有同名檔但大小不同，停止（不覆蓋）。')
        print(f'Release {tag} 已有這個檔案，略過上傳。')
    else:
        body = f'武冠判讀 正式版 {version}\n\n{notes or ""}\n\nSHA256: {digest}'.strip()
        if assets is None:
            run(['gh', 'release', 'create', tag, str(zip_path), '-R', REPO, '--title', f'武冠判讀 {version}',
                 '--notes', body, '--latest=false'], dry)
        else:
            run(['gh', 'release', 'upload', tag, str(zip_path), '-R', REPO], dry)
    if not dry:
        assets = release_exists(tag) or {}
        got = assets.get(zip_path.name)
        if not got or got['size'] != size:
            sys.exit('上傳後在 Release 找不到同樣大小的檔案，version.json 不更新。')
    return version, tag, digest


def write_manifest(zip_name, version, tag, digest, notes, dry, keep_time=False):
    data = json.loads(MANIFEST.read_text(encoding='utf-8'))
    data.update({
        'version': version,
        'published_at': data.get('published_at') if keep_time else dt.datetime.now().strftime('%Y-%m-%d %H:%M'),
        'file_name': zip_name,
        'download_url': asset_url(tag, zip_name),
        'sha256': digest,
    })
    if notes:
        data['notes'] = notes
    text = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
    print(text)
    if not dry:
        MANIFEST.write_text(text, encoding='utf-8')
        print(f'已更新 {MANIFEST.relative_to(ROOT)}；只需 commit 這個檔案，不要 commit ZIP。')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('zip', nargs='?')
    ap.add_argument('--notes', default='')
    ap.add_argument('--migrate-existing', action='store_true', help='上傳 repo 內現有的正式版 ZIP')
    ap.add_argument('--switch-manifest', action='store_true',
                    help='搭配 --migrate-existing：把 version.json 目前指向的版本改成 Release 網址')
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()

    if a.migrate_existing:
        current = json.loads(MANIFEST.read_text(encoding='utf-8'))
        for p in sorted((ROOT / 'downloads').glob('Wuguan_*.zip')):
            if NAME_RE.match(p.name):
                version, tag, digest = publish(p, '', a.dry_run)
                if a.switch_manifest and p.name == current.get('file_name'):
                    if digest != current.get('sha256'):
                        sys.exit('repo 內 ZIP 的 SHA256 和 version.json 不一致，停止。')
                    write_manifest(p.name, version, tag, digest, '', a.dry_run, keep_time=True)
        return
    if not a.zip:
        ap.error('請給 ZIP 路徑，或用 --migrate-existing')
    version, tag, digest = publish(a.zip, a.notes, a.dry_run)
    write_manifest(Path(a.zip).name, version, tag, digest, a.notes, a.dry_run)


if __name__ == '__main__':
    main()

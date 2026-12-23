"""全站搜尋的同音字／俗稱資料 → data/search_fuzzy.json

- py：讀音（不分聲調）→ 漢字。來源 tools/data/pinyin-data.txt（mozillazg/pinyin-data, MIT）。
  只收常用漢字區（U+4E00–U+9FFF），每個字收全部讀音（破音字任一讀音相同都算同音）。
- vocab：網站上可搜尋的名稱（道具、怪物、NPC、地圖、任務、技能）。
- nick：玩家俗稱 → 正式搜尋詞，手動維護在 tools/data/search_nicknames.json。
"""
import json, re, unicodedata
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent

def strip_tone(s):
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return s.replace('ü', 'v')

py = {}
for line in (ROOT / 'tools/data/pinyin-data.txt').read_text('utf-8').splitlines():
    m = re.match(r'U\+([0-9A-F]+):\s*([^#]+)#', line)
    if not m: continue
    cp = int(m.group(1), 16)
    if not 0x4E00 <= cp <= 0x9FFF: continue
    for r in {strip_tone(x.strip()) for x in m.group(2).split(',') if x.strip()}:
        py.setdefault(r, []).append(chr(cp))
py = {k: ''.join(v) for k, v in sorted(py.items())}

names = set()
def add(n):
    n = str(n or '').strip().strip('<>')
    if n and re.search(r'[\u4e00-\u9fff]', n): names.add(n)
for it in json.loads((ROOT / 'data/items.json').read_text('utf-8')): add(it.get('Name'))
for m in json.loads((ROOT / 'data/monsters.json').read_text('utf-8')): add(m.get('Name'))
smi = json.loads((ROOT / 'data/stage_map_index.json').read_text('utf-8'))
for s in smi['stages']: add(s['stageName'])
for n in smi['npcs']: add(n[0])
qs = (ROOT / 'data/quests.json').read_text('utf-8')
for n in re.findall(r'"i":\d+,"n":"([^"]+)"', qs): add(n)
try:
    sk = json.loads((ROOT / 'data/skills.json').read_text('utf-8'))
    for x in (sk.get('skills') if isinstance(sk, dict) else sk) or []: add(x.get('n') or x.get('name'))
except Exception as e: print('skills skipped', e)

nick = json.loads((ROOT / 'tools/data/search_nicknames.json').read_text('utf-8')).get('nick', {})
out = {'note': '全站搜尋：同音字模糊搜尋與玩家俗稱（tools/build_search_fuzzy.py 產生）', 'py': py, 'vocab': sorted(names), 'nick': nick}
(ROOT / 'data/search_fuzzy.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), 'utf-8')
print(len(py), 'syllables', sum(len(v) for v in py.values()), 'char-readings', len(names), 'names', len(nick), 'nick')

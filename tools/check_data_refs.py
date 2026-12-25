"""發布前的資料交叉檢查：網站資料互相引用的道具、怪物、NPC、地圖是否都存在。

每次部署（.github/workflows/pages.yml）都會跑；有「錯誤」就讓部署失敗，避免把斷掉的資料推上網站。
「提醒」只列出來，不會擋部署。

檢查項目
  錯誤：
    - data/ 底下每個 .json 都要能正常讀取（含 data/updates/、data/npc-talk/）
    - 兌換（data/exchanges.json）的材料、獎勵道具編號存在；兌換 NPC 所在地圖存在
    - 技能（data/skills.json）學習要交的道具存在；學習地點的地圖存在
    - 任務（data/quests.json）內文裡的地點標記 ⟦地圖,NPC,x,y,名稱⟧ 的地圖存在
    - 掉落反查（data/drop_reverse.json）的道具、怪物編號存在
    - 改版紀錄目錄（data/updates/index.json）列出的每一週都有檔案
  提醒：
    - 任務地點標記的 NPC 沒有對話檔

用法：python3 tools/check_data_refs.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
errors, warnings = [], []


def load(rel):
    return json.loads((ROOT / rel).read_text(encoding='utf-8'))


def err(msg):
    errors.append(msg)


def warn(msg):
    warnings.append(msg)


def check_json_files():
    for f in sorted(DATA.rglob('*.json')):
        try:
            json.loads(f.read_text(encoding='utf-8'))
        except Exception as e:  # noqa: BLE001
            err(f'{f.relative_to(ROOT)} 讀不出來：{e}')


def main():
    check_json_files()
    if errors:
        return  # JSON 壞了，後面的檢查沒意義

    items = {str(x['ID']) for x in load('data/items.json')}
    monsters = {str(x['ID']) for x in load('data/monsters.json')}
    smi = load('data/stage_map_index.json')
    stages = {int(s['stageId']) for s in smi['stages']}
    talk = {f.stem[1:] for f in (DATA / 'npc-talk').glob('n*.json')}

    # 兌換
    ex = load('data/exchanges.json')
    for r in ex['rows']:
        for part in ('m', 'r'):
            for entry in r.get(part) or []:
                iid = entry[2] if len(entry) > 2 else 0
                if iid and str(iid) not in items:
                    err(f'兌換「{r.get("g", "")}」的{"材料" if part == "m" else "獎勵"}「{entry[0]}」道具編號 {iid} 不存在')
    for npc in ex['npcs']:
        for place in npc.get('p') or []:
            if int(place[0]) not in stages:
                err(f'兌換 NPC「{npc["n"]}」所在地圖 {place[0]} 不存在')

    # 技能
    sk = load('data/skills.json')
    for r in sk['skills']:
        for h in r.get('how') or []:
            for it in h.get('items') or []:
                if str(it[0]) not in items:
                    err(f'技能「{r["n"]}」學習要交的道具編號 {it[0]} 不存在')
        for pl in r.get('pl') or []:
            if pl.get('s') is not None and int(pl['s']) not in stages:
                err(f'技能「{r["n"]}」學習地點的地圖 {pl["s"]} 不存在')

    # 任務地點標記 ⟦地圖,NPC,x,y,名稱⟧
    mark = re.compile(r'⟦(\d+),(\d+),')
    missing_talk = set()
    for q in load('data/quests.json')['quests']:
        text = json.dumps(q, ensure_ascii=False)
        for stage, npc in mark.findall(text):
            if int(stage) not in stages:
                err(f'任務「{q["n"]}」地點標記的地圖 {stage} 不存在')
            if npc != '0' and npc not in talk:
                missing_talk.add(npc)
    if missing_talk:
        warn(f'任務地點標記有 {len(missing_talk)} 個 NPC 沒有對話檔（例如 {", ".join(sorted(missing_talk)[:5])}）')

    # 掉落反查
    dr = load('data/drop_reverse.json')
    for iid, rows in dr.items():
        if iid not in items:
            err(f'掉落反查的道具編號 {iid} 不存在')
        for row in rows if isinstance(rows, list) else []:
            mid = str(row.get('monsterId') or '')
            if mid and mid not in monsters:
                err(f'道具 {iid} 的掉落怪物編號 {mid} 不存在')

    # 改版紀錄
    for wk in load('data/updates/index.json'):
        if not (DATA / 'updates' / f'{wk["d"]}.json').exists():
            err(f'改版紀錄目錄列了 {wk["d"]}，但 data/updates/{wk["d"]}.json 不存在')


if __name__ == '__main__':
    main()
    gh = bool(__import__('os').environ.get('GITHUB_ACTIONS'))
    for w in warnings:
        print(f'::warning::{w}' if gh else f'提醒：{w}')
    for e in errors[:200]:
        print(f'::error::{e}' if gh else f'錯誤：{e}')
    if len(errors) > 200:
        print(f'……另有 {len(errors) - 200} 個錯誤')
    print(f'資料交叉檢查：{len(errors)} 個錯誤、{len(warnings)} 個提醒')
    sys.exit(1 if errors else 0)

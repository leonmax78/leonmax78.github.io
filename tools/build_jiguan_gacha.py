"""機關工坊速成軸（慕容智四間工坊）抽獎清單 → data/jiguan_gacha.json

STGMSG 對話：速成軸成果節點 Trigger「6,N,節點…」= 隨機跳到 N 個製程之一（各 1/N）；
每個製程依序檢查 Trigger「33,False,1,P,…」= P% 機率給該項，沒中就看下一行，最後一行是保底。
所以第 k 行的實際機率 = P_k × Π(1 − P_前面)。每個結果節點第一行「給棄置的機關表殼再收回」只是檢查背包空位，不是附贈；真正的成品是最後一筆動作 8。
用法：python3 tools/build_jiguan_gacha.py <已解出的 SETTING 資料夾或遊戲資料夾>
"""
import glob
import json
import re
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORKSHOPS = [  # (NPC ID, 名稱, 速成軸成果起點節點)
    (11749, '南聯機關工坊（璇鶯鎮）', 241514),
    (11850, '南聯機關工坊〝二號店〞', 226898),
    (11903, '南聯機關工坊〝三號店〞', 256014),
    (12010, '南聯機關工坊〝四號店〞', 222514),
]


def setting_dir(arg):
    p = Path(arg)
    if (p / 'data1.pak').exists():
        src = (ROOT / 'tools/npc_shop_dialogs.py').read_text(encoding='utf-8')
        env = {'__file__': str(ROOT / 'tools/npc_shop_dialogs.py')}
        exec(src[:src.index("if __name__ == '__main__':")], env)
        tmp = tempfile.mkdtemp()
        env['extract_install'](str(p), tmp)
        return Path(tmp) / 'SETTING'
    return p / 'SETTING' if (p / 'SETTING').is_dir() else p


def load_msgs(sd):
    M = {}
    for f in glob.glob(str(sd / '*MSG*.INI')):
        t = open(f, 'rb').read().decode('cp950', 'replace')
        for b in t.split('[MSG]'):
            m = re.search(r'^ID = (\d+)', b.strip(), re.M)
            if m:
                M[int(m.group(1))] = {k: v.strip() for k, v in re.findall(r'^(\w+) = ([^\r\n]*)', b, re.M)}
    return M


def gives(node):
    """節點的「給道具」：動作 8 → [(道具ID, 數量)]（Trigger 開頭 0,n,8,5,ID,QTY,…）"""
    out = []
    for k, v in node.items():
        if not k.startswith('Trigger'): continue
        x = v.split(',')
        if len(x) > 5 and x[0] == '0' and x[2] == '8':
            out.append((int(x[4]), int(x[5])))
    return out


def main(arg):
    sd = setting_dir(arg)
    M = load_msgs(sd)
    items = {i['ID']: i['Name'] for i in json.load(open(ROOT / 'data/items.json', encoding='utf-8'))}
    stages = json.load(open(ROOT / 'data/stage_maps.json', encoding='utf-8'))['stages']
    out = []
    for npc, title, start in WORKSHOPS:
        root = M[start]
        t = root['Trigger1'].split(',')
        assert t[2] == '6', (start, t)
        n = int(t[3]); procs = [int(x) for x in t[4:4 + n]]
        total = {}
        for pi, p in enumerate(procs):
            rest = 1.0
            trig = sorted((k for k in M[p] if k.startswith('Trigger')), key=lambda k: int(k[7:]))
            for k in trig:
                x = M[p][k].split(',')
                if x[1] == '33':          # 1,33,False,1,P,1,12,1,節點
                    pct, nxt = int(x[4]) / 100, int(x[-1])
                else:                     # 0,1,12,1,節點 保底
                    pct, nxt = 1.0, int(x[-1])
                prob = rest * pct; rest -= prob
                g = gives(M[nxt])
                iid, qty = g[-1]
                key = (str(iid), qty)
                total[key] = total.get(key, 0) + prob / n
        loc = [[s['stageId'], s['stageName'], x['coordX'], x['coordY']] for s in stages for x in s.get('npcs', []) if str(x.get('id')) == str(npc)]
        out.append({'npc': npc, 'n': '慕容智', 'title': title, 'loc': loc,
                    'procs': n,
                    'r': sorted([[iid, items.get(iid, iid), qty, round(pr * 100, 4)] for (iid, qty), pr in total.items()], key=lambda r: -r[3])})
    (ROOT / 'data/jiguan_gacha.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    for w in out:
        print(w['title'], w['loc'], len(w['r']), round(sum(r[3] for r in w['r']), 3))


if __name__ == '__main__':
    main(sys.argv[1])

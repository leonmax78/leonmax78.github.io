"""神州本機資料庫：對話樹、任務、地圖事件、反查

產出（都只放本機，不上傳網站）：
  szo_local.db      SQLite，給 Claude 查（表格見最下面 SCHEMA）
  神州資料庫.html    單一檔案的查詢視窗，雙擊用瀏覽器打開即可（資料壓縮後內嵌）

用法：python3 tools/build_localdb.py <SETTING 資料夾> <MAP 資料夾（*.mpc）> <輸出資料夾>

條件、動作代碼：看得懂的寫成中文；看不懂的照原樣顯示「條件 N（參數 …）」，之後看懂再補進 COND / ACT。
文字裡的 ⟦i:20628⟧ ⟦q:43⟧ ⟦m:11040⟧ ⟦s:7⟧ ⟦k:28⟧ ⟦n:6111⟧ 是連結記號（道具／任務／對話／地圖／技能／NPC），
查詢視窗會換成名稱並可點。
"""
import base64
import collections
import glob
import gzip
import json
import os
import re
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_env = {'__file__': str(ROOT / 'tools/npc_shop_dialogs.py')}
exec((ROOT / 'tools/npc_shop_dialogs.py').read_text(encoding='utf-8').split("if __name__ == '__main__':")[0], _env)
parse_mpc = _env['parse_mpc']


def blocks(path, tag):
    t = open(path, 'rb').read().decode('cp950', 'replace')
    out = []
    for b in re.split(r'^\[' + tag + r'\]\s*$', t, flags=re.M)[1:]:
        d = collections.defaultdict(list)
        for k, v in re.findall(r'^[ \t]*([A-Za-z_]+\d*)[ \t]*=[ \t]*(.*?)[ \t\r]*$', b, re.M):
            d[k].append(v)
        out.append(d)
    return out


def first(d, k, default=''):
    v = d.get(k)
    return v[0] if v else default


def to_int(v):
    try:
        return int(str(v).strip())
    except Exception:
        return 0


def s32(v):
    return v - (1 << 32) if v >= 1 << 31 else v


OPS = {0: '=', 1: '>', 2: '<', 3: '≤', 4: '≥', 5: '≠'}
NOT = {'=': '≠', '≠': '=', '>': '≤', '≤': '>', '<': '≥', '≥': '<'}
CLS = {1: '勇士', 2: '劍俠', 4: '道人', 8: '僧侶', 16: '術者'}


def cmp(ps, neg):
    op = OPS.get(ps[0], '?') if ps else '?'
    return NOT.get(op, op) if neg else op


def cond_text(code, neg, ps):
    """回傳（文字, [(種類, id)]）"""
    p = ps + [0] * 6
    if code == 31: return (f"{'沒有' if neg else '持有'} ⟦i:{p[0]}⟧" + (f" ×{p[1]}" if p[1] > 1 else ''), [('i', p[0])])
    if code == 33: return (f"{p[0]}% 機率" + ('（反向）' if neg else ''), [])
    if code == 27: return (f"⟦q:{p[0]}⟧ 第 {p[1]} 步{'已完成' if neg else '未完成'}", [('q', p[0])])
    # 28～30 都跟任務狀態有關，但旗標（True/False）的意思還沒確定，照原樣列出
    if code in (28, 29, 30):
        kind = {28: '進度', 29: '時限', 30: '狀態'}[code]
        extra = f"，參數 {', '.join(map(str, ps[1:]))}" if ps[1:] else ''
        return (f"⟦q:{p[0]}⟧ {kind}條件（代碼 {code}，旗標 {'1' if neg else '0'}{extra}）", [('q', p[0])])
    if code == 4: return (f"等級 {cmp(ps, neg)} {p[1]}", [])
    if code == 11: return (f"名聲 {cmp(ps, neg)} {p[1]}", [])
    if code == 2:
        names = '、'.join(v for k, v in CLS.items() if p[1] & k) or str(p[1])
        return (('非' if (cmp(ps, neg) != '=') else '限') + names, [])
    if code == 85: return ('月服' if neg else '免服', [])
    if code == 37: return (('平時（非事件期間）' if neg else '事件期間') + f"（參數 {', '.join(map(str, ps))}）", [])
    if code == 42: return (f"官階 {cmp(ps, neg)} {p[1]}", [])
    if code == 73: return ('武功突破狀態' + ('（反向）' if neg else ''), [])
    if code == 32: return ('（無條件標記 32）', [])
    if code == 26: return (f"金錢 {cmp(ps, neg)} {p[1]:,} 兩（推測）", [])
    return (f"條件 {code}{'（反向）' if neg else ''}（參數 {', '.join(map(str, ps))}）", [])


def act_text(code, ps, names):
    p = ps + [0] * 6
    if code == 12: return (f"跳到 ⟦m:{p[0]}⟧", [('m', p[0])])
    if code == 6:
        t = [x for x in ps if x > 0]
        return ('隨機跳到其中一段：' + '、'.join(f'⟦m:{x}⟧' for x in t), [('m', x) for x in t])
    if code in (42, 39): return ((f"開啟對話 ⟦m:{p[0]}⟧" if code == 42 else f"對話（動作 39）⟦m:{p[0]}⟧"), [('m', p[0])])
    if code == 8: return (f"獲得 ⟦i:{p[0]}⟧ ×{max(1, p[1])}", [('i', p[0])])
    if code == 37: return (f"交出 ⟦i:{p[0]}⟧ ×{max(1, p[1])}", [('i', p[0])])
    if code == 13: return ((f"完成任務 ⟦q:{p[0]}⟧" if p[1] == 15 else f"⟦q:{p[0]}⟧ 標記第 {p[1]} 步"), [('q', p[0])])
    if code == 33: return (f"接下任務 ⟦q:{p[0]}⟧", [('q', p[0])])
    if code == 34: return (f"取消任務 ⟦q:{p[0]}⟧", [('q', p[0])])
    if code == 38: return (f"任務 ⟦q:{p[0]}⟧ 結束", [('q', p[0])])
    if code in (35, 36): return (f"⟦q:{p[0]}⟧（動作 {code}，參數 {', '.join(map(str, ps[1:]))}）", [('q', p[0])])
    if code == 27: return (f"經驗 +{p[0] + p[1] * 100_000_000:,}", [])
    if code == 30: return (f"金錢 {p[0]:+,} 兩", [])
    if code in (29, 101): return (f"名聲 {p[0]:+,}", [])
    if code in (23, 24, 25, 26): return ({23: '力量', 24: '智慧', 25: '靈敏', 26: '體魄'}[code] + f" {p[0]:+}", [])
    if code in (19, 20): return (('生命' if code == 19 else '精力') + f" {p[0]:+,}", [])
    if code in (21, 22): return (('生命上限' if code == 21 else '精力上限') + f" {p[0]:+,}", [])
    if code == 102: return (f"降神「{names['hero'].get(str(p[0]), p[0])}」魂魄 ×{max(1, p[1])}", [])
    if code == 28: return (f"學會技能 ⟦k:{p[0]}⟧", [('k', p[0])])
    if code == 3: return (f"傳送到 ⟦s:{p[0]}⟧ ({p[1]}, {p[2]})", [('s', p[0])])
    if code == 9: return (f"傳送到 ⟦s:{p[0]}⟧", [('s', p[0])])
    if code in (5, 60): return (f"開啟商店 {p[0]}", [])
    if code == 41: return ('開啟倉庫', [])
    if code == 43: return ('開啟合成', [])
    if code == 49: return (f"等級設為 {p[0]}", [])
    # 以下是看用法推測的
    if code == 40: return ('結束對話（推測）', [])
    if code == 83: return (f"顯示訊息 ⟦m:{p[0]}⟧（動作 83，推測）", [('m', p[0])])
    if code == 84: return (f"顯示訊息 ⟦m:{p[1]}⟧（動作 84，參數 {p[0]}，推測）", [('m', p[1])])
    if code == 103: return (f"靈氣 +{p[0]:,}（推測）", [])
    if code == 71: return (f"獲得封獸／寵物「{names['mo'].get(str(p[1]), p[1])}」（動作 71，推測）", [])
    if code == 109: return (f"開啟兌換介面 {p[0]}（推測）", [])
    if code == 48: return (f"開啟群組 {p[0]}（參數 {', '.join(map(str, ps[1:]))}，推測）", [])
    return (f"動作 {code}（參數 {', '.join(map(str, ps))}）", [])


def parse_trigger(s):
    t = [x.strip() for x in s.split(',')]
    i = 0
    try:
        conds, acts = [], []
        for _ in range(int(t[i]) if t[i] else 0):
            n = int(t[i + 3]); conds.append((int(t[i + 1]), t[i + 2] == 'True', [to_int(x) for x in t[i + 4:i + 4 + n]])); i += 3 + n
        i += 1
        for _ in range(int(t[i])):
            n = int(t[i + 2]); acts.append((int(t[i + 1]), [to_int(x) for x in t[i + 3:i + 3 + n]])); i += 2 + n
        return conds, acts
    except Exception:
        return None


def main(setting, mapdir, outdir):
    setting, outdir = Path(setting), Path(outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    J = lambda p: json.load(open(ROOT / p, encoding='utf-8'))
    names = {
        'i': {str(x['ID']): x['Name'] for x in J('data/items.json')},
        'mo': {str(x['ID']): x['Name'] for x in J('data/monsters.json')},
        'k': {str(x['ID']): x['Name'].strip() for x in J('data/magic.json')},
        'hero': {first(d, 'ID'): first(d, 'Name') for d in blocks(setting / 'HERODEVELOPDROUP.INI', 'LIST') if d.get('ID')},
    }
    stages = J('data/stage_maps.json')['stages']
    names['s'] = {str(s['stageId']): s['stageName'] for s in stages}
    for d in blocks(setting / 'STAGE.INI', 'STAGE'):
        if first(d, 'ID') and first(d, 'Name'): names['s'].setdefault(first(d, 'ID'), first(d, 'Name'))
    rows = {}
    for s in stages:
        vals = [p['coordY'] + p['rawY'] // 32 for p in s.get('npcs', []) + s.get('monsters', []) if 'rawY' in p and 'coordY' in p]
        if vals: rows[s['stageId']] = collections.Counter(vals).most_common(1)[0][0]
    speaker = {int(k): v for k, v in re.findall(r'^[ \t]*String[ \t]*=[ \t]*(\d+)[ \t]*,[ \t]*(.*?)[ \t\r]*$',
                                                 (setting / 'MSGNAME.INI').read_bytes().decode('cp950', 'replace'), re.M)}

    # ── 任務 ──
    quest = {}
    for d in blocks(setting / 'MISSION.INI', 'MISSION'):
        qid = to_int(first(d, 'ID'))
        if not qid: continue
        steps = []
        for k in range(1, 40):
            if f'Step{k}' in d: steps.append([first(d, f'Step{k}'), first(d, f'Step{k}Watch')])
        quest[qid] = {'n': first(d, 'Name'), 'map': to_int(first(d, 'Map')), 'lv': to_int(first(d, 'MinLevel')),
                      'd': first(d, 'Describe'), 'st': steps,
                      'x': {k: first(d, k) for k in ('MustNotProcessing', 'MustProcessed', 'MustFinish', 'CharacterType') if first(d, k)}}
    names['q'] = {str(k): v['n'] for k, v in quest.items()}

    refs = collections.defaultdict(list)    # "i:20628" -> [[種類, 擁有者, 角色]]
    def add_refs(lst, owner, role):
        for kind, rid in lst:
            refs[f'{kind}:{rid}'].append([owner, role])

    # ── 對話 ──
    msg = {}
    def load(path, tag):
        for d in blocks(path, 'MSG'):
            mid = to_int(first(d, 'ID'))
            if not mid: continue
            key = str(mid) if tag in ('', 'MSG') else f'{mid}@{tag}'
            if tag == 'MSG' and key in msg: continue
            nm = first(d, 'Name').strip()
            e = {'t': first(d, 'Msg').replace('\\n', '\n')}
            if nm.isdigit() and to_int(nm) in speaker: e['w'] = speaker[to_int(nm)]
            if tag and tag != 'MSG': e['g'] = tag
            if tag == 'MSG': e['g'] = '舊 MSG.INI'
            opts = []
            for k in range(1, 10):
                lab = first(d, f'OptStr{k}')
                if lab: opts.append([lab, to_int(first(d, f'OptJump{k}'))])
            if opts: e['o'] = opts
            js = [to_int(v) for v in d.get('Jump', []) if to_int(v)]
            if js: e['j'] = js
            rules = []
            for k in sorted((k for k in d if k.startswith('Trigger')), key=lambda k: to_int(k[7:])):
                for v in d[k]:
                    p = parse_trigger(v)
                    if not p:
                        rules.append([[f'（無法解析：{v}）'], []]); continue
                    cs, as_ = [], []
                    for c in p[0]:
                        txt, r = cond_text(*c); cs.append(txt); add_refs(r, ['m', key], '條件')
                    for a in p[1]:
                        txt, r = act_text(a[0], a[1], names); as_.append(txt)
                        role = {8: '給', 37: '收', 12: '跳', 6: '跳', 33: '接任務', 13: '任務步驟', 38: '任務結束'}.get(a[0], '動作')
                        add_refs(r, ['m', key], role)
                    rules.append([cs, as_])
            if rules: e['r'] = rules
            for _, j in opts: add_refs([('m', j)] if j else [], ['m', key], '選項')
            for j in js: add_refs([('m', j)], ['m', key], '接著')
            msg[key] = e
    for f in sorted(glob.glob(str(setting / 'MSG[0-9]*.INI')), key=lambda p: int(re.search(r'MSG(\d+)', p).group(1))):
        load(f, '')
    for f in sorted(glob.glob(str(setting / 'STGMSG*.INI'))):
        load(f, 'STG' + re.search(r'STGMSG(\d+)', f).group(1))
    load(setting / 'MSG.INI', 'MSG')

    # ── NPC ──
    npc = {}
    for d in blocks(setting / 'NPC.INI', 'NPC'):
        nid = to_int(first(d, 'ID'))
        if not nid or not first(d, 'Name'): continue
        npc[nid] = {'n': first(d, 'Name'), 't': to_int(first(d, 'Talk')), 'd': first(d, 'Describe'), 'at': []}
        if npc[nid]['t']: add_refs([('m', npc[nid]['t'])], ['n', nid], '對話入口')
    for s in stages:
        for p in s.get('npcs', []):
            if isinstance(p.get('id'), int) and p['id'] in npc:
                npc[p['id']]['at'].append([s['stageId'], p.get('coordX'), p.get('coordY')])
    names['n'] = {str(k): v['n'] for k, v in npc.items()}

    # ── 地圖事件 ──
    ev = {}
    for f in sorted(glob.glob(str(Path(mapdir) / '*.mpc')) + glob.glob(str(Path(mapdir) / '*.MPC'))):
        m = re.search(r'(\d+)', Path(f).stem)
        if not m: continue
        sid = int(m.group(1))
        try:
            objs, recs = parse_mpc(f)
        except Exception:
            continue
        H = rows.get(sid)
        who = collections.defaultdict(list)
        for o in objs:
            if not o[8] or o[8] not in recs: continue
            x, y = o[1] // 32, (H - o[2] // 32) if H else None
            if o[7] == 7001: who[o[8]].append(['怪', names['mo'].get(str(o[9]), f'#{o[9]}'), x, y])
            elif o[7] in npc: who[o[8]].append(['NPC', npc[o[7]]['n'], x, y])
            else: who[o[8]].append([f'區域{o[7]}', '', x, y])
        for eid, brs in recs.items():
            key = f'{sid}:{eid}'
            rules = []
            for b in brs:
                cs, as_ = [], []
                for c in b['cond']:
                    ps = [s32(c[k]) for k in (3, 5, 7, 9, 11)]
                    while ps and ps[-1] == 0: ps.pop()
                    txt, r = cond_text(c[0], bool(c[1]), ps); cs.append(txt); add_refs(r, ['e', key], '條件')
                for a in b['act']:
                    ps = [s32(a[k]) for k in (3, 5, 7, 9, 11)]
                    while ps and ps[-1] == 0: ps.pop()
                    txt, r = act_text(a[0], ps, names); as_.append(txt)
                    add_refs(r, ['e', key], {8: '給', 37: '收', 42: '對話', 33: '接任務', 13: '任務步驟'}.get(a[0], '動作'))
                rules.append([cs, as_, b['contact']])
            w = who.get(eid, [])
            # 同一隻怪很多隻時只留一筆＋數量
            cnt = collections.Counter((a, b) for a, b, *_ in w)
            uniq = []
            for (a, b), n in cnt.items():
                pos = next(x[2:] for x in w if x[0] == a and x[1] == b)
                uniq.append([a, b] + pos + [n])
            ev[key] = {'w': uniq, 'r': rules}
            for a, b, *_ in uniq:
                if a == '怪': refs[f'mo:{b}'].append([['e', key], '觸發'])

    # 任務分類：照網站任務攻略的分類，網站沒收的放「其他」
    site = J('data/quests.json')
    qcat, seen_q = [], set()
    for c in site['cats']:
        groups = collections.OrderedDict()
        for q in site['quests']:
            if q.get('c') == c and q['i'] in quest:
                groups.setdefault(q.get('g') or c, []).append(q['i']); seen_q.add(q['i'])
        if groups: qcat.append([c, list(groups.items())])
    qcat.append(['其他（網站未收錄）', [['全部', sorted(k for k in quest if k not in seen_q)]]])
    data = {'qcat': qcat, 'msg': msg, 'npc': npc, 'quest': quest, 'ev': ev, 'names': {k: v for k, v in names.items() if k != 'hero'},
            'refs': {k: v for k, v in refs.items()}}

    # ── SQLite ──
    dbp = outdir / 'szo_local.db'
    if dbp.exists(): dbp.unlink()
    db = sqlite3.connect(dbp)
    db.executescript(SCHEMA)
    db.executemany('insert into msg values (?,?,?,?,?,?,?)',
                   [(k, to_int(k.split('@')[0]), e.get('g', ''), e.get('w', ''), e['t'],
                     json.dumps(e.get('o', []), ensure_ascii=False), json.dumps(e.get('j', []))) for k, e in msg.items()])
    db.executemany('insert into rule values (?,?,?,?,?)',
                   [('m', k, i, '\n'.join(r[0]), '\n'.join(r[1])) for k, e in msg.items() for i, r in enumerate(e.get('r', []))] +
                   [('e', k, i, '\n'.join(r[0]), '\n'.join(r[1])) for k, e in ev.items() for i, r in enumerate(e['r'])])
    db.executemany('insert into npc values (?,?,?,?,?)', [(k, v['n'], v['t'], v['d'], json.dumps(v['at'])) for k, v in npc.items()])
    db.executemany('insert into quest values (?,?,?,?,?,?)', [(k, v['n'], v['map'], v['lv'], v['d'], json.dumps(v['st'], ensure_ascii=False)) for k, v in quest.items()])
    db.executemany('insert into event values (?,?,?,?)', [(k, to_int(k.split(':')[0]), to_int(k.split(':')[1]), json.dumps(v['w'], ensure_ascii=False)) for k, v in ev.items()])
    db.executemany('insert into ref values (?,?,?,?)', [(k, o[0], str(o[1]), role) for k, lst in refs.items() for o, role in lst])
    db.executemany('insert into name values (?,?,?)', [(kind, i, n) for kind, d in data['names'].items() for i, n in d.items()])
    db.commit(); db.close()

    # ── 查詢視窗 ──
    blob = base64.b64encode(gzip.compress(json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), 9)).decode()
    html = (ROOT / 'tools/localdb_viewer.html').read_text(encoding='utf-8').replace('__DATA__', blob)
    (outdir / '神州資料庫.html').write_text(html, encoding='utf-8')
    unknown = collections.Counter(re.match(r'(條件|動作) \d+', t).group(0) for e in list(msg.values()) + list(ev.values())
                                  for r in e.get('r', []) for t in r[0] + r[1] if re.match(r'(條件|動作) \d+', t))
    print(f"對話 {len(msg)}、NPC {len(npc)}、任務 {len(quest)}、地圖事件 {len(ev)}、反查 {len(refs)}")
    print('db', round(dbp.stat().st_size / 1e6, 1), 'MB；html', round(len(html) / 1e6, 1), 'MB')
    print('還沒翻譯的代碼（前 15）：', unknown.most_common(15))


SCHEMA = '''
create table msg(key text primary key, id int, src text, speaker text, text text, options text, jumps text);
create table rule(owner_kind text, owner text, idx int, conds text, acts text);  -- owner_kind: m=對話 e=地圖事件
create table npc(id int primary key, name text, talk int, describe text, at text);
create table quest(id int primary key, name text, map int, minlevel int, describe text, steps text);
create table event(key text primary key, stage int, eid int, who text);
create table ref(target text, owner_kind text, owner text, role text);  -- target 例：i:20628、q:43、m:11040、mo:紅毛巨猿
create table name(kind text, id text, name text);
create index ref_t on ref(target);
create index rule_o on rule(owner);
'''

if __name__ == '__main__':
    main(*sys.argv[1:4])

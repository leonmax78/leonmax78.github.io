"""技能・狀態資料庫 → data/effects.json

技能（MAGIC.INI）：數值照遊戲資料直接列（傷害、屬性傷害、能力增減、附加狀態、持續秒數、範圍、精力、回氣）。
狀態（STATUS.INI）：遊戲只給 Param1~Param4 沒有單位；這裡依同群組狀態與道具、技能說明推測意思，
網站上一律標「推測」。站長審過的（data/approved-status-descriptions.js）改用審定文字、不標推測。
另外附上「道具／技能說明怎麼寫」：直接引用遊戲說明裡有數字的句子，當作佐證。

用法：python3 tools/build_effects.py [遊戲 SETTING 資料夾（只用來對技能圖示，可省略）]
"""
import collections
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
J = lambda p: json.load(open(ROOT / p, encoding='utf-8'))
JS = lambda p: (lambda s: json.loads(s[s.index('['):s.rindex(']') + 1]))((ROOT / p).read_text(encoding='utf-8'))

STAT = {'Con': '體魄', 'Str': '力量', 'Int': '智慧', 'Dex': '靈敏', 'HP': '生命', 'MP': '精力', 'ExtraDef': '防禦', 'MagicDef': '術防',
        'MagicAttack': '術攻', 'IceDef': '寒冰抗性', 'FireDef': '火焰抗性', 'LightningDef': '雷電抗性', 'DarkDef': '冥力抗性',
        'ParalysisRes': '麻痺抗性', 'PosionRes': '毒素抗性', 'BlindRes': '盲目抗性', 'SilentRes': '封咒抗性'}
ELEM = {'FireAttack': '火焰傷害', 'IceAttack': '寒冰傷害', 'LightningAttack': '雷電傷害', 'DarkAttack': '冥力傷害'}

# ── 狀態推測 ──────────────────────────────────────────────
# 單一參數的減傷／增傷類，名稱都叫「鐵皮」，靠道具或技能說明判斷是物理還是術法
ONE_KIND = {'16': '物理', '39': '物理', '59': '物理', '67': '物理', '98': '物理', '152': '物理', '181': '物理', '182': '物理', '184': '物理',
            '17': '術法', '40': '術法', '99': '術法', '153': '術法', '185': '術法'}
TEXT = {   # 沒有數字參數、或意思只能用文字說明的狀態
    '1': '動作遲緩、移動變慢', '62': '動作遲緩、移動變慢（較難解除的麻痺）', '198': '動作遲緩、移動變慢（持旗者負重）', '2': '無法移動',
    '20': '無法施展技能、法術（禁聲）', '22': '心智混亂，敵我不分，隨意攻擊最近的目標', '27': '士氣潰散、抱頭逃竄',
    '23': '怪物不會主動攻擊（攻擊或施法後失效）', '24': '隱藏身形（說話、移動、攻擊、施法會解除）', '25': '隱形且可自由行動（攻擊或施法會解除）',
    '26': '在黑暗中看得更遠', '33': '黑蝶纏身（實際能力下降由施放的技能決定）', '32': '免除攻擊中夾帶的冰、火、雷、冥屬性傷害',
    '34': '受到詛咒（實際能力下降由施放的技能決定）', '135': '受到詛咒（九星將神專用）', '35': '替身人偶承受全部傷害',
    '52': '能力大幅提昇（活佛加持咒）', '69': '公頻、交頻可無限發話', '77': '戰鬥時裝備不扣耐久', '94': '打倒怪物時掉寶率降低（詛咒類）',
    '93': '打倒怪物時獲得經驗降低（詛咒類）', '175': '免疫「武器枷鎖」造成的武器傷害降低', '109': '武器攻擊速度降到最低',
    '196': '免疫暈眩、震退', '207': '可從對手身上盜取物品', '197': '一段時間後轉為「持旗」負重狀態',
    '64': '系統狀態', '200': '系統狀態', '201': '系統狀態', '202': '系統狀態', '203': '系統狀態',
}


# 遊戲裡內部名稱都叫「鐵皮」、但其實是讓對手受傷增加的狀態，改用技能說明裡的叫法
NAME_FIX = {'152': '破甲', '153': '氣鬱', '155': '護衰'}
KW_STATUS = {'護衰': '155', '破甲': '152', '氣鬱': '153'}
STATUS_NAMES = {}


def to_num(v):
    try: return int(str(v).strip())
    except Exception: return 0


def pct(v):
    v = int(v); return f"{'+' if v > 0 else ''}{v}%"


def guess(s):
    """依群組推測狀態意思 → [文字行]"""
    i, g, n = s['ID'], s.get('Group', ''), s['Name']
    p = [s.get(f'Param{k}') for k in range(1, 5) if s.get(f'Param{k}') not in (None, '')]
    num = [int(x) for x in p if re.fullmatch(r'-?\d+', x)]
    if i in TEXT: return [TEXT[i]]
    if g == '1':
        # 說明：疾行（10,5）185%、強疾行（10,6）210%；更高級照每級 +25% 推算
        if len(num) > 1:
            v = 185 + (num[1] - 5) * 25
            return [f'移動速度 {v}%' + ('' if num[1] in (5, 6) else '（照每級 +25% 推算）')]
        return ['移動速度加快']
    if g == '2':
        if num[1] > 0: return [f'每 {num[0]} 秒恢復一次生命（強度 {num[1]}）', '免疫毒素']
        if i == '154': return [f'每 {num[0]} 秒持續損失生命（參數 {-num[1]}）']
        return [f'每 {num[0]} 秒受到一次毒性傷害（毒性等級 {-num[1]}，等級越高扣越多）']
    # 站長確認回精（10,3）＝每 10 秒回 3 點精力 → 同類回血、回精照「每 X 秒回 Y 點」
    every = lambda x: f'每 {x} 秒' if x > 1 else '每秒'
    if g in ('3', '7'):
        return [f'{every(num[0])}恢復 {num[1]} 點生命']
    if g == '4':
        if num[1] < 0: return [f'{every(num[0])}損失 {-num[1]} 點精力']
        return [f'{every(num[0])}恢復 {num[1]} 點精力']
    if g in ('5', '23', '27'):
        out = []
        if len(num) >= 2:
            out = [f'承受物理傷害 {pct(num[0])}', f'承受術法傷害 {pct(num[1])}']
        elif num:
            out = [f'承受{ONE_KIND.get(i, "")}傷害 {pct(num[0])}']
        if g == '23': out.append('另成一組，可和一般鐵皮、避邪類效果並存')
        return out
    if g == '6':
        out = [f'物理傷害輸出 {pct(num[0])}']
        if len(num) > 1: out.append(f'承受物理傷害 {pct(num[1])}' if num[0] > 0 else f'承受物理傷害 {pct(num[1])}')
        return out
    if g == '28':
        out = [f'術法傷害輸出 {pct(num[0])}']
        if len(num) > 1: out.append(f'承受術法傷害 {pct(num[1])}')
        return out
    if g in ('8', '20', '24'):
        return [f'命中率 {pct(num[0])}' + ('，視野變小' if num[0] < 0 else '')]
    if g == '10':
        # 站長實測：參數 1 = 震退格數，參數 2 = 暈眩時間（百分之一秒，500 = 5 秒、30 = 0.3 秒）
        p1, p2 = to_num(s.get('Param1')), to_num(s.get('Param2'))
        out = []
        if p1: out.append(f'震退 {p1} 格')
        if p2: out.append(f'暈眩 {p2 / 100:g} 秒')
        return out or ['重擊（沒有參數）']
    # 說明：六宇吸血術、六宇吸精術（參數 -90）都寫「傷害值之 10%」→ 吸取比例 = 100 + 參數
    if g == '15': return [f'攻擊時吸取所造成傷害的 {100 + num[0]}% 回復自身生命']
    if g == '46': return [f'攻擊時吸取所造成傷害的 {100 + num[0]}% 化為自身精力']
    if g == '21': return [f'怪物掉寶率 {num[0]} 倍']
    if g == '25': return [f'打怪經驗值 {num[0]} 倍']
    if g == '30':
        if len(num) >= 2: return [f'反彈所受物理傷害 {num[0]}%', f'反彈所受術法傷害 {num[1]}%']
        return [f'反彈所受{"物理" if i == "96" else "術法"}傷害 {num[0]}%']
    if g == '31': return [f'生命值在 {num[0]}% 以上時，受到不超過目前生命 20 倍的致死傷害會剩 1 點生命存活']
    if g == '36': return [f'持續恢復生命與精力（參數 {"、".join(p)}）']
    if g == '37':
        if n == '回氣變緩': return [f'技能回氣時間增加約 {num[0]}%']
        return [f'技能回氣時間減少約 10%（參數 {p[0]}；安東仙府誌說明寫 10%）']
    if g == '38': return [f'放出封獸時，封獸承擔主人所受傷害的 {num[0]}%']
    if g == '39':
        if len(num) == 1: return [f'被攻擊時有 {num[0]}% 機率完全抵消傷害']
        return [f'被攻擊時有機率完全抵消傷害，並把部分傷害轉為自身生命（參數 {"、".join(p)}）']
    if g == '40': return [f'武器傷害、術攻降低（參數 {"、".join(p)}）']
    if g == '41':
        if num and num[0] > 0: return ['免疫技能造成的持續流失精力']
        return [f'每 {num[1]} 秒流失精力（強度 {-num[0]}）']
    if g == '42': return [f'生命值在 {num[0]}% 以上時，先用精力抵擋傷害']
    if g == '43': return [f'武器攻擊速度變慢（參數 {p[0]}）']
    if g == '44': return [f'四轉覺醒值累積 {num[0]} 倍']
    # 說明：天霸凄煌斬（50,50）高機率、耐久度 50%；風裂扇（10,10）極低機率、10%；金錢鏢（5,25）極低機率、25%
    if g == '45': return [f'有 {num[0]}% 機率隨機破壞對手其中一件裝備的耐久度 {num[1]}%']
    if g == '47': return [f'技能消耗精力降為 {num[0]}%']
    if g == '48': return [f'施放技能時有低機率讓該技能回氣時間減少 {num[0]}%（機率參數 {num[1]}）']
    if g == '49': return [f'攻擊時有 {num[0]}% 機率追加 {num[1]} 次同額傷害']
    return [f'參數 {"、".join(p)}（意思不明）'] if p else ['（遊戲資料沒有參數）']


def evidence(helps):
    """道具／技能說明裡有數字或百分比的句子，最多 2 則"""
    out, seen = [], set()
    for name, h in helps:
        h = h.replace('\\n', ' ')
        sent = [x for x in re.split(r'(?<=[。！])', h) if re.search(r'\d', x) and '威力' not in x]
        if not sent: continue
        t = ''.join(sent[:2]).strip()[:120]
        if t in seen: continue
        seen.add(t); out.append([name, t])
        if len(out) >= 2: break
    return out


def hit_text(m):
    h = m.get('HitRange', '')
    selfish = m.get('Target') in ('TARGET_SELF', 'TARGET_NONE')
    if not h: return '自身' if selfish else '單體'
    p = h.split(',')
    if len(p) == 5 and p[0] == '0' and p[3] == p[4] and p[1] == p[2] == f'-{p[3]}':
        return f"{'自身' if selfish else '目標'}周圍 {p[3]} 圈"
    return '特殊範圍'


def magic_row(m, icons):
    t = m.get('Type', '')
    kind = '被動' if 'PASSIVE' in t else '攻擊' if 'ATTACK' in t else '輔助'
    facts = []
    if m.get('Target') in ('TARGET_SELF', 'TARGET_NONE'): facts.append(['施放', '自身'])
    elif m.get('Range'): facts.append(['施放距離', f"{m['Range']} 格"])
    facts.append(['命中範圍', hit_text(m)])
    if m.get('Mana'): facts.append(['消耗精力', m['Mana']])
    if m.get('Stun'): facts.append(['回氣', f"{int(m['Stun']) / 10:g} 秒"])
    eff = []
    if m.get('ExtraDamage'): eff.append(f"物理威力 {m['ExtraDamage']}")
    if m.get('DamageMin'): eff.append(f"傷害 {m['DamageMin']}～{m.get('DamageMax', m['DamageMin'])}")
    for k, lab in ELEM.items():
        if m.get(k): eff.append(f'{lab} {m[k]}')
    who = '目標' if kind == '攻擊' else ''
    for k, lab in STAT.items():
        v = m.get(k)
        if not v or not re.fullmatch(r'-?\d+', v): continue
        f = m.get(k + 'Flag', 'AFFECT_NUMBER')
        n = int(v)
        val = f"{'+' if n > 0 else ''}{n}{'%' if 'RATIO' in f else ''}"
        eff.append(f"{who}{lab}{'上限' if f == 'AFFECT_MAX_RATIO' else ''} {val}")
    st = None
    if m.get('ExtraStatus') and m['ExtraStatus'] != '0':
        st = [m['ExtraStatus'], 1 if m.get('StatusParam') == 'EFFECT_REMOVE' else 0]
    secs = int(m['Time']) if str(m.get('Time', '')).isdigit() and int(m['Time']) else 0
    r = {'n': m['Name'].strip(), 'k': kind, 'f': facts, 'e': eff, 'h': m.get('Help', '').replace('\\n', ' ').strip()}
    # 說明寫了護衰／破甲／氣鬱，但附加的狀態對不上 → 標出來
    for kw, want in KW_STATUS.items():
        if kw in m.get('Help', '') and (not st or st[0] != want):
            got = f"「{NAME_FIX.get(st[0]) or STATUS_NAMES.get(st[0], st[0])}」" if st else '沒有附加狀態'
            r['sn'] = f"技能說明寫「{kw}」，但遊戲資料附加的是{got}；網站依遊戲資料顯示"

    if st: r['s'] = st
    if secs: r['t'] = secs
    if m.get('AvailOnlyDeityAwake'): r['aw'] = 1
    ic = icons.get(m.get('Icon', ''))
    if ic and (ROOT / f'assets/test-media/skill-icons/{ic}.png').exists(): r['ic'] = ic
    return r


def main(setting=None):
    magic = {m['ID']: m for m in J('data/magic.json')}
    status = {s['ID']: s for s in J('data/status.json')}
    STATUS_NAMES.update({k: v['Name'] for k, v in status.items()})
    items = J('data/items.json')
    mons = J('data/monsters.json')
    beasts = JS('data/beasts.bundle.js')
    a = (ROOT / 'data/approved-status-descriptions.js').read_text(encoding='utf-8')
    approved = json.loads(a[a.index('{'):a.rindex('}') + 1])
    icons = {}
    if setting:
        t = (Path(setting) / 'MAGICWND.INI').read_bytes().decode('cp950', 'replace')
        for b in t.split('[ICON]')[1:]:
            d = dict(re.findall(r'^(\w+) = ([^\r\n]*)', b, re.M))
            if d.get('ID', '').isdigit(): icons[d['ID']] = d.get('Normal', '').lower()

    beast_of = {str(b['monsterId']): [b['name'], b['stars']] for b in beasts if b.get('monsterId')}
    mon_name = {}
    used = collections.defaultdict(list)          # 技能 → 怪物
    for m in mons:
        ids = {x for k in range(1, 5) for x in str(m.get(f'Skill{k}', '')).replace(' ', '').split(',') if x in magic}
        for x in ids: used[x].append(m['ID'])
        if ids: mon_name[m['ID']] = m['Name']
    st_magic, st_items, st_mons = collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(list)
    helps = collections.defaultdict(list)
    for mid, m in magic.items():
        s = m.get('ExtraStatus')
        if s and s != '0' and m.get('StatusParam') != 'EFFECT_REMOVE':
            st_magic[s].append(mid)
            if m.get('Help'): helps[s].append((m['Name'], m['Help']))
    for it in items:
        if it.get('StatusParam', '').find('EFFECT_REMOVE') >= 0: continue
        for s in str(it.get('ExtraStatus', '')).replace(' ', '').split(','):
            if s in status:
                st_items[s].append([it['ID'], it['Name']])
                if it.get('Help'): helps[s].append((it['Name'], it['Help']))
    for m in mons:
        for s in str(m.get('ExtraStatus', '')).replace(' ', '').split(','):
            if s in status:
                st_mons[s].append(m['ID']); mon_name[m['ID']] = m['Name']

    keep = set(used) | {x for v in st_magic.values() for x in v}
    # V1055：玩家技能也收進來，技能查詢頁的卡片顯示效果與附加狀態
    player = {str(x['i']) for x in J('data/skills.json')['skills'] if str(x['i']) in magic}
    keep |= player
    out_m = {}
    for mid in sorted(keep, key=int):
        r = magic_row(magic[mid], icons)
        if used.get(mid): r['mo'] = sorted(used[mid], key=int)
        if mid not in player: r.pop('sn', None)   # 怪物技能的說明玩家看不到，對不上也不提醒
        out_m[mid] = r
    out_s = {}
    for sid, s in status.items():
        if not (st_magic[sid] or st_items[sid] or st_mons[sid]): continue
        p = [s.get(f'Param{k}') for k in range(1, 5) if s.get(f'Param{k}') not in (None, '')]
        r = {'n': NAME_FIX.get(sid, s['Name']), 'p': p}
        if sid in NAME_FIX: r['raw'] = s['Name']
        if sid in approved: r['l'] = approved[sid]['lines']; r['ok'] = 1
        else: r['l'] = guess(s)
        ev = evidence(helps[sid])
        if ev: r['ev'] = ev
        if st_magic[sid]: r['mg'] = sorted(set(st_magic[sid]), key=int)
        if st_items[sid]: r['it'] = st_items[sid][:60]; r['itn'] = len(st_items[sid])
        if st_mons[sid]: r['mo'] = sorted(set(st_mons[sid]), key=int)
        out_s[sid] = r
    data = {'magic': out_m, 'status': out_s, 'mon': mon_name, 'beast': {k: v for k, v in beast_of.items() if k in mon_name}}
    (ROOT / 'data/effects.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(out_m), '技能', len(out_s), '狀態', len(mon_name), '怪物', len(data['beast']), '封獸',
          round((ROOT / 'data/effects.json').stat().st_size / 1024), 'KB')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)

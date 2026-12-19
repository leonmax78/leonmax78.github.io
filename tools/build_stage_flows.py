"""副本流程（地圖頁「副本流程」）：從地圖事件檔整理成一步一步的流程。

用法：python3 tools/build_stage_flows.py <遊戲 MAP 資料夾>
輸出：data/stage_flows.json
  {stageId: {title, steps:[{chip, title, sub, lines, points, boxes, triggers, pastFrom, count, labels}]}}
  points / boxes：{id,name,level,pic,n,x,y,gx,gy}（x,y＝網站地圖座標 raw/8；gx,gy＝遊戲座標）
  triggers：{x,y,gx,gy,label}（踩上去觸發的地點）
  lines：說明文字，開頭 # 的是重點

魔君天都（272／273）：波次由地圖事件自動讀出（見 build_tiandu）。
九霄天樓（248／249）、無限鬥界（258／259）：關卡順序依地圖事件與關卡對話整理（站長確認過流程），
出生點、隻數、寶箱位置都直接從地圖檔讀。修羅級與一般版事件相同，只差任務編號與怪物等級。
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
from npc_shop_dialogs import parse_mpc  # noqa: E402

A_GENERATE, A_FAME = 48, 101
C_ALIVE, C_FAME, C_FREE = 37, 11, 85


def s32(v):
    return v - (1 << 32) if v >= 1 << 31 else v


class Map:
    def __init__(self, sid, map_dir, mons, meta):
        self.sid, self.mons = sid, mons
        self.objs, self.recs = parse_mpc(str(Path(map_dir) / f'STAGE{sid:03d}.MPC'))
        self.hgt = meta['height'] * 8 // 32
        self.gens, self.gen_event = {}, {}
        for o in self.objs:
            if o[7] == 7001:
                self.gens.setdefault(o[5], []).append(o)
                self.gen_event.setdefault(o[5], o[8])

    def name(self, mid):
        return (self.mons.get(mid, {}).get('Name') or str(mid)).strip('<>')

    def pt(self, o):
        m = self.mons.get(o[9], {})
        return {'id': o[9], 'name': self.name(o[9]), 'level': m.get('Level'), 'pic': m.get('Pic'), 'n': o[13] or 1,
                'x': round(o[1] / 8, 1), 'y': round(o[2] / 8, 1), 'gx': round(o[1] / 32), 'gy': round(self.hgt - o[2] / 32)}

    def points(self, *gens, only=None):
        out = []
        for g in gens:
            out += [self.pt(o) for o in self.gens.get(g, []) if only is None or self.name(o[9]) == only]
        return out

    def trig(self, gx, gy, label):
        return {'x': gx * 4, 'y': (self.hgt - gy) * 4, 'gx': gx, 'gy': gy, 'label': label}

    def boxes(self, gen, label, only=None):
        pts = self.points(gen, only=only)
        for p in pts:
            p['label'] = label
        return pts


def build_tiandu(m):
    """魔君天都：開場事件產生第 1 波＋進度鎖；倒數計時事件依進度鎖逐波產生；最後一波是魔君。"""
    gens, recs = m.gens, m.recs

    def is_lock(g):
        return g in gens and all(m.name(o[9]) == '四象晶鎖' for o in gens[g])

    def gens_of(b):
        return [a[3] for a in b['act'] if a[0] == A_GENERATE]

    start = None
    for brs in recs.values():
        for b in brs:
            if any(a[0] == 42 for a in b['act']):
                for x in gens_of(b):
                    if not is_lock(x) and x in gens and gens[x][0][13] == 5:
                        start = x
    chain = {}
    for brs in recs.values():
        for b in brs:
            c = b['cond']
            if len(c) == 1 and c[0][0] == C_ALIVE and c[0][3] == 2 and is_lock(c[0][7]):
                g = [x for x in gens_of(b) if not is_lock(x) and x in gens]
                if g:
                    chain[c[0][7]] = g[0]
    order = [start] + [chain[k] for k in sorted(chain)]
    boss = order[-1]
    best = normal = timeout = None
    for b in recs.get(m.gen_event[boss], []):
        g = [x for x in gens_of(b) if not is_lock(x) and x in gens]
        if g:
            if any(c[0] == C_ALIVE and c[3] == 2 for c in b['cond']):
                best = g[0]
            else:
                normal = g[0]
    for brs in recs.values():
        for b in brs:
            if any(a[0] == 47 and a[3] == boss for a in b['act']):
                g = [x for x in gens_of(b) if not is_lock(x) and x in gens and x not in order]
                if g:
                    timeout = g[0]

    def fame(gen):
        for b in recs.get(m.gen_event[gen], []):
            if any(c[0] == C_FAME and c[3] == 4 for c in b['cond']):
                for a in b['act']:
                    if a[0] == A_FAME:
                        return s32(a[3])
        return 0

    cd = {}
    for b in recs.get(m.gen_event[boss], []):
        for a in b['act']:
            if a[0] == 35:
                free = next((c for c in b['cond'] if c[0] == C_FREE), None)
                if free:
                    cd['免服' if free[1] == 0 else '月服'] = a[5] / 60
    n = len(order)
    bname = m.name(gens[boss][0][9])
    steps = [{'chip': '開場', 'title': '開場：走到中間魔君座前觸發', 'sub': '15 分鐘倒數同時開始',
              'triggers': [m.trig(69, 110, '魔君座（開場）')],
              'lines': ['走到中間魔君座前觸發，魔君講完話第 1 波出現，同時開始 15 分鐘倒數。',
                        '之後由「倒數65秒」計時怪推進，下一波照時間出，不用等上一波清完（約 65 秒一波是依計時怪名稱推測）。',
                        f'#不能落後超過 4 波：第 6 波要出時第 1 波必須清光，第 7 波時第 2 波要清光……{bname}要出時第 {n - 5} 波要清光；沒清光就失敗，不出魔君、也沒有寶箱。',
                        f'#{bname}出場時 1～{n - 1} 波已全清，打倒他給最好的寶箱。']}]
    for i, g in enumerate(order, 1):
        last = g == boss
        steps.append({'chip': '魔君' if last else str(i), 'title': f'第 {i} 波・{bname}' if last else f'第 {i} 波',
                      'points': m.points(g), 'pastFrom': list(range(1, i)), 'total': True,
                      'lines': [f'#魔君出場時 1～{n - 1} 波已全清 → 打倒給最好的寶箱' if last else '照時間出，前面沒清完也會出']})
    b1, b2, b3 = m.boxes(best, '1'), m.boxes(normal, '2'), m.boxes(timeout, '3')
    steps.append({'chip': '寶箱', 'title': '寶箱出現方式', 'sub': '三種寶箱都出在魔君座旁', 'boxes': b1 + b2 + b3,
                  'pastFrom': list(range(1, n)), 'lines': [
                      f'#1. {b1[0]["name"]}：輪到{bname}出場時第 1～{n - 1} 波已全部清光，打倒{bname}。名聲 ±{fame(best):,}。',
                      f'2. {b2[0]["name"]}：{bname}出場時前面還有怪沒清完，打倒{bname}。名聲 ±{fame(normal):,}。',
                      f'3. {b3[0]["name"]}：15 分鐘倒數到時還沒打倒{bname}（{bname}消失），安慰獎。名聲 ±{fame(timeout):,}。',
                      '名聲正名聲加、負名聲扣；開完傳出天都。中途失敗（落後超過 4 波）不會出任何寶箱。',
                      f'開寶箱後副本冷卻：月服 {cd.get("月服", 11.5):g} 小時、免服 {cd.get("免服", 23):g} 小時。']})
    return steps


def build_jiuxiao(m):
    box9 = m.gens[82][0][9]
    b9 = m.boxes(82, '九天寶箱', only=m.name(box9))
    bx = [p for p in m.boxes(82, '仙典九天寶箱') if p['id'] != box9]
    combo = {'A': (71, 73, 75, 77), 'B': (72, 74, 76, 78), 'C': (71, 74, 75, 78), 'D': (72, 73, 76, 77)}
    T = m.trig
    steps = [{'chip': '總覽', 'title': '總覽：一路要過的關卡', 'sub': '◆ 是各關卡的地點',
              'triggers': [T(14, 16, '① 入口'), T(22, 37, '② 陣台→龍背'), T(13, 89, '③ 叫出豬魂'), T(166, 37, '④ 蛟龍→中庭'),
                           T(52, 138, '⑤ 陣台→龍頂'), T(18, 118, '⑥ 兩神王')],
              'lines': ['① 走進入口開始挑戰：30 分鐘倒數開始，同時出現伏兵、一路上的小怪和中庭的四大兇獸。',
                        '② 樓下伏兵（九霄英衛、蒼真劍聖）全清，陣台才能跳上龍背。',
                        '③④ 龍背上有三群豬：紅、青豬妖全清再打紫兇豬魂；全部清光，蛟龍才飛得上中庭。',
                        '⑤ 中庭的四大兇獸全清，陣台才會送你上天樓龍頂。',
                        '⑥ 龍頂兩位神王要在 1 分鐘內一起打倒，出九天寶箱。',
                        '#30 分鐘內完成：開九天寶箱會被送到藏寶天臺，還能開仙典九天寶箱。',
                        '離開副本後冷卻：月服 11.5 小時、免服 23 小時。']},
             {'chip': '①', 'title': '① 開場：進入口就開始 30 分鐘倒數', 'sub': '入口 (14,16)', 'points': m.points(84), 'total': True,
              'triggers': [T(14, 16, '入口'), T(22, 37, '陣台')],
              'lines': ['踩到入口：耳邊傳來天音「半小時內擊敗九天風雷御尊神，可進入藏寶天臺獲得額外寶藏」。',
                        '這時出現樓下伏兵（圖上）、一路上的天樓小怪、中庭四大兇獸（隨機一組）。',
                        '#樓下伏兵全清，陣台 (22,37) 才能跳上龍背；沒清完會說「伏兵封住陣台」。']},
             {'chip': '②③', 'title': '②③ 龍背上的豬群', 'sub': '紅體、青體還在，豬魂就會無限重生', 'points': m.points(91, 93, 95, 92, 94, 96),
              'total': True, 'pastFrom': [1], 'triggers': [T(13, 89, '叫出豬魂'), T(166, 37, '蛟龍')],
              'lines': ['踩 (13,89) 會叫出三隻紫兇豬魂。赤怒豬妖、青面豬妖約 90 秒重生一次。',
                        '#打法：先清同一群的紅、青豬妖，再打紫兇豬魂；豬魂倒下時旁邊沒有紅青豬，這群豬就不再重生。',
                        '豬魂旁邊還有紅青豬就打倒它，它會說「只要周圍還有紅體、青體可寄命，我就能無限重生」。',
                        '#三群豬全部清光，走到蛟龍 (166,37) 才會飛上中庭。']}]
    for k, gs in combo.items():
        others = [g for g in range(71, 79) if g not in gs]
        steps.append({'chip': f'⑤{k}', 'title': f'⑤ 中庭四大兇獸：組合 {k}（25%）', 'sub': '開場時四種組合隨機一種，各 25%',
                      'points': m.points(*gs), 'grey': m.points(*others), 'triggers': [T(52, 138, '陣台→龍頂')],
                      'lines': ['四大兇獸（真‧窮奇、真‧檮杌、真‧饕餮、真‧混沌）每種有兩個可能位置，每次挑戰隨機一組。灰點是這組沒用到的位置。',
                                '#四隻全清，陣台 (52,138) 才會送你上天樓龍頂。']})
    steps.append({'chip': '⑥', 'title': '⑥ 天樓龍頂：兩位神王', 'sub': '要在 1 分鐘內一起打倒', 'points': m.points(79, 80),
                  'lines': ['九天尊雷神王、九天御風神王。',
                            '#只打倒其中一位，他會在 1 分鐘後復活（「一分鐘內，元神將助我回復所有氣力」）。',
                            '兩位都倒下：出九天寶箱和仙典九天寶箱，並發全服公告。']})
    steps.append({'chip': '寶箱', 'title': '⑦ 寶箱', 'sub': '30 分鐘內打完可以多開一批', 'boxes': b9 + bx,
                  'lines': [f'九天寶箱：龍頂神王旁，{len(b9)} 個點。', f'仙典九天寶箱：藏寶天臺，{len(bx)} 個點。',
                            '#開九天寶箱時 30 分鐘倒數還沒結束 → 傳送到藏寶天臺，再開仙典九天寶箱；超過 30 分鐘 → 直接傳出天樓。',
                            '開寶箱：名聲 ±375（正名聲加、負名聲扣），冷卻月服 11.5 小時、免服 23 小時。',
                            '藏寶天臺的位置是依仙典九天寶箱的出生點判斷。']})
    return steps


def build_wuxian(m):
    T = m.trig
    pre = {75: '無限寶箱', 76: '大無限寶箱', 77: '真無限寶箱', 78: '絕對無限寶箱'}
    bx = {g: m.boxes(g, m.name(m.gens[g][0][9])) for g in pre}
    steps = [{'chip': '總覽', 'title': '總覽：四個區域、四個魔王', 'sub': '每打倒一個區域魔王，下一區的怪和魔王才出現',
              'boxes': bx[75] + bx[76] + bx[77] + bx[78],
              'triggers': [T(148, 99, '入口附近'), T(175, 85, '傳送陣A'), T(62, 14, '傳送陣B'), T(202, 48, '傳送陣C')],
              'lines': ['在四聖祭台找太宰對話，確認挑戰後傳進無限鬥界；隊伍第一個進去的人會叫出第一區的怪和五族龍帝，同時開始 30 分鐘倒數。',
                        '進場就開始冷卻：月服 11.5 小時、免服 23 小時（太宰對話）。',
                        '#① 時幻‧五族龍帝 → 無限寶箱',
                        '#② 時幻‧四殿霸將 → 大無限寶箱',
                        '#③ 時幻‧武神超體 → 真無限寶箱',
                        '#④ 三條永劫連戰 → 時業魔王‧卡馬 → 絕對無限寶箱（限 30 分鐘內）',
                        '30 分鐘一到：場上的怪全部消失；之後打怪、開寶箱、踩傳送陣都會被送回四聖祭台。']},
             {'chip': '①', 'title': '① 第一區：無限四凶、守護者與五族龍帝', 'sub': '進場時一起出現', 'points': m.points(83, 81, 82),
              'total': True, 'labels': False, 'triggers': [T(175, 85, '傳送陣A')],
              'lines': ['#無限四凶（窮奇、檮杌、饕餮、混沌）全清，傳送陣A (175,85) 才能用；沒清完會說「反向惡業阻塞傳送陣」。',
                        '時幻‧五族龍帝在地圖右上 (228,157)。打倒他：出無限寶箱，並叫出第二區的業障怪和時幻‧四殿霸將。']},
             {'chip': '②', 'title': '② 第二區：業障怪與時幻‧四殿霸將', 'sub': '五族龍帝倒下後出現', 'points': m.points(85, 84),
              'total': True, 'labels': False, 'pastFrom': [1], 'boxes': bx[75],
              'lines': ['時幻‧四殿霸將在地圖左上 (44,161)。', '打倒他：出大無限寶箱，並叫出第三區的業障怪和時幻‧武神超體。']},
             {'chip': '③', 'title': '③ 第三區：業障怪與時幻‧武神超體', 'sub': '四殿霸將倒下後出現', 'points': m.points(87, 86),
              'total': True, 'labels': False, 'pastFrom': [1, 2], 'boxes': bx[76], 'triggers': [T(62, 14, '傳送陣B')],
              'lines': ['時幻‧武神超體在地圖左下 (39,19)。',
                        '#五族龍帝、四殿霸將、武神超體都倒下，傳送陣B (62,14) 才能用（往業力之源）；否則會說「速回北、西、南三處論武台」。',
                        '打倒武神超體：出真無限寶箱，並叫出幻業怪和三位永劫魔王。']},
             {'chip': '④', 'title': '④ 第四區：幻業怪', 'sub': '武神超體倒下後出現', 'points': m.points(88), 'total': True, 'labels': False,
              'pastFrom': [1, 2, 3], 'boxes': bx[77], 'triggers': [T(202, 48, '傳送陣C')],
              'lines': ['#幻業怪全清，傳送陣C (202,48) 才能用（往反向業力根源的最終傳送陣）。']},
             {'chip': '永劫', 'title': '④ 永劫三條連戰', 'sub': '每打倒一位，同一條線的下一位出現', 'points': m.points(89, 90, 91, 92, 93, 94, 95, 96, 97),
              'lines': ['#一開始三位：永劫‧修羅魔君、永劫‧無界閻羅、永劫‧地獄邪帝。',
                        '修羅魔君 → 北荒狼王 → 東鬼太閣', '無界閻羅 → 神魔非我 → 萬世武皇', '地獄邪帝 → 業火邪神 → 天鬼神羅',
                        '#任一條線打到最後一位（東鬼太閣、萬世武皇、天鬼神羅）並打倒，時業魔王‧卡馬就會出現（只出一次）。',
                        '位置都在地圖右下角 (223～253, 14～34) 一帶。']},
             {'chip': '卡馬', 'title': '④ 最終：時業魔王‧卡馬', 'sub': '打倒後剩下的永劫魔王全部消失', 'points': m.points(98), 'boxes': bx[78],
              'lines': ['#30 分鐘倒數還沒到就打倒卡馬：出絕對無限寶箱。', '超過 30 分鐘才打倒：沒有絕對無限寶箱。', '卡馬倒下後，場上剩下的永劫魔王全部消失。']},
             {'chip': '寶箱', 'title': '寶箱整理', 'sub': '四種寶箱各在一位區域魔王旁', 'boxes': bx[75] + bx[76] + bx[77] + bx[78],
              'lines': ['無限寶箱：五族龍帝旁（地圖右上）', '大無限寶箱：四殿霸將旁（地圖左上）', '真無限寶箱：武神超體旁（地圖左下）',
                        '絕對無限寶箱：卡馬旁（地圖右下），只有 30 分鐘內打倒卡馬才出。', '每種寶箱 5 個點。',
                        '#30 分鐘一過，開寶箱會被送回四聖祭台。', '寶箱本身不給名聲；冷卻在進場時就開始算。']}]
    return steps


BUILDERS = {272: build_tiandu, 273: build_tiandu, 248: build_jiuxiao, 249: build_jiuxiao, 258: build_wuxian, 259: build_wuxian}


def main():
    map_dir = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/work/new/MAP'
    mons = {int(m['ID']): m for m in json.loads((ROOT / 'data/monsters.json').read_text(encoding='utf-8'))}
    stages = {s['stageId']: s for s in json.loads((ROOT / 'data/stage_maps.json').read_text(encoding='utf-8'))['stages']}
    out = {}
    for sid, fn in BUILDERS.items():
        m = Map(sid, map_dir, mons, stages[sid])
        out[str(sid)] = {'stageId': sid, 'title': stages[sid]['stageName'] + '　副本流程', 'steps': fn(m)}
    dst = ROOT / 'data/stage_flows.json'
    dst.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    for sid, f in out.items():
        print(sid, [s['chip'] for s in f['steps']], dst.stat().st_size)


if __name__ == '__main__':
    main()

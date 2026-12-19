"""副本流程（地圖頁「副本流程」）：從地圖事件檔整理成一步一步的流程。

用法：python3 tools/build_stage_flows.py <遊戲 MAP 資料夾>
輸出：data/stage_flows.json
  {stageId: {title, steps:[{chip, title, sub, lines, points, boxes, triggers, pastFrom, count, labels}]}}
  points / boxes：{id,name,level,pic,n,x,y,gx,gy}（x,y＝網站地圖座標 raw/8；gx,gy＝遊戲座標）
  triggers：{x,y,gx,gy,label}（踩上去觸發的地點）
  lines：說明文字，開頭 # 的是重點

魔君天都（272／273）：波次由地圖事件自動讀出（見 build_tiandu）。
九霄天樓（248／249）、無限鬥界（258／259）、破滅之源（281／283）、神臨之地（237／239）、
森羅閻殿（142）、天戮魔殿（137）：關卡順序依地圖事件與關卡對話整理（站長確認過流程），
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


def build_pomie(m):
    T = m.trig
    combos = [('1+2', 12.0), ('3+4', 12.3), ('1+3', 12.1), ('2+4', 12.7), ('2+3', 12.7), ('1+4', 12.6), ('1+2+3', 12.8), ('2+3+4', 12.8)]
    return [
        {'chip': '總覽', 'title': '總覽：三個區域、一位虛空主宰', 'sub': '◆ 是各關卡的地點',
         'triggers': [T(15, 38, '① 入口'), T(141, 113, '② 結界'), T(172, 95, '② 結界'), T(211, 141, '③ 結界'), T(255, 159, '④ 虛空主宰')],
         'lines': ['① 踩入口開始挑戰：15 分鐘、25 分鐘兩個倒數同時開始。',
                   '② 第一區：打倒左右兩側的「主宰幻影」（每次隨機出 2～3 隻），結界才能通過。',
                   '③ 第二區：「虛座」系怪全清，結界才能通過，進入最終區域。',
                   '④ 打倒虛空主宰：15 分鐘內 → 虛空主宰寶箱；超過 → 虛空寶箱。',
                   '#25 分鐘一到，整條路出現守關妖將；打倒它會被傳出副本。',
                   '打倒虛空主宰時就開始冷卻：月服 11.5 小時、免服 23 小時。']},
        {'chip': '②', 'title': '② 第一區：主宰幻影', 'sub': '四個可能位置，每次隨機 2～3 隻', 'points': m.points(51, 52, 53, 54), 'grey': m.points(59),
         'triggers': [T(141, 113, '結界'), T(172, 95, '結界')],
         'lines': ['位置：1 (51,137)、2 (20,106)、3 (222,48)、4 (157,27)；灰點是一路上的小怪（不擋路）。',
                   '#八種組合，每種約 12～13%：' + '、'.join(f'{c}（{p}%）' for c, p in combos),
                   '#出現的主宰幻影全部打倒，結界 (141,113)、(172,95) 才能通過；通過後不能回頭。']},
        {'chip': '③', 'title': '③ 第二區：虛座系怪', 'sub': '全清才能進最終區域', 'points': m.points(55), 'total': True, 'labels': False,
         'triggers': [T(211, 141, '結界')],
         'lines': ['#虛座右屠尊、虛座太兇王、虛座左獄尊、虛座魔劍臣、虛座黑血虎全部打倒，結界 (211,141) 才能通過。', '通過後只能單次通行、不能後退。']},
        {'chip': '④', 'title': '④ 最終：虛空主宰', 'sub': '15 分鐘內打倒拿較好的寶箱', 'points': m.points(56),
         'boxes': m.boxes(58, '虛空主宰寶箱'),
         'lines': ['虛空主宰在 (255,159)。', '#入口開始 15 分鐘內打倒 → 虛空主宰寶箱（名聲 ±5,000）。',
                   '超過 15 分鐘才打倒 → 虛空寶箱（名聲 ±1,600），位置相同。', '開完傳出副本；打倒虛空主宰就開始冷卻：月服 11.5 小時、免服 23 小時。']},
        {'chip': '時限', 'title': '時間到：25 分鐘後的守關妖將', 'sub': '入口開始 25 分鐘', 'points': m.points(1), 'labels': False,
         'lines': ['#25 分鐘一到，整條路出現守關妖將（每點 2 隻）。', '打倒守關妖將會被傳出副本，等於時間到。']},
    ]


def build_shenlin(m):
    T = m.trig
    treasure = [m.pt(o) for o in m.gens[84][1:]]
    for p in treasure:
        p['label'] = '典藏神臨寶箱'
    return [
        {'chip': '總覽', 'title': '總覽：兵分兩路的祈禱堂', 'sub': '◆ 是各關卡的地點',
         'triggers': [T(258, 170, '① 入口'), T(186, 130, '② 聖帝'), T(157, 164, '③ 西院法陣'), T(254, 113, '③ 東院法陣'),
                      T(61, 107, '④ 西院出口'), T(120, 72, '④ 東院出口'), T(25, 51, '⑤ 魔帝')],
         'lines': ['① 踩入口開始挑戰：30 分鐘倒數開始，出現全場的地獄惡魔、聖帝和魔帝。',
                   '② 打倒聖帝君士坦汀，東西兩院的法陣才能用。',
                   '③ 隊伍分兩路：西院打始魔巴爾、東院打始魔梅非斯特，兩邊要在 1 分鐘內都打倒。',
                   '④ 兩位始魔都倒下，祈禱堂出口才會送你到神臨大殿。',
                   '⑤ 打倒魔帝君士坦汀，出神臨寶箱。',
                   '#30 分鐘內開神臨寶箱：送到藏寶密室，再開典藏神臨寶箱。',
                   '開寶箱後冷卻：月服 11.5 小時、免服 23 小時。']},
        {'chip': '①', 'title': '① 開場：全場的地獄惡魔', 'sub': '踩入口 (258,170) 時出現', 'points': m.points(71), 'total': True, 'labels': False,
         'triggers': [T(258, 170, '入口')],
         'lines': ['踩入口會看到石碑：「半小時內誅殺魔帝君士坦汀，就能進入藏寶密室獲得額外寶藏」。', '這些惡魔不擋機關，可以挑路線避開。']},
        {'chip': '②', 'title': '② 聖帝君士坦汀', 'sub': '打倒才能用祈禱堂法陣', 'points': m.points(75),
         'triggers': [T(157, 164, '西院法陣'), T(254, 113, '東院法陣')],
         'lines': ['聖帝君士坦汀在 (181,123)。', '#聖帝還在，兩個法陣都不能用（「大批地獄惡魔在旁包圍」）。',
                   '打倒後：西院法陣 (157,164) 往西院祈禱堂、東院法陣 (254,113) 往東院祈禱堂；過去後不能回頭。']},
        {'chip': '③', 'title': '③ 兩院祈禱堂：巴爾與梅非斯特', 'sub': '要在 1 分鐘內都打倒', 'points': m.points(76, 77),
         'triggers': [T(61, 107, '西院出口'), T(120, 72, '東院出口')],
         'lines': ['西院：始魔巴爾 (21,163)；東院：始魔梅非斯特 (247,40)。',
                   '#只打倒一位，他會在 1 分鐘後復活。',
                   '#兩位都倒下，西院出口 (61,107)、東院出口 (120,72) 才會送你到神臨大殿；否則會說另一側首領還沒倒。']},
        {'chip': '⑤', 'title': '⑤ 神臨大殿：魔帝君士坦汀', 'sub': '打倒出神臨寶箱', 'points': m.points(78), 'boxes': m.boxes(79, '神臨寶箱'),
         'triggers': [T(25, 51, '大殿')], 'lines': ['魔帝君士坦汀在 (35,47)，旁邊出 5 個神臨寶箱。']},
        {'chip': '寶箱', 'title': '⑥ 寶箱與藏寶密室', 'sub': '30 分鐘內打完可以多開一批', 'boxes': m.boxes(79, '神臨寶箱') + treasure,
         'lines': ['#開神臨寶箱時 30 分鐘倒數還沒結束 → 傳送到藏寶密室，再開典藏神臨寶箱；超過 30 分鐘 → 直接傳出。',
                   f'典藏神臨寶箱：{len(treasure)} 個點（藏寶密室的位置依寶箱出生點判斷）。',
                   '開神臨寶箱：名聲 ±300，冷卻月服 11.5 小時、免服 23 小時。']},
    ]


def build_senluo(m):
    T = m.trig
    return [
        {'chip': '總覽', 'title': '總覽：森羅閻殿（無間煉獄一）', 'sub': '需要閻殿骨鑰才能進入',
         'triggers': [T(90, 127, '① 法陣'), T(92, 54, '② 亂葬別殿出口'), T(193, 135, '② 鬼車別殿出口'), T(107, 117, '③ 法陣→大殿'), T(216, 51, '④ 無界閻羅')],
         'lines': ['① 打倒焚天大獅皇，法陣才會送你去亂葬別殿或鬼車別殿（兵分兩路）。',
                   '② 兩邊別殿的八爺、七爺要同時清光，出口才會送你到閻羅正殿。',
                   '③ 正殿：拿「萬佛金劍」打倒三隻再造濕婆，再打倒煉獄邪神，無界閻羅才出現。',
                   '④ 打倒無界閻羅，出閻羅寶箱。',
                   '打倒無界閻羅就開始冷卻：月服 11.5 小時、免服 23 小時。',
                   '#地圖有 3 小時倒數：時間到所有王消失，改成滿地魔獄妖將。']},
        {'chip': '①', 'title': '① 焚天大獅皇', 'sub': '打倒才能用法陣', 'points': m.points(1, 21, 0), 'labels': False, 'total': True,
         'triggers': [T(90, 127, '法陣')],
         'lines': ['焚天大獅皇在 (63,139)。', '#獅皇還在，法陣 (90,127) 被封鎖；打倒後這區的化屍大魔棺等小怪也不再重生。',
                   '法陣通往閻殿左右兩側（亂葬別殿、鬼車別殿），要兵分兩路。']},
        {'chip': '②', 'title': '② 兩邊別殿：八爺與七爺', 'sub': '兩邊要同時清光', 'points': m.points(2, 3), 'total': True,
         'triggers': [T(92, 54, '亂葬別殿出口'), T(193, 135, '鬼車別殿出口')],
         'lines': ['弔靈八王爺：左上 6 個點；報喪七王爺：右下 6 個點，每點 3 隻，約 2 分鐘重生。',
                   '#兩邊都清光的時候，出口 (92,54)、(193,135) 才會送你到閻羅正殿；漏一隻會說「趕快回去搜索有沒有漏網之魚」。']},
        {'chip': '③', 'title': '③ 閻羅正殿：再造濕婆與煉獄邪神', 'sub': '需要萬佛金劍', 'points': m.points(4, 5, 6, 7, 22), 'labels': False,
         'triggers': [T(107, 117, '法陣→大殿')],
         'lines': ['#正殿的御獅大將軍、開山牛魔將、衝天馬魔將打倒時 15% 掉「萬佛金劍」（身上沒有才會拿到）。',
                   '#身上帶萬佛金劍打倒再造濕婆，濕婆才會真的消失（會用掉一把）；沒帶劍打倒，它會馬上復活。',
                   '三隻再造濕婆都消失後打倒煉獄邪神，無界閻羅才出現；濕婆還在時，邪神會馬上復活。',
                   '濕婆和邪神全倒，法陣 (107,117) 才能前往閻羅大殿。']},
        {'chip': '④', 'title': '④ 無界閻羅', 'sub': '打倒出閻羅寶箱', 'points': m.points(8), 'boxes': m.boxes(9, '閻羅寶箱'),
         'lines': ['無界閻羅在 (234,39)，打倒後全服公告，旁邊出閻羅寶箱（5 個）。', '閻羅寶箱：名聲 ±60，開完傳出。',
                   '打倒無界閻羅就開始冷卻：月服 11.5 小時、免服 23 小時。']},
    ]


def build_tianlu(m):
    T = m.trig
    return [
        {'chip': '總覽', 'title': '總覽：天戮魔殿（無間煉獄二）', 'sub': '◆ 是各關卡的地點',
         'triggers': [T(86, 146, '① 法陣→左堂'), T(248, 69, '① 法陣→右堂'), T(30, 137, '② 左堂出口'), T(249, 15, '② 右堂出口'), T(178, 164, '③ 法陣→閻羅'), T(233, 166, '④ 邪元')],
         'lines': ['① 同時打倒十地魔見、九天邪觀，法陣才會送你去左堂或右堂（兵分兩路）。',
                   '② 左堂清光黑白死將、右堂清光牛魔神馬魔神，出口才能用。',
                   '③ 滅世非我、毀天魎王要一起打倒，無界閻羅邪元才出現。',
                   '④ 打倒無界閻羅邪元，出大閻羅寶箱。',
                   '打倒邪元就開始冷卻：月服 11.5 小時、免服 23 小時。',
                   '#地圖有 3 小時倒數：時間到所有王消失，改成滿地魔獄妖將。']},
        {'chip': '①', 'title': '① 把關雙將：十地魔見、九天邪觀', 'sub': '兩位都倒下法陣才開', 'points': m.points(2, 3), 'grey': m.points(0, 1),
         'triggers': [T(86, 146, '法陣→左堂'), T(248, 69, '法陣→右堂')],
         'lines': ['十地魔見 (99,136)、九天邪觀 (236,82)；灰點是一路上的小怪。',
                   '#兩位都倒下，法陣才能用：(86,146) 往左堂（魔物怕術攻）、(248,69) 往右堂（魔物怕物攻），去了不能回頭。',
                   '只打倒一位時另一位還在，法陣仍被封住；打倒的那位之後會復活（約 90 秒）。']},
        {'chip': '②', 'title': '② 左堂與右堂', 'sub': '各自清光才能出去', 'points': m.points(4, 6), 'total': True,
         'triggers': [T(30, 137, '左堂出口'), T(249, 15, '右堂出口')],
         'lines': ['左堂：奪魄黑死將、掠魂白死將；右堂：劍山牛魔神、血河馬魔神（每點 3 隻，約 3 分鐘重生）。',
                   '#清光後趁重生前走出口：左堂 (30,137)、右堂 (249,15)。']},
        {'chip': '③', 'title': '③ 滅世非我與毀天魎王', 'sub': '連命：要一起打倒', 'points': m.points(5, 7, 8),
         'triggers': [T(178, 164, '法陣→閻羅')],
         'lines': ['滅世非我 (158,144)、毀天魎王 (251,146)。',
                   '#只打倒一位，他會說「只要雙生寄命之宿不亡，我便不可能被消滅」，約 90 秒後復活。',
                   '#兩位都倒下：魔獄妖將消失，無界閻羅邪元出現；法陣 (178,164) 才能前往。']},
        {'chip': '④', 'title': '④ 無界閻羅邪元', 'sub': '打倒出大閻羅寶箱', 'points': m.points(9), 'boxes': m.boxes(11, '大閻羅寶箱'),
         'lines': ['無界閻羅邪元在 (233,166)，打倒後全服公告。', '大閻羅寶箱 5 個點；名聲 ±150，開完傳出。',
                   '打倒邪元就開始冷卻：月服 11.5 小時、免服 23 小時。']},
    ]


BUILDERS = {272: build_tiandu, 273: build_tiandu, 248: build_jiuxiao, 249: build_jiuxiao, 258: build_wuxian, 259: build_wuxian,
            281: build_pomie, 283: build_pomie, 237: build_shenlin, 239: build_shenlin, 142: build_senluo, 137: build_tianlu}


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

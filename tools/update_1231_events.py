"""2026-12-31（27.0.1.0）活動資料：
- 新增一月迷你活動任務 21325「2027年1月活動」（MISSION.INI／MSG0.INI 101480～101498，NPC 12125 布行老闆娘、12126 小花貍）。
  客戶端今天已加入，但官方公告還沒寫開始日期，所以只先放任務資料，活動頁卡片等公告再加。
  NPC 不在地圖檔（MPC）裡，是伺服器生成，座標未知：步驟只寫地點，不加 NPC 連結。
- 活動頁拿掉 12/31 維護前結束的十二月迷你活動卡片。

獎勵（MSG0 101497）：月服（條件 85 True）經驗 +1000億、紅豆糯米糕 ×3；免服 經驗 +335億、紅豆糯米糕 ×1；
交出 10 個紅石（20310）；完成後 1380 分鐘（23 小時）可再接；接任務條件 等級 ≥ 30（101480 Trigger4：4,False,(4,30)）。
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

quests = json.loads((ROOT / 'data/quests.json').read_text('utf-8'))
quests['quests'] = [q for q in quests['quests'] if q['i'] != 21325]
quests['quests'].append({
    'i': 21325, 'n': '2027年1月活動', 'c': '迷你任務', 'g': '2027 年',
    'd': '一月迷你活動（27.0.1.0 客戶端已加入，開始日期等官方公告）。新春將至，布行老闆娘剛進貨的紅色布匹全被一隻小花貍偷走，'
         '請俠者到古皇陵近郊找到小花貍，用 10 個「紅石」換回布匹。月費伺服器的獎勵數倍於免費伺服器。',
    's': ['找布行老闆娘接下任務（NPC 位置等活動開始後確認）',
          '到【古皇陵近郊】找小花貍，牠答應用布匹換 10 個「紅石」',
          '收集 10 個「紅石」',
          '交給小花貍 10 個紅石，完成任務；完成後經過 23 小時可再接（離線也會計時）'],
    'lv': 30,
    'r': ['月服：經驗 +1000億、紅豆糯米糕 ×3', '免服：經驗 +335億、紅豆糯米糕 ×1',
          '紅豆糯米糕：使用後體魄、力量、智慧、靈敏各 +80'],
    'ho': [['20310', '紅石', '×10', '']],
    'it': [['20310', '紅石'], ['33023', '紅豆糯米糕']],
    'rp': 1,
})
groups = quests['groups'].setdefault('迷你任務', [])
if '2027 年' not in groups:
    groups.insert(0, '2027 年')
(ROOT / 'data/quests.json').write_text(json.dumps(quests, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

events = json.loads((ROOT / 'data/events.json').read_text('utf-8'))
events['events'] = [e for e in events['events'] if e.get('id') != 'mini-2026-12']
events['updated'] = '2026-12-31'
(ROOT / 'data/events.json').write_text(json.dumps(events, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print('quest 21325 added; mini-2026-12 card removed')

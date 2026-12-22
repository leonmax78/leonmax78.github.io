全地圖導覽資料來源
- lines.json：路線、站點座標、說明（手動維護）
- graph.json：由遊戲出口資料整理的地圖連接
- tele_npcs.json：NPC 傳送資料
重建：在 repo 根目錄執行
  cd tools/worldmap && WM_SITE=../../data/worldmap.json python3 build_worldmap.py
（同時會輸出單檔預覽 metro3.html，可忽略）

字型：assets/worldmap/wm-serif-bold.woff 是 Noto Serif CJK TC Bold（SIL OFL）只取地圖上用到的字。
新增車站名稱後，若有新字，請重新產生（沒產生也能顯示，只是那個字會用系統字型）。
底圖：assets/worldmap/bg-shenzhou.webp 取自遊戲 worldmap20（神州大地圖），轉成淡褐色。

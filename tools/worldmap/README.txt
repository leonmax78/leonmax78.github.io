全地圖導覽資料來源
- lines.json：路線、站點座標、說明（手動維護）
- graph.json：由遊戲出口資料整理的地圖連接
- tele_npcs.json：NPC 傳送資料
重建：在 repo 根目錄執行
  cd tools/worldmap && WM_SITE=../../data/worldmap.json python3 build_worldmap.py
（同時會輸出單檔預覽 metro3.html，可忽略）

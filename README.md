# 武士斬

用 iPad 鏡頭玩的武士無雙遊戲。對著鏡頭握拳就能拔刀，往哪邊揮，場上的武士就往哪邊斬，一刀掃倒一群人。

**開始玩：** https://timemap26-sudo.github.io/samurai_live/

## 玩法

- **拔刀開戰**：前鏡頭。iPad 立好，站在約一公尺外，舉起拳頭像握著刀柄。揮第一刀就開戰。
- **用後鏡頭玩**：一手拿 iPad，另一手伸到鏡頭前握拳。
- **不開鏡頭，用手指玩**：在畫面上劃就是斬，左下角拖曳可以走動，按住不動是防禦。鍵盤也可以：WASD 走動、方向鍵斬、Shift 防禦、空白鍵無雙、Esc 暫停。
- **拿棍子**：握著真的棍子（紙捲、泡棉棒），刀會跟著棍子的角度走，小窗裡的線會變成金色。兩手各拿一支自動變成雙刀；兩手握同一支算一把刀。
- 用鏡頭玩時，武士會自己跑向敵人，你只要揮刀。橫斬掃一片，直劈打得遠，往上挑會把人挑飛；連續第五刀是範圍更大的一擊。
- **防禦**：把刀橫著舉好不動。敵人出手的瞬間揮刀也能彈開。
- **無雙**：藍條集滿後把刀高舉過頭（或按「無雙」），武士會連續亂舞幾秒，不會受傷。
- 每斬 50 人會回一點體力。

五個場景，可以從任何一個開始，打倒頭目就到下一個：

| 場景 | 頭目 |
| --- | --- |
| 戰場（落日、軍旗、篝火） | 猛將 |
| 園林（櫻花、紅橋、枯山水） | 劍客 |
| 宮廷（寢殿、白砂） | 公卿 |
| 城堡（月夜、雪、天守） | 將軍 |
| 歌舞伎廳（花道、松羽目、觀眾） | 獅子 |

請讓開四周的人和物品。棍子要輕、要握緊，不要拿真刀或尖的東西。鏡頭畫面只在裝置上處理，不會上傳或錄影。

## 開發

純靜態網頁，沒有建置步驟。鏡頭需要 HTTPS 或 localhost：

```bash
python3 -m http.server 8000
```

網址加上 `?debug` 會顯示幀率和追蹤狀態，加上 `?cpu` 會改用 CPU 追蹤。

| 檔案 | 內容 |
| --- | --- |
| `js/main.js` | 流程、輸入（鏡頭、手指、鍵盤）、介面 |
| `js/battle.js` | 戰鬥：主角、敵人、命中、頭目、運鏡 |
| `js/tracker.js` / `js/worker.js` / `js/core.js` | 鏡頭與手部追蹤（在背景執行緒跑） |
| `js/motion.js` | 在每一格畫面裡找手：膚色加上畫面變化，手糊掉也找得到 |
| `js/swing.js` | 把手的軌跡切成一刀一刀，算出方向 |
| `js/stick.js` | 辨識手裡的棍子 |
| `js/anim.js` / `js/rig.js` | 動作、骨架與反向運動學 |
| `js/body.js` / `js/stage.js` | 角色與五個場景的模型 |
| `js/build.js` / `js/paint.js` / `js/toon.js` | 建模工具、手繪貼圖、浮世繪風格著色 |
| `js/fx.js` / `js/audio.js` | 特效 / 合成音效與配樂 |

模型、貼圖、動作和聲音都由程式產生，沒有美術素材檔。

`vendor/three/three.min.js` 是只留下用到部分的 three.js 0.188.0，用 esbuild 打包（`--bundle --minify --format=esm`），內容是檔案結尾 `export` 列出的那些名稱。

第三方：[three.js](https://github.com/mrdoob/three.js)（MIT，見 `vendor/three/LICENSE`）、[MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) 0.10.35 與 Hand Landmarker 模型（Apache 2.0）、[Yuji Boku](https://github.com/Kinutafontfactory/Yuji) 字型子集（SIL OFL，見 `fonts/OFL.txt`）。

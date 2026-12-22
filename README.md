# 武士斬

用 iPad 鏡頭玩的武士刀遊戲。對著鏡頭握拳，手裡就會出現一把武士刀，揮下去把衝過來的敵人一刀兩斷。

**開始玩：** https://timemap26-sudo.github.io/samurai_live/

## 玩法

- **拔刀開戰**：前鏡頭。iPad 立好，站在約一公尺外，舉起拳頭像握著刀柄。
- **第一人稱**：後鏡頭。一手拿 iPad，另一手伸到鏡頭前握拳。
- **用手指斬**：不開鏡頭，直接在螢幕上劃。
- **拿棍子**：握著真的棍子（紙捲、泡棉棒），刀會跟著棍子的角度走。小窗裡的線變成金色，就是認出來了；沒認出來就輕輕晃一下。兩手各拿一支會自動變成雙刀；兩手握同一支算一把刀。
- 鏡頭畫面在角落的小窗，點一下可以換到另一邊。
- 背景是江戶浮世繪：白天、夕陽、夜晚，每三波換一次。
- 紅圈縮到最小時敵人會出刀。先斬倒他，或把刀擋在他身前彈開。手裏劍也能用刀彈回去。
- 藍甲武士要斬兩刀。每三波會出現將軍。
- 主選單勾選「空手也用雙刀」，沒有棍子也能兩手各拿一把。

請讓開四周的人和物品。棍子要輕、要握緊，不要拿真刀或尖的東西。鏡頭畫面只在裝置上處理，不會上傳或錄影。

## 開發

純靜態網頁，沒有建置步驟。鏡頭需要 HTTPS 或 localhost：

```bash
python3 -m http.server 8000
```

網址加上 `?debug` 會顯示幀率和手部節點，加上 `?cpu` 會改用 CPU 追蹤。

| 檔案 | 內容 |
| --- | --- |
| `js/main.js` | 遊戲流程、敵人、命中判定 |
| `js/tracker.js` / `js/worker.js` / `js/core.js` | 鏡頭與手部追蹤（在背景執行緒跑） |
| `js/motion.js` | 用畫面變化判斷揮刀的時機與方向，手糊掉也有效 |
| `js/blade.js` | 補償延遲、播放斬擊動作 |
| `js/stick.js` | 辨識手裡的棍子 |
| `js/sword.js` | 武士刀的姿勢、刀光、繪製 |
| `js/art.js` | 角色與場景 |
| `js/scene.js` | 江戶背景與鏡頭小窗外框 |
| `js/fx.js` / `js/audio.js` | 特效 / 合成音效 |

第三方：[MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) 0.10.35 與 Hand Landmarker 模型（Apache 2.0）、[Yuji Boku](https://github.com/Kinutafontfactory/Yuji) 字型子集（SIL OFL，見 `fonts/OFL.txt`）。

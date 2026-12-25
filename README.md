# 餘燼燈塔

俯視角波次生存射擊遊戲。黑潮連漲十夜，你是守燈人：移動閃避、武器自動開火，撿燈油和光屑，在天亮前的空檔買裝備、合成武器，最後擊倒首領「沉鐘」。

原創作品：角色、敵人、武器、道具、數值、美術與音效都是自行設計。圖形由 PixiJS 程式繪製、音效由 Web Audio 合成，沒有任何外部素材。

技術：PixiJS 8、TypeScript、Vite。選單、商店、HUD 也全部用 Pixi 畫。

線上玩：https://mrliuyo.github.io/ember-lighthouse/

## 啟動

需要 Node 22.18 以上（`npm test` 和 `npm run sim` 直接執行 TypeScript）。

| 指令 | 用途 |
| --- | --- |
| `npm install` | 安裝套件 |
| `npm run dev` | 開發伺服器，開 http://localhost:5180 |
| `npm run build` | 型別檢查並輸出到 `dist/` |
| `npm run preview` | 預覽建置結果 |
| `npm run typecheck` | 只做型別檢查 |
| `npm test` | 邏輯測試 |
| `npm run sim` | 機器人自動打完整局，看平衡趨勢 |

手機要在同一個區域網路測試時，用 `npm run dev -- --host`，再開終端機顯示的網址。

推送到 `main` 後，GitHub Actions 會跑測試、建置並自動更新線上版。

## 操作

| | 電腦 | 手機 |
| --- | --- | --- |
| 移動 | WASD 或方向鍵 | 按住畫面任一處拖曳 |
| 攻擊 | 自動瞄準最近的敵人 | 同左 |
| 暫停 | Esc 或 P | 右上角「暫停」 |
| 選單 | 滑鼠，或方向鍵／Tab＋Enter | 點擊 |
| 升級選能力 | 點擊，或按 1、2、3 | 點擊 |

- 切到別的分頁或視窗會自動暫停。
- 商店：最多裝備 5 把武器。兩把同款同級可以合成升一級，最高 4 級；欄位滿了仍可購買同款同級，會直接合成。
- 鎖定的商品不會被重新整理換掉，也會留到下一夜。
- 每夜開始時燈火回滿。首領夜時間到不會結束，首領會狂暴。
- 最佳紀錄和聲音設定存在瀏覽器的 localStorage。

## 調整數值

全部在 `src/data/`，存檔後開發伺服器會自動重新整理。畫面上的說明文字由數值產生，不用另外改。

| 想改什麼 | 檔案 |
| --- | --- |
| 玩家移速、無敵時間、經驗曲線、商店價格與機率 | `config.ts` |
| 玩家初始屬性、屬性上下限 | `stats.ts` |
| 角色加成、特性、起始武器 | `characters.ts` |
| 武器四個等級的傷害、冷卻、發數 | `weapons.ts` |
| 敵人血量、速度、掉落；衝刺、彈幕、首領招式參數 | `enemies.ts` |
| 每一夜的時間、生成速度、敵人比例；血量成長 | `waves.ts` |
| 商店道具 | `items.ts` |
| 升級能力 | `perks.ts` |

新增道具或能力只要在陣列加一筆。新增武器、敵人、角色時，還要在 `src/view/textures.ts` 補上圖形，漏掉時型別檢查或畫面會發現。

改完可以跑 `npm run sim` 看趨勢。機器人只會閃避和撿東西，數字適合比較改動前後，不代表真人難度。

## 開發用跳關

只在 `npm run dev` 有效，正式建置不包含。用網址參數指定，可以混搭；使用跳關時不寫入最佳紀錄。

- `?wave=10` 從第 10 夜開始
- `?oil=300` 增加燈油
- `?char=gale` 指定角色（wick、anchor、gale、prism）
- `?god=1` 不扣血
- `?crowd=300` 開場放入 300 隻敵人
- `?auto=1` 由機器人移動（選單仍要自己點）

例：`http://localhost:5180/?wave=10&char=wick&god=1`

## 檔案結構

```
src/
  main.ts          啟動 Pixi、開發用網址參數
  game.ts          流程控制：狀態切換、主迴圈、按鈕動作
  data/            所有數值
  sim/             純邏輯，不碰 Pixi 與 DOM
    run.ts         一局的進度：裝備、商店、合成、經驗
    world.ts       戰鬥：移動、生成、敵人行為、武器、碰撞、掉落
  view/            把 sim 的狀態畫出來
    textures.ts    程式繪圖，啟動時烘成貼圖
    bank.ts        Sprite 池
    gameView.ts    場景、鏡頭、特效
  ui/              Pixi 介面：按鈕與捲動元件、HUD、各個畫面
  core/            物件池、網格空間分割、亂數
  audio.ts         音效與音樂合成
  input.ts         鍵盤與虛擬搖桿
  storage.ts       存檔
  dev/             開發用機器人
tests/             邏輯測試
tools/balance.ts   平衡模擬
```

## 給 Unity 開發者的對照

| Unity | 這個專案 |
| --- | --- |
| 純 C# 邏輯類別 | `sim/`，可以在 Node 直接測試 |
| MonoBehaviour／SpriteRenderer | `view/`，每影格讀取狀態後擺放 Sprite |
| ScriptableObject | `data/` 的常數物件 |
| `ObjectPool<T>` | `core/pool.ts`，回收延後到每步結尾 |
| `Update()` | `app.ticker` 呼叫 `Game.tick()`；掉幀時拆成多個小步 |
| UnityEvent／C# event | `World.events` 陣列，每影格由畫面與音效讀完後清空 |
| Sorting Layer | Container 的加入順序 |

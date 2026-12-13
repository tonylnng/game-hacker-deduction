# ZERO-DAY SYNDICATE // 零日無間 (`hacker-deduct`)

多人即時**「真實世界事件 × 黑客劫案 × 反向臥底社交推理」**網頁遊戲 Prototype。  
支援 **WebOS 模擬黑客桌面 ⇄ 戰術技能卡牌** 雙介面即時無縫切換、2 章新手互動教學沙盒、AI 擬真玩家補位，以及基於真實資安/科技 RSS 與可選 LLM 的平行世界劇本生成。

> **完整技術架構、工作流程圖、Sequence Diagrams、協定與測試文件**：請見 [docs/TECHNICAL_DOCUMENT.md](docs/TECHNICAL_DOCUMENT.md)；接手開發與運維指引請見 [AGENTS.md](AGENTS.md)。

---

## 核心特色

1. **真實世界脈動驅動 (`server/worldEvents/`)**
   - 自動抓取公開真實新聞 RSS（The Hacker News、Hacker News），或接受玩家自行輸入今日新聞標題。
   - 若環境變數有設定 `GEMINI_API_KEY` 或 `OPENAI_API_KEY`，自動透過 LLM 轉譯為架空平行機構的 6 節點滲透劇本；未設定金鑰時則無縫退回關鍵字規則合成器與內建真實事件庫。
   - 每則真實事件會賦予對局專屬 **Global Modifier**（如 `ZERO_DAY_STORM`、`CABLE_LATENCY_DRIFT`、`DUAL_VAULT_LOCKDOWN`、`AI_FORENSIC_SURGE`）。

2. **反向內鬼陣營（黑客團夥 vs 執法臥底）**
   - **黑客團夥**：在 `TRACE` 達 `100%` 前合作破防並抽取機密至 `EXFIL 100%`，或召開「緊急暗網審查」將所有執法臥底投票斷線。
   - **執法臥底**：暗中佈置 `honeypot` 蜜罐（黑客踩中即引爆警報 `+18%` 追蹤並強制開會）、`spoof` 跳板嫁禍、`evidence` 犯罪取證與 `throttle` 降速。

3. **雙層數碼證據鏈**
   - 臥底用 `spoof` 偽造的 Log 在表面上與真實 Log 一致，但只要執行 `verify`（校驗鑑識）便會揭露 `CHECKSUM_MISMATCH`。
   - 搭配 `sniff`（子網嗅探）列出過去 15 秒內實際駐留該節點的跳板代號，讓推理有跡可循。

4. **雙介面即時切換（Mode 1 ⇄ Mode 2）**
   - **Mode 1：WebOS 模擬桌面**（SVG 網絡拓撲雷達 + 半自動補全 CLI 終端 + `/var/log/syslog` + 暗網 IRC）。
   - **Mode 2：戰術儀表板與技能卡牌**（圖形節點卡 + 視覺化證據時間軸 + 賽博龐克技能手牌槽）。

5. **2 章互動新手實戰教學**
   - 第一章（黑客視角）：體驗切換雙介面、潛入破防撤離、執行 `verify` + `sniff` 反查嫁禍，並於緊急審查投票斷線臥底。
   - 第二章（執法臥底視角）：埋設 `honeypot` 誘捕黑客、施放 `spoof` 與 `evidence` 完成收網。

---

## 本地開發與測試

```bash
npm install
npm test        # 執行 Vitest 單元測試（wsFrame / worldEvents / heistEngine / tutorialController）
npm run build   # TypeScript 檢查與 Vite 生產打包
npm run dev     # 啟動開發伺服器 (http://localhost:5173，已內建 /ws 與 /api)
```

---

## 正式環境部署（`hacker-deduction.toniclab.ai`）

本專案提供兩種 `hacker-deduct-*` Docker Compose + Caddy 2 HTTPS 部署模式：

### 選項 A：獨立伺服器（80 / 443 Port 未被佔用）

```bash
cp .env.example .env   # 可選：填入 GEMINI_API_KEY 或 OPENAI_API_KEY
docker compose up -d --build
```

- `hacker-deduct-web`：編譯前端靜態資源並透過 Caddy 內部 HTTPS (`:8443`) 與 `/healthz` (`:8080`) 提供服務。
- `hacker-deduct-ws`：純 Node 22 ESM 權威遊戲引擎與世界事件 API，透過內部 TLS (`:8444`) 與 `/healthz` (`:8081`) 運行。
- `hacker-deduct-proxy`：對外綁定 `hacker-deduction.toniclab.ai`（自動申請 HTTPS 憑證），將 `/ws*` 與 `/api*` 導向 `hacker-deduct-ws`，其餘導向 `hacker-deduct-web`。

### 選項 B：與現有 Caddy Proxy 共存同台 VPS（如 `129.121.103.43` 共用 `:80/:443`）

若同台伺服器已有前門 Caddy（例如 `shootingduel-proxy`）佔用 80/443，請使用無外部 Port 衝突的 `docker-compose.cohost.yml` 並參考 [deploy/Caddyfile.cohost.example](deploy/Caddyfile.cohost.example)：

```bash
docker compose -f docker-compose.cohost.yml up -d --build
docker network connect hacker-deduct-net shootingduel-proxy
# 將 deploy/Caddyfile.cohost.example 中的 hacker-deduction.toniclab.ai 區塊加入前門 Caddyfile 後 reload
```

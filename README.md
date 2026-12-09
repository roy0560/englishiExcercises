# GrammarFlow · 可擴展英語語法精練 Web App

一款面向英語語法深度學習的互動練習 Web 應用，支援繁體中文（預設）／簡體中文／English／日本語／ภาษาไทย 五語下拉切換、手機與桌面自適應排版、免登入姓名識別、多題型練習、提交後查看答案與詳細解析、個人練習紀錄與錯題本、網站訪問統計與獨立管理員後台，以及基於 JSON 的熱插拔題庫擴展架構。

## 核心功能

- **多語言下拉即時切換**：支援繁體中文（預設）、簡體中文、English、日本語、ภาษาไทย，包含介面、語法速查卡、題幹、選項、批改提示與詳細解析全面多語化。
- **免登入即時開始**：練習者只需輸入名字（如 `Roy`、`Bella`）即可開始，自動在 SQLite 中關聯個人練習紀錄、得分趨勢與錯題本。
- **6 種互動練習題型**：邏輯分類 (`category_match`)、單項選擇 (`single_choice`)、語境填空 (`fill_blank`)、句序與逗號拼裝 (`clause_order`)、錯句診斷 (`error_correction`)、句子合併寫作 (`sentence_combine`)。
- **雙練習模式**：支援「逐題看解析（預設）」與「交卷看解析」自由切換，每題答完即時自動保存至 SQLite，並附參考答案、完整選項對照、詳細解析、記憶口訣與英語朗讀。
- **錯題自動追蹤與畢業**：答錯題目自動收入個人錯題本，重練答對後自動移出。
- **獨立管理員後台 (`/admin`)**：不對一般用戶暴露，透過 `/admin` 網址（或頁尾右下角極淡盾牌圖標）進入，查看網站 PV/UV 與 14 天趨勢圖、練習者明細、最近提交紀錄、全站高頻錯題 Top 10、一鍵熱同步題庫與 CSV 匯出。
- **熱插拔可擴展題庫**：詳見 [content/README.md](./content/README.md)。

## 本機啟動

需要 **Node.js 22.13+ LTS**（使用內建 `node:sqlite`，無需額外安裝資料庫服務）。

```bash
# 1. 安裝依賴
npm install

# 2. 複製環境變數（可自訂管理員密碼，預設 admin123）
cp .env.example .env

# 3. 開發模式啟動（前端 5173 + 後端 3001）
npm run dev

# 或者正式模式建置並啟動（單埠 3001）
npm run build
npm start
```

- 練習首頁：`http://localhost:3001`
- 管理員後台：`http://localhost:3001/admin`

## VPS 部署與更新

VPS 路徑 `/opt/english/englishiExcercises`、與現有 Node.js 應用共存、Cloudflare SSL、以及 GitHub / rsync 更新上線步驟，請見完整文件：[DEPLOY_VPS.md](./DEPLOY_VPS.md)。

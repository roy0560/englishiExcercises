# GrammarFlow · 題庫擴展維護指南

本應用採用 **「JSON 檔案驅動 + SQLite 自動同步」** 架構：後續新增英語語法學習板塊時，完全不需要改前端或後端程式碼，只需新增題庫 JSON 檔案即可。

## 日常擴充流程（3 步完成）

1. **放入學習資料**：把新的課本照片、PDF、筆記或錯題放入 `./lerningContent/` 目錄（建議按主題建子資料夾，如 `lerningContent/relative-clauses/`）。
2. **生成題庫 JSON**：在 `content/topics/` 下新建 JSON 檔案（例如 `content/topics/relative-clauses.json`），若取代了預留板塊，把 `content/topics/upcoming-slots.json` 中對應的預留項刪掉即可。
3. **同步生效**：
   - 本機執行：`npm run sync:content`（或重啟服務自動同步）；
   - 線上 VPS（`/opt/english/englishiExcercises`）：用 GitHub `git pull` 或 `rsync` 上傳新 JSON 檔案（詳見 [../DEPLOY_VPS.md](../DEPLOY_VPS.md)），打開獨立管理員網址 `https://你的域名/admin` 點擊 **「重新掃描同步題庫」**，**無需重啟服務即可熱更新上線**，所有歷史練習紀錄與成績完全保留！

---

## 題庫 JSON 欄位說明（支援純文字與五語物件）

所有文字欄位（`title`、`subtitle`、`description`、`prompt`、`contextSentence`、`explanation`、`grammarPoint`、`tip`、`options[].label`、`grammarGuide`）均**同時支援兩種寫法**：
- **多語物件（推薦）**：`{ "zh-TW": "...", "zh-CN": "...", "en": "...", "ja": "...", "th": "..." }`（自動隨語言下拉切換顯示）
- **純文字（快速編寫）**：`"純文字內容"`（所有語言自動顯示同一文字，向後相容）

```json
{
  "slug": "relative-clauses",
  "title": {
    "zh-TW": "定語從句精練",
    "zh-CN": "定语从句精练",
    "en": "Relative Clauses"
  },
  "subtitle": "Unit 5 · Relative Clauses",
  "description": {
    "zh-TW": "掌握 who / which / that / whose / where 等關係詞用法。",
    "zh-CN": "掌握 who / which / that / whose / where 等关系词用法。",
    "en": "Master who, which, that, whose, and where in relative clauses."
  },
  "icon": "link",
  "color": "emerald",
  "status": "active",
  "sortOrder": 2,
  "modules": [
    {
      "slug": "basics",
      "title": { "zh-TW": "Level 1 · 基礎辨識", "zh-CN": "Level 1 · 基础识别", "en": "Level 1 · Basics" },
      "description": "本關說明",
      "difficulty": 1,
      "sortOrder": 1
    }
  ],
  "questions": [
    {
      "id": "rc-m1-01",
      "moduleSlug": "basics",
      "type": "single_choice",
      "prompt": { "zh-TW": "選出正確的關係代名詞：", "zh-CN": "选出正确的关系代词：", "en": "Choose the right relative pronoun:" },
      "contextSentence": "The woman ______ lives next door is a doctor.",
      "options": [
        { "value": "who", "label": "who" },
        { "value": "which", "label": "which" }
      ],
      "acceptedAnswers": ["who"],
      "explanation": { "zh-TW": "先行詞 woman 指人且在從句中作主詞，使用 who。", "zh-CN": "先行词 woman 指人且在从句中作主语，使用 who。", "en": "Use 'who' for people as the subject of the relative clause." },
      "grammarPoint": "who vs. which",
      "tip": "指人用 who，指物用 which。",
      "difficulty": 1,
      "sortOrder": 1,
      "sourceTag": "Unit 5"
    }
  ]
}
```

### 支援的 6 種題型 (`type`)

| `type` | 題型 | `options` 是否需要 | 批改規則 |
|---|---|---|---|
| `single_choice` | 單項選擇 | 需要 | 精準比對選項 `value` |
| `category_match` | 邏輯／語法歸類 | 需要 | 精準比對選項 `value` |
| `error_correction` | 錯句診斷改錯 | 需要 | 精準比對選項 `value` |
| `fill_blank` | 語境填空（句中用 `______` 佔位） | 不需要 | 忽略大小寫，支援多個等價答案 |
| `clause_order` | 句序與逗號拼裝 | 需要（放分句與 `,` 模組） | 檢查語序與逗號，逗號錯誤自動給專項提示 |
| `sentence_combine` | 完整句子合併寫作 | 不需要 | 忽略大小寫與句尾句號，嚴格檢驗逗號與多解 |

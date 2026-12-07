# GrammarFlow · 题库扩展维护指南

本应用采用 **“文件驱动 + SQLite 自动同步”** 架构：后续新增英语语法学习板块时，完全不需要改前端或后端代码，只需新增题库 JSON 文件即可。

## 日常扩充流程（3 步完成）

1. **放入学习资料**：把新的课本照片、PDF、笔记或错题放入 `./lerningContent/` 目录（建议按主题建子文件夹，如 `lerningContent/relative-clauses/`）。
2. **生成题库 JSON**：让 AI 读取 `./lerningContent/` 中的新资料，按下方格式在 `content/topics/` 下新建 JSON 文件（例如 `content/topics/relative-clauses.json`），如果替换了预留板块，把 `content/topics/upcoming-slots.json` 中对应的预留项删掉即可。
3. **同步生效**：
   - 本地运行：`npm run sync:content`（或重启服务自动同步）；
   - 线上 VPS：上传 JSON 文件（或 `git pull`），访问独立管理员地址 `https://你的域名/admin` 并点击 **「重新扫描同步题库」**，**无需重启服务即可热更新上线**，且所有历史练习记录与成绩完全保留！

---

## 题库 JSON 字段说明

```json
{
  "slug": "relative-clauses",
  "title": "定语从句精练",
  "subtitle": "Unit 5: Relative Clauses",
  "description": "掌握 who / which / that / whose / where 等关系词用法。",
  "icon": "link",
  "color": "emerald",
  "status": "active",
  "sortOrder": 2,
  "grammarGuide": {
    "overview": "板块核心思路...",
    "categories": [
      {
        "name": "指人 / 指物",
        "color": "sky",
        "words": ["who", "whom", "which", "that"],
        "summary": "简要说明...",
        "examples": ["The woman who lives next door is a doctor."]
      }
    ],
    "keyTraps": [
      {
        "title": "易错点标题",
        "detail": "详细避坑说明"
      }
    ]
  },
  "modules": [
    {
      "slug": "basics",
      "title": "Level 1 · 基础识别",
      "description": "本关说明",
      "difficulty": 1,
      "sortOrder": 1
    }
  ],
  "questions": [
    {
      "id": "rc-m1-01",
      "moduleSlug": "basics",
      "type": "single_choice",
      "prompt": "题干说明",
      "contextSentence": "The woman ______ lives next door is a doctor.",
      "options": [
        { "value": "who", "label": "who" },
        { "value": "which", "label": "which" }
      ],
      "acceptedAnswers": ["who"],
      "explanation": "详细解析...",
      "grammarPoint": "考点标签",
      "tip": "记忆口诀",
      "difficulty": 1,
      "sortOrder": 1,
      "sourceTag": "Unit 5"
    }
  ]
}
```

### 支持的 6 种题型 (`type`)

| `type` | 题型 | `options` 是否需要 | 判题规则 |
|---|---|---|---|
| `single_choice` | 单项选择 | 需要 | 精准匹配选项 `value` |
| `category_match` | 逻辑/语法归类 | 需要 | 精准匹配选项 `value` |
| `error_correction` | 错句诊断改错 | 需要 | 精准匹配选项 `value` |
| `fill_blank` | 语境填空（句中用 `______` 占位） | 不需要 | 忽略大小写，支持多个等价答案 |
| `clause_order` | 句序与逗号拼装 | 需要（放分句与 `,` 模块） | 检查语序与逗号，逗号错误自动给专项提示 |
| `sentence_combine` | 完整句子合并写作 | 不需要 | 忽略大小写与末尾句号，严格检验逗号与多解 |

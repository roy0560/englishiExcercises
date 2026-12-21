import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';

const TOPICS_DIR = path.resolve(process.cwd(), 'content', 'topics');

function isLocalizedMap(val) {
  return (
    val !== null &&
    typeof val === 'object' &&
    !Array.isArray(val) &&
    ('zh-TW' in val || 'zh-CN' in val || 'en' in val || 'ja' in val || 'th' in val)
  );
}

function defaultText(val) {
  if (val == null) return '';
  if (typeof val === 'string') return val;
  if (isLocalizedMap(val)) {
    return val['zh-TW'] ?? val['zh-CN'] ?? val.en ?? val.ja ?? val.th ?? '';
  }
  return String(val);
}

function buildI18nMap(obj, fields) {
  const out = {};
  for (const field of fields) {
    const val = obj[field];
    if (isLocalizedMap(val)) {
      out[field] = val;
    }
  }
  return out;
}

export function syncContentFromDisk() {
  if (!fs.existsSync(TOPICS_DIR)) {
    return { filesScanned: 0, topicsUpserted: 0, modulesUpserted: 0, questionsUpserted: 0 };
  }

  const files = fs
    .readdirSync(TOPICS_DIR)
    .filter((file) => file.endsWith('.json') && !file.startsWith('.'))
    .sort();

  const topicObjects = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(TOPICS_DIR, file), 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      topicObjects.push(...parsed);
    } else if (parsed && typeof parsed === 'object') {
      topicObjects.push(parsed);
    }
  }

  const upsertTopic = db.prepare(`
    INSERT INTO topics (slug, title, subtitle, description, icon, color, category, status, sort_order, grammar_guide_json, i18n_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(slug) DO UPDATE SET
      title = excluded.title,
      subtitle = excluded.subtitle,
      description = excluded.description,
      icon = excluded.icon,
      color = excluded.color,
      category = excluded.category,
      status = excluded.status,
      sort_order = excluded.sort_order,
      grammar_guide_json = excluded.grammar_guide_json,
      i18n_json = excluded.i18n_json,
      updated_at = datetime('now')
  `);

  const getTopicId = db.prepare(`SELECT id FROM topics WHERE slug = ?`);

  const deactivateTopicModules = db.prepare(`UPDATE modules SET is_active = 0 WHERE topic_id = ?`);
  const upsertModule = db.prepare(`
    INSERT INTO modules (topic_id, slug, title, description, difficulty, sort_order, i18n_json, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(topic_id, slug) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      difficulty = excluded.difficulty,
      sort_order = excluded.sort_order,
      i18n_json = excluded.i18n_json,
      is_active = 1
  `);
  const getModuleId = db.prepare(`SELECT id FROM modules WHERE topic_id = ? AND slug = ?`);

  const deactivateTopicQuestions = db.prepare(`UPDATE questions SET is_active = 0 WHERE topic_id = ?`);
  const upsertQuestion = db.prepare(`
    INSERT INTO questions (
      id, topic_id, module_id, type, prompt, context_sentence,
      options_json, accepted_answers_json, explanation, grammar_point,
      tip, difficulty, sort_order, source_tag, i18n_json, audio_meta_json, is_active
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(id) DO UPDATE SET
      topic_id = excluded.topic_id,
      module_id = excluded.module_id,
      type = excluded.type,
      prompt = excluded.prompt,
      context_sentence = excluded.context_sentence,
      options_json = excluded.options_json,
      accepted_answers_json = excluded.accepted_answers_json,
      explanation = excluded.explanation,
      grammar_point = excluded.grammar_point,
      tip = excluded.tip,
      difficulty = excluded.difficulty,
      sort_order = excluded.sort_order,
      source_tag = excluded.source_tag,
      i18n_json = excluded.i18n_json,
      audio_meta_json = excluded.audio_meta_json,
      is_active = 1
  `);

  let topicsUpserted = 0;
  let modulesUpserted = 0;
  let questionsUpserted = 0;

  db.exec('BEGIN');
  try {
    for (const topic of topicObjects) {
      const topicI18n = buildI18nMap(topic, ['title', 'subtitle', 'description']);
      upsertTopic.run(
        topic.slug,
        defaultText(topic.title),
        defaultText(topic.subtitle),
        defaultText(topic.description),
        topic.icon || 'book-open',
        topic.color || 'indigo',
        topic.category || 'grammar',
        topic.status || 'active',
        Number(topic.sortOrder ?? 0),
        JSON.stringify(topic.grammarGuide || {}),
        JSON.stringify(topicI18n)
      );
      topicsUpserted++;

      const topicRow = getTopicId.get(topic.slug);
      const topicId = topicRow.id;

      if (Array.isArray(topic.modules) && topic.modules.length > 0) {
        deactivateTopicModules.run(topicId);
        const moduleMap = new Map();

        for (const mod of topic.modules) {
          const modI18n = buildI18nMap(mod, ['title', 'description']);
          upsertModule.run(
            topicId,
            mod.slug,
            defaultText(mod.title),
            defaultText(mod.description),
            Number(mod.difficulty ?? 1),
            Number(mod.sortOrder ?? 0),
            JSON.stringify(modI18n)
          );
          const modRow = getModuleId.get(topicId, mod.slug);
          moduleMap.set(mod.slug, modRow.id);
          modulesUpserted++;
        }

        if (Array.isArray(topic.questions)) {
          deactivateTopicQuestions.run(topicId);
          for (const q of topic.questions) {
            const moduleId = moduleMap.get(q.moduleSlug);
            if (!moduleId) {
              throw new Error(
                `Question ${q.id} references unknown moduleSlug "${q.moduleSlug}" in topic "${topic.slug}"`
              );
            }
            const qI18n = buildI18nMap(q, [
              'prompt',
              'contextSentence',
              'explanation',
              'grammarPoint',
              'tip',
              'sourceTag',
            ]);
            upsertQuestion.run(
              q.id,
              topicId,
              moduleId,
              q.type,
              defaultText(q.prompt),
              defaultText(q.contextSentence),
              JSON.stringify(q.options || []),
              JSON.stringify(q.acceptedAnswers || []),
              defaultText(q.explanation),
              defaultText(q.grammarPoint),
              defaultText(q.tip),
              Number(q.difficulty ?? 1),
              Number(q.sortOrder ?? 0),
              defaultText(q.sourceTag),
              JSON.stringify(qI18n),
              JSON.stringify(q.audioMeta || {})
            );
            questionsUpserted++;
          }
        }
      }
    }

    // Archive any previously synced topic slugs no longer present on disk
    const activeSlugs = topicObjects.map((t) => t.slug).filter(Boolean);
    if (activeSlugs.length > 0) {
      const placeholders = activeSlugs.map(() => '?').join(', ');
      db.prepare(
        `UPDATE topics SET status = 'archived', updated_at = datetime('now')
         WHERE slug NOT IN (${placeholders}) AND status != 'archived'`
      ).run(...activeSlugs);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    filesScanned: files.length,
    topicsUpserted,
    modulesUpserted,
    questionsUpserted,
  };
}

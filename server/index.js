import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { db, getDbPath } from './db.js';
import { syncContentFromDisk } from './syncContent.js';
import { gradeAnswer, gradeDictation } from './grader.js';

const PORT = Number(process.env.PORT || 3001);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

const bootSync = syncContentFromDisk();
console.log(`[GrammarFlow] Synced content into ${getDbPath()}:`, bootSync);

// Watch content/topics/*.json so edits / git pull / rsync auto-sync into SQLite without restart
const topicsWatchDir = path.resolve(process.cwd(), 'content', 'topics');
if (fs.existsSync(topicsWatchDir)) {
  let syncTimer = null;
  try {
    fs.watch(topicsWatchDir, (_event, filename) => {
      if (filename && !filename.endsWith('.json')) return;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        try {
          const summary = syncContentFromDisk();
          console.log('[GrammarFlow] Auto-synced updated content JSON:', summary);
        } catch (err) {
          console.error('[GrammarFlow] Auto-sync error:', err.message);
        }
      }, 400);
    });
  } catch (err) {
    console.warn('[GrammarFlow] File watcher unavailable:', err.message);
  }
}

const app = express();
app.set('trust proxy', true);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

function parseJsonSafe(str, fallback = {}) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

// Never expose acceptedAnswers, explanation, or tip before answering
function toClientQuestion(row) {
  const fullI18n = parseJsonSafe(row.i18n_json, {});
  const safeI18n = {};
  for (const key of ['prompt', 'contextSentence', 'grammarPoint', 'sourceTag']) {
    if (fullI18n[key]) safeI18n[key] = fullI18n[key];
  }
  return {
    id: row.id,
    topicId: row.topic_id,
    moduleId: row.module_id,
    moduleTitle: row.module_title || undefined,
    moduleI18n: row.module_i18n_json ? parseJsonSafe(row.module_i18n_json, {}) : undefined,
    type: row.type,
    prompt: row.prompt,
    contextSentence: row.context_sentence,
    options: parseJsonSafe(row.options_json, []),
    grammarPoint: row.grammar_point,
    difficulty: row.difficulty,
    sourceTag: row.source_tag,
    audioMeta: parseJsonSafe(row.audio_meta_json, null),
    i18n: safeI18n,
  };
}

// ---------- Listening Audio File Streaming ----------
const AUDIO_DIRS = [
  process.env.LISTENING_AUDIO_DIR ? path.resolve(process.cwd(), process.env.LISTENING_AUDIO_DIR) : null,
  path.resolve(process.cwd(), 'data', 'listening-audios'),
  path.resolve(process.cwd(), 'lerningContent', 'listening', 'audios'),
].filter(Boolean);

function resolveAudioPath(folder, filename) {
  if (!/^[A-Za-z0-9_.-]+\.mp3$/i.test(filename) || filename.includes('..')) return null;

  if (folder) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(folder)) return null;
    for (const dir of AUDIO_DIRS) {
      if (!fs.existsSync(dir)) continue;
      const scoped = path.join(dir, folder, filename);
      if (fs.existsSync(scoped)) return scoped;
    }
    // Graceful fallback for legacy flat L3 deployments before moving Developing_*.mp3 into L3/
    if (folder === 'L3') {
      for (const dir of AUDIO_DIRS) {
        if (!fs.existsSync(dir)) continue;
        const legacyFlat = path.join(dir, filename);
        if (fs.existsSync(legacyFlat)) return legacyFlat;
      }
    }
    return null;
  }

  // Legacy un-scoped /api/listening/audio/:filename route
  for (const dir of AUDIO_DIRS) {
    if (!fs.existsSync(dir)) continue;
    const direct = path.join(dir, filename);
    if (fs.existsSync(direct)) return direct;
    try {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const nested = path.join(dir, entry.name, filename);
        if (fs.existsSync(nested)) return nested;
      }
    } catch {
      // Ignore unreadable directory entries
    }
  }
  return null;
}

function serveAudioFile(res, folder, filename) {
  const fullPath = resolveAudioPath(folder, filename);
  if (!fullPath) {
    const label = folder ? `${folder}/${filename}` : filename;
    return res.status(404).json({ error: 'AUDIO_FILE_MISSING', filename: label });
  }
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.sendFile(fullPath);
}

// Preferred subfolder-scoped route (e.g. /api/listening/audio/L1/TFL_B_01_01.mp3)
app.get('/api/listening/audio/:folder/:filename', (req, res) => {
  return serveAudioFile(res, String(req.params.folder || ''), String(req.params.filename || ''));
});

// Backward-compatible flat route (e.g. /api/listening/audio/Developing_01_01.mp3)
app.get('/api/listening/audio/:filename', (req, res) => {
  return serveAudioFile(res, '', String(req.params.filename || ''));
});

function requireAdmin(req, res, next) {
  const pwd = req.headers['x-admin-password'] || req.query.adminPassword || '';
  if (pwd !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'ADMIN_AUTH_FAILED' });
  }
  return next();
}

// ---------- Health & Public Stats ----------
app.get('/api/health', (_req, res) => {
  const counts = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM topics WHERE status = 'active') AS activeTopics,
        (SELECT COUNT(*) FROM questions WHERE is_active = 1) AS activeQuestions`
    )
    .get();
  res.json({ ok: true, ...counts });
});

app.post('/api/visits', (req, res) => {
  const pagePath = String(req.body?.pagePath || '/').slice(0, 200);
  const visitorId = String(req.body?.visitorId || '').slice(0, 100);
  const learnerName = String(req.body?.learnerName || '').slice(0, 80);
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 300);

  db.prepare(
    `INSERT INTO site_visits (page_path, visitor_id, learner_name, user_agent) VALUES (?, ?, ?, ?)`
  ).run(pagePath, visitorId, learnerName, userAgent);

  const stats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalVisits,
        COUNT(DISTINCT CASE WHEN visitor_id != '' THEN visitor_id ELSE CAST(id AS TEXT) END) AS uniqueVisitors
       FROM site_visits`
    )
    .get();

  res.json(stats);
});

app.get('/api/stats/public', (_req, res) => {
  const stats = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM site_visits) AS totalVisits,
        (SELECT COUNT(DISTINCT CASE WHEN visitor_id != '' THEN visitor_id ELSE CAST(id AS TEXT) END) FROM site_visits) AS uniqueVisitors,
        (SELECT COUNT(*) FROM learners) AS totalLearners,
        (SELECT COUNT(*) FROM practice_sessions) AS totalSessions,
        (SELECT COUNT(*) FROM questions WHERE is_active = 1) AS totalQuestions`
    )
    .get();
  res.json(stats);
});

// ---------- Learner Identification ----------
app.post('/api/learners/identify', (req, res) => {
  const rawName = String(req.body?.name || '').trim().replace(/\s+/g, ' ');
  if (!rawName || rawName.length < 1 || rawName.length > 40) {
    return res.status(400).json({ error: 'INVALID_NAME' });
  }
  const nameKey = rawName.toLowerCase();

  let learner = db.prepare(`SELECT * FROM learners WHERE name_key = ?`).get(nameKey);
  if (!learner) {
    const info = db
      .prepare(`INSERT INTO learners (name, name_key) VALUES (?, ?)`)
      .run(rawName, nameKey);
    learner = db.prepare(`SELECT * FROM learners WHERE id = ?`).get(info.lastInsertRowid);
  } else {
    db.prepare(`UPDATE learners SET last_active_at = datetime('now'), name = ? WHERE id = ?`).run(
      rawName,
      learner.id
    );
    learner = db.prepare(`SELECT * FROM learners WHERE id = ?`).get(learner.id);
  }

  const summary = db
    .prepare(
      `SELECT
        COUNT(*) AS sessionCount,
        COALESCE(ROUND(AVG(score_percent)), 0) AS avgScore,
        COALESCE(MAX(score_percent), 0) AS bestScore,
        COALESCE(SUM(total_questions), 0) AS totalAnswered
       FROM practice_sessions
       WHERE learner_id = ?`
    )
    .get(learner.id);

  res.json({
    id: learner.id,
    name: learner.name,
    createdAt: learner.created_at,
    lastActiveAt: learner.last_active_at,
    summary,
  });
});

// ---------- Topics & Modules ----------
app.get('/api/topics', (req, res) => {
  const learnerId = req.query.learnerId ? Number(req.query.learnerId) : null;

  const topics = db
    .prepare(
      `SELECT
        t.*,
        (SELECT COUNT(*) FROM modules m WHERE m.topic_id = t.id AND m.is_active = 1) AS module_count,
        (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id AND q.is_active = 1) AS question_count
       FROM topics t
       ORDER BY t.sort_order ASC, t.id ASC`
    )
    .all();

  const result = topics.map((t) => {
    let progress = null;
    if (learnerId && t.status === 'active') {
      const mastered = db
        .prepare(
          `SELECT COUNT(DISTINCT pa.question_id) AS cnt
           FROM practice_answers pa
           JOIN questions q ON q.id = pa.question_id
           WHERE pa.learner_id = ? AND q.topic_id = ? AND q.is_active = 1 AND pa.is_correct = 1`
        )
        .get(learnerId, t.id).cnt;

      const sess = db
        .prepare(
          `SELECT COUNT(*) AS attempts, COALESCE(MAX(score_percent), 0) AS bestScore
           FROM practice_sessions
           WHERE learner_id = ? AND topic_id = ?`
        )
        .get(learnerId, t.id);

      progress = {
        masteredCount: mastered,
        totalQuestions: t.question_count,
        attempts: sess.attempts,
        bestScore: sess.bestScore,
      };
    }

    return {
      id: t.id,
      slug: t.slug,
      title: t.title,
      subtitle: t.subtitle,
      description: t.description,
      icon: t.icon,
      color: t.color,
      category: t.category || 'grammar',
      status: t.status,
      sortOrder: t.sort_order,
      moduleCount: t.module_count,
      questionCount: t.question_count,
      i18n: parseJsonSafe(t.i18n_json, {}),
      progress,
    };
  });

  res.json({ topics: result });
});

app.get('/api/topics/:slug', (req, res) => {
  const { slug } = req.params;
  const learnerId = req.query.learnerId ? Number(req.query.learnerId) : null;

  const topic = db.prepare(`SELECT * FROM topics WHERE slug = ?`).get(slug);
  if (!topic) {
    return res.status(404).json({ error: 'TOPIC_NOT_FOUND' });
  }

  const modules = db
    .prepare(
      `SELECT
        m.*,
        (SELECT COUNT(*) FROM questions q WHERE q.module_id = m.id AND q.is_active = 1) AS question_count
       FROM modules m
       WHERE m.topic_id = ? AND m.is_active = 1
       ORDER BY m.sort_order ASC, m.id ASC`
    )
    .all(topic.id);

  const enrichedModules = modules.map((m) => {
    let stats = null;
    if (learnerId) {
      const completed = db
        .prepare(
          `SELECT COUNT(*) AS attempts, COALESCE(MAX(score_percent), 0) AS bestScore
           FROM practice_sessions
           WHERE learner_id = ? AND module_id = ? AND status = 'completed'`
        )
        .get(learnerId, m.id);

      const openSess = db
        .prepare(
          `SELECT
             ps.id AS sessionId,
             (SELECT COUNT(*) FROM practice_answers pa WHERE pa.session_id = ps.id AND TRIM(pa.user_answer) != '') AS answeredCount
           FROM practice_sessions ps
           WHERE ps.learner_id = ? AND ps.module_id = ? AND ps.mode = 'module' AND ps.status = 'in_progress'
           ORDER BY ps.id DESC
           LIMIT 1`
        )
        .get(learnerId, m.id);

      const hasInProgress = Boolean(openSess && openSess.answeredCount > 0);
      const status = hasInProgress
        ? 'in_progress'
        : completed.attempts > 0
        ? 'completed'
        : 'not_started';

      stats = {
        status,
        attempts: completed.attempts,
        bestScore: completed.bestScore,
        inProgressAnswered: hasInProgress ? openSess.answeredCount : 0,
      };
    }
    return {
      id: m.id,
      slug: m.slug,
      title: m.title,
      description: m.description,
      difficulty: m.difficulty,
      sortOrder: m.sort_order,
      questionCount: m.question_count,
      i18n: parseJsonSafe(m.i18n_json, {}),
      stats,
    };
  });

  let wrongCount = 0;
  if (learnerId) {
    wrongCount = db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM (
          SELECT pa.question_id, pa.is_correct,
                 ROW_NUMBER() OVER (PARTITION BY pa.question_id ORDER BY pa.id DESC) AS rn
          FROM practice_answers pa
          JOIN questions q ON q.id = pa.question_id
          WHERE pa.learner_id = ? AND q.topic_id = ? AND q.is_active = 1
        ) latest
        WHERE latest.rn = 1 AND latest.is_correct = 0`
      )
      .get(learnerId, topic.id).cnt;
  }

  const totalQuestions = enrichedModules.reduce((acc, m) => acc + m.questionCount, 0);

  res.json({
    id: topic.id,
    slug: topic.slug,
    title: topic.title,
    subtitle: topic.subtitle,
    description: topic.description,
    icon: topic.icon,
    color: topic.color,
    category: topic.category || 'grammar',
    status: topic.status,
    totalQuestions,
    wrongCount,
    i18n: parseJsonSafe(topic.i18n_json, {}),
    grammarGuide: parseJsonSafe(topic.grammar_guide_json, {}),
    modules: enrichedModules,
  });
});

// ---------- All-Patterns Master Cheat Sheet ----------
app.get('/api/patterns/cheatsheet', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT slug, title, sort_order, i18n_json, grammar_guide_json
       FROM topics
       WHERE category = 'patterns' AND status = 'active'
       ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const books = rows.map((r) => {
    const guide = parseJsonSafe(r.grammar_guide_json, {});
    return {
      slug: r.slug,
      title: r.title,
      sortOrder: r.sort_order,
      i18n: parseJsonSafe(r.i18n_json, {}),
      patterns: Array.isArray(guide.patterns) ? guide.patterns : [],
    };
  });

  res.json({ books });
});

// ---------- Practice Questions & Grading ----------
app.get('/api/practice/questions', (req, res) => {
  const { topicSlug, mode = 'module', moduleSlug, learnerId, limit } = req.query;

  const topic = db.prepare(`SELECT * FROM topics WHERE slug = ?`).get(String(topicSlug || ''));
  if (!topic) {
    return res.status(404).json({ error: 'TOPIC_NOT_FOUND' });
  }

  let rows = [];
  let moduleInfo = null;
  let inProgressSession = null;

  if (mode === 'module') {
    const mod = db
      .prepare(`SELECT * FROM modules WHERE topic_id = ? AND slug = ? AND is_active = 1`)
      .get(topic.id, String(moduleSlug || ''));
    if (!mod) {
      return res.status(404).json({ error: 'MODULE_NOT_FOUND' });
    }
    moduleInfo = {
      id: mod.id,
      slug: mod.slug,
      title: mod.title,
      i18n: parseJsonSafe(mod.i18n_json, {}),
    };
    rows = db
      .prepare(
        `SELECT q.*, m.title AS module_title, m.i18n_json AS module_i18n_json
         FROM questions q
         JOIN modules m ON m.id = q.module_id
         WHERE q.module_id = ? AND q.is_active = 1
         ORDER BY q.sort_order ASC, q.id ASC`
      )
      .all(mod.id);

    if (learnerId) {
      const openSess = db
        .prepare(
          `SELECT id, duration_seconds AS durationSeconds
           FROM practice_sessions
           WHERE learner_id = ? AND topic_id = ? AND module_id = ? AND mode = 'module' AND status = 'in_progress'
           ORDER BY id DESC
           LIMIT 1`
        )
        .get(Number(learnerId), topic.id, mod.id);

      if (openSess) {
        const savedRows = db
          .prepare(`SELECT question_id AS questionId, user_answer AS userAnswer FROM practice_answers WHERE session_id = ?`)
          .all(openSess.id);
        const savedMap = {};
        for (const r of savedRows) {
          savedMap[r.questionId] = r.userAnswer;
        }
        inProgressSession = {
          sessionId: openSess.id,
          durationSeconds: openSess.durationSeconds || 0,
          answers: savedMap,
        };
      }
    }
  } else if (mode === 'wrong_review') {
    if (!learnerId) {
      return res.status(400).json({ error: 'LEARNER_REQUIRED' });
    }
    rows = db
      .prepare(
        `SELECT q.*, m.title AS module_title, m.i18n_json AS module_i18n_json
         FROM questions q
         JOIN modules m ON m.id = q.module_id
         WHERE q.topic_id = ? AND q.is_active = 1 AND q.id IN (
           SELECT question_id FROM (
             SELECT pa.question_id, pa.is_correct,
                    ROW_NUMBER() OVER (PARTITION BY pa.question_id ORDER BY pa.id DESC) AS rn
             FROM practice_answers pa
             WHERE pa.learner_id = ?
           ) latest
           WHERE latest.rn = 1 AND latest.is_correct = 0
         )
         ORDER BY q.difficulty ASC, q.sort_order ASC`
      )
      .all(topic.id, Number(learnerId));
  } else {
    const count = Math.min(Math.max(Number(limit) || 12, 5), 50);
    rows = db
      .prepare(
        `SELECT q.*, m.title AS module_title, m.i18n_json AS module_i18n_json
         FROM questions q
         JOIN modules m ON m.id = q.module_id
         WHERE q.topic_id = ? AND q.is_active = 1
         ORDER BY RANDOM()
         LIMIT ?`
      )
      .all(topic.id, count);
  }

  res.json({
    topic: {
      id: topic.id,
      slug: topic.slug,
      title: topic.title,
      i18n: parseJsonSafe(topic.i18n_json, {}),
    },
    module: moduleInfo,
    mode,
    inProgressSession,
    questions: rows.map(toClientQuestion),
  });
});

// Save a single question answer immediately to SQLite (progressive per-question persistence)
app.post('/api/practice/save-answer', (req, res) => {
  const {
    sessionId: incomingSessionId,
    learnerId,
    topicSlug,
    moduleSlug,
    mode = 'module',
    totalQuestions = 1,
    durationSeconds = 0,
    questionId,
    userAnswer: rawUserAnswer = '',
    reveal = false,
  } = req.body || {};

  if (!learnerId || !questionId) {
    return res.status(400).json({ error: 'INCOMPLETE_SAVE' });
  }

  const learner = db.prepare(`SELECT * FROM learners WHERE id = ?`).get(Number(learnerId));
  if (!learner) {
    return res.status(404).json({ error: 'LEARNER_NOT_FOUND' });
  }

  const question = db.prepare(`SELECT * FROM questions WHERE id = ?`).get(String(questionId));
  if (!question) {
    return res.status(404).json({ error: 'QUESTION_NOT_FOUND' });
  }

  const topic = topicSlug
    ? db.prepare(`SELECT * FROM topics WHERE slug = ?`).get(String(topicSlug))
    : db.prepare(`SELECT * FROM topics WHERE id = ?`).get(question.topic_id);
  if (!topic) {
    return res.status(404).json({ error: 'TOPIC_NOT_FOUND' });
  }

  let moduleId = null;
  if (moduleSlug) {
    const mod = db
      .prepare(`SELECT id FROM modules WHERE topic_id = ? AND slug = ?`)
      .get(topic.id, String(moduleSlug));
    if (mod) moduleId = mod.id;
  }

  const userAnswer = String(rawUserAnswer ?? '').trim();
  const graded = gradeAnswer(question, userAnswer);
  const safeTotal = Math.max(1, Number(totalQuestions) || 1);
  const safeDuration = Math.max(0, Math.round(Number(durationSeconds) || 0));

  let sessionId = incomingSessionId ? Number(incomingSessionId) : null;
  let savedCount = 0;

  db.exec('BEGIN');
  try {
    if (sessionId) {
      const existingSess = db
        .prepare(`SELECT id, total_questions FROM practice_sessions WHERE id = ? AND learner_id = ?`)
        .get(sessionId, learner.id);
      if (!existingSess) {
        sessionId = null;
      }
    }

    if (!sessionId) {
      const info = db
        .prepare(
          `INSERT INTO practice_sessions
            (learner_id, topic_id, module_id, mode, status, total_questions, correct_count, score_percent, duration_seconds)
           VALUES (?, ?, ?, ?, 'in_progress', ?, 0, 0, ?)`
        )
        .run(learner.id, topic.id, moduleId, String(mode), safeTotal, safeDuration);
      sessionId = Number(info.lastInsertRowid);
    }

    const existingAns = db
      .prepare(`SELECT id FROM practice_answers WHERE session_id = ? AND question_id = ?`)
      .get(sessionId, question.id);

    if (existingAns) {
      db.prepare(
        `UPDATE practice_answers
         SET user_answer = ?, is_correct = ?, answered_at = datetime('now')
         WHERE id = ?`
      ).run(userAnswer, graded.isCorrect ? 1 : 0, existingAns.id);
    } else {
      db.prepare(
        `INSERT INTO practice_answers (session_id, learner_id, question_id, user_answer, is_correct)
         VALUES (?, ?, ?, ?, ?)`
      ).run(sessionId, learner.id, question.id, userAnswer, graded.isCorrect ? 1 : 0);
    }

    const stats = db
      .prepare(
        `SELECT
          COUNT(*) AS savedCount,
          COALESCE(SUM(is_correct), 0) AS correctCount
         FROM practice_answers
         WHERE session_id = ?`
      )
      .get(sessionId);

    savedCount = stats.savedCount;
    const scorePercent = Math.round((stats.correctCount / safeTotal) * 100);

    db.prepare(
      `UPDATE practice_sessions
       SET total_questions = ?,
           correct_count = ?,
           score_percent = ?,
           duration_seconds = ?,
           completed_at = datetime('now')
       WHERE id = ?`
    ).run(safeTotal, stats.correctCount, scorePercent, safeDuration, sessionId);

    db.prepare(`UPDATE learners SET last_active_at = datetime('now') WHERE id = ?`).run(learner.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const payload = {
    sessionId,
    questionId: question.id,
    savedCount,
    savedAt: new Date().toISOString(),
  };

  if (reveal) {
    Object.assign(payload, {
      isCorrect: graded.isCorrect,
      feedbackNote: graded.feedbackNote,
      acceptedAnswers: parseJsonSafe(question.accepted_answers_json, []),
      explanation: question.explanation,
      grammarPoint: question.grammar_point,
      tip: question.tip,
      i18n: parseJsonSafe(question.i18n_json, {}),
    });
  }

  res.json(payload);
});

app.post('/api/practice/check-single', (req, res) => {
  const { questionId, userAnswer } = req.body || {};
  const question = db.prepare(`SELECT * FROM questions WHERE id = ?`).get(String(questionId || ''));
  if (!question) {
    return res.status(404).json({ error: 'QUESTION_NOT_FOUND' });
  }

  const graded = gradeAnswer(question, userAnswer);
  res.json({
    questionId: question.id,
    isCorrect: graded.isCorrect,
    feedbackNote: graded.feedbackNote,
    acceptedAnswers: parseJsonSafe(question.accepted_answers_json, []),
    explanation: question.explanation,
    grammarPoint: question.grammar_point,
    tip: question.tip,
    i18n: parseJsonSafe(question.i18n_json, {}),
  });
});

// Progressive listening dictation verification (returns word-level accuracy & masked hints without leaking full answer unless correct or revealed)
app.post('/api/practice/check-dictation', (req, res) => {
  const { questionId, userAnswer = '', hintLevel = 0, reveal = false } = req.body || {};
  const question = db.prepare(`SELECT * FROM questions WHERE id = ?`).get(String(questionId || ''));
  if (!question) {
    return res.status(404).json({ error: 'QUESTION_NOT_FOUND' });
  }

  const acceptedAnswers = parseJsonSafe(question.accepted_answers_json, []);
  const primary = acceptedAnswers[0] || '';
  const level = Math.max(0, Math.min(3, Number(hintLevel) || 0));
  const result = gradeDictation(primary, userAnswer, level);
  const shouldExpose = Boolean(result.isCorrect || reveal);

  res.json({
    questionId: question.id,
    isCorrect: result.isCorrect,
    accuracyPercent: result.accuracyPercent,
    matchedWords: result.matchedWords,
    totalWords: result.totalWords,
    wrongTyped: result.wrongTyped,
    slots: result.slots,
    hintLevel: level,
    revealed: shouldExpose,
    ...(shouldExpose
      ? {
          fullAnswer: primary,
          acceptedAnswers,
          explanation: question.explanation,
          grammarPoint: question.grammar_point,
          tip: question.tip,
          i18n: parseJsonSafe(question.i18n_json, {}),
        }
      : {}),
  });
});

app.post('/api/practice/submit', (req, res) => {
  const {
    sessionId: incomingSessionId,
    learnerId,
    topicSlug,
    moduleSlug,
    mode = 'module',
    durationSeconds = 0,
    answers = [],
  } = req.body || {};

  if (!learnerId || !Array.isArray(answers) || answers.length === 0) {
    return res.status(400).json({ error: 'INCOMPLETE_SUBMISSION' });
  }

  const learner = db.prepare(`SELECT * FROM learners WHERE id = ?`).get(Number(learnerId));
  if (!learner) {
    return res.status(404).json({ error: 'LEARNER_NOT_FOUND' });
  }

  const topic = db.prepare(`SELECT * FROM topics WHERE slug = ?`).get(String(topicSlug || ''));
  if (!topic) {
    return res.status(404).json({ error: 'TOPIC_NOT_FOUND' });
  }

  let moduleId = null;
  let moduleTitle = null;
  let moduleI18n = null;
  if (moduleSlug) {
    const mod = db
      .prepare(`SELECT id, title, i18n_json FROM modules WHERE topic_id = ? AND slug = ?`)
      .get(topic.id, String(moduleSlug));
    if (mod) {
      moduleId = mod.id;
      moduleTitle = mod.title;
      moduleI18n = parseJsonSafe(mod.i18n_json, {});
    }
  }

  const getQuestion = db.prepare(`SELECT * FROM questions WHERE id = ?`);
  const gradedItems = [];
  let correctCount = 0;

  for (const item of answers) {
    const q = getQuestion.get(String(item.questionId || ''));
    if (!q) continue;
    const userAnswer = String(item.userAnswer ?? '').trim();
    const graded = gradeAnswer(q, userAnswer);
    if (graded.isCorrect) correctCount++;

    gradedItems.push({
      questionId: q.id,
      type: q.type,
      prompt: q.prompt,
      contextSentence: q.context_sentence,
      options: parseJsonSafe(q.options_json, []),
      userAnswer,
      isCorrect: graded.isCorrect,
      feedbackNote: graded.feedbackNote,
      acceptedAnswers: parseJsonSafe(q.accepted_answers_json, []),
      explanation: q.explanation,
      grammarPoint: q.grammar_point,
      tip: q.tip,
      sourceTag: q.source_tag,
      audioMeta: parseJsonSafe(q.audio_meta_json, null),
      i18n: parseJsonSafe(q.i18n_json, {}),
    });
  }

  if (gradedItems.length === 0) {
    return res.status(400).json({ error: 'NO_VALID_ANSWERS' });
  }

  const totalQuestions = gradedItems.length;
  const scorePercent = Math.round((correctCount / totalQuestions) * 100);
  const safeDuration = Math.max(0, Math.round(Number(durationSeconds) || 0));

  let sessionId = incomingSessionId ? Number(incomingSessionId) : null;
  db.exec('BEGIN');
  try {
    if (sessionId) {
      const existingSess = db
        .prepare(`SELECT id FROM practice_sessions WHERE id = ? AND learner_id = ?`)
        .get(sessionId, learner.id);
      if (!existingSess) sessionId = null;
    }

    if (sessionId) {
      db.prepare(
        `UPDATE practice_sessions
         SET status = 'completed',
             total_questions = ?,
             correct_count = ?,
             score_percent = ?,
             duration_seconds = ?,
             completed_at = datetime('now')
         WHERE id = ?`
      ).run(totalQuestions, correctCount, scorePercent, safeDuration, sessionId);
    } else {
      const info = db
        .prepare(
          `INSERT INTO practice_sessions
            (learner_id, topic_id, module_id, mode, status, total_questions, correct_count, score_percent, duration_seconds)
           VALUES (?, ?, ?, ?, 'completed', ?, ?, ?, ?)`
        )
        .run(
          learner.id,
          topic.id,
          moduleId,
          String(mode),
          totalQuestions,
          correctCount,
          scorePercent,
          safeDuration
        );
      sessionId = Number(info.lastInsertRowid);
    }

    const findAns = db.prepare(
      `SELECT id FROM practice_answers WHERE session_id = ? AND question_id = ?`
    );
    const updateAns = db.prepare(
      `UPDATE practice_answers SET user_answer = ?, is_correct = ?, answered_at = datetime('now') WHERE id = ?`
    );
    const insertAns = db.prepare(
      `INSERT INTO practice_answers (session_id, learner_id, question_id, user_answer, is_correct)
       VALUES (?, ?, ?, ?, ?)`
    );

    for (const g of gradedItems) {
      const existing = findAns.get(sessionId, g.questionId);
      if (existing) {
        updateAns.run(g.userAnswer, g.isCorrect ? 1 : 0, existing.id);
      } else {
        insertAns.run(sessionId, learner.id, g.questionId, g.userAnswer, g.isCorrect ? 1 : 0);
      }
    }

    db.prepare(`UPDATE learners SET last_active_at = datetime('now') WHERE id = ?`).run(learner.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({
    sessionId,
    learnerName: learner.name,
    topicSlug: topic.slug,
    topicTitle: topic.title,
    topicI18n: parseJsonSafe(topic.i18n_json, {}),
    moduleTitle,
    moduleI18n,
    mode,
    status: 'completed',
    totalQuestions,
    correctCount,
    scorePercent,
    durationSeconds: safeDuration,
    items: gradedItems,
  });
});

// ---------- Learner History & Session Review ----------
app.get('/api/learners/:learnerId/history', (req, res) => {
  const learnerId = Number(req.params.learnerId);
  const learner = db.prepare(`SELECT * FROM learners WHERE id = ?`).get(learnerId);
  if (!learner) {
    return res.status(404).json({ error: 'LEARNER_NOT_FOUND' });
  }

  const summary = db
    .prepare(
      `SELECT
        COUNT(*) AS sessionCount,
        COALESCE(ROUND(AVG(score_percent)), 0) AS avgScore,
        COALESCE(MAX(score_percent), 0) AS bestScore,
        COALESCE(SUM(total_questions), 0) AS totalAnswered,
        COALESCE(SUM(correct_count), 0) AS totalCorrect
       FROM practice_sessions
       WHERE learner_id = ?`
    )
    .get(learnerId);

  const sessions = db
    .prepare(
      `SELECT
        ps.id,
        ps.mode,
        ps.status,
        ps.total_questions AS totalQuestions,
        ps.correct_count AS correctCount,
        ps.score_percent AS scorePercent,
        ps.duration_seconds AS durationSeconds,
        ps.completed_at AS completedAt,
        (SELECT COUNT(*) FROM practice_answers pa WHERE pa.session_id = ps.id) AS answeredCount,
        t.slug AS topicSlug,
        t.title AS topicTitle,
        t.i18n_json AS topicI18nJson,
        m.title AS moduleTitle,
        m.i18n_json AS moduleI18nJson
       FROM practice_sessions ps
       JOIN topics t ON t.id = ps.topic_id
       LEFT JOIN modules m ON m.id = ps.module_id
       WHERE ps.learner_id = ?
       ORDER BY ps.id DESC
       LIMIT 50`
    )
    .all(learnerId)
    .map((s) => ({
      id: s.id,
      mode: s.mode,
      status: s.status || 'completed',
      answeredCount: s.answeredCount,
      totalQuestions: s.totalQuestions,
      correctCount: s.correctCount,
      scorePercent: s.scorePercent,
      durationSeconds: s.durationSeconds,
      completedAt: s.completedAt,
      topicSlug: s.topicSlug,
      topicTitle: s.topicTitle,
      topicI18n: parseJsonSafe(s.topicI18nJson, {}),
      moduleTitle: s.moduleTitle,
      moduleI18n: parseJsonSafe(s.moduleI18nJson, {}),
    }));

  const wrongQuestions = db
    .prepare(
      `SELECT
        q.id,
        q.type,
        q.prompt,
        q.context_sentence AS contextSentence,
        q.options_json AS optionsJson,
        q.accepted_answers_json AS acceptedAnswersJson,
        q.explanation,
        q.grammar_point AS grammarPoint,
        q.tip,
        q.i18n_json AS i18nJson,
        t.slug AS topicSlug,
        t.title AS topicTitle,
        t.i18n_json AS topicI18nJson,
        latest.user_answer AS lastUserAnswer,
        latest.answered_at AS lastAnsweredAt
       FROM (
         SELECT pa.*, ROW_NUMBER() OVER (PARTITION BY pa.question_id ORDER BY pa.id DESC) AS rn
         FROM practice_answers pa
         WHERE pa.learner_id = ?
       ) latest
       JOIN questions q ON q.id = latest.question_id
       JOIN topics t ON t.id = q.topic_id
       WHERE latest.rn = 1 AND latest.is_correct = 0 AND q.is_active = 1
       ORDER BY latest.id DESC`
    )
    .all(learnerId)
    .map((row) => ({
      id: row.id,
      type: row.type,
      prompt: row.prompt,
      contextSentence: row.contextSentence,
      options: parseJsonSafe(row.optionsJson, []),
      acceptedAnswers: parseJsonSafe(row.acceptedAnswersJson, []),
      explanation: row.explanation,
      grammarPoint: row.grammarPoint,
      tip: row.tip,
      i18n: parseJsonSafe(row.i18nJson, {}),
      topicSlug: row.topicSlug,
      topicTitle: row.topicTitle,
      topicI18n: parseJsonSafe(row.topicI18nJson, {}),
      lastUserAnswer: row.lastUserAnswer,
      lastAnsweredAt: row.lastAnsweredAt,
    }));

  res.json({
    learner: { id: learner.id, name: learner.name, lastActiveAt: learner.last_active_at },
    summary,
    sessions,
    wrongQuestions,
  });
});

app.get('/api/sessions/:sessionId', (req, res) => {
  const sessionId = Number(req.params.sessionId);
  const session = db
    .prepare(
      `SELECT
        ps.*,
        l.name AS learnerName,
        t.slug AS topicSlug,
        t.title AS topicTitle,
        t.i18n_json AS topicI18nJson,
        m.title AS moduleTitle,
        m.i18n_json AS moduleI18nJson
       FROM practice_sessions ps
       JOIN learners l ON l.id = ps.learner_id
       JOIN topics t ON t.id = ps.topic_id
       LEFT JOIN modules m ON m.id = ps.module_id
       WHERE ps.id = ?`
    )
    .get(sessionId);

  if (!session) {
    return res.status(404).json({ error: 'SESSION_NOT_FOUND' });
  }

  const items = db
    .prepare(
      `SELECT
        pa.user_answer AS userAnswer,
        pa.is_correct AS isCorrect,
        q.id AS questionId,
        q.type,
        q.prompt,
        q.context_sentence AS contextSentence,
        q.options_json AS optionsJson,
        q.accepted_answers_json AS acceptedAnswersJson,
        q.explanation,
        q.grammar_point AS grammarPoint,
        q.tip,
        q.source_tag AS sourceTag,
        q.audio_meta_json AS audioMetaJson,
        q.i18n_json AS i18nJson
       FROM practice_answers pa
       JOIN questions q ON q.id = pa.question_id
       WHERE pa.session_id = ?
       ORDER BY pa.id ASC`
    )
    .all(sessionId)
    .map((row) => ({
      questionId: row.questionId,
      type: row.type,
      prompt: row.prompt,
      contextSentence: row.contextSentence,
      options: parseJsonSafe(row.optionsJson, []),
      userAnswer: row.userAnswer,
      isCorrect: Boolean(row.isCorrect),
      acceptedAnswers: parseJsonSafe(row.acceptedAnswersJson, []),
      explanation: row.explanation,
      grammarPoint: row.grammarPoint,
      tip: row.tip,
      sourceTag: row.sourceTag,
      audioMeta: parseJsonSafe(row.audioMetaJson, null),
      i18n: parseJsonSafe(row.i18nJson, {}),
    }));

  res.json({
    sessionId: session.id,
    learnerName: session.learnerName,
    topicSlug: session.topicSlug,
    topicTitle: session.topicTitle,
    topicI18n: parseJsonSafe(session.topicI18nJson, {}),
    moduleTitle: session.moduleTitle,
    moduleI18n: parseJsonSafe(session.moduleI18nJson, {}),
    mode: session.mode,
    totalQuestions: session.total_questions,
    correctCount: session.correct_count,
    scorePercent: session.score_percent,
    durationSeconds: session.duration_seconds,
    completedAt: session.completed_at,
    items,
  });
});

// ---------- Admin Analytics & Content Management ----------
app.post('/api/admin/login', (req, res) => {
  const pwd = String(req.body?.password || '');
  if (pwd !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'ADMIN_AUTH_FAILED' });
  }
  return res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const kpis = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM site_visits) AS totalVisits,
        (SELECT COUNT(DISTINCT CASE WHEN visitor_id != '' THEN visitor_id ELSE CAST(id AS TEXT) END) FROM site_visits) AS uniqueVisitors,
        (SELECT COUNT(*) FROM site_visits WHERE date(visited_at) = date('now')) AS todayVisits,
        (SELECT COUNT(*) FROM learners) AS totalLearners,
        (SELECT COUNT(*) FROM practice_sessions) AS totalSessions,
        (SELECT COUNT(*) FROM practice_answers) AS totalAnswers,
        (SELECT COALESCE(ROUND(AVG(score_percent)), 0) FROM practice_sessions) AS avgScore,
        (SELECT COUNT(*) FROM topics WHERE status = 'active') AS activeTopics,
        (SELECT COUNT(*) FROM questions WHERE is_active = 1) AS totalQuestions`
    )
    .get();

  const dailyVisits = db
    .prepare(
      `SELECT
        date(visited_at) AS day,
        COUNT(*) AS visits,
        COUNT(DISTINCT CASE WHEN visitor_id != '' THEN visitor_id ELSE CAST(id AS TEXT) END) AS uniqueVisitors
       FROM site_visits
       WHERE visited_at >= datetime('now', '-13 days')
       GROUP BY date(visited_at)
       ORDER BY day ASC`
    )
    .all();

  const learners = db
    .prepare(
      `SELECT
        l.id,
        l.name,
        l.created_at AS createdAt,
        l.last_active_at AS lastActiveAt,
        COUNT(ps.id) AS sessionCount,
        COALESCE(SUM(ps.total_questions), 0) AS totalQuestions,
        COALESCE(ROUND(AVG(ps.score_percent)), 0) AS avgScore,
        COALESCE(MAX(ps.score_percent), 0) AS bestScore
       FROM learners l
       LEFT JOIN practice_sessions ps ON ps.learner_id = l.id
       GROUP BY l.id
       ORDER BY l.last_active_at DESC`
    )
    .all();

  const recentSessions = db
    .prepare(
      `SELECT
        ps.id,
        l.name AS learnerName,
        t.title AS topicTitle,
        t.i18n_json AS topicI18nJson,
        m.title AS moduleTitle,
        m.i18n_json AS moduleI18nJson,
        ps.mode,
        ps.status,
        ps.total_questions AS totalQuestions,
        ps.correct_count AS correctCount,
        ps.score_percent AS scorePercent,
        ps.duration_seconds AS durationSeconds,
        ps.completed_at AS completedAt
       FROM practice_sessions ps
       JOIN learners l ON l.id = ps.learner_id
       JOIN topics t ON t.id = ps.topic_id
       LEFT JOIN modules m ON m.id = ps.module_id
       ORDER BY ps.id DESC
       LIMIT 30`
    )
    .all()
    .map((s) => ({
      id: s.id,
      learnerName: s.learnerName,
      topicTitle: s.topicTitle,
      topicI18n: parseJsonSafe(s.topicI18nJson, {}),
      moduleTitle: s.moduleTitle,
      moduleI18n: parseJsonSafe(s.moduleI18nJson, {}),
      mode: s.mode,
      status: s.status || 'completed',
      totalQuestions: s.totalQuestions,
      correctCount: s.correctCount,
      scorePercent: s.scorePercent,
      durationSeconds: s.durationSeconds,
      completedAt: s.completedAt,
    }));

  const hardestQuestions = db
    .prepare(
      `SELECT
        q.id,
        q.prompt,
        q.context_sentence AS contextSentence,
        q.grammar_point AS grammarPoint,
        q.i18n_json AS i18nJson,
        t.title AS topicTitle,
        t.i18n_json AS topicI18nJson,
        COUNT(pa.id) AS attempts,
        SUM(CASE WHEN pa.is_correct = 0 THEN 1 ELSE 0 END) AS wrongCount,
        ROUND(100.0 * SUM(CASE WHEN pa.is_correct = 0 THEN 1 ELSE 0 END) / COUNT(pa.id)) AS wrongRate
       FROM practice_answers pa
       JOIN questions q ON q.id = pa.question_id
       JOIN topics t ON t.id = q.topic_id
       GROUP BY q.id
       HAVING attempts >= 1 AND wrongCount > 0
       ORDER BY wrongRate DESC, wrongCount DESC
       LIMIT 10`
    )
    .all()
    .map((hq) => ({
      id: hq.id,
      prompt: hq.prompt,
      contextSentence: hq.contextSentence,
      grammarPoint: hq.grammarPoint,
      i18n: parseJsonSafe(hq.i18nJson, {}),
      topicTitle: hq.topicTitle,
      topicI18n: parseJsonSafe(hq.topicI18nJson, {}),
      attempts: hq.attempts,
      wrongCount: hq.wrongCount,
      wrongRate: hq.wrongRate,
    }));

  const topics = db
    .prepare(
      `SELECT
        t.slug,
        t.title,
        t.i18n_json AS i18nJson,
        t.status,
        t.updated_at AS updatedAt,
        (SELECT COUNT(*) FROM modules m WHERE m.topic_id = t.id AND m.is_active = 1) AS moduleCount,
        (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id AND q.is_active = 1) AS questionCount
       FROM topics t
       ORDER BY t.sort_order ASC`
    )
    .all()
    .map((t) => ({
      slug: t.slug,
      title: t.title,
      i18n: parseJsonSafe(t.i18nJson, {}),
      status: t.status,
      updatedAt: t.updatedAt,
      moduleCount: t.moduleCount,
      questionCount: t.questionCount,
    }));

  res.json({
    kpis,
    dailyVisits,
    learners,
    recentSessions,
    hardestQuestions,
    topics,
  });
});

app.post('/api/admin/sync', requireAdmin, (_req, res) => {
  try {
    const summary = syncContentFromDisk();
    res.json({ ok: true, summary });
  } catch (err) {
    res.status(500).json({ error: `SYNC_FAILED: ${err.message}` });
  }
});

app.get('/api/admin/export.csv', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT
        ps.id,
        l.name AS learnerName,
        t.title AS topicTitle,
        COALESCE(m.title, ps.mode) AS moduleOrMode,
        ps.correct_count AS correctCount,
        ps.total_questions AS totalQuestions,
        ps.score_percent AS scorePercent,
        ps.duration_seconds AS durationSeconds,
        ps.completed_at AS completedAt
       FROM practice_sessions ps
       JOIN learners l ON l.id = ps.learner_id
       JOIN topics t ON t.id = ps.topic_id
       LEFT JOIN modules m ON m.id = ps.module_id
       ORDER BY ps.id DESC`
    )
    .all();

  const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['SessionID', 'Learner', 'Topic', 'Module/Mode', 'Correct', 'Total', 'Score(%)', 'Duration(s)', 'CompletedAt(UTC)'];
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [
        r.id,
        r.learnerName,
        r.topicTitle,
        r.moduleOrMode,
        r.correctCount,
        r.totalQuestions,
        r.scorePercent,
        r.durationSeconds,
        r.completedAt,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="grammarflow-practice-records.csv"');
  res.send('\uFEFF' + lines.join('\n'));
});

// ---------- Serve Frontend Static Files in Production ----------
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[GrammarFlow] Server listening on http://localhost:${PORT}`);
});

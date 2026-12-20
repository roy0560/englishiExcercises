import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'english_exercises.db');
const dbPath = process.env.DB_PATH ? path.resolve(process.cwd(), process.env.DB_PATH) : DEFAULT_DB_PATH;

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    subtitle TEXT DEFAULT '',
    description TEXT DEFAULT '',
    icon TEXT DEFAULT 'book-open',
    color TEXT DEFAULT 'indigo',
    category TEXT NOT NULL DEFAULT 'grammar',
    status TEXT NOT NULL DEFAULT 'active',
    sort_order INTEGER NOT NULL DEFAULT 0,
    grammar_guide_json TEXT DEFAULT '{}',
    i18n_json TEXT DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS modules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic_id INTEGER NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    difficulty INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    i18n_json TEXT DEFAULT '{}',
    is_active INTEGER NOT NULL DEFAULT 1,
    UNIQUE(topic_id, slug),
    FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY,
    topic_id INTEGER NOT NULL,
    module_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    prompt TEXT NOT NULL,
    context_sentence TEXT DEFAULT '',
    options_json TEXT DEFAULT '[]',
    accepted_answers_json TEXT NOT NULL,
    explanation TEXT NOT NULL,
    grammar_point TEXT DEFAULT '',
    tip TEXT DEFAULT '',
    difficulty INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    source_tag TEXT DEFAULT '',
    i18n_json TEXT DEFAULT '{}',
    audio_meta_json TEXT DEFAULT '{}',
    is_active INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
    FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS learners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_active_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS practice_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id INTEGER NOT NULL,
    topic_id INTEGER NOT NULL,
    module_id INTEGER,
    mode TEXT NOT NULL DEFAULT 'module',
    status TEXT NOT NULL DEFAULT 'completed',
    total_questions INTEGER NOT NULL,
    correct_count INTEGER NOT NULL,
    score_percent INTEGER NOT NULL,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
    FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
    FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS practice_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    learner_id INTEGER NOT NULL,
    question_id TEXT NOT NULL,
    user_answer TEXT NOT NULL DEFAULT '',
    is_correct INTEGER NOT NULL,
    answered_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (session_id) REFERENCES practice_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS site_visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visited_at TEXT NOT NULL DEFAULT (datetime('now')),
    page_path TEXT NOT NULL DEFAULT '/',
    visitor_id TEXT NOT NULL DEFAULT '',
    learner_name TEXT DEFAULT '',
    user_agent TEXT DEFAULT ''
  );

  CREATE INDEX IF NOT EXISTS idx_questions_topic ON questions(topic_id, is_active);
  CREATE INDEX IF NOT EXISTS idx_questions_module ON questions(module_id, is_active);
  CREATE INDEX IF NOT EXISTS idx_sessions_learner ON practice_sessions(learner_id, completed_at DESC);
  CREATE INDEX IF NOT EXISTS idx_answers_learner_q ON practice_answers(learner_id, question_id, answered_at DESC);
  CREATE INDEX IF NOT EXISTS idx_answers_question ON practice_answers(question_id, is_correct);
  CREATE INDEX IF NOT EXISTS idx_visits_time ON site_visits(visited_at DESC);
`);

// Safe migration for existing databases created before i18n_json / status were added
for (const table of ['topics', 'modules', 'questions']) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === 'i18n_json')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN i18n_json TEXT DEFAULT '{}'`);
  }
}

{
  const tCols = db.prepare(`PRAGMA table_info(topics)`).all();
  if (!tCols.some((c) => c.name === 'category')) {
    db.exec(`ALTER TABLE topics ADD COLUMN category TEXT NOT NULL DEFAULT 'grammar'`);
  }
  const psCols = db.prepare(`PRAGMA table_info(practice_sessions)`).all();
  if (!psCols.some((c) => c.name === 'status')) {
    db.exec(`ALTER TABLE practice_sessions ADD COLUMN status TEXT NOT NULL DEFAULT 'completed'`);
  }
  const qCols = db.prepare(`PRAGMA table_info(questions)`).all();
  if (!qCols.some((c) => c.name === 'audio_meta_json')) {
    db.exec(`ALTER TABLE questions ADD COLUMN audio_meta_json TEXT DEFAULT '{}'`);
  }
}

db.exec(`CREATE INDEX IF NOT EXISTS idx_answers_session_q ON practice_answers(session_id, question_id);`);

export function getDbPath() {
  return dbPath;
}

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');

export const DB_PATH = process.env.SQLITE_DB_PATH
  ? path.resolve(process.env.SQLITE_DB_PATH)
  : path.join(DEFAULT_DATA_DIR, 'itqan_libya.sqlite');

const DB_DIR = path.dirname(DB_PATH);
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
`);

export function closeDatabase() {
  db.close();
}

db.exec(`
  CREATE TABLE IF NOT EXISTS student_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS lesson_progress (
    lesson_id TEXT PRIMARY KEY,
    current_step INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS grammar_mastery (
    grammar_id TEXT PRIMARY KEY,
    best_score INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0,
    mastered INTEGER NOT NULL DEFAULT 0,
    skipped INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id TEXT NOT NULL,
    quiz_title TEXT NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    weak_topics_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS mistakes (
    question_id TEXT PRIMARY KEY,
    topic TEXT NOT NULL,
    wrong_count INTEGER NOT NULL DEFAULT 1,
    last_wrong_answer TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tutor_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    context_key TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

export function getProgressSnapshot() {
  const lessonRows = db
    .prepare('SELECT lesson_id, current_step, completed, updated_at FROM lesson_progress')
    .all() as { lesson_id: string; current_step: number; completed: number; updated_at: string }[];

  const completedLessons: Record<string, { currentStep: number; completed: boolean; updatedAt: string }> = {};
  for (const row of lessonRows) {
    completedLessons[row.lesson_id] = {
      currentStep: row.current_step,
      completed: Boolean(row.completed),
      updatedAt: row.updated_at,
    };
  }

  const grammarRows = db
    .prepare('SELECT grammar_id, best_score, total, mastered, skipped, updated_at FROM grammar_mastery')
    .all() as {
    grammar_id: string;
    best_score: number;
    total: number;
    mastered: number;
    skipped: number;
    updated_at: string;
  }[];

  const grammarMastery: Record<
    string,
    { bestScore: number; total: number; mastered: boolean; skipped: boolean; updatedAt: string }
  > = {};
  for (const row of grammarRows) {
    grammarMastery[row.grammar_id] = {
      bestScore: row.best_score,
      total: row.total,
      mastered: Boolean(row.mastered),
      skipped: Boolean(row.skipped),
      updatedAt: row.updated_at,
    };
  }

  const attemptRows = db
    .prepare(
      'SELECT id, quiz_id, quiz_title, score, total, weak_topics_json, created_at FROM quiz_attempts ORDER BY id DESC LIMIT 30'
    )
    .all() as {
    id: number;
    quiz_id: string;
    quiz_title: string;
    score: number;
    total: number;
    weak_topics_json: string;
    created_at: string;
  }[];

  const quizAttempts = attemptRows.map((r) => ({
    id: r.id,
    quizId: r.quiz_id,
    quizTitle: r.quiz_title,
    score: r.score,
    total: r.total,
    weakTopics: (() => {
      try {
        return JSON.parse(r.weak_topics_json) as string[];
      } catch {
        return [];
      }
    })(),
    createdAt: r.created_at,
  }));

  const mistakeRows = db
    .prepare(
      'SELECT question_id, topic, wrong_count, last_wrong_answer, resolved, updated_at FROM mistakes ORDER BY updated_at DESC'
    )
    .all() as {
    question_id: string;
    topic: string;
    wrong_count: number;
    last_wrong_answer: string;
    resolved: number;
    updated_at: string;
  }[];

  const mistakes = mistakeRows.map((r) => ({
    questionId: r.question_id,
    topic: r.topic,
    wrongCount: r.wrong_count,
    lastWrongAnswer: r.last_wrong_answer,
    resolved: Boolean(r.resolved),
    updatedAt: r.updated_at,
  }));

  const lastVisited = db
    .prepare('SELECT value FROM student_state WHERE key = ?')
    .get('last_visited_lesson_id') as { value: string } | undefined;

  return {
    completedLessons,
    grammarMastery,
    quizAttempts,
    mistakes,
    lastVisitedLessonId: lastVisited?.value ?? null,
  };
}

export function saveLessonProgress(lessonId: string, currentStep: number, completed: boolean) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO lesson_progress (lesson_id, current_step, completed, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(lesson_id) DO UPDATE SET
       current_step = excluded.current_step,
       completed = MAX(lesson_progress.completed, excluded.completed),
       updated_at = excluded.updated_at`
  ).run(lessonId, currentStep, completed ? 1 : 0, now);

  db.prepare(
    `INSERT INTO student_state (key, value, updated_at)
     VALUES ('last_visited_lesson_id', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(lessonId, now);
}

export function saveGrammarMastery(
  grammarId: string,
  score: number,
  total: number,
  mastered: boolean,
  skipped: boolean
) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO grammar_mastery (grammar_id, best_score, total, mastered, skipped, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(grammar_id) DO UPDATE SET
       best_score = MAX(grammar_mastery.best_score, excluded.best_score),
       total = excluded.total,
       mastered = MAX(grammar_mastery.mastered, excluded.mastered),
       skipped = MAX(grammar_mastery.skipped, excluded.skipped),
       updated_at = excluded.updated_at`
  ).run(grammarId, score, total, mastered ? 1 : 0, skipped ? 1 : 0, now);
}

export function recordMistake(questionId: string, topic: string, wrongAnswer: string) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO mistakes (question_id, topic, wrong_count, last_wrong_answer, resolved, updated_at)
     VALUES (?, ?, 1, ?, 0, ?)
     ON CONFLICT(question_id) DO UPDATE SET
       wrong_count = mistakes.wrong_count + 1,
       last_wrong_answer = excluded.last_wrong_answer,
       resolved = 0,
       updated_at = excluded.updated_at`
  ).run(questionId, topic, wrongAnswer.slice(0, 300), now);
}

export function resolveMistake(questionId: string) {
  const now = new Date().toISOString();
  db.prepare('UPDATE mistakes SET resolved = 1, updated_at = ? WHERE question_id = ?').run(
    now,
    questionId
  );
}

export function saveQuizAttempt(
  quizId: string,
  quizTitle: string,
  score: number,
  total: number,
  weakTopics: string[],
  wrongItems: { questionId: string; topic: string; userAnswer: string }[],
  correctIds: string[]
) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO quiz_attempts (quiz_id, quiz_title, score, total, weak_topics_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(quizId, quizTitle, score, total, JSON.stringify(weakTopics), now);

  for (const wrong of wrongItems) {
    recordMistake(wrong.questionId, wrong.topic, wrong.userAnswer || '(إجابة فارغة)');
  }
  for (const cid of correctIds) {
    resolveMistake(cid);
  }
}

export function getTutorMessages(contextKey: string) {
  return db
    .prepare(
      'SELECT id, context_key, role, content, created_at FROM tutor_messages WHERE context_key = ? ORDER BY id ASC LIMIT 60'
    )
    .all(contextKey) as {
    id: number;
    context_key: string;
    role: string;
    content: string;
    created_at: string;
  }[];
}

export function appendTutorMessage(contextKey: string, role: 'user' | 'assistant', content: string) {
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO tutor_messages (context_key, role, content, created_at) VALUES (?, ?, ?, ?)'
  ).run(contextKey, role, content, now);
}

export function clearTutorMessages(contextKey: string) {
  db.prepare('DELETE FROM tutor_messages WHERE context_key = ?').run(contextKey);
}

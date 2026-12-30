import { ProgressSnapshot } from '../data/types';

export const LOCAL_PROGRESS_KEY = 'sanah_progress_v1';

export const EMPTY_PROGRESS: ProgressSnapshot = {
  completedLessons: {},
  grammarMastery: {},
  quizAttempts: [],
  mistakes: [],
  lastVisitedLessonId: null,
};

export function loadLocalProgress(): ProgressSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_PROGRESS_KEY);
    if (!raw) return { ...EMPTY_PROGRESS };
    const parsed = JSON.parse(raw);
    return {
      completedLessons: parsed?.completedLessons ?? {},
      grammarMastery: parsed?.grammarMastery ?? {},
      quizAttempts: Array.isArray(parsed?.quizAttempts) ? parsed.quizAttempts : [],
      mistakes: Array.isArray(parsed?.mistakes) ? parsed.mistakes : [],
      lastVisitedLessonId: typeof parsed?.lastVisitedLessonId === 'string' ? parsed.lastVisitedLessonId : null,
    };
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

export function saveLocalProgress(snapshot: ProgressSnapshot): void {
  try {
    localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage errors
  }
}

export function applyLessonProgress(
  prev: ProgressSnapshot,
  lessonId: string,
  currentStep: number,
  completed: boolean,
  now = new Date().toISOString()
): ProgressSnapshot {
  const existing = prev.completedLessons[lessonId];
  return {
    ...prev,
    lastVisitedLessonId: lessonId,
    completedLessons: {
      ...prev.completedLessons,
      [lessonId]: {
        currentStep: Math.max(existing?.currentStep ?? 0, currentStep),
        completed: Boolean(existing?.completed || completed),
        updatedAt: now,
      },
    },
  };
}

export function applyGrammarMastery(
  prev: ProgressSnapshot,
  grammarId: string,
  score: number,
  total: number,
  mastered: boolean,
  skipped: boolean,
  now = new Date().toISOString()
): ProgressSnapshot {
  const existing = prev.grammarMastery[grammarId];
  return {
    ...prev,
    grammarMastery: {
      ...prev.grammarMastery,
      [grammarId]: {
        bestScore: Math.max(existing?.bestScore ?? 0, score),
        total: total || existing?.total || 0,
        mastered: Boolean(existing?.mastered || mastered),
        skipped: Boolean(skipped && !mastered),
        updatedAt: now,
      },
    },
  };
}

export function applyMistakeUpdate(
  prev: ProgressSnapshot,
  questionId: string,
  topic: string,
  wrongAnswer: string,
  resolved: boolean,
  now = new Date().toISOString()
): ProgressSnapshot {
  const idx = prev.mistakes.findIndex((m) => m.questionId === questionId);
  const nextMistakes = [...prev.mistakes];
  if (idx >= 0) {
    const existing = nextMistakes[idx];
    nextMistakes[idx] = {
      ...existing,
      topic: topic || existing.topic,
      wrongCount: resolved ? existing.wrongCount : existing.wrongCount + 1,
      lastWrongAnswer: resolved ? existing.lastWrongAnswer : wrongAnswer,
      resolved,
      updatedAt: now,
    };
  } else if (!resolved) {
    nextMistakes.unshift({
      questionId,
      topic,
      wrongCount: 1,
      lastWrongAnswer: wrongAnswer,
      resolved: false,
      updatedAt: now,
    });
  }
  return { ...prev, mistakes: nextMistakes };
}

export function applyQuizAttempt(
  prev: ProgressSnapshot,
  payload: {
    quizId: string;
    quizTitle: string;
    score: number;
    total: number;
    weakTopics: string[];
    wrongItems: { questionId: string; topic: string; userAnswer: string }[];
    correctIds: string[];
  },
  now = new Date().toISOString()
): ProgressSnapshot {
  let next: ProgressSnapshot = {
    ...prev,
    quizAttempts: [
      {
        id: Date.now(),
        quizId: payload.quizId,
        quizTitle: payload.quizTitle,
        score: payload.score,
        total: payload.total,
        weakTopics: payload.weakTopics,
        createdAt: now,
      },
      ...prev.quizAttempts,
    ].slice(0, 50),
  };

  for (const w of payload.wrongItems) {
    next = applyMistakeUpdate(next, w.questionId, w.topic, w.userAnswer, false, now);
  }
  for (const id of payload.correctIds) {
    if (next.mistakes.some((m) => m.questionId === id && !m.resolved)) {
      next = applyMistakeUpdate(next, id, '', '', true, now);
    }
  }
  return next;
}

import type { ProgressSnapshot } from '../data/types';

export interface LocalTutorMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const LOCAL_PROGRESS_KEY = 'sanah_progress_v1';
export const LOCAL_TUTOR_PREFIX = 'sanah_tutor_v1:';

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors (private browsing, sandboxed iframe)
  }
  return null;
}

export function createEmptyProgress(): ProgressSnapshot {
  return {
    completedLessons: {},
    grammarMastery: {},
    quizAttempts: [],
    mistakes: [],
    lastVisitedLessonId: null,
  };
}

export function loadLocalProgress(storage: StorageLike | null = getBrowserStorage()): ProgressSnapshot {
  if (!storage) return createEmptyProgress();
  try {
    const raw = storage.getItem(LOCAL_PROGRESS_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw) as Partial<ProgressSnapshot>;
    return {
      completedLessons: parsed.completedLessons && typeof parsed.completedLessons === 'object' ? parsed.completedLessons : {},
      grammarMastery: parsed.grammarMastery && typeof parsed.grammarMastery === 'object' ? parsed.grammarMastery : {},
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      lastVisitedLessonId: typeof parsed.lastVisitedLessonId === 'string' ? parsed.lastVisitedLessonId : null,
    };
  } catch {
    return createEmptyProgress();
  }
}

export function saveLocalProgress(
  snapshot: ProgressSnapshot,
  storage: StorageLike | null = getBrowserStorage()
): ProgressSnapshot {
  if (storage) {
    try {
      storage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota errors
    }
  }
  return snapshot;
}

export function applyLessonProgress(
  prev: ProgressSnapshot,
  lessonId: string,
  currentStep: number,
  completed: boolean,
  nowIso: string = new Date().toISOString()
): ProgressSnapshot {
  const existing = prev.completedLessons[lessonId];
  const isCompleted = Boolean(existing?.completed || completed);
  return {
    ...prev,
    lastVisitedLessonId: lessonId,
    completedLessons: {
      ...prev.completedLessons,
      [lessonId]: {
        completed: isCompleted,
        currentStep: Math.max(0, Math.floor(currentStep)),
        updatedAt: nowIso,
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
  nowIso: string = new Date().toISOString()
): ProgressSnapshot {
  const existing = prev.grammarMastery[grammarId];
  return {
    ...prev,
    grammarMastery: {
      ...prev.grammarMastery,
      [grammarId]: {
        mastered: Boolean(existing?.mastered || mastered),
        skipped: Boolean(skipped && !existing?.mastered && !mastered),
        bestScore: Math.max(existing?.bestScore ?? 0, Math.max(0, Math.floor(score))),
        total: Math.max(0, Math.floor(total)),
        updatedAt: nowIso,
      },
    },
  };
}

export function applyRecordMistake(
  prev: ProgressSnapshot,
  questionId: string,
  topic: string,
  wrongAnswer: string,
  resolved: boolean,
  nowIso: string = new Date().toISOString()
): ProgressSnapshot {
  const idx = prev.mistakes.findIndex((m) => m.questionId === questionId);
  if (resolved) {
    if (idx === -1) return prev;
    const nextMistakes = prev.mistakes.map((m, i) =>
      i === idx ? { ...m, resolved: true, updatedAt: nowIso } : m
    );
    return { ...prev, mistakes: nextMistakes };
  }

  if (idx === -1) {
    return {
      ...prev,
      mistakes: [
        {
          questionId,
          topic: topic.trim() || 'عام',
          wrongCount: 1,
          lastWrongAnswer: wrongAnswer,
          resolved: false,
          updatedAt: nowIso,
        },
        ...prev.mistakes,
      ],
    };
  }

  const nextMistakes = prev.mistakes.map((m, i) =>
    i === idx
      ? {
          ...m,
          topic: topic.trim() || m.topic,
          wrongCount: m.wrongCount + 1,
          lastWrongAnswer: wrongAnswer,
          resolved: false,
          updatedAt: nowIso,
        }
      : m
  );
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
  nowIso: string = new Date().toISOString()
): ProgressSnapshot {
  let next = prev;
  for (const item of payload.wrongItems) {
    next = applyRecordMistake(next, item.questionId, item.topic, item.userAnswer, false, nowIso);
  }
  for (const qId of payload.correctIds) {
    next = applyRecordMistake(next, qId, '', '', true, nowIso);
  }
  const attemptId = Date.now();
  return {
    ...next,
    quizAttempts: [
      {
        id: attemptId,
        quizId: payload.quizId,
        quizTitle: payload.quizTitle,
        score: Math.max(0, Math.floor(payload.score)),
        total: Math.max(0, Math.floor(payload.total)),
        weakTopics: payload.weakTopics,
        createdAt: nowIso,
      },
      ...next.quizAttempts,
    ].slice(0, 50),
  };
}

export function loadLocalTutorMessages(
  contextKey: string,
  storage: StorageLike | null = getBrowserStorage()
): LocalTutorMessage[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(`${LOCAL_TUTOR_PREFIX}${contextKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is LocalTutorMessage =>
        Boolean(m) && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
    );
  } catch {
    return [];
  }
}

export function saveLocalTutorMessages(
  contextKey: string,
  messages: LocalTutorMessage[],
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(`${LOCAL_TUTOR_PREFIX}${contextKey}`, JSON.stringify(messages.slice(-40)));
  } catch {
    // Ignore quota errors
  }
}

export function clearLocalTutorMessages(
  contextKey: string,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(`${LOCAL_TUTOR_PREFIX}${contextKey}`);
  } catch {
    // Ignore storage errors
  }
}

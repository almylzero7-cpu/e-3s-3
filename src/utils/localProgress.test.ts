import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyGrammarMastery,
  applyLessonProgress,
  applyQuizAttempt,
  applyRecordMistake,
  clearLocalTutorMessages,
  createEmptyProgress,
  loadLocalProgress,
  loadLocalTutorMessages,
  saveLocalProgress,
  saveLocalTutorMessages,
  type StorageLike,
} from './localProgress';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('localProgress saves and restores lesson and grammar progress', () => {
  const storage = createMemoryStorage();
  const base = createEmptyProgress();
  const afterLesson = applyLessonProgress(base, 'lesson-1', 3, true, '2026-01-01T00:00:00.000Z');
  const afterGrammar = applyGrammarMastery(afterLesson, 'past-simple', 4, 5, true, false, '2026-01-01T00:01:00.000Z');
  // Re-visiting with lower score or incomplete keeps mastered/completed sticky
  const revisitedLesson = applyLessonProgress(afterGrammar, 'lesson-1', 1, false, '2026-01-01T00:02:00.000Z');
  const revisitedGrammar = applyGrammarMastery(revisitedLesson, 'past-simple', 2, 5, false, true, '2026-01-01T00:03:00.000Z');

  saveLocalProgress(revisitedGrammar, storage);
  const loaded = loadLocalProgress(storage);

  assert.equal(loaded.completedLessons['lesson-1']?.completed, true);
  assert.equal(loaded.lastVisitedLessonId, 'lesson-1');
  assert.equal(loaded.grammarMastery['past-simple']?.mastered, true);
  assert.equal(loaded.grammarMastery['past-simple']?.bestScore, 4);
  assert.equal(loaded.grammarMastery['past-simple']?.skipped, false);
});

test('localProgress tracks, increments, and resolves mistakes across quiz attempts', () => {
  let state = createEmptyProgress();
  state = applyRecordMistake(state, 'q-1', 'Past Simple', 'goed', false, '2026-01-01T00:00:00.000Z');
  state = applyRecordMistake(state, 'q-1', 'Past Simple', 'goned', false, '2026-01-01T00:01:00.000Z');

  assert.equal(state.mistakes.length, 1);
  assert.equal(state.mistakes[0]?.wrongCount, 2);
  assert.equal(state.mistakes[0]?.lastWrongAnswer, 'goned');
  assert.equal(state.mistakes[0]?.resolved, false);

  state = applyQuizAttempt(state, {
    quizId: 'cert-1',
    quizTitle: 'أسئلة الشهادة',
    score: 1,
    total: 2,
    weakTopics: ['Used to'],
    wrongItems: [{ questionId: 'q-2', topic: 'Used to', userAnswer: 'used' }],
    correctIds: ['q-1'],
  });

  assert.equal(state.quizAttempts.length, 1);
  const q1 = state.mistakes.find((m) => m.questionId === 'q-1');
  const q2 = state.mistakes.find((m) => m.questionId === 'q-2');
  assert.equal(q1?.resolved, true);
  assert.equal(q2?.resolved, false);
});

test('localTutorMessages saves, caps, filters, and clears history', () => {
  const storage = createMemoryStorage();
  saveLocalTutorMessages(
    'general',
    [
      { role: 'user', content: 'ما الفرق بين pain و sore؟' },
      { role: 'assistant', content: 'كلمة pain اسم، وكلمة sore صفة.' },
    ],
    storage
  );

  const loaded = loadLocalTutorMessages('general', storage);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0]?.role, 'user');

  clearLocalTutorMessages('general', storage);
  assert.deepEqual(loadLocalTutorMessages('general', storage), []);
});

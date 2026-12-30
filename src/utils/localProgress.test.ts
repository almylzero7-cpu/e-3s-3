import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_PROGRESS,
  applyGrammarMastery,
  applyLessonProgress,
  applyMistakeUpdate,
  applyQuizAttempt,
} from './localProgress';

test('tracks lesson progress monotonically', () => {
  const s1 = applyLessonProgress(EMPTY_PROGRESS, 'lesson-1', 2, false, '2026-01-01T00:00:00Z');
  assert.equal(s1.lastVisitedLessonId, 'lesson-1');
  assert.equal(s1.completedLessons['lesson-1'].currentStep, 2);
  assert.equal(s1.completedLessons['lesson-1'].completed, false);

  const s2 = applyLessonProgress(s1, 'lesson-1', 1, true, '2026-01-01T00:01:00Z');
  assert.equal(s2.completedLessons['lesson-1'].currentStep, 2);
  assert.equal(s2.completedLessons['lesson-1'].completed, true);
});

test('tracks grammar mastery and keeps best score', () => {
  const s1 = applyGrammarMastery(EMPTY_PROGRESS, 'used-to', 3, 4, false, false, '2026-01-01T00:00:00Z');
  const s2 = applyGrammarMastery(s1, 'used-to', 2, 4, true, true, '2026-01-01T00:01:00Z');
  assert.equal(s2.grammarMastery['used-to'].bestScore, 3);
  assert.equal(s2.grammarMastery['used-to'].mastered, true);
  assert.equal(s2.grammarMastery['used-to'].skipped, false);
});

test('records and resolves mistakes across quiz attempts', () => {
  const s1 = applyQuizAttempt(
    EMPTY_PROGRESS,
    {
      quizId: 'quiz-1',
      quizTitle: 'Unit 1 Check',
      score: 1,
      total: 2,
      weakTopics: ['Phrasal Verbs'],
      wrongItems: [{ questionId: 'wb12a-1', topic: 'Phrasal Verbs', userAnswer: 'Turn off it.' }],
      correctIds: [],
    },
    '2026-01-01T00:00:00Z'
  );
  assert.equal(s1.quizAttempts.length, 1);
  assert.equal(s1.mistakes.length, 1);
  assert.equal(s1.mistakes[0].resolved, false);

  const s2 = applyMistakeUpdate(s1, 'wb12a-1', '', '', true, '2026-01-01T00:02:00Z');
  assert.equal(s2.mistakes[0].resolved, true);
});

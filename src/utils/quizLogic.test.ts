import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAnswer,
  isAnswerCorrect,
  isClozeBlankCorrect,
  evaluateQuiz,
  calculateOverallProgress,
  filterVerbs,
} from './quizLogic';
import { ProgressSnapshot, QuestionItem } from '../data/types';
import { CERTIFICATE_EXAM_QUESTIONS } from '../data/certificateExam';

const sampleQuestions: QuestionItem[] = [
  {
    id: 'q1',
    unitId: 'unit-1',
    topic: 'Past Simple',
    type: 'mcq',
    promptEn: 'Tamer ___ a new house.',
    options: ["didn't buy", "didn't bought"],
    answer: "didn't buy",
    explanationAr: 'بعد didn’t يأتي الفعل في المصدر.',
    sourceRef: 'test',
  },
  {
    id: 'q2',
    unitId: 'unit-1',
    topic: 'Phrasal Verbs',
    type: 'reorder',
    promptEn: 'Reorder:',
    words: ['it', 'off', 'Turn'],
    answer: 'Turn it off.',
    explanationAr: 'الضمير قبل حرف الجر.',
    sourceRef: 'test',
  },
  {
    id: 'q3',
    unitId: 'unit-1',
    topic: 'Past Simple & Continuous',
    type: 'written',
    promptEn: 'Complete three verbs:',
    answer: 'was carrying / slipped / broke',
    acceptedAnswers: ['was carrying/slipped/broke'],
    explanationAr: 'بعد as يأتي ماضي مستمر ثم ماضي بسيط.',
    sourceRef: 'test',
  },
];

test('normalizeAnswer handles curly quotes, trailing punctuation, and whitespace', () => {
  assert.equal(normalizeAnswer('  Turn  it off. '), 'turn it off');
  assert.equal(normalizeAnswer('didn’t   buy'), "didn't buy");
  assert.equal(normalizeAnswer('a/b / c'), 'a / b / c');
});

test('isAnswerCorrect matches exact and accepted variations', () => {
  assert.equal(isAnswerCorrect(sampleQuestions[0], 'didn’t buy'), true);
  assert.equal(isAnswerCorrect(sampleQuestions[1], 'turn it off'), true);
  assert.equal(isAnswerCorrect(sampleQuestions[2], 'was carrying/slipped/broke'), true);
  assert.equal(isAnswerCorrect(sampleQuestions[0], "didn't bought"), false);
  assert.equal(isAnswerCorrect(sampleQuestions[0], ''), false);
});

test('isClozeBlankCorrect checks linking phrase blanks accurately', () => {
  const blank = {
    id: 1,
    placeholder: '1',
    answer: 'Let’s start with',
    acceptedAnswers: ["let's start with"],
    explanationAr: 'test',
  };
  assert.equal(isClozeBlankCorrect(blank, "let's start with"), true);
  assert.equal(isClozeBlankCorrect(blank, 'Furthermore'), false);
});

test('evaluateQuiz scores correctly and identifies weak topics', () => {
  const evalResult = evaluateQuiz(sampleQuestions, {
    q1: "didn't buy",
    q2: 'Turn off it.',
    q3: 'was carrying / slipped / broke',
  });
  assert.equal(evalResult.score, 2);
  assert.equal(evalResult.total, 3);
  assert.equal(evalResult.percentage, 67);
  assert.deepEqual(evalResult.weakTopics, ['Phrasal Verbs']);
});

test('calculateOverallProgress computes totals and unresolved mistakes', () => {
  const progress: ProgressSnapshot = {
    completedLessons: {
      'lesson-1': { currentStep: 3, completed: true, updatedAt: '2026-12-29' },
      'lesson-4': { currentStep: 1, completed: false, updatedAt: '2026-12-29' },
    },
    grammarMastery: {
      'past-simple': { bestScore: 5, total: 5, mastered: true, skipped: false, updatedAt: '2026-12-29' },
      'past-continuous': { bestScore: 1, total: 3, mastered: false, skipped: true, updatedAt: '2026-12-29' },
    },
    quizAttempts: [],
    mistakes: [
      { questionId: 'q1', topic: 'Past Simple', wrongCount: 1, lastWrongAnswer: 'x', resolved: false, updatedAt: '2026-12-29' },
      { questionId: 'q2', topic: 'Phrasal Verbs', wrongCount: 2, lastWrongAnswer: 'y', resolved: true, updatedAt: '2026-12-29' },
    ],
    lastVisitedLessonId: 'lesson-4',
  };
  const stats = calculateOverallProgress(progress, 5, 7);
  assert.equal(stats.lessonsCompleted, 1);
  assert.equal(stats.grammarCompleted, 2);
  assert.equal(stats.unresolvedMistakes, 1);
  assert.equal(stats.overallPercent, 25); // 3 / 12
});

test('filterVerbs filters by type and Arabic/English query', () => {
  const verbs = [
    { base: 'break', past: 'broke', pp: 'broken', ar: 'يكسر', type: 'irregular' },
    { base: 'complete', past: 'completed', pp: 'completed', ar: 'يكمل', type: 'regular' },
  ];
  assert.equal(filterVerbs(verbs, '', 'irregular').length, 1);
  assert.equal(filterVerbs(verbs, 'broken', 'all').length, 1);
  assert.equal(filterVerbs(verbs, 'يكمل', 'all')[0].base, 'complete');
  assert.equal(filterVerbs(verbs, 'يكمل', 'irregular').length, 0);
});

test('CERTIFICATE_EXAM_QUESTIONS contains 67 valid unique items (37 T/F + 30 MCQ)', () => {
  assert.equal(CERTIFICATE_EXAM_QUESTIONS.length, 67);
  const ids = new Set(CERTIFICATE_EXAM_QUESTIONS.map((q) => q.id));
  assert.equal(ids.size, 67);
  assert.equal(CERTIFICATE_EXAM_QUESTIONS.filter((q) => q.type === 'tf').length, 37);
  assert.equal(CERTIFICATE_EXAM_QUESTIONS.filter((q) => q.type === 'mcq').length, 30);
  for (const q of CERTIFICATE_EXAM_QUESTIONS) {
    assert.ok(q.options && q.options.includes(q.answer), `Missing valid answer in options for ${q.id}`);
    assert.ok(q.explanationAr.trim().length > 0, `Missing Arabic explanation for ${q.id}`);
  }
});

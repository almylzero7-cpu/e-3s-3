import { ProgressSnapshot, QuestionItem, ReadingBlank } from '../data/types';

export function normalizeAnswer(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\s*\/\s*/g, ' / ')
    .trim()
    .replace(/[.,!?]+$/g, '')
    .trim();
}

export function isAnswerCorrect(question: QuestionItem, userAnswer: string): boolean {
  const normUser = normalizeAnswer(userAnswer);
  if (!normUser) return false;
  const candidates = [question.answer, ...(question.acceptedAnswers ?? [])];
  return candidates.some((c) => normalizeAnswer(c) === normUser);
}

export function isClozeBlankCorrect(blank: ReadingBlank, userAnswer: string): boolean {
  const normUser = normalizeAnswer(userAnswer);
  if (!normUser) return false;
  const candidates = [blank.answer, ...(blank.acceptedAnswers ?? [])];
  return candidates.some((c) => normalizeAnswer(c) === normUser);
}

export interface QuizEvaluation {
  score: number;
  total: number;
  percentage: number;
  weakTopics: string[];
  results: {
    questionId: string;
    topic: string;
    userAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    explanationAr: string;
  }[];
}

export function evaluateQuiz(
  questions: QuestionItem[],
  answers: Record<string, string>
): QuizEvaluation {
  const weakSet = new Set<string>();
  let score = 0;

  const results = questions.map((q) => {
    const userAnswer = answers[q.id] ?? '';
    const isCorrect = isAnswerCorrect(q, userAnswer);
    if (isCorrect) {
      score += 1;
    } else {
      weakSet.add(q.topic);
    }
    return {
      questionId: q.id,
      topic: q.topic,
      userAnswer,
      correctAnswer: q.answer,
      isCorrect,
      explanationAr: q.explanationAr,
    };
  });

  const total = questions.length;
  const percentage = total === 0 ? 0 : Math.round((score / total) * 100);

  return {
    score,
    total,
    percentage,
    weakTopics: Array.from(weakSet),
    results,
  };
}

export function calculateOverallProgress(
  progress: ProgressSnapshot,
  totalLessons: number,
  totalGrammar: number
): {
  lessonsCompleted: number;
  grammarCompleted: number;
  unresolvedMistakes: number;
  overallPercent: number;
  unit1Percent: number;
} {
  const lessonsCompleted = Object.values(progress.completedLessons).filter((l) => l.completed).length;
  const grammarCompleted = Object.values(progress.grammarMastery).filter(
    (g) => g.mastered || g.skipped
  ).length;
  const unresolvedMistakes = progress.mistakes.filter((m) => !m.resolved).length;

  const denominator = totalLessons + totalGrammar;
  const numerator = lessonsCompleted + grammarCompleted;
  const overallPercent = denominator === 0 ? 0 : Math.round((numerator / denominator) * 100);

  return {
    lessonsCompleted,
    grammarCompleted,
    unresolvedMistakes,
    overallPercent,
    unit1Percent: overallPercent,
  };
}

export function filterVerbs<T extends { base: string; past: string; pp: string; ar: string; type: string }>(
  verbs: T[],
  query: string,
  typeFilter: 'all' | 'irregular' | 'regular'
): T[] {
  const q = query.trim().toLowerCase();
  return verbs.filter((v) => {
    if (typeFilter !== 'all' && v.type !== typeFilter) return false;
    if (!q) return true;
    return (
      v.base.toLowerCase().includes(q) ||
      v.past.toLowerCase().includes(q) ||
      v.pp.toLowerCase().includes(q) ||
      v.ar.includes(query.trim())
    );
  });
}

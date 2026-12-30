export type QuestionType = 'mcq' | 'tf' | 'fill' | 'reorder' | 'written';

export interface QuestionItem {
  id: string;
  unitId: string;
  lessonId?: string;
  grammarId?: string;
  readingId?: string;
  topic: string;
  type: QuestionType;
  promptEn: string;
  promptAr?: string;
  options?: string[];
  /** For reorder questions, shuffled words to arrange */
  words?: string[];
  /** Correct answer string (for mcq/tf/fill/reorder/written) */
  answer: string;
  /** Optional alternate accepted answers (e.g., contractions) */
  acceptedAnswers?: string[];
  explanationAr: string;
  stepsAr?: string[];
  sourceRef: string;
  isExtraPractice?: boolean;
}

export interface BilingualExample {
  en: string;
  ar: string;
  noteAr?: string;
  highlight?: string;
}

export interface LessonStep {
  id: string;
  titleAr: string;
  titleEn: string;
  kind: 'intro' | 'concept' | 'vocab_table' | 'examples' | 'note';
  bodyAr: string;
  bullets?: { en: string; ar: string }[];
  tableGroups?: {
    categoryEn: string;
    categoryAr: string;
    items: { en: string; ar: string }[];
  }[];
  examples?: BilingualExample[];
  calloutAr?: string;
  sourceRef?: string;
  checkQuestion?: QuestionItem;
}

export interface Lesson {
  id: string;
  unitId: string;
  number: string;
  titleEn: string;
  titleAr: string;
  bookRef: string;
  summaryAr: string;
  sourceImageIds: string[];
  steps: LessonStep[];
  finalQuizIds: string[];
}

export interface GrammarRule {
  id: string;
  unitId: string;
  order: number;
  titleEn: string;
  titleAr: string;
  bookRef: string;
  summaryAr: string;
  whenToUseAr: string[];
  formulas: {
    labelAr: string;
    labelEn: string;
    formula: string;
    exampleEn: string;
    exampleAr: string;
  }[];
  auxTable?: {
    headers: string[];
    rows: string[][];
    noteAr?: string;
  };
  examples: BilingualExample[];
  extraDrills?: {
    titleAr: string;
    items: { num: number; en: string; ar: string }[];
  }[];
  commonMistakes: {
    wrong: string;
    correct: string;
    reasonAr: string;
  }[];
  sourceImageIds: string[];
  quizQuestionIds: string[];
}

export interface ReadingBlank {
  id: number;
  placeholder: string;
  answer: string;
  acceptedAnswers?: string[];
  explanationAr: string;
}

export interface ReadingParagraph {
  id: string;
  en: string;
  ar: string;
  keyNoteAr?: string;
}

export interface ReadingPassage {
  id: string;
  unitId: string;
  lessonId: string;
  titleEn: string;
  titleAr: string;
  author?: string;
  bookRef: string;
  isInteractiveCloze?: boolean;
  wordBox?: string[];
  clozeTemplate?: string;
  clozeBlanks?: ReadingBlank[];
  paragraphs: ReadingParagraph[];
  keyVocab: { en: string; ar: string; example?: string }[];
  mainIdeasAr: string[];
  comprehensionIds: string[];
  sourceImageIds: string[];
}

export interface VerbEntry {
  base: string;
  past: string;
  pp: string;
  ar: string;
  type: 'regular' | 'irregular';
  noteAr?: string;
}

export interface SourceImage {
  id: string;
  filename: string;
  titleAr: string;
  titleEn: string;
  unitId: string;
  category: 'lesson' | 'grammar' | 'reading' | 'verbs' | 'workbook';
  bookRef: string;
}

export interface UnitMeta {
  id: string;
  number: number;
  titleEn: string;
  titleAr: string;
  descriptionAr: string;
}

export interface ProgressSnapshot {
  completedLessons: Record<string, { currentStep: number; completed: boolean; updatedAt: string }>;
  grammarMastery: Record<string, { bestScore: number; total: number; mastered: boolean; skipped: boolean; updatedAt: string }>;
  quizAttempts: {
    id: number;
    quizId: string;
    quizTitle: string;
    score: number;
    total: number;
    weakTopics: string[];
    createdAt: string;
  }[];
  mistakes: {
    questionId: string;
    topic: string;
    wrongCount: number;
    lastWrongAnswer: string;
    resolved: boolean;
    updatedAt: string;
  }[];
  lastVisitedLessonId: string | null;
}

export type AppSection =
  | 'dashboard'
  | 'lessons'
  | 'grammar'
  | 'reading'
  | 'questions'
  | 'exams'
  | 'verbs'
  | 'tutor'
  | 'sources';

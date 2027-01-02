import { useState } from 'react';
import {
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  BookOpenCheck,
  ClipboardCheck,
  FileImage,
} from 'lucide-react';
import {
  CERTIFICATE_EXAM_ID,
  CERTIFICATE_EXAM_TITLE_AR,
  CERTIFICATE_EXAM_TITLE_EN,
  CERTIFICATE_EXAM_SUBTITLE_AR,
  CERTIFICATE_EXAM_SOURCE_IDS,
  CERTIFICATE_EXAM_QUESTIONS,
} from '../data/certificateExam';
import { SOURCE_IMAGES } from '../data/sources';
import { ProgressSnapshot, SourceImage } from '../data/types';
import { QuestionCard } from './QuestionCard';
import { SpeechRateToggle } from './SpeakButton';
import { evaluateQuiz, QuizEvaluation } from '../utils/quizLogic';

interface ExamsViewProps {
  initialExamId?: string;
  progress: ProgressSnapshot;
  onSaveAttempt: (payload: {
    quizId: string;
    quizTitle: string;
    score: number;
    total: number;
    weakTopics: string[];
    wrongItems: { questionId: string; topic: string; userAnswer: string }[];
    correctIds: string[];
  }) => Promise<void>;
  onOpenSource: (image: SourceImage) => void;
  onOpenTutorWithContext: (
    contextKey: string,
    label: string,
    contextText: string,
    draft?: string
  ) => void;
}

type ExamMode = 'take' | 'solutions';
type SectionFilter = 'all' | 'tf' | 'mcq';

export function ExamsView({
  progress,
  onSaveAttempt,
  onOpenSource,
  onOpenTutorWithContext,
}: ExamsViewProps) {
  const [mode, setMode] = useState<ExamMode>('take');
  const [filter, setFilter] = useState<SectionFilter>('all');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizEvaluation | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const examSources = CERTIFICATE_EXAM_SOURCE_IDS.map((id) =>
    SOURCE_IMAGES.find((s) => s.id === id)
  ).filter((s): s is SourceImage => Boolean(s));

  const tfQuestions = CERTIFICATE_EXAM_QUESTIONS.filter((q) => q.type === 'tf');
  const mcqQuestions = CERTIFICATE_EXAM_QUESTIONS.filter((q) => q.type === 'mcq');

  const visibleQuestions =
    filter === 'tf'
      ? tfQuestions
      : filter === 'mcq'
      ? mcqQuestions
      : CERTIFICATE_EXAM_QUESTIONS;

  const answeredCount = CERTIFICATE_EXAM_QUESTIONS.filter(
    (q) => (answers[q.id] ?? '').trim().length > 0
  ).length;

  const handleSubmit = async () => {
    const evalRes = evaluateQuiz(CERTIFICATE_EXAM_QUESTIONS, answers);
    setResult(evalRes);
    setSubmitting(true);

    const wrongItems = evalRes.results
      .filter((r) => !r.isCorrect)
      .map((r) => ({ questionId: r.questionId, topic: r.topic, userAnswer: r.userAnswer }));
    const correctIds = evalRes.results.filter((r) => r.isCorrect).map((r) => r.questionId);

    try {
      await onSaveAttempt({
        quizId: CERTIFICATE_EXAM_ID,
        quizTitle: CERTIFICATE_EXAM_TITLE_AR,
        score: evalRes.score,
        total: evalRes.total,
        weakTopics: evalRes.weakTopics,
        wrongItems,
        correctIds,
      });
    } finally {
      setSubmitting(false);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    setAnswers({});
    setResult(null);
    setMode('take');
  };

  return (
    <div className="space-y-6 view-enter">
      {/* Header — Shows all exam metadata directly, no "Start Exam" gate */}
      <div className="rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-teal-700 dark:text-teal-400 font-medium">
              <span>الاختبار الأساسي · الوحدة الأولى</span>
              <span aria-hidden="true">·</span>
              <span className="ltr">{CERTIFICATE_EXAM_TITLE_EN}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-neutral-50">
              {CERTIFICATE_EXAM_TITLE_AR}
            </h1>
            <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed max-w-2xl">
              {CERTIFICATE_EXAM_SUBTITLE_AR}
            </p>
          </div>

          {examSources.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400 ml-1">
                <FileImage className="w-3.5 h-3.5" />
                <span>الصفحات الأصلية:</span>
              </span>
              {examSources.map((src, idx) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => onOpenSource(src)}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:border-teal-600 dark:hover:border-teal-400 hover:text-teal-700 dark:hover:text-teal-300 transition-colors cursor-pointer tabular-nums"
                >
                  ص {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Mode switch + section filters + live counter */}
        <div className="pt-4 border-t border-slate-100 dark:border-neutral-800 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-neutral-800/80 w-fit">
              <button
                type="button"
                onClick={() => setMode('take')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'take'
                    ? 'bg-white dark:bg-neutral-900 text-teal-800 dark:text-neutral-100 shadow-xs'
                    : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
                }`}
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>وضع الامتحان (اختبر نفسك)</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('solutions')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'solutions'
                    ? 'bg-white dark:bg-neutral-900 text-teal-800 dark:text-neutral-100 shadow-xs'
                    : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
                }`}
              >
                <BookOpenCheck className="w-4 h-4" />
                <span>الحل والشرح الكامل</span>
              </button>
            </div>

            {mode === 'take' && (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium text-slate-500 dark:text-neutral-400 tabular-nums">
                  أجبت على {answeredCount} من {CERTIFICATE_EXAM_QUESTIONS.length}
                </span>
                {result ? (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-neutral-700 text-xs font-semibold text-slate-800 dark:text-neutral-100 hover:bg-slate-50 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة الامتحان</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {submitting ? 'جاري التصحيح...' : 'تسليم وتصحيح الامتحان'}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `الكل (${CERTIFICATE_EXAM_QUESTIONS.length})` },
                { id: 'tf', label: `أولاً: صح وخطأ (${tfQuestions.length})` },
                { id: 'mcq', label: `ثانياً: اختيار من متعدد (${mcqQuestions.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  filter === tab.id
                    ? 'border-teal-700 bg-teal-50 text-teal-800 dark:border-teal-400 dark:bg-neutral-800/80 dark:text-neutral-100'
                    : 'border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-400 hover:border-slate-300 dark:hover:border-neutral-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Summary Banner (shown after submitting in take mode) */}
      {mode === 'take' && result && (
        <div
          className={`rounded-2xl border p-6 space-y-4 ${
            result.percentage >= 75
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30'
              : 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              {result.percentage >= 75 ? (
                <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-7 h-7 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-neutral-100 tabular-nums">
                  النتيجة النهائية: {result.score} / {result.total} ({result.percentage}%)
                </h2>
                <p className="text-sm text-slate-700 dark:text-neutral-200 mt-1">
                  {result.percentage >= 85
                    ? 'أداء ممتاز جداً! مستواك في الوحدة الأولى جاهز للامتحان.'
                    : result.percentage >= 65
                    ? 'أداء جيد! راجع الأسئلة الخاطئة أدناه لتثبيت الإجابات الصحيحة.'
                    : 'بداية طيبة. انتقل إلى تبويب «الحل والشرح الكامل» أو راجع أخطاءك بالأسفل ثم أعد المحاولة.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMode('solutions')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <BookOpenCheck className="w-4 h-4" />
                <span>عرض الحل الكامل</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة الامتحان</span>
              </button>
            </div>
          </div>

          {result.weakTopics.length > 0 && (
            <div className="pt-3 border-t border-slate-200/70 dark:border-neutral-700 text-sm">
              <span className="font-semibold text-slate-800 dark:text-neutral-100">
                الموضوعات التي تحتاج إلى مراجعة:{' '}
              </span>
              <span className="text-slate-700 dark:text-neutral-300">
                {result.weakTopics.join(' · ')}
              </span>
            </div>
          )}
        </div>
      )}

      {/* All Visible Questions Rendered Immediately */}
      <div className="space-y-4">
        {visibleQuestions.map((q) => {
          const originalNumber = CERTIFICATE_EXAM_QUESTIONS.findIndex((item) => item.id === q.id) + 1;
          const isFirstMcq = filter === 'all' && q.id === 'cert-38';
          const isFirstTf = filter === 'all' && q.id === 'cert-1';
          return (
            <div key={q.id} className="space-y-3">
              {isFirstTf && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100">
                    أولاً: أسئلة الصواب والخطأ (1–37)
                  </h2>
                  <SpeechRateToggle />
                </div>
              )}
              {isFirstMcq && (
                <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100 pt-4">
                  ثانياً: أسئلة الاختيار من متعدد (38–67)
                </h2>
              )}
              <QuestionCard
                question={q}
                indexLabel={`سؤال ${originalNumber}`}
                examMode={mode === 'take'}
                solutionMode={mode === 'solutions'}
                showResult={mode === 'take' && Boolean(result)}
                controlledAnswer={mode === 'solutions' ? q.answer : (answers[q.id] ?? '')}
                onControlledChange={(val) => {
                  if (mode === 'take') {
                    setAnswers((prev) => ({ ...prev, [q.id]: val }));
                  }
                }}
                onAskTutor={(prompt) =>
                  onOpenTutorWithContext(
                    CERTIFICATE_EXAM_ID,
                    CERTIFICATE_EXAM_TITLE_AR,
                    `امتحان ${CERTIFICATE_EXAM_TITLE_AR} (${CERTIFICATE_EXAM_TITLE_EN})`,
                    prompt
                  )
                }
              />
            </div>
          );
        })}
      </div>

      {/* Bottom Submit Action in Take Mode */}
      {mode === 'take' && !result && (
        <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            أجبت على <span className="font-semibold tabular-nums text-slate-800 dark:text-neutral-100">{answeredCount}</span> من {CERTIFICATE_EXAM_QUESTIONS.length} سؤالاً. يمكنك التسليم في أي وقت ليتم التصحيح وحفظ النتيجة.
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="px-6 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            {submitting ? 'جاري الحفظ...' : 'تسليم وتصحيح الامتحان'}
          </button>
        </div>
      )}

      {/* Attempt History */}
      {progress.quizAttempts.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100">
            سجل محاولاتك السابقة
          </h2>
          <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] divide-y divide-slate-100 dark:divide-neutral-800">
            {progress.quizAttempts.map((att) => {
              const pct = att.total > 0 ? Math.round((att.score / att.total) * 100) : 0;
              return (
                <div
                  key={att.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                      {att.quizTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                      {new Date(att.createdAt).toLocaleString('ar-LY')}
                      {att.weakTopics.length > 0 && ` · للمراجعة: ${att.weakTopics.join('، ')}`}
                    </p>
                  </div>
                  <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-neutral-100">
                    {att.score} / {att.total} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

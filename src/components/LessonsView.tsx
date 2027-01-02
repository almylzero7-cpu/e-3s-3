import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  BookOpen,
  FileImage,
  MessageSquare,
} from 'lucide-react';
import { LESSONS } from '../data/lessons';
import { QUESTIONS } from '../data/questions';
import { SOURCE_IMAGES } from '../data/sources';
import { Lesson, ProgressSnapshot, SourceImage } from '../data/types';
import { QuestionCard } from './QuestionCard';
import { SpeakButton, SpeechRateToggle } from './SpeakButton';

interface LessonsViewProps {
  initialLessonId?: string;
  progress: ProgressSnapshot;
  onSaveLessonProgress: (lessonId: string, stepIndex: number, completed: boolean) => Promise<void>;
  onRecordMistake: (questionId: string, topic: string, wrongAnswer: string, resolved: boolean) => Promise<void>;
  onOpenSource: (image: SourceImage) => void;
  onOpenTutorWithContext: (contextKey: string, label: string, contextText: string, draft?: string) => void;
}

export function LessonsView({
  initialLessonId,
  progress,
  onSaveLessonProgress,
  onRecordMistake,
  onOpenSource,
  onOpenTutorWithContext,
}: LessonsViewProps) {
  const [selectedLessonId, setSelectedLessonId] = useState<string>(initialLessonId || '');
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [showFinalQuiz, setShowFinalQuiz] = useState<boolean>(false);

  const activeLesson: Lesson | undefined = LESSONS.find((l) => l.id === selectedLessonId);

  useEffect(() => {
    if (initialLessonId && LESSONS.some((l) => l.id === initialLessonId)) {
      openLesson(initialLessonId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLessonId]);

  const openLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setShowFinalQuiz(false);
    const saved = progress.completedLessons[lessonId];
    const lesson = LESSONS.find((l) => l.id === lessonId);
    if (saved && lesson && saved.currentStep < lesson.steps.length) {
      setStepIndex(saved.currentStep);
    } else {
      setStepIndex(0);
    }
    onSaveLessonProgress(lessonId, saved?.currentStep ?? 0, Boolean(saved?.completed));
  };

  if (!activeLesson) {
    return (
      <div className="space-y-6 view-enter">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-50">الدروس التفاعلية</h1>
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            الوحدة الأولى: الصحة والحياة اليومية — اختر درساً لتبدأ التعلم المتدرج خطوة بخطوة.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LESSONS.map((lesson) => {
            const state = progress.completedLessons[lesson.id];
            const isDone = Boolean(state?.completed);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => openLesson(lesson.id)}
                className="text-right rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-5 hover:border-teal-600/60 dark:hover:border-teal-500/60 transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400">
                    <span>
                      الدرس {lesson.number} · <span className="ltr">{lesson.bookRef}</span>
                    </span>
                    {isDone && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>مكتمل</span>
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100">
                    {lesson.titleAr}
                  </h2>
                  <p className="ltr text-right text-sm font-medium text-teal-700 dark:text-teal-400">
                    Lesson {lesson.number}: {lesson.titleEn}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
                    {lesson.summaryAr}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-neutral-400 pt-2 border-t border-slate-100 dark:border-neutral-800">
                  <span className="tabular-nums">
                    {lesson.steps.length} خطوات تعليمية · اختبار قصير
                  </span>
                  <span className="font-semibold text-teal-700 dark:text-teal-400">
                    {state && !isDone ? 'استكمال الدرس' : isDone ? 'مراجعة الدرس' : 'ابدأ الآن'} ←
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const currentStep = activeLesson.steps[stepIndex];
  const isLastStep = stepIndex === activeLesson.steps.length - 1;
  const linkedSources = activeLesson.sourceImageIds
    .map((id) => SOURCE_IMAGES.find((s) => s.id === id))
    .filter((s): s is SourceImage => Boolean(s));
  const finalQuestions = activeLesson.finalQuizIds
    .map((id) => QUESTIONS.find((q) => q.id === id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  const handleNext = () => {
    if (!isLastStep) {
      const next = stepIndex + 1;
      setStepIndex(next);
      onSaveLessonProgress(activeLesson.id, next, false);
    } else {
      setShowFinalQuiz(true);
      onSaveLessonProgress(activeLesson.id, stepIndex, true);
    }
  };

  const handlePrev = () => {
    if (showFinalQuiz) {
      setShowFinalQuiz(false);
    } else if (stepIndex > 0) {
      setStepIndex(stepIndex - 1);
    }
  };

  const lessonCtxText = `الدرس ${activeLesson.number}: ${activeLesson.titleEn} (${activeLesson.titleAr}) - ${activeLesson.bookRef}. الخطوة الحالية: ${currentStep.titleAr}.`;

  return (
    <div className="space-y-6 view-enter">
      {/* Breadcrumb & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setSelectedLessonId('')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
          <span>العودة إلى قائمة الدروس</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <SpeechRateToggle />
          {linkedSources[0] && (
            <button
              type="button"
              onClick={() => onOpenSource(linkedSources[0])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
            >
              <FileImage className="w-3.5 h-3.5" />
              <span>عرض المصدر الأصلي</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onOpenTutorWithContext(
                activeLesson.id,
                `الدرس ${activeLesson.number}: ${activeLesson.titleAr}`,
                lessonCtxText
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>اسأل المدرس عن هذا الدرس</span>
          </button>
        </div>
      </div>

      {/* Lesson header + progress stepper */}
      <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mb-1">
              الوحدة الأولى · الدرس {activeLesson.number} · <span className="ltr">{activeLesson.bookRef}</span>
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-neutral-50">
              {activeLesson.titleAr}{' '}
              <span className="ltr text-base font-medium text-teal-700 dark:text-teal-400 mr-1">
                ({activeLesson.titleEn})
              </span>
            </h1>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-neutral-400 tabular-nums">
            {showFinalQuiz
              ? 'الاختبار النهائي للدرس'
              : `الخطوة ${stepIndex + 1} من ${activeLesson.steps.length}`}
          </span>
        </div>

        {/* Step selector bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {activeLesson.steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setShowFinalQuiz(false);
                setStepIndex(idx);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !showFinalQuiz && idx === stepIndex
                  ? 'bg-teal-700 text-white dark:bg-teal-600'
                  : idx < stepIndex || showFinalQuiz
                  ? 'bg-teal-50 text-teal-800 dark:bg-neutral-800/90 dark:text-neutral-100'
                  : 'bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-400'
              }`}
            >
              {idx + 1}. {s.titleAr}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowFinalQuiz(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showFinalQuiz
                ? 'bg-teal-700 text-white dark:bg-teal-600'
                : 'bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-400'
            }`}
          >
            اختبار الدرس
          </button>
        </div>
      </div>

      {/* Body */}
      {!showFinalQuiz ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-6 space-y-5">
            <div className="space-y-1">
              <p className="ltr text-right text-xs font-medium text-teal-700 dark:text-teal-400">
                {currentStep.titleEn}
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-neutral-100">
                {currentStep.titleAr}
              </h2>
            </div>

            <p className="text-sm sm:text-base text-slate-700 dark:text-neutral-200 leading-relaxed">
              {currentStep.bodyAr}
            </p>

            {/* Vocab groups table */}
            {currentStep.tableGroups && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentStep.tableGroups.map((group) => (
                  <div
                    key={group.categoryEn}
                    className="rounded-xl border border-slate-200 dark:border-neutral-800 overflow-hidden"
                  >
                    <div className="bg-slate-50 dark:bg-neutral-900/70 px-4 py-2.5 border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                        {group.categoryAr}
                      </span>
                      <span className="ltr text-xs font-medium text-teal-700 dark:text-teal-400">
                        {group.categoryEn}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-neutral-800">
                      {group.items.map((item) => (
                        <div key={item.en} className="px-4 py-2 flex items-center justify-between gap-2 text-sm">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <SpeakButton
                              id={`lesson-vocab-${activeLesson.id}-${item.en}`}
                              text={item.en}
                              label={`نطق ${item.en}`}
                              size="sm"
                            />
                            <span className="ltr font-semibold text-slate-900 dark:text-neutral-100">
                              {item.en}
                            </span>
                          </div>
                          <span className="text-slate-600 dark:text-neutral-300 shrink-0">{item.ar}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Bullets */}
            {currentStep.bullets && (
              <div className="space-y-2.5">
                {currentStep.bullets.map((b, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-900/40 p-4 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="ltr text-left text-sm font-semibold text-slate-900 dark:text-neutral-100">
                        {b.en}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">{b.ar}</p>
                    </div>
                    <SpeakButton
                      id={`lesson-bullet-${currentStep.id}-${i}`}
                      text={b.en}
                      label="استماع باللهجة البريطانية"
                      size="sm"
                      variant="subtle"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Examples */}
            {currentStep.examples && (
              <div className="divide-y divide-slate-100 dark:divide-neutral-800 rounded-xl border border-slate-200 dark:border-neutral-800 overflow-hidden">
                {currentStep.examples.map((ex, i) => (
                  <div key={i} className="p-4 flex items-start justify-between gap-3 bg-white dark:bg-[#212121]">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="ltr text-left text-sm sm:text-base font-medium text-slate-900 dark:text-neutral-100">
                        {ex.en}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-neutral-300">{ex.ar}</p>
                    </div>
                    <SpeakButton
                      id={`lesson-ex-${currentStep.id}-${i}`}
                      text={ex.en}
                      label="استماع للمثال باللهجة البريطانية"
                      size="sm"
                      variant="subtle"
                    />
                  </div>
                ))}
              </div>
            )}

            {currentStep.calloutAr && (
              <div className="rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/60 dark:bg-teal-950/25 p-4 flex items-start gap-2.5 text-sm text-teal-950 dark:text-teal-200">
                <BookOpen className="w-4 h-4 shrink-0 mt-0.5 text-teal-700 dark:text-teal-400" />
                <p className="leading-relaxed">{currentStep.calloutAr}</p>
              </div>
            )}
          </div>

          {/* Inline comprehension question */}
          {currentStep.checkQuestion && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-neutral-200">
                سؤال سريع للتأكد من الفهم:
              </h3>
              <QuestionCard
                key={currentStep.checkQuestion.id}
                question={currentStep.checkQuestion}
                onAnswered={(correct, ans) =>
                  onRecordMistake(
                    currentStep.checkQuestion!.id,
                    currentStep.checkQuestion!.topic,
                    ans,
                    correct
                  )
                }
                onAskTutor={(prompt) =>
                  onOpenTutorWithContext(
                    activeLesson.id,
                    `الدرس ${activeLesson.number}: ${activeLesson.titleAr}`,
                    lessonCtxText,
                    prompt
                  )
                }
              />
            </div>
          )}

          {/* Source pages strip */}
          {linkedSources.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
              <span>صفحات المنهج المرتبطة:</span>
              {linkedSources.map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => onOpenSource(src)}
                  className="text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  {src.bookRef}
                </button>
              ))}
            </div>
          )}

          {/* Prev / Next Navigation */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={handlePrev}
              disabled={stepIndex === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-neutral-700 text-sm font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابق</span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>{isLastStep ? 'إنهاء الدرس والانتقال للاختبار' : 'الفقرة التالية'}</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 text-sm font-semibold">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>تم حفظ إكمال الدرس! جرّب حل الأسئلة التالية لتثبيت المعلومات:</span>
            </div>
          </div>

          {finalQuestions.map((fq, idx) => (
            <QuestionCard
              key={fq.id}
              question={fq}
              indexLabel={`سؤال ${idx + 1}`}
              onAnswered={(correct, ans) => onRecordMistake(fq.id, fq.topic, ans, correct)}
              onAskTutor={(prompt) =>
                onOpenTutorWithContext(
                  activeLesson.id,
                  `الدرس ${activeLesson.number}: ${activeLesson.titleAr}`,
                  lessonCtxText,
                  prompt
                )
              }
            />
          ))}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-neutral-700 text-sm font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              <span>العودة للشرح</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedLessonId('')}
              className="px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              العودة لقائمة الدروس
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

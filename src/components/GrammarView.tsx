import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  ChevronLeft,
  FileImage,
  MessageSquare,
} from 'lucide-react';
import { GRAMMAR_RULES } from '../data/grammar';
import { QUESTIONS } from '../data/questions';
import { SOURCE_IMAGES } from '../data/sources';
import { GrammarRule, ProgressSnapshot, SourceImage } from '../data/types';
import { QuestionCard } from './QuestionCard';
import { SpeakButton, SpeechRateToggle } from './SpeakButton';
import { evaluateQuiz } from '../utils/quizLogic';

interface GrammarViewProps {
  initialGrammarId?: string;
  progress: ProgressSnapshot;
  onSaveGrammarMastery: (
    grammarId: string,
    score: number,
    total: number,
    mastered: boolean,
    skipped: boolean
  ) => Promise<void>;
  onRecordMistake: (questionId: string, topic: string, wrongAnswer: string, resolved: boolean) => Promise<void>;
  onOpenSource: (image: SourceImage) => void;
  onOpenTutorWithContext: (contextKey: string, label: string, contextText: string, draft?: string) => void;
}

export function GrammarView({
  initialGrammarId,
  progress,
  onSaveGrammarMastery,
  onRecordMistake,
  onOpenSource,
  onOpenTutorWithContext,
}: GrammarViewProps) {
  const [selectedId, setSelectedId] = useState<string>(initialGrammarId || '');
  const [activeDrillTab, setActiveDrillTab] = useState<number>(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  useEffect(() => {
    if (initialGrammarId && GRAMMAR_RULES.some((g) => g.id === initialGrammarId)) {
      setSelectedId(initialGrammarId);
      setActiveDrillTab(0);
      setQuizAnswers({});
      setQuizSubmitted(false);
    }
  }, [initialGrammarId]);

  const activeRule: GrammarRule | undefined = GRAMMAR_RULES.find((g) => g.id === selectedId);

  const selectRule = (id: string) => {
    setSelectedId(id);
    setActiveDrillTab(0);
    setQuizAnswers({});
    setQuizSubmitted(false);
  };

  if (!activeRule) {
    return (
      <div className="space-y-6 view-enter">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-50">قواعد اللغة الإنجليزية</h1>
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            لكل قاعدة صفحة مستقلة تشمل الشرح العربي، القوانين، الأمثلة المترجمة، الأخطاء الشائعة، واختباراً قصيراً لتأكيد الفهم.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {GRAMMAR_RULES.map((rule) => {
            const state = progress.grammarMastery[rule.id];
            return (
              <button
                key={rule.id}
                type="button"
                onClick={() => selectRule(rule.id)}
                className="text-right rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-5 hover:border-teal-600/60 dark:hover:border-teal-500/60 transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400">
                    <span>
                      قاعدة {rule.order} · <span className="ltr">{rule.bookRef}</span>
                    </span>
                    {state?.mastered ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>متقن</span>
                      </span>
                    ) : state?.skipped ? (
                      <span className="text-amber-700 dark:text-amber-400 font-medium">تم التجاوز</span>
                    ) : null}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100">{rule.titleAr}</h2>
                  <p className="ltr text-right text-sm font-medium text-sky-700 dark:text-sky-400">
                    {rule.titleEn}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed line-clamp-2">
                    {rule.summaryAr}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-neutral-400 pt-2 border-t border-slate-100 dark:border-neutral-800">
                  <span className="tabular-nums">{rule.quizQuestionIds.length} أسئلة اختبار قصير</span>
                  <span className="font-semibold text-teal-700 dark:text-teal-400">افتح القاعدة ←</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const ruleQuestions = activeRule.quizQuestionIds
    .map((id) => QUESTIONS.find((q) => q.id === id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  const linkedSources = activeRule.sourceImageIds
    .map((id) => SOURCE_IMAGES.find((s) => s.id === id))
    .filter((s): s is SourceImage => Boolean(s));

  const currentIdx = GRAMMAR_RULES.findIndex((g) => g.id === activeRule.id);
  const nextRule = GRAMMAR_RULES[currentIdx + 1];
  const ruleState = progress.grammarMastery[activeRule.id];

  // For reorder questions in exam mode, convert token string to plain sentence
  const normalizedAnswersForEval: Record<string, string> = {};
  for (const rq of ruleQuestions) {
    const raw = quizAnswers[rq.id] ?? '';
    normalizedAnswersForEval[rq.id] =
      rq.type === 'reorder'
        ? raw
            .split('|||')
            .filter(Boolean)
            .map((t) => t.slice(t.indexOf(':') + 1))
            .join(' ')
        : raw;
  }

  const evalResult = quizSubmitted ? evaluateQuiz(ruleQuestions, normalizedAnswersForEval) : null;
  const passed = Boolean(
    ruleState?.mastered || ruleState?.skipped || (evalResult && evalResult.percentage >= 70)
  );

  const handleSubmitQuiz = async () => {
    const result = evaluateQuiz(ruleQuestions, normalizedAnswersForEval);
    setQuizSubmitted(true);
    for (const r of result.results) {
      await onRecordMistake(r.questionId, r.topic, r.userAnswer, r.isCorrect);
    }
    await onSaveGrammarMastery(
      activeRule.id,
      result.score,
      result.total,
      result.percentage >= 70,
      false
    );
  };

  const handleSkipToNext = async () => {
    await onSaveGrammarMastery(
      activeRule.id,
      ruleState?.bestScore ?? 0,
      ruleQuestions.length,
      Boolean(ruleState?.mastered),
      true
    );
    if (nextRule) selectRule(nextRule.id);
  };

  const grammarContextText = `قاعدة: ${activeRule.titleEn} (${activeRule.titleAr}) - ${activeRule.bookRef}. الشرح: ${activeRule.summaryAr}`;

  return (
    <div className="space-y-6 view-enter">
      {/* Top nav actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setSelectedId('')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
          <span>العودة إلى قائمة القواعد</span>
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
              <span>صورة القاعدة الأصلية</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onOpenTutorWithContext(
                activeRule.id,
                activeRule.titleAr,
                grammarContextText
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>اسأل المدرس عن القاعدة</span>
          </button>
        </div>
      </div>

      {/* Main explanation card */}
      <article className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-6 space-y-6">
        <header className="space-y-2 border-b border-slate-100 dark:border-neutral-800 pb-5">
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            قاعدة {activeRule.order} من {GRAMMAR_RULES.length} · <span className="ltr">{activeRule.bookRef}</span>
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-50">{activeRule.titleAr}</h1>
          <p className="ltr text-right text-base font-semibold text-sky-700 dark:text-sky-400">
            {activeRule.titleEn}
          </p>
          <p className="text-sm sm:text-base text-slate-700 dark:text-neutral-200 leading-relaxed pt-1">
            {activeRule.summaryAr}
          </p>
        </header>

        {/* When to use */}
        <section className="space-y-2.5">
          <h2 className="text-base font-bold text-slate-900 dark:text-neutral-100">متى نستخدمها؟</h2>
          <ul className="space-y-2 text-sm text-slate-700 dark:text-neutral-300 leading-relaxed list-disc list-inside">
            {activeRule.whenToUseAr.map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ul>
        </section>

        {/* Formulas */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-neutral-100">تركيب الجملة والقوانين</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeRule.formulas.map((f) => (
              <div
                key={f.labelEn}
                className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-900/40 p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-neutral-100">{f.labelAr}</span>
                  <span className="ltr text-slate-500 dark:text-neutral-400">{f.labelEn}</span>
                </div>
                <p
                  dir="ltr"
                  className="font-mono-code text-xs sm:text-sm font-medium text-sky-800 dark:text-sky-300 bg-white dark:bg-neutral-950/60 border border-slate-200 dark:border-neutral-800 rounded-lg px-3 py-2 text-left"
                >
                  {f.formula}
                </p>
                <div className="flex items-start justify-between gap-2">
                  <p className="ltr flex-1 min-w-0 text-left text-sm font-medium text-slate-800 dark:text-neutral-200">
                    {f.exampleEn}
                  </p>
                  <SpeakButton
                    id={`grammar-formula-${activeRule.id}-${f.labelEn}`}
                    text={f.exampleEn}
                    label="استماع للمثال باللهجة البريطانية"
                    size="sm"
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-neutral-400">{f.exampleAr}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Auxiliary / Reference table */}
        {activeRule.auxTable && (
          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-neutral-100">جدول مرجعي للحفظ</h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 dark:bg-neutral-900/70 border-b border-slate-200 dark:border-neutral-800">
                  <tr>
                    {activeRule.auxTable.headers.map((h) => (
                      <th key={h} className="px-4 py-2.5 font-semibold text-slate-700 dark:text-neutral-200">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                  {activeRule.auxTable.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => {
                        const hasArabic = /[\u0600-\u06FF]/.test(cell);
                        return (
                          <td
                            key={cIdx}
                            dir={hasArabic ? 'auto' : 'ltr'}
                            className={`px-4 py-2.5 text-slate-800 dark:text-neutral-200 text-right ${
                              cIdx === 0 && !hasArabic ? 'font-mono-code font-medium' : ''
                            }`}
                          >
                            {cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {activeRule.auxTable.noteAr && (
              <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
                {activeRule.auxTable.noteAr}
              </p>
            )}
          </section>
        )}

        {/* Key examples */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-neutral-100">أمثلة مترجمة من المنهج</h2>
          <div className="divide-y divide-slate-100 dark:divide-neutral-800 rounded-xl border border-slate-200 dark:border-neutral-800 overflow-hidden">
            {activeRule.examples.map((ex, i) => (
              <div key={i} className="px-4 py-3 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="ltr text-left text-sm sm:text-base font-medium text-slate-900 dark:text-neutral-100">
                    {ex.en}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-neutral-300">{ex.ar}</p>
                </div>
                <SpeakButton
                  id={`grammar-ex-${activeRule.id}-${i}`}
                  text={ex.en}
                  label="استماع للمثال باللهجة البريطانية"
                  size="sm"
                  variant="subtle"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Extra 20+20 sentence drills for Past Simple */}
        {activeRule.extraDrills && activeRule.extraDrills.length > 0 && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-neutral-100">
                الجمل التدريبية الكاملة (من المحتوى المرسل)
              </h2>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-neutral-800">
                {activeRule.extraDrills.map((d, i) => (
                  <button
                    key={d.titleAr}
                    type="button"
                    onClick={() => setActiveDrillTab(i)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      activeDrillTab === i
                        ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                        : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
                    }`}
                  >
                    {i === 0 ? '20 جملة منفية' : '20 سؤال'}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-neutral-800 divide-y divide-slate-100 dark:divide-neutral-800 max-h-[420px] overflow-y-auto">
              {activeRule.extraDrills[activeDrillTab].items.map((item) => (
                <div key={item.num} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <SpeakButton
                      id={`grammar-drill-${activeRule.id}-${activeDrillTab}-${item.num}`}
                      text={item.en}
                      label={`استماع للجملة ${item.num}`}
                      size="sm"
                    />
                    <span className="ltr text-left text-sm font-medium text-slate-900 dark:text-neutral-100">
                      {item.num}. {item.en}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-neutral-400 shrink-0">{item.ar}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Common mistakes */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-neutral-100">أخطاء شائعة يجب تجنبها</h2>
          <div className="space-y-2.5">
            {activeRule.commonMistakes.map((m, i) => (
              <div
                key={i}
                className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="ltr text-rose-700 dark:text-rose-400 line-through">{m.wrong}</span>
                    <span className="ltr font-semibold text-emerald-700 dark:text-emerald-400">{m.correct}</span>
                  </div>
                  <SpeakButton
                    id={`grammar-mistake-${activeRule.id}-${i}`}
                    text={m.correct}
                    label="نطق الجملة الصحيحة"
                    size="sm"
                  />
                </div>
                <p className="text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">{m.reasonAr}</p>
              </div>
            ))}
          </div>
        </section>
      </article>

      {/* Inline grammar short quiz */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100">اختبار قصير على القاعدة</h2>
          <span className="text-xs text-slate-500 dark:text-neutral-400">
            اجتياز 70% يفتح علامة الإتقان
          </span>
        </div>

        <div className="space-y-4">
          {ruleQuestions.map((rq, idx) => (
            <QuestionCard
              key={rq.id}
              question={rq}
              indexLabel={`سؤال ${idx + 1}`}
              examMode
              showResult={quizSubmitted}
              controlledAnswer={quizAnswers[rq.id] ?? ''}
              onControlledChange={(val) =>
                setQuizAnswers((prev) => ({ ...prev, [rq.id]: val }))
              }
              onAskTutor={(prompt) =>
                onOpenTutorWithContext(activeRule.id, activeRule.titleAr, grammarContextText, prompt)
              }
            />
          ))}
        </div>

        {evalResult && (
          <div
            className={`rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
              evalResult.percentage >= 70
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {evalResult.percentage >= 70 ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-neutral-100 tabular-nums">
                  نتيجتك: {evalResult.score} / {evalResult.total} ({evalResult.percentage}%)
                </p>
                <p className="text-xs text-slate-600 dark:text-neutral-300 mt-0.5">
                  {evalResult.percentage >= 70
                    ? 'ممتاز! لقد فهمت القاعدة جيداً ويمكنك الانتقال للقاعدة التالية.'
                    : 'راجع الشرح بالأعلى وحاول مرة أخرى، أو يمكنك التجاوز إذا أردت.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuizSubmitted(false);
                setQuizAnswers({});
              }}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold text-slate-800 dark:text-neutral-100 cursor-pointer"
            >
              إعادة الاختبار
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {!quizSubmitted ? (
            <button
              type="button"
              onClick={handleSubmitQuiz}
              className="px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              تصحيح الاختبار القصير
            </button>
          ) : (
            <div />
          )}

          {nextRule && (
            <div className="flex items-center gap-3">
              {!passed && (
                <button
                  type="button"
                  onClick={handleSkipToNext}
                  className="text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200 hover:underline cursor-pointer"
                >
                  تجاوز إلى القاعدة التالية
                </button>
              )}
              <button
                type="button"
                disabled={!passed}
                onClick={() => selectRule(nextRule.id)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-neutral-100 text-white dark:text-neutral-900 disabled:opacity-40 text-sm font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                <span>التالي: {nextRule.titleAr}</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

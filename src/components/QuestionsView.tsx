import { useState, useMemo, useEffect } from 'react';
import { Eye, EyeOff, CheckCircle2, AlertTriangle, Search, MessageSquare } from 'lucide-react';
import { QUESTIONS } from '../data/questions';
import { ProgressSnapshot } from '../data/types';
import { hasEnglishText } from '../utils/britishSpeech';
import { SpeakButton, SpeechRateToggle } from './SpeakButton';

interface QuestionsViewProps {
  initialFilter?: string;
  progress: ProgressSnapshot;
  onResolveMistake: (questionId: string) => Promise<void>;
  onOpenTutorWithContext: (contextKey: string, label: string, contextText: string, draft?: string) => void;
}

export function QuestionsView({
  initialFilter,
  progress,
  onResolveMistake,
  onOpenTutorWithContext,
}: QuestionsViewProps) {
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [onlyMistakes, setOnlyMistakes] = useState<boolean>(initialFilter === 'mistakes');
  const [search, setSearch] = useState<string>('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialFilter === 'mistakes') {
      setOnlyMistakes(true);
    }
  }, [initialFilter]);

  const mistakeMap = useMemo(() => {
    const map = new Map<string, { wrongCount: number; resolved: boolean; lastWrongAnswer: string }>();
    for (const m of progress.mistakes) {
      map.set(m.questionId, {
        wrongCount: m.wrongCount,
        resolved: m.resolved,
        lastWrongAnswer: m.lastWrongAnswer,
      });
    }
    return map;
  }, [progress.mistakes]);

  const topics = useMemo(
    () => Array.from(new Set(QUESTIONS.map((q) => q.topic))),
    []
  );

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return QUESTIONS.filter((q) => {
      if (topicFilter !== 'all' && q.topic !== topicFilter) return false;
      if (onlyMistakes) {
        const m = mistakeMap.get(q.id);
        if (!m || m.resolved) return false;
      }
      if (s) {
        const hay = `${q.promptEn} ${q.promptAr ?? ''} ${q.topic} ${q.sourceRef} ${q.answer}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });
  }, [topicFilter, onlyMistakes, search, mistakeMap]);

  const unresolvedCount = progress.mistakes.filter((m) => !m.resolved).length;

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6 view-enter">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-50">بنك الأسئلة المهمة</h1>
        <p className="text-sm text-slate-600 dark:text-neutral-400">
          جميع أسئلة كتاب الواجب والتدريبات المهمة مصنفة حسب الموضوع مع إمكانية إظهار الحل وشرحه خطوة بخطوة.
        </p>
      </div>

      {/* Filters bar */}
      <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="questions-search" className="sr-only">
            ابحث في الأسئلة
          </label>
          <input
            id="questions-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بكلمة أو رقم تمرين (مثال: WB 7.B أو illegal)..."
            className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50/50 dark:bg-neutral-900 pr-9 pl-3 py-2 text-sm text-slate-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
          />
        </div>

        <label htmlFor="questions-topic" className="sr-only">
          تصفية حسب الموضوع
        </label>
        <select
          id="questions-topic"
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2 text-sm text-slate-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
        >
          <option value="all">كل المواضيع ({QUESTIONS.length})</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setOnlyMistakes((v) => !v)}
          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            onlyMistakes
              ? 'border-amber-600 bg-amber-600 text-white'
              : 'border-slate-300 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-800'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span className="tabular-nums">أخطائي فقط ({unresolvedCount})</span>
        </button>

        <SpeechRateToggle className="justify-center shrink-0" />
      </div>

      {/* Results list */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-neutral-200">
            {onlyMistakes
              ? 'ممتاز! لا توجد أخطاء غير مراجَعة حالياً.'
              : 'لا توجد أسئلة مطابقة لخيارات البحث.'}
          </p>
          {onlyMistakes && (
            <button
              type="button"
              onClick={() => setOnlyMistakes(false)}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              عرض جميع الأسئلة
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((q) => {
            const isRevealed = Boolean(revealedIds[q.id]);
            const m = mistakeMap.get(q.id);
            const hasActiveMistake = Boolean(m && !m.resolved);

            return (
              <div
                key={q.id}
                className={`rounded-xl border p-5 space-y-3 transition-colors ${
                  hasActiveMistake
                    ? 'border-amber-300 dark:border-amber-800 bg-amber-50/30 dark:bg-amber-950/15'
                    : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>{q.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span className="ltr">{q.sourceRef}</span>
                    {hasActiveMistake && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>أخطأت فيه سابقاً ({m!.wrongCount}x)</span>
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenTutorWithContext(
                        `question-${q.id}`,
                        q.topic,
                        `السؤال: ${q.promptEn} (${q.sourceRef})`,
                        `اشرح لي كيف أصل إلى حل هذا السؤال خطوة بخطوة: "${q.promptEn}"`
                      )
                    }
                    className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline font-medium cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>شرح ذكي</span>
                  </button>
                </div>

                {q.promptAr && (
                  <p className="text-xs text-slate-500 dark:text-neutral-400">{q.promptAr}</p>
                )}
                <div className="flex items-start justify-between gap-3">
                  <p className="ltr flex-1 min-w-0 text-left text-base font-semibold text-slate-900 dark:text-neutral-100 leading-relaxed">
                    {q.promptEn}
                  </p>
                  <SpeakButton
                    id={`bank-q-${q.id}`}
                    text={q.promptEn}
                    label="استماع للسؤال باللهجة البريطانية"
                    size="md"
                    variant="subtle"
                  />
                </div>

                {q.options && (
                  <div dir="ltr" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-neutral-400">
                    {q.options.map((opt, idx) => (
                      <span key={opt}>
                        {String.fromCharCode(65 + idx)}. {opt}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => toggleReveal(q.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-100 dark:bg-neutral-800 hover:bg-slate-200 dark:hover:bg-neutral-700 text-xs font-semibold text-slate-800 dark:text-neutral-100 transition-colors cursor-pointer"
                  >
                    {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{isRevealed ? 'إخفاء الإجابة' : 'إظهار الإجابة والشرح'}</span>
                  </button>

                  {hasActiveMistake && (
                    <button
                      type="button"
                      onClick={() => onResolveMistake(q.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-medium cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>أتقنت السؤال الآن</span>
                    </button>
                  )}
                </div>

                {isRevealed && (
                  <div className="rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/50 dark:bg-teal-950/20 p-4 space-y-1.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-teal-900 dark:text-teal-200">
                        الإجابة الصحيحة:{' '}
                        <span className="ltr font-bold">{q.answer}</span>
                      </p>
                      {hasEnglishText(q.answer) && (
                        <SpeakButton
                          id={`bank-ans-${q.id}`}
                          text={q.answer}
                          label="نطق الإجابة الصحيحة"
                          size="sm"
                        />
                      )}
                    </div>
                    <p className="text-slate-700 dark:text-neutral-200 leading-relaxed">
                      {q.explanationAr}
                    </p>
                    {q.stepsAr && (
                      <ol className="list-decimal list-inside text-xs text-slate-600 dark:text-neutral-300 space-y-1 pt-1">
                        {q.stepsAr.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import {
  ChevronRight,
  FileImage,
  MessageSquare,
  Languages,
  CheckCircle2,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import { READINGS, LINKING_WORDS_TABLE } from '../data/readings';
import { QUESTIONS } from '../data/questions';
import { SOURCE_IMAGES } from '../data/sources';
import { ReadingPassage, SourceImage } from '../data/types';
import { QuestionCard } from './QuestionCard';
import { SpeakButton, SpeechRateToggle } from './SpeakButton';
import { isClozeBlankCorrect } from '../utils/quizLogic';

interface ReadingViewProps {
  onRecordMistake: (questionId: string, topic: string, wrongAnswer: string, resolved: boolean) => Promise<void>;
  onOpenSource: (image: SourceImage) => void;
  onOpenTutorWithContext: (contextKey: string, label: string, contextText: string, draft?: string) => void;
}

export function ReadingView({
  onRecordMistake,
  onOpenSource,
  onOpenTutorWithContext,
}: ReadingViewProps) {
  const [selectedId, setSelectedId] = useState<string>(READINGS[0].id);
  const [showTranslations, setShowTranslations] = useState(true);
  const [clozeValues, setClozeValues] = useState<Record<number, string>>({});
  const [clozeChecked, setClozeChecked] = useState(false);

  const activeReading: ReadingPassage = READINGS.find((r) => r.id === selectedId) ?? READINGS[0];
  const compQuestions = activeReading.comprehensionIds
    .map((id) => QUESTIONS.find((q) => q.id === id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));
  const linkedSources = activeReading.sourceImageIds
    .map((id) => SOURCE_IMAGES.find((s) => s.id === id))
    .filter((s): s is SourceImage => Boolean(s));

  const switchReading = (id: string) => {
    setSelectedId(id);
    setClozeValues({});
    setClozeChecked(false);
  };

  const readingContextText = `نص القراءة: "${activeReading.titleEn}" (${activeReading.bookRef}). حافظ على النص الأصلي كما هو عند الشرح.`;

  const clozeScore =
    activeReading.clozeBlanks?.reduce(
      (acc, b) => acc + (isClozeBlankCorrect(b, clozeValues[b.id] ?? '') ? 1 : 0),
      0
    ) ?? 0;

  return (
    <div className="space-y-6 view-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-50">النصوص والقراءة</h1>
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            النصوص الأصلية كاملة دون اختصار أو إعادة صياغة، مع ترجمة الفقرات والكلمات المفتاحية وأسئلة الفهم.
          </p>
        </div>

        {/* Reading switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/60 dark:bg-neutral-800">
          {READINGS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => switchReading(r.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                r.id === activeReading.id
                  ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
              }`}
            >
              {r.id === 'reading-l7' ? 'الدرس 7: الأكل الصحي' : r.id === 'reading-l4' ? 'الدرس 4: التدخين' : 'الدرس 5: العادات الصحية'}
            </button>
          ))}
        </div>
      </div>

      {/* Article card */}
      <article className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-6 space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-neutral-800 pb-5">
          <div className="space-y-1.5">
            <p className="text-xs text-slate-500 dark:text-neutral-400 ltr text-right">
              {activeReading.bookRef} {activeReading.author ? `· ${activeReading.author}` : ''}
            </p>
            <h2 className="ltr text-right text-xl sm:text-2xl font-bold text-slate-900 dark:text-neutral-50">
              {activeReading.titleEn}
            </h2>
            <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
              {activeReading.titleAr}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SpeakButton
              id={`reading-full-${activeReading.id}`}
              text={`${activeReading.titleEn}. ${activeReading.paragraphs.map((p) => p.en).join('. ')}`}
              label="استماع للنص كاملاً"
              showLabel
              size="md"
              variant="outline"
            />
            <SpeechRateToggle />
            <button
              type="button"
              onClick={() => setShowTranslations((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{showTranslations ? 'إخفاء الترجمة' : 'إظهار الترجمة'}</span>
            </button>
            {linkedSources[0] && (
              <button
                type="button"
                onClick={() => onOpenSource(linkedSources[0])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
              >
                <FileImage className="w-3.5 h-3.5" />
                <span>صورة الصفحة الأصلية</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onOpenTutorWithContext(activeReading.id, activeReading.titleAr, readingContextText)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>اسأل المدرس عن النص</span>
            </button>
          </div>
        </header>

        {/* Paragraphs with original English + optional Arabic translation */}
        <div className="space-y-4">
          {activeReading.paragraphs.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200/80 dark:border-neutral-800 bg-slate-50/40 dark:bg-neutral-900/30 p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="ltr flex-1 min-w-0 text-left text-sm sm:text-base text-slate-900 dark:text-neutral-100 leading-relaxed whitespace-pre-line">
                  {p.en}
                </p>
                <SpeakButton
                  id={`reading-p-${activeReading.id}-${p.id}`}
                  text={p.en}
                  label="استماع للفقرة باللهجة البريطانية"
                  size="md"
                  variant="subtle"
                />
              </div>
              {showTranslations && (
                <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed pt-2 border-t border-slate-200/60 dark:border-neutral-800 whitespace-pre-line">
                  {p.ar}
                </p>
              )}
              {p.keyNoteAr && (
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {p.keyNoteAr}
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Interactive Linking Words Cloze Exercise (Lesson 7) */}
        {activeReading.isInteractiveCloze && activeReading.clozeBlanks && activeReading.wordBox && (
          <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-neutral-800">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900 dark:text-neutral-100">
                تدريب الكتاب التفاعلي: إكمال الفراغات باستخدام كلمات وعبارات الربط (1–10)
              </h3>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                اختر العبارة المناسبة لكل فراغ من صندوق الكلمات في كتاب الحصة صفحة 15.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/50 p-4">
              <p className="text-xs font-semibold text-slate-600 dark:text-neutral-300 mb-2">
                صندوق الكلمات والعبارات (Word Box):
              </p>
              <div dir="ltr" className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm font-en font-medium text-sky-800 dark:text-sky-300">
                {activeReading.wordBox.map((w) => (
                  <span key={w}>· {w}</span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeReading.clozeBlanks.map((blank) => {
                const val = clozeValues[blank.id] ?? '';
                const ok = clozeChecked && isClozeBlankCorrect(blank, val);
                const bad = clozeChecked && !isClozeBlankCorrect(blank, val);
                return (
                  <div
                    key={blank.id}
                    className={`rounded-lg border p-3.5 space-y-2 ${
                      ok
                        ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/25'
                        : bad
                        ? 'border-rose-300 bg-rose-50/50 dark:border-rose-800 dark:bg-rose-950/25'
                        : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121]'
                    }`}
                  >
                    <label
                      htmlFor={`cloze-${blank.id}`}
                      className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-neutral-200"
                    >
                      <span className="tabular-nums">الفراغ رقم ({blank.id})</span>
                      {ok && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                      {bad && <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
                    </label>
                    <select
                      id={`cloze-${blank.id}`}
                      dir="ltr"
                      disabled={clozeChecked}
                      value={val}
                      onChange={(e) =>
                        setClozeValues((prev) => ({ ...prev, [blank.id]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2 text-sm font-en text-slate-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
                    >
                      <option value="">-- Choose phrase --</option>
                      {activeReading.wordBox!.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {clozeChecked && (
                      <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                        {bad && (
                          <span className="block font-semibold text-rose-700 dark:text-rose-300 mb-0.5 ltr text-right">
                            الإجابة الصحيحة: {blank.answer}
                          </span>
                        )}
                        {blank.explanationAr}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!clozeChecked ? (
                <button
                  type="button"
                  onClick={() => setClozeChecked(true)}
                  className="px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                >
                  تحقق من الفراغات العشرة
                </button>
              ) : (
                <>
                  <span className="text-sm font-bold text-slate-900 dark:text-neutral-100 tabular-nums">
                    النتيجة: {clozeScore} / {activeReading.clozeBlanks.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setClozeChecked(false);
                      setClozeValues({});
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة التمرين</span>
                  </button>
                </>
              )}
            </div>

            {/* Linking Words Reference Table */}
            <div className="pt-4 space-y-3">
              <h4 className="text-base font-bold text-slate-900 dark:text-neutral-100">
                جدول كلمات وعبارات الربط (Writing Tip · WB 18)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {LINKING_WORDS_TABLE.map((cat) => (
                  <div
                    key={cat.categoryEn}
                    className="rounded-xl border border-slate-200 dark:border-neutral-800 overflow-hidden"
                  >
                    <div className="px-4 py-2 bg-slate-50 dark:bg-neutral-900/70 border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-900 dark:text-neutral-100">{cat.categoryAr}</span>
                      <span className="ltr text-teal-700 dark:text-teal-400">{cat.categoryEn}</span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-neutral-800">
                      {cat.items.map((item) => (
                        <div key={item.en} className="px-4 py-2 flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="ltr text-left font-medium text-slate-900 dark:text-neutral-100">
                              {item.en}
                            </p>
                            <p className="text-slate-500 dark:text-neutral-400">{item.ar}</p>
                          </div>
                          <SpeakButton
                            id={`linking-${cat.categoryEn}-${item.en}`}
                            text={item.en}
                            label={`نطق ${item.en}`}
                            size="sm"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Key vocab & main ideas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-neutral-800">
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-100">الكلمات المهمة ومعانيها</h3>
            <div className="divide-y divide-slate-100 dark:divide-neutral-800 rounded-xl border border-slate-200 dark:border-neutral-800">
              {activeReading.keyVocab.map((v) => (
                <div key={v.en} className="px-3.5 py-2 flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <SpeakButton
                      id={`reading-vocab-${activeReading.id}-${v.en}`}
                      text={v.en}
                      label={`نطق ${v.en}`}
                      size="sm"
                    />
                    <span className="ltr font-medium text-slate-900 dark:text-neutral-100">{v.en}</span>
                  </div>
                  <span className="text-slate-600 dark:text-neutral-300 shrink-0">{v.ar}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-100">الأفكار الرئيسية للامتحان</h3>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-neutral-300 list-disc list-inside leading-relaxed">
              {activeReading.mainIdeasAr.map((idea, i) => (
                <li key={i}>{idea}</li>
              ))}
            </ul>
            {linkedSources.length > 1 && (
              <div className="pt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-neutral-400">
                <span>المصادر:</span>
                {linkedSources.map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => onOpenSource(src)}
                    className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    <ChevronRight className="w-3 h-3 rotate-180" />
                    <span>{src.bookRef}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Comprehension Questions */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100">
          أسئلة الفهم والاستيعاب المرتبطة بالنص
        </h2>
        <div className="space-y-4">
          {compQuestions.map((cq, idx) => (
            <QuestionCard
              key={cq.id}
              question={cq}
              indexLabel={`سؤال ${idx + 1}`}
              onAnswered={(correct, ans) => onRecordMistake(cq.id, cq.topic, ans, correct)}
              onAskTutor={(prompt) =>
                onOpenTutorWithContext(activeReading.id, activeReading.titleAr, readingContextText, prompt)
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}

import { useState, useMemo } from 'react';
import { Search, Shuffle, CheckCircle2, XCircle } from 'lucide-react';
import { VERBS, VERB_NOTES_AR } from '../data/verbs';
import { filterVerbs } from '../utils/quizLogic';
import { formatVerbForSpeech } from '../utils/britishSpeech';
import { SpeakButton, SpeechRateToggle } from './SpeakButton';

export function VerbsView() {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'irregular' | 'regular'>('all');
  const [drillVerbIdx, setDrillVerbIdx] = useState<number | null>(null);
  const [pastGuess, setPastGuess] = useState('');
  const [drillChecked, setDrillChecked] = useState(false);

  const irregularVerbs = useMemo(() => VERBS.filter((v) => v.type === 'irregular'), []);
  const filtered = useMemo(() => filterVerbs(VERBS, query, typeFilter), [query, typeFilter]);

  const startRandomDrill = () => {
    const nextIdx = Math.floor(Math.random() * irregularVerbs.length);
    setDrillVerbIdx(nextIdx);
    setPastGuess('');
    setDrillChecked(false);
  };

  const drillVerb = drillVerbIdx !== null ? irregularVerbs[drillVerbIdx] : null;
  const acceptedPasts = drillVerb
    ? drillVerb.past
        .toLowerCase()
        .split(/[/,]/)
        .map((s) => s.trim())
    : [];
  const drillCorrect =
    drillChecked && acceptedPasts.includes(pastGuess.trim().toLowerCase());

  return (
    <div className="space-y-6 view-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-50">
            جداول تصريف الأفعال المنتظمة والشاذة
          </h1>
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            مجمّعة بالكامل من الجداول الخمسة المرفقة ({VERBS.length} فعلاً) مع البحث بالعربية أو الإنجليزية.
          </p>
        </div>

        <button
          type="button"
          onClick={startRandomDrill}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Shuffle className="w-4 h-4" />
          <span>اختبار سريع لفعل شاذ</span>
        </button>
      </div>

      {/* Quick Irregular Verb Drill Card */}
      {drillVerb && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/20 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-teal-900 dark:text-teal-200">
              ما هو تصريف الماضي البسيط (Past Simple) للفعل التالي؟
            </p>
            <button
              type="button"
              onClick={() => setDrillVerbIdx(null)}
              className="text-xs text-slate-500 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-neutral-200 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="ltr text-lg font-bold font-mono-code text-slate-900 dark:text-neutral-100 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800">
              {drillVerb.base}
            </span>
            <SpeakButton
              id={`drill-base-${drillVerb.base}`}
              text={drillVerb.base}
              label="نطق الفعل باللهجة البريطانية"
              size="md"
              variant="outline"
            />
            <span className="text-sm text-slate-600 dark:text-neutral-300">({drillVerb.ar})</span>
            <input
              type="text"
              dir="ltr"
              value={pastGuess}
              onChange={(e) => setPastGuess(e.target.value)}
              disabled={drillChecked}
              placeholder="Write past form..."
              className="flex-1 min-w-[180px] rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2 text-sm font-en text-slate-900 dark:text-neutral-100"
            />
            {!drillChecked ? (
              <button
                type="button"
                disabled={!pastGuess.trim()}
                onClick={() => setDrillChecked(true)}
                className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-sm font-semibold cursor-pointer"
              >
                تحقق
              </button>
            ) : (
              <button
                type="button"
                onClick={startRandomDrill}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-semibold cursor-pointer"
              >
                فعل آخر
              </button>
            )}
          </div>
          {drillChecked && (
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
              {drillCorrect ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>صحيح! التصريف الثالث: {drillVerb.pp}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                  <XCircle className="w-4 h-4" />
                  <span>
                    الإجابة الصحيحة: <span className="ltr font-mono-code font-bold">{drillVerb.past}</span> (التصريف الثالث: {drillVerb.pp})
                  </span>
                </span>
              )}
              <SpeakButton
                id={`drill-all-${drillVerb.base}`}
                text={formatVerbForSpeech(drillVerb.base, drillVerb.past, drillVerb.pp)}
                label="نطق التصريفات الثلاثة"
                showLabel
                size="sm"
                variant="outline"
              />
            </div>
          )}
        </div>
      )}

      {/* Important notes from source images */}
      <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-4 space-y-1.5">
        <p className="text-xs font-bold text-slate-700 dark:text-neutral-200">ملاحظات مهمة من الجداول الأصلية:</p>
        <ul className="list-disc list-inside text-xs text-slate-600 dark:text-neutral-300 space-y-1 leading-relaxed">
          {VERB_NOTES_AR.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="verb-search" className="sr-only">
            ابحث في الأفعال
          </label>
          <input
            id="verb-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن فعل بالعربية أو الإنجليزية (مثال: break أو يكتب)..."
            className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#212121] pr-9 pl-3 py-2 text-sm text-slate-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-neutral-800 shrink-0">
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'irregular', label: 'شاذة' },
              { id: 'regular', label: 'منتظمة' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                typeFilter === tab.id
                  ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <SpeechRateToggle className="justify-center shrink-0" />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121]">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-neutral-900/70 border-b border-slate-200 dark:border-neutral-800 text-right">
            <tr>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-neutral-200">مصدر الفعل (Base)</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-neutral-200">الماضي (Past)</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-neutral-200">التصريف الثالث (P.P.)</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-neutral-200">المعنى</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-neutral-200">النوع</th>
              <th className="px-3 py-3 font-semibold text-slate-700 dark:text-neutral-200 text-center w-14">نطق</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
            {filtered.map((v) => (
              <tr key={v.base} className="hover:bg-slate-50/70 dark:hover:bg-neutral-800/30 transition-colors">
                <td className="px-4 py-2.5 font-mono-code font-semibold text-slate-900 dark:text-neutral-100 ltr text-right">
                  {v.base}
                </td>
                <td className="px-4 py-2.5 font-mono-code text-sky-800 dark:text-sky-300 ltr text-right">
                  {v.past}
                </td>
                <td className="px-4 py-2.5 font-mono-code text-slate-700 dark:text-neutral-300 ltr text-right">
                  {v.pp}
                </td>
                <td className="px-4 py-2.5 text-slate-700 dark:text-neutral-200">
                  {v.ar}
                  {v.noteAr && (
                    <span className="block text-[11px] text-amber-700 dark:text-amber-400">
                      {v.noteAr}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-neutral-400">
                  {v.type === 'irregular' ? 'شاذ' : 'منتظم'}
                </td>
                <td className="px-3 py-2 text-center">
                  <SpeakButton
                    id={`verb-${v.base}`}
                    text={formatVerbForSpeech(v.base, v.past, v.pp)}
                    label={`نطق تصريفات الفعل ${v.base}`}
                    size="sm"
                    variant="subtle"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="text-center text-sm text-slate-500 dark:text-neutral-400 py-8">
            لم يتم العثور على أفعال مطابقة لبحثك.
          </p>
        )}
      </div>
    </div>
  );
}

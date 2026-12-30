import { useState } from 'react';
import { FileImage } from 'lucide-react';
import { SOURCE_IMAGES } from '../data/sources';
import { SourceImage } from '../data/types';
import { assetUrl } from '../utils/assetUrl';

interface SourcesViewProps {
  onOpenSource: (image: SourceImage) => void;
}

const CATEGORIES = [
  { id: 'all', label: `الكل (${SOURCE_IMAGES.length})` },
  { id: 'lesson', label: 'الدروس' },
  { id: 'grammar', label: 'القواعد' },
  { id: 'reading', label: 'النصوص' },
  { id: 'workbook', label: 'كتاب الواجب' },
  { id: 'verbs', label: 'جداول الأفعال' },
] as const;

export function SourcesView({ onOpenSource }: SourcesViewProps) {
  const [cat, setCat] = useState<string>('all');

  const items = cat === 'all' ? SOURCE_IMAGES : SOURCE_IMAGES.filter((s) => s.category === cat);

  return (
    <div className="space-y-6 view-enter">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-50">
          أرشيف المصادر والصور الأصلية
        </h1>
        <p className="text-sm text-slate-600 dark:text-neutral-400">
          جميع الصور والصفحات التي أرسلتها محفوظة ومربوطة بالدروس والقواعد لتسهيل المراجعة والتحقق في أي وقت.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-neutral-800 w-fit">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              cat === c.id
                ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((img) => (
          <button
            key={img.id}
            type="button"
            onClick={() => onOpenSource(img)}
            className="group text-right rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] overflow-hidden hover:border-teal-600/60 dark:hover:border-teal-500/60 transition-all cursor-pointer flex flex-col"
          >
            <div className="aspect-[4/3] bg-slate-100 dark:bg-neutral-900 overflow-hidden relative flex items-center justify-center">
              <img
                src={assetUrl(img.filename)}
                alt={img.titleAr}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-200"
                onError={(e) => {
                  const target = e.currentTarget;
                  target.style.display = 'none';
                  const fallback = target.nextElementSibling as HTMLElement | null;
                  if (fallback) fallback.style.display = 'flex';
                }}
              />
              <div className="hidden absolute inset-0 items-center justify-center text-slate-400">
                <FileImage className="w-8 h-8" />
              </div>
            </div>
            <div className="p-3.5 space-y-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100 line-clamp-1">
                {img.titleAr}
              </p>
              <p className="text-xs text-slate-500 dark:text-neutral-400 ltr text-right">
                {img.bookRef}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

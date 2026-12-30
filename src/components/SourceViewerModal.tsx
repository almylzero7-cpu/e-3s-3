import { X, FileImage } from 'lucide-react';
import { SourceImage } from '../data/types';
import { assetUrl } from '../utils/assetUrl';

interface SourceViewerModalProps {
  image: SourceImage | null;
  onClose: () => void;
}

export function SourceViewerModal({ image, onClose }: SourceViewerModalProps) {
  if (!image) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={image.titleAr}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-neutral-800">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-neutral-100 truncate">
              {image.titleAr}
            </h3>
            <p className="text-xs text-slate-500 dark:text-neutral-400 ltr text-right">
              {image.bookRef} · {image.titleEn}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق عرض المصدر"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-auto p-4 bg-slate-50 dark:bg-neutral-950/60 flex items-center justify-center">
          <img
            src={assetUrl(image.filename)}
            alt={image.titleAr}
            referrerPolicy="no-referrer"
            className="max-h-[72vh] w-auto rounded-lg border border-slate-200 dark:border-neutral-800 object-contain"
            onError={(e) => {
              const target = e.currentTarget;
              target.style.display = 'none';
              const sibling = target.nextElementSibling as HTMLElement | null;
              if (sibling) sibling.style.display = 'flex';
            }}
          />
          <div className="hidden flex-col items-center justify-center gap-2 p-10 text-slate-500 dark:text-neutral-400">
            <FileImage className="w-10 h-10" />
            <span className="text-sm">تعذر عرض الصورة الأصلية حالياً.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Volume2, Square } from 'lucide-react';
import {
  getBritishSpeechState,
  speakBritish,
  subscribeBritishSpeech,
  setGlobalSpeechRate,
  type BritishSpeechState,
  type SpeechRate,
} from '../utils/britishSpeech';

export function useBritishSpeechState(): BritishSpeechState {
  const [state, setState] = useState<BritishSpeechState>(() => getBritishSpeechState());

  useEffect(() => {
    setState(getBritishSpeechState());
    return subscribeBritishSpeech(setState);
  }, []);

  return state;
}

interface SpeakButtonProps {
  id: string;
  text: string;
  label?: string;
  showLabel?: boolean;
  extractEnglish?: boolean;
  rateOverride?: SpeechRate;
  size?: 'sm' | 'md';
  variant?: 'ghost' | 'outline' | 'subtle';
  className?: string;
}

export function SpeakButton({
  id,
  text,
  label = 'استماع باللهجة البريطانية',
  showLabel = false,
  extractEnglish = false,
  rateOverride,
  size = 'sm',
  variant = 'ghost',
  className = '',
}: SpeakButtonProps) {
  const speech = useBritishSpeechState();
  const isPlaying = speech.speakingId === id;

  if (!speech.supported || !text.trim()) {
    return null;
  }

  const sizeClass =
    size === 'md'
      ? showLabel
        ? 'min-h-[38px] px-3 py-1.5 text-xs gap-1.5'
        : 'w-9 h-9 min-w-[36px] min-h-[36px]'
      : showLabel
      ? 'min-h-[32px] px-2.5 py-1 text-xs gap-1.5'
      : 'w-8 h-8 min-w-[32px] min-h-[32px]';

  const variantClass = isPlaying
    ? 'border-teal-600/50 bg-teal-50 text-teal-800 dark:border-teal-400/50 dark:bg-teal-950/50 dark:text-teal-300'
    : variant === 'outline'
    ? 'border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#212121] text-slate-700 dark:text-neutral-200 hover:border-teal-600/50 hover:text-teal-700 dark:hover:text-teal-300'
    : variant === 'subtle'
    ? 'border-transparent bg-slate-100/90 dark:bg-neutral-800/80 text-slate-600 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-teal-50/70 dark:hover:bg-teal-950/35'
    : 'border-transparent bg-transparent text-slate-500 dark:text-neutral-400 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-slate-200/60 dark:hover:bg-neutral-800';

  const ariaLabel = isPlaying ? 'إيقاف القراءة الصوتية' : label;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speakBritish(id, text, {
          extractEnglish,
          rate: rateOverride,
        });
      }}
      aria-label={ariaLabel}
      aria-pressed={isPlaying}
      title={`${ariaLabel} (${speech.voiceLabel})`}
      className={`inline-flex items-center justify-center rounded-lg border font-medium transition-colors shrink-0 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/50 ${sizeClass} ${variantClass} ${className}`}
    >
      {isPlaying ? (
        <Square className={size === 'md' ? 'w-3.5 h-3.5 fill-current shrink-0' : 'w-3 h-3 fill-current shrink-0'} />
      ) : (
        <Volume2 className={size === 'md' ? 'w-4 h-4 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      )}
      {showLabel && <span>{isPlaying ? 'إيقاف' : label}</span>}
    </button>
  );
}

/**
 * Compact calm speed toggle (0.8× slow clear learner speed vs 1.0× natural British speed).
 */
export function SpeechRateToggle({ className = '' }: { className?: string }) {
  const speech = useBritishSpeechState();
  if (!speech.supported) return null;

  const isSlow = speech.rate === 0.8;

  return (
    <button
      type="button"
      onClick={() => setGlobalSpeechRate(isSlow ? 1.0 : 0.8)}
      aria-label={isSlow ? 'تبديل سرعة النطق إلى العادية' : 'تبديل سرعة النطق إلى البطيئة'}
      title="سرعة النطق البريطاني"
      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap min-h-[34px] ${className}`}
    >
      <span className="tabular-nums">{isSlow ? 'بطيء 0.8×' : 'عادي 1×'}</span>
    </button>
  );
}

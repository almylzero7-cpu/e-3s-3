import { useState } from 'react';
import { CheckCircle2, XCircle, RotateCcw, HelpCircle } from 'lucide-react';
import { QuestionItem } from '../data/types';
import { isAnswerCorrect } from '../utils/quizLogic';
import { hasEnglishText } from '../utils/britishSpeech';
import { SpeakButton } from './SpeakButton';

interface QuestionCardProps {
  question: QuestionItem;
  indexLabel?: string;
  onAnswered?: (correct: boolean, userAnswer: string) => void;
  onAskTutor?: (prompt: string) => void;
  controlledAnswer?: string;
  onControlledChange?: (val: string) => void;
  /** When true, hides immediate check button (used in full Exams mode) */
  examMode?: boolean;
  showResult?: boolean;
  /** When true, displays the official correct answer and explanation directly for study */
  solutionMode?: boolean;
}

export function QuestionCard({
  question,
  indexLabel,
  onAnswered,
  onAskTutor,
  controlledAnswer,
  onControlledChange,
  examMode = false,
  showResult = false,
  solutionMode = false,
}: QuestionCardProps) {
  const [localAnswer, setLocalAnswer] = useState('');
  const [checked, setChecked] = useState(false);

  const userAnswer = controlledAnswer !== undefined ? controlledAnswer : localAnswer;
  const setUserAnswer = (val: string) => {
    if (onControlledChange) {
      onControlledChange(val);
    } else {
      setLocalAnswer(val);
    }
  };

  const isRevealed = solutionMode || (examMode ? showResult : checked);
  const correct = isRevealed ? isAnswerCorrect(question, userAnswer) : false;

  // For reorder questions
  const selectedTokens = userAnswer ? userAnswer.split('|||').filter(Boolean) : [];
  const wordBank = question.words ?? [];

  const handleTokenAdd = (word: string, idx: number) => {
    if (isRevealed) return;
    const tokenKey = `${idx}:${word}`;
    if (selectedTokens.includes(tokenKey)) return;
    const next = [...selectedTokens, tokenKey];
    setUserAnswer(next.join('|||'));
  };

  const handleTokenRemove = (tokenKey: string) => {
    if (isRevealed) return;
    const next = selectedTokens.filter((t) => t !== tokenKey);
    setUserAnswer(next.join('|||'));
  };

  const displayReorderAnswer = selectedTokens
    .map((t) => t.slice(t.indexOf(':') + 1))
    .join(' ');

  const effectiveAnswerForCheck =
    question.type === 'reorder' ? displayReorderAnswer : userAnswer;

  const isCorrectEffective = isRevealed
    ? isAnswerCorrect(question, effectiveAnswerForCheck)
    : false;

  const handleCheck = () => {
    if (!effectiveAnswerForCheck.trim()) return;
    setChecked(true);
    onAnswered?.(isAnswerCorrect(question, effectiveAnswerForCheck), effectiveAnswerForCheck);
  };

  const handleReset = () => {
    setChecked(false);
    setUserAnswer('');
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-5 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-slate-500 dark:text-neutral-400">
        <div className="flex items-center gap-2">
          {indexLabel && <span className="font-semibold text-slate-700 dark:text-neutral-200 tabular-nums">{indexLabel}</span>}
          {indexLabel && <span aria-hidden="true">·</span>}
          <span>{question.topic}</span>
          <span aria-hidden="true">·</span>
          <span
            dir={/[\u0600-\u06FF]/.test(question.sourceRef) ? 'auto' : 'ltr'}
          >
            {question.sourceRef}
          </span>
          {question.isExtraPractice && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 dark:text-amber-400 font-medium">تدريب إضافي</span>
            </>
          )}
        </div>
        {onAskTutor && (
          <button
            type="button"
            onClick={() =>
              onAskTutor(
                `أحتاج مساعدة وتلميحاً خطوة بخطوة في هذا السؤال:\n"${question.promptEn}"\n${
                  question.options ? `الخيارات: ${question.options.join(' / ')}` : ''
                }`
              )
            }
            className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-400 hover:underline font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>اسأل المدرس الذكي</span>
          </button>
        )}
      </div>

      {question.promptAr && (
        <p className="text-sm text-slate-600 dark:text-neutral-300 mb-2 leading-relaxed">
          {question.promptAr}
        </p>
      )}
      <div className="flex items-start justify-between gap-3 mb-4">
        <p className="ltr flex-1 min-w-0 text-base sm:text-lg font-semibold text-slate-900 dark:text-neutral-100 leading-relaxed text-left">
          {question.promptEn}
        </p>
        <SpeakButton
          id={`q-prompt-${question.id}`}
          text={question.promptEn}
          label="استماع للسؤال باللهجة البريطانية"
          size="md"
          variant="subtle"
          className="mt-0.5"
        />
      </div>

      {/* MCQ / True-False / Fill with options */}
      {(question.type === 'mcq' || question.type === 'tf' || (question.type === 'fill' && question.options)) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {question.options?.map((opt) => {
            const isSelected = userAnswer === opt;
            const isRightOpt = isRevealed && opt === question.answer;
            const isWrongSelected = isRevealed && isSelected && opt !== question.answer;
            return (
              <button
                key={opt}
                type="button"
                disabled={isRevealed}
                onClick={() => setUserAnswer(opt)}
                className={`ltr text-left px-4 py-3 rounded-lg border text-sm font-medium transition-all flex items-center justify-between gap-2 min-h-[44px] cursor-pointer disabled:cursor-default ${
                  isRightOpt
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : isWrongSelected
                    ? 'border-rose-600 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/40 dark:text-rose-200'
                    : isSelected
                    ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-neutral-800/80 dark:text-teal-100'
                    : 'border-slate-200 dark:border-neutral-700 bg-slate-50/60 dark:bg-neutral-900/40 text-slate-800 dark:text-neutral-200 hover:border-teal-600 dark:hover:border-teal-500'
                }`}
              >
                <span>{opt}</span>
                {isRightOpt && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                {isWrongSelected && <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Written / Fill without options */}
      {(question.type === 'written' || (question.type === 'fill' && !question.options)) && (
        <div>
          <label className="sr-only" htmlFor={`input-${question.id}`}>
            الإجابة باللغة الإنجليزية
          </label>
          <input
            id={`input-${question.id}`}
            type="text"
            dir="ltr"
            disabled={isRevealed}
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            placeholder="Type your answer in English..."
            className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-4 py-3 text-sm font-en text-slate-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600 disabled:opacity-75"
          />
        </div>
      )}

      {/* Word Reorder */}
      {question.type === 'reorder' && (
        <div className="space-y-3">
          <div
            dir="ltr"
            className="min-h-[52px] rounded-lg border border-dashed border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-900/50 p-2.5 flex flex-wrap gap-2 items-center"
          >
            {selectedTokens.length === 0 ? (
              <span className="text-xs text-slate-400 dark:text-neutral-500 px-1">
                Click the words below in the correct order...
              </span>
            ) : (
              selectedTokens.map((tok) => {
                const label = tok.slice(tok.indexOf(':') + 1);
                return (
                  <button
                    key={tok}
                    type="button"
                    disabled={isRevealed}
                    onClick={() => handleTokenRemove(tok)}
                    className="px-3 py-1.5 rounded-md bg-teal-700 text-white dark:bg-teal-600 text-sm font-en font-medium hover:bg-teal-800 transition-colors cursor-pointer disabled:cursor-default"
                  >
                    {label}
                  </button>
                );
              })
            )}
          </div>
          <div dir="ltr" className="flex flex-wrap gap-2">
            {wordBank.map((word, idx) => {
              const tokenKey = `${idx}:${word}`;
              const used = selectedTokens.includes(tokenKey);
              return (
                <button
                  key={tokenKey}
                  type="button"
                  disabled={used || isRevealed}
                  onClick={() => handleTokenAdd(word, idx)}
                  className={`px-3 py-1.5 rounded-md border text-sm font-en font-medium transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default ${
                    used
                      ? 'border-slate-200 dark:border-neutral-800 bg-slate-100 dark:bg-neutral-900 text-slate-400'
                      : 'border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-slate-800 dark:text-neutral-100 hover:border-teal-600'
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Action buttons for standalone check mode */}
      {!examMode && !solutionMode && (
        <div className="mt-4 flex items-center gap-3">
          {!checked ? (
            <button
              type="button"
              disabled={!effectiveAnswerForCheck.trim()}
              onClick={handleCheck}
              className="px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 dark:disabled:bg-neutral-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              تحقق من الإجابة
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>حاول مجدداً</span>
            </button>
          )}
        </div>
      )}

      {/* Detailed Feedback */}
      {isRevealed && (
        <div
          className={`mt-4 rounded-lg border p-4 text-sm ${
            solutionMode || isCorrectEffective || correct
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-100'
              : 'border-rose-200 bg-rose-50/70 text-rose-950 dark:border-rose-900/70 dark:bg-rose-950/30 dark:text-rose-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              {solutionMode ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    الإجابة الصحيحة:{' '}
                    <span className="ltr font-semibold underline decoration-dotted">{question.answer}</span>
                  </span>
                </>
              ) : isCorrectEffective ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>إجابة صحيحة! أحسنت.</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>
                    إجابة غير صحيحة — الإجابة الصحيحة:{' '}
                    <span className="ltr font-semibold underline decoration-dotted">{question.answer}</span>
                  </span>
                </>
              )}
            </div>
            {hasEnglishText(question.answer) && (
              <SpeakButton
                id={`q-ans-${question.id}`}
                text={question.answer}
                label="نطق الإجابة الصحيحة"
                size="sm"
                variant="ghost"
              />
            )}
          </div>
          <p className="leading-relaxed text-slate-700 dark:text-neutral-200">{question.explanationAr}</p>
          {question.stepsAr && question.stepsAr.length > 0 && (
            <ol className="mt-2 space-y-1 list-decimal list-inside text-xs text-slate-600 dark:text-neutral-300">
              {question.stepsAr.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

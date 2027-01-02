import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Square,
  SquarePen,
  Copy,
  Check,
  Lightbulb,
  BookOpen,
  Sparkles,
  AlertCircle,
  Loader2,
  X,
  RotateCcw,
  GraduationCap,
} from 'lucide-react';
import { apiUrl, getApiBase, isStaticOnlyHost, isWorkerBaseUrl } from '../utils/api';
import {
  clearLocalTutorMessages,
  loadLocalTutorMessages,
  saveLocalTutorMessages,
} from '../utils/localProgress';
import {
  findPreviousUserPrompt,
  parseMessageBlocks,
  type InlineSegment,
} from '../utils/tutorFormatting';
import { hasEnglishText } from '../utils/britishSpeech';
import { SpeakButton } from './SpeakButton';

interface ChatMessage {
  id?: number;
  role: 'user' | 'assistant' | string;
  content: string;
}

interface TutorPanelProps {
  contextKey: string;
  contextLabelAr: string;
  lessonContext: string;
  initialDraft?: string;
  onDraftConsumed?: () => void;
  compact?: boolean;
  onClose?: () => void;
}

function renderInline(segments: InlineSegment[]) {
  return segments.map((seg, idx) => {
    if (seg.kind === 'strong') {
      return (
        <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
          {seg.value}
        </strong>
      );
    }
    if (seg.kind === 'em') {
      return (
        <em key={idx} className="italic text-slate-900 dark:text-neutral-100">
          {seg.value}
        </em>
      );
    }
    if (seg.kind === 'code') {
      return (
        <code
          key={idx}
          dir="ltr"
          className="inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-slate-200/75 dark:bg-neutral-800 font-mono-code text-[0.88em] text-slate-900 dark:text-neutral-100"
        >
          {seg.value}
        </code>
      );
    }
    return <span key={idx}>{seg.value}</span>;
  });
}

function AssistantMessageBody({ content }: { content: string }) {
  const blocks = parseMessageBlocks(content);
  return (
    <div dir="rtl" className="space-y-2.5 text-right text-[15px] leading-[1.85] text-slate-800 dark:text-[#ECECEC]">
      {blocks.map((block, idx) => {
        if (block.kind === 'spacer') {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }
        if (block.kind === 'ul') {
          return (
            <ul key={idx} className="space-y-1.5 pr-5 list-disc marker:text-slate-400 dark:marker:text-neutral-500">
              {block.items.map((item, i) => (
                <li key={i} className="leading-[1.8]">
                  {renderInline(item)}
                </li>
              ))}
            </ul>
          );
        }
        if (block.kind === 'ol') {
          return (
            <ol key={idx} className="space-y-1.5 pr-1">
              {block.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 leading-[1.8]">
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-500 dark:text-neutral-400 mt-1.5 w-4 text-center">
                    {item.num}.
                  </span>
                  <span className="min-w-0 flex-1">{renderInline(item.segments)}</span>
                </li>
              ))}
            </ol>
          );
        }
        return <p key={idx}>{renderInline(block.segments)}</p>;
      })}
    </div>
  );
}

export function TutorPanel({
  contextKey,
  contextLabelAr,
  lessonContext,
  initialDraft,
  onDraftConsumed,
  compact = false,
  onClose,
}: TutorPanelProps) {
  const apiBase = getApiBase();
  const isStaticNoBackend =
    typeof window !== 'undefined' && isStaticOnlyHost(window.location.hostname, apiBase);
  const [statelessMode, setStatelessMode] = useState<boolean>(() => isWorkerBaseUrl(apiBase));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<'offline' | 'error' | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [lastRequest, setLastRequest] = useState<{
    content: string;
    mode?: 'explain' | 'hint' | 'simpler' | 'practice' | 'analyze';
  } | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cancelledByUserRef = useRef(false);

  const adjustTextareaHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, []);

  useEffect(() => {
    adjustTextareaHeight();
  }, [input, adjustTextareaHeight]);

  useEffect(() => {
    let active = true;
    setHistoryLoading(true);
    setError(null);
    setErrorKind(null);

    if (isStaticNoBackend) {
      setMessages(loadLocalTutorMessages(contextKey));
      setErrorKind('offline');
      setError('المدرس الذكي بانتظار ربط رابط Cloudflare Worker في إعدادات GitHub.');
      setHistoryLoading(false);
      return;
    }

    if (isWorkerBaseUrl(apiBase)) {
      setStatelessMode(true);
      setMessages(loadLocalTutorMessages(contextKey));
      setHistoryLoading(false);
      return;
    }

    fetch(apiUrl(`/api/tutor/history?contextKey=${encodeURIComponent(contextKey)}`))
      .then(async (res) => {
        const isJson = (res.headers.get('content-type') ?? '').includes('application/json');
        if (!res.ok || !isJson) {
          throw new Error('offline');
        }
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (data?.stateless) {
          setStatelessMode(true);
          setMessages(loadLocalTutorMessages(contextKey));
        } else if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      })
      .catch(() => {
        if (active) {
          setMessages(loadLocalTutorMessages(contextKey));
        }
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contextKey, apiBase, isStaticNoBackend]);

  useEffect(() => {
    if (initialDraft) {
      setInput(initialDraft);
      onDraftConsumed?.();
      setTimeout(() => textareaRef.current?.focus(), 60);
    }
  }, [initialDraft, onDraftConsumed]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  useEffect(() => {
    return () => {
      cancelledByUserRef.current = true;
      abortRef.current?.abort();
    };
  }, []);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  };

  const scrollToBottom = () => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => {
        setCopiedIdx((current) => (current === idx ? null : current));
      }, 1800);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  const handleCancel = () => {
    cancelledByUserRef.current = true;
    abortRef.current?.abort();
  };

  const sendMessage = async (
    textToSend?: string,
    mode?: 'explain' | 'hint' | 'simpler' | 'practice' | 'analyze'
  ) => {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    if (isStaticNoBackend) {
      setErrorKind('offline');
      setError('المدرس الذكي بانتظار ربط رابط Cloudflare Worker في إعدادات GitHub.');
      return;
    }

    setError(null);
    setErrorKind(null);
    setLastRequest({ content, mode });
    setLoading(true);
    if (!textToSend) {
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    const historyToSend = messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-4)
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const tempUserMsg: ChatMessage = { role: 'user', content };
    const optimisticMessages = [...messages, tempUserMsg];
    setMessages(optimisticMessages);

    cancelledByUserRef.current = false;
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 35000);

    try {
      const requestBody = JSON.stringify({
        message: content,
        contextKey,
        lessonContext,
        mode,
        history: historyToSend,
      });

      let res = await fetch(apiUrl('/api/tutor'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestBody,
        signal: controller.signal,
      });

      // Single fast silent retry on transient upstream blips (never retries 400/403/429 or user abort)
      if ((res.status === 502 || res.status === 503 || res.status === 504) && !controller.signal.aborted) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        if (!controller.signal.aborted) {
          res = await fetch(apiUrl('/api/tutor'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: requestBody,
            signal: controller.signal,
          });
        }
      }
      const isJson = (res.headers.get('content-type') ?? '').includes('application/json');
      const data = isJson ? await res.json() : null;
      if (!res.ok) {
        if (res.status === 404 || !isJson) {
          setErrorKind('offline');
          setError('المدرس الذكي بانتظار ربط رابط Cloudflare Worker عبر متغير VITE_API_BASE_URL.');
        } else {
          setErrorKind('error');
          setError(data?.error || 'حدث خطأ أثناء الاتصال بالمدرس الذكي.');
        }
        setMessages((prev) => prev.slice(0, -1));
        return;
      }
      if (!data) {
        setErrorKind('offline');
        setError('المدرس الذكي بانتظار ربط رابط Cloudflare Worker عبر متغير VITE_API_BASE_URL.');
        setMessages((prev) => prev.slice(0, -1));
        return;
      }
      setLastRequest(null);
      if (data?.stateless) {
        setStatelessMode(true);
      }
      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
      } else if (typeof data.reply === 'string') {
        const nextMessages: { role: 'user' | 'assistant'; content: string }[] = [
          ...optimisticMessages
            .filter((m) => m.role === 'user' || m.role === 'assistant')
            .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
          { role: 'assistant', content: data.reply },
        ];
        setMessages(nextMessages);
        if (statelessMode || data?.stateless) {
          saveLocalTutorMessages(contextKey, nextMessages);
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setErrorKind('error');
        setError(
          cancelledByUserRef.current
            ? 'تم إيقاف الرد. يمكنك إعادة المحاولة متى أردت.'
            : 'استغرق الرد وقتاً أطول من المعتاد. اضغط إعادة المحاولة.'
        );
      } else {
        setErrorKind('error');
        setError('تعذر الاتصال بالخادم حالياً. تأكد من رابط Worker وصلاحية ALLOWED_ORIGINS.');
      }
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  };

  const handleClear = async () => {
    if (loading) handleCancel();
    if (statelessMode || isStaticNoBackend) {
      clearLocalTutorMessages(contextKey);
      setMessages([]);
      setError(null);
      setErrorKind(null);
      return;
    }
    try {
      await fetch(apiUrl(`/api/tutor/history?contextKey=${encodeURIComponent(contextKey)}`), {
        method: 'DELETE',
      });
    } catch {
      clearLocalTutorMessages(contextKey);
    } finally {
      setMessages([]);
      setError(null);
      setErrorKind(null);
    }
  };

  const starterPrompts: {
    title: string;
    subtitle: string;
    prompt: string;
    mode: 'explain' | 'hint' | 'simpler' | 'practice';
    icon: typeof Lightbulb;
  }[] = [
    {
      title: 'أعطني تلميحاً ذكياً',
      subtitle: `لفهم أهم فكرة في ${contextLabelAr}`,
      prompt: `أعطني تلميحاً يساعدني على فهم أهم نقطة في ${contextLabelAr} دون إعطائي الحل مباشرة.`,
      mode: 'hint',
      icon: Lightbulb,
    },
    {
      title: 'اشرح بأسلوب مبسط',
      subtitle: 'خطوة بخطوة مع مثال سهل من المنهج',
      prompt: `اشرح لي ${contextLabelAr} بأسلوب أبسط مع مثال سهل من المنهج.`,
      mode: 'simpler',
      icon: BookOpen,
    },
    {
      title: 'الفرق بين pain و sore و hurt',
      subtitle: 'سؤال متكرر في امتحانات الشهادة',
      prompt: 'اشرح لي الفرق بين pain و sore و hurt مع أمثلة واضحة من الدرس الأول.',
      mode: 'explain',
      icon: GraduationCap,
    },
    {
      title: 'أسئلة تدريبية سريعة',
      subtitle: 'اختبر فهمك بسؤالين قصيرين',
      prompt: `أنشئ لي سؤالين تدريبيين قصيرين من ${contextLabelAr} لأختبر فهمي.`,
      mode: 'practice',
      icon: Sparkles,
    },
  ];

  const quickModes: {
    label: string;
    prompt: string;
    mode: 'hint' | 'simpler' | 'practice';
    icon: typeof Lightbulb;
  }[] = [
    {
      label: 'تلميح',
      prompt: `أعطني تلميحاً يساعدني على فهم ${contextLabelAr} دون الحل المباشر.`,
      mode: 'hint',
      icon: Lightbulb,
    },
    {
      label: 'تبسيط',
      prompt: `اشرح لي ${contextLabelAr} بأسلوب أبسط مع مثال واضح.`,
      mode: 'simpler',
      icon: BookOpen,
    },
    {
      label: 'تدريب',
      prompt: `أنشئ لي سؤالين تدريبيين قصيرين من ${contextLabelAr}.`,
      mode: 'practice',
      icon: Sparkles,
    },
  ];

  const isEmpty = !historyLoading && messages.length === 0;
  const maxWidthClass = compact ? 'max-w-full' : 'max-w-3xl';

  return (
    <div
      className={`relative flex flex-col h-full min-h-0 ${
        compact
          ? 'rounded-2xl border border-slate-200 dark:border-neutral-800 bg-[#F9FAFB] dark:bg-[#171717] shadow-2xl overflow-hidden'
          : 'bg-transparent'
      }`}
    >
      {/* Quiet minimal top bar (Gemini / ChatGPT style) */}
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 h-14 border-b border-slate-200/70 dark:border-neutral-800/70 bg-white/80 dark:bg-[#171717]/85 backdrop-blur-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-full bg-teal-600/12 dark:bg-teal-400/15 flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100 whitespace-nowrap">
              المدرس الذكي
            </h2>
            <span className="hidden sm:inline text-slate-300 dark:text-neutral-700" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-neutral-400 truncate">
              {contextLabelAr}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="محادثة جديدة"
              title="محادثة جديدة"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors cursor-pointer min-h-[38px]"
            >
              <SquarePen className="w-4 h-4" />
              <span className="hidden sm:inline">محادثة جديدة</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المدرس الذكي"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Scrollable conversation stream */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="relative flex-1 overflow-y-auto px-4 sm:px-6"
      >
        <div className={`mx-auto w-full ${maxWidthClass} ${isEmpty ? 'min-h-full flex flex-col justify-center py-8' : 'py-6 sm:py-8 space-y-6'}`}>
          {historyLoading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400 dark:text-neutral-500">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">جاري فتح المحادثة...</span>
            </div>
          ) : isEmpty ? (
            <div className="space-y-8 view-enter">
              {/* Centered greeting inspired by Gemini & ChatGPT */}
              <div className="text-center space-y-2.5 max-w-lg mx-auto">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-teal-600/10 dark:bg-teal-400/12 flex items-center justify-center">
                  <GraduationCap className="w-6 h-6 text-teal-700 dark:text-teal-400" />
                </div>
                <h1 className={`${compact ? 'text-xl' : 'text-2xl sm:text-3xl'} font-semibold tracking-tight text-slate-900 dark:text-neutral-100`}>
                  بماذا أساعدك اليوم؟
                </h1>
                <p className="text-sm text-slate-500 dark:text-neutral-400 leading-relaxed">
                  اسألني عن أي قاعدة، مفردة، نص قراءة، أو سؤال شهادة في المنهج الليبي وسأشرح لك خطوة بخطوة.
                </p>
              </div>

              {/* Clean 2x2 starter prompt cards */}
              <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} gap-2.5 max-w-2xl mx-auto`}>
                {starterPrompts.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => sendMessage(item.prompt, item.mode)}
                      className="group text-right p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] hover:bg-slate-50 dark:hover:bg-[#2A2A2A] hover:border-slate-300 dark:hover:border-neutral-700 transition-all cursor-pointer flex items-start gap-3"
                    >
                      <Icon className="w-4 h-4 mt-0.5 shrink-0 text-teal-700 dark:text-teal-400 opacity-85 group-hover:opacity-100" />
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => {
              const isUser = m.role === 'user';
              const isLastAssistant = !isUser && idx === messages.length - 1;
              const prevPrompt = !isUser ? findPreviousUserPrompt(messages, idx) : null;

              if (isUser) {
                return (
                  <div key={m.id ?? idx} className="flex justify-start view-enter">
                    <div
                      dir="auto"
                      className="max-w-[85%] sm:max-w-[78%] rounded-3xl rounded-tr-lg px-5 py-3 text-[15px] leading-[1.7] whitespace-pre-wrap bg-slate-900 text-white dark:bg-[#2F2F2F] dark:text-[#ECECEC]"
                    >
                      {m.content}
                    </div>
                  </div>
                );
              }

              return (
                <article key={m.id ?? idx} className="group flex items-start gap-3.5 view-enter">
                  <div
                    aria-hidden="true"
                    className="w-8 h-8 rounded-full border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] flex items-center justify-center shrink-0 mt-0.5"
                  >
                    <GraduationCap className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <AssistantMessageBody content={m.content} />

                    {/* Subtle action row under each AI answer (always visible on latest reply like Gemini / ChatGPT) */}
                    <div
                      className={`flex items-center gap-1 pt-0.5 transition-opacity ${
                        isLastAssistant
                          ? 'opacity-100'
                          : 'opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleCopy(m.content, idx)}
                        aria-label="نسخ الرد"
                        title="نسخ الرد"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                      >
                        {copiedIdx === idx ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>نسخ</span>
                          </>
                        )}
                      </button>

                      {hasEnglishText(m.content) && (
                        <SpeakButton
                          id={`tutor-en-${contextKey}-${m.id ?? idx}`}
                          text={m.content}
                          extractEnglish
                          label="نطق الإنجليزية"
                          showLabel
                          size="sm"
                        />
                      )}

                      {isLastAssistant && !loading && (
                        <button
                          type="button"
                          onClick={() =>
                            sendMessage('اشرح هذا الرد بأسلوب أبسط وبخطوات أوضح.', 'simpler')
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>بسّط أكثر</span>
                        </button>
                      )}

                      {isLastAssistant && prevPrompt && !loading && (
                        <button
                          type="button"
                          onClick={() => sendMessage(prevPrompt)}
                          aria-label="إعادة توليد الإجابة"
                          title="إعادة توليد الإجابة"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إعادة</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}

          {/* Subtle Gemini / ChatGPT thinking pulse */}
          {loading && (
            <div className="flex items-start gap-3.5 view-enter" role="status" aria-live="polite">
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-full border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] flex items-center justify-center shrink-0"
              >
                <GraduationCap className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              </div>
              <div className="flex items-center gap-2.5 pt-2 text-sm text-slate-500 dark:text-neutral-400">
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400 animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400 animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400 animate-bounce" />
                </span>
                <span>يفكر ويكتب الشرح...</span>
              </div>
            </div>
          )}

          {error && errorKind === 'offline' && (
            <div
              role="status"
              className="rounded-2xl border border-slate-200 dark:border-neutral-700/80 bg-white dark:bg-[#212121] p-4 text-xs leading-relaxed space-y-1.5"
            >
              <p className="font-semibold text-slate-900 dark:text-neutral-100">{error}</p>
              <p className="text-slate-600 dark:text-neutral-300">
                اتبع الخطوات في ملف <span className="ltr font-mono-code">CLOUDFLARE_SETUP.md</span> ثم أضف رابط Worker في متغير{' '}
                <span className="ltr font-mono-code">VITE_API_BASE_URL</span> داخل إعدادات GitHub Actions وأعد تشغيل البناء.
              </p>
            </div>
          )}

          {error && errorKind !== 'offline' && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-800 dark:text-rose-200"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {lastRequest && (
                <button
                  type="button"
                  onClick={() => sendMessage(lastRequest.content, lastRequest.mode)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-neutral-900 text-rose-800 dark:text-rose-200 font-medium hover:bg-rose-100 dark:hover:bg-rose-950 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة المحاولة</span>
                </button>
              )}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Floating scroll-to-bottom button */}
        {showScrollBottom && (
          <button
            type="button"
            onClick={scrollToBottom}
            aria-label="النزول لآخر رسالة"
            className="sticky bottom-3 left-1/2 -translate-x-1/2 mx-auto flex items-center justify-center w-9 h-9 rounded-full border border-slate-200 dark:border-neutral-700 bg-white/95 dark:bg-[#2A2A2A]/95 text-slate-700 dark:text-neutral-200 shadow-md hover:bg-slate-100 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Floating rounded composer dock (ChatGPT / Gemini signature look) */}
      <div className="shrink-0 px-4 sm:px-6 pt-2 pb-4 sm:pb-5 bg-gradient-to-t from-[#F6F8FA] via-[#F6F8FA]/95 to-transparent dark:from-[#171717] dark:via-[#171717]/95 dark:to-transparent">
        <div className={`mx-auto w-full ${maxWidthClass} space-y-2`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="rounded-[26px] border border-slate-300/80 dark:border-neutral-700/80 bg-white dark:bg-[#2A2A2A] shadow-sm focus-within:border-slate-400 dark:focus-within:border-neutral-500 transition-colors px-4 pt-3 pb-2.5"
          >
            <label htmlFor={`tutor-input-${contextKey}`} className="sr-only">
              اكتب سؤالك للمدرس الذكي
            </label>
            <textarea
              ref={textareaRef}
              id={`tutor-input-${contextKey}`}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="اسأل المدرس الذكي عن أي درس أو قاعدة..."
              className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-slate-900 dark:text-[#ECECEC] placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none max-h-[180px]"
            />

            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                {quickModes.map((qm) => {
                  const Icon = qm.icon;
                  return (
                    <button
                      key={qm.label}
                      type="button"
                      disabled={loading}
                      onClick={() => sendMessage(qm.prompt, qm.mode)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-700/70 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap min-h-[34px]"
                    >
                      <Icon className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span>{qm.label}</span>
                    </button>
                  );
                })}
              </div>

              {loading ? (
                <button
                  type="button"
                  onClick={handleCancel}
                  aria-label="إيقاف الرد"
                  title="إيقاف الرد"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-[#ECECEC] dark:hover:bg-white text-white dark:text-[#171717] transition-colors cursor-pointer shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="إرسال السؤال"
                  title="إرسال"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-[#ECECEC] dark:hover:bg-white text-white dark:text-[#171717] disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-neutral-700 dark:disabled:text-neutral-500 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.25]" />
                </button>
              )}
            </div>
          </form>

          <p className="text-[11px] text-center text-slate-400 dark:text-neutral-500">
            يعتمد المدرس الذكي على محتوى الوحدة الأولى
            <span aria-hidden="true"> · </span>
            {statelessMode ? 'Cloudflare Workers' : 'المدرس الخصوصي'}
          </p>
        </div>
      </div>
    </div>
  );
}

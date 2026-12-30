import { useState, useEffect, useRef } from 'react';
import { Send, Trash2, Lightbulb, Sparkles, BookOpen, AlertCircle, Loader2, X } from 'lucide-react';
import { apiUrl } from '../utils/api';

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

export function TutorPanel({
  contextKey,
  contextLabelAr,
  lessonContext,
  initialDraft,
  onDraftConsumed,
  compact = false,
  onClose,
}: TutorPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<'offline' | 'error' | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setHistoryLoading(true);
    fetch(apiUrl(`/api/tutor/history?contextKey=${encodeURIComponent(contextKey)}`))
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      })
      .catch(() => {
        // Silent fallback to empty history list
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contextKey]);

  useEffect(() => {
    if (initialDraft) {
      setInput(initialDraft);
      onDraftConsumed?.();
    }
  }, [initialDraft, onDraftConsumed]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (
    textToSend?: string,
    mode?: 'explain' | 'hint' | 'simpler' | 'practice' | 'analyze'
  ) => {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    setError(null);
    setErrorKind(null);
    setLoading(true);
    if (!textToSend) setInput('');

    // Optimistic message preview
    const tempUserMsg: ChatMessage = { role: 'user', content };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await fetch(apiUrl('/api/tutor'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          contextKey,
          lessonContext,
          mode,
        }),
      });
      const isJson = (res.headers.get('content-type') ?? '').includes('application/json');
      const data = isJson ? await res.json() : null;
      if (!res.ok) {
        if (res.status === 404 || !isJson) {
          setErrorKind('offline');
          setError('المدرس الذكي بانتظار ربط الخادم الخلفي لتشغيل المحادثات.');
        } else {
          setErrorKind('error');
          setError(data?.error || 'حدث خطأ أثناء الاتصال بالمدرس الذكي.');
        }
        // Remove optimistic user message if request failed
        setMessages((prev) => prev.slice(0, -1));
        return;
      }
      if (!data) {
        setErrorKind('offline');
        setError('المدرس الذكي بانتظار ربط الخادم الخلفي لتشغيل المحادثات.');
        setMessages((prev) => prev.slice(0, -1));
        return;
      }
      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
      } else if (typeof data.reply === 'string') {
        setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
      }
    } catch {
      setErrorKind('error');
      setError('تعذر الاتصال بالخادم حالياً. تأكد من اتصالك وحاول مجدداً.');
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    try {
      await fetch(apiUrl(`/api/tutor/history?contextKey=${encodeURIComponent(contextKey)}`), {
        method: 'DELETE',
      });
      setMessages([]);
      setError(null);
    } catch {
      setError('تعذر مسح المحادثة.');
    }
  };

  const quickActions: { label: string; prompt: string; mode: 'hint' | 'simpler' | 'practice'; icon: typeof Lightbulb }[] = [
    {
      label: 'أعطني تلميحاً',
      prompt: `أعطني تلميحاً يساعدني على فهم أهم نقطة في ${contextLabelAr} دون إعطائي الحل مباشرة.`,
      mode: 'hint',
      icon: Lightbulb,
    },
    {
      label: 'اشرح بأسلوب أبسط',
      prompt: `اشرح لي ${contextLabelAr} بأسلوب أبسط مع مثال سهل من المنهج.`,
      mode: 'simpler',
      icon: BookOpen,
    },
    {
      label: 'أسئلة تدريبية إضافية',
      prompt: `أنشئ لي سؤالين تدريبيين قصيرين من ${contextLabelAr} لأختبر فهمي.`,
      mode: 'practice',
      icon: Sparkles,
    },
  ];

  return (
    <div
      className={`flex flex-col rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] overflow-hidden ${
        compact ? 'h-full' : 'min-h-[620px] max-h-[78vh]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-900/50">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100 truncate">
            المدرس الذكي — {contextLabelAr}
          </h2>
          <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
            المنهج الليبي · تبديل تلقائي بين النماذج عند الضغط
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="مسح المحادثة"
              title="مسح المحادثة"
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-200/60 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المدرس الذكي"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {historyLoading ? (
          <div className="flex items-center justify-center py-12 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin ml-2" />
            <span className="text-sm">جاري تحميل المحادثة...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800 dark:text-neutral-200">
              مرحباً بك! أنا مدرسك الخصوصي للغة الإنجليزية.
            </p>
            <p className="text-xs text-slate-500 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
              اسألني عن أي قاعدة، أو فقرة، أو حل تمرين في المنهج الليبي المرسل وسأشرح لك خطوة بخطوة. إذا سألت عن معلومة من خارج المنهج سأوضح لك ذلك بصراحة.
            </p>
          </div>
        ) : (
          messages.map((m, idx) => (
            <div
              key={m.id ?? idx}
              className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-teal-700 text-white dark:bg-[#2F2F2F] dark:text-[#ECECEC]'
                    : 'bg-slate-100 dark:bg-transparent text-slate-900 dark:text-[#ECECEC] border border-slate-200/70 dark:border-neutral-800/80'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="flex justify-end">
            <div className="inline-flex items-center gap-2 rounded-2xl px-4 py-3 bg-slate-100 dark:bg-[#2A2A2A] text-slate-600 dark:text-neutral-300 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>يكتب الشرح...</span>
            </div>
          </div>
        )}

        {error && errorKind === 'offline' && (
          <div
            role="status"
            className="rounded-xl border border-slate-200 dark:border-neutral-700/80 bg-slate-50 dark:bg-[#2A2A2A]/70 p-4 text-xs leading-relaxed space-y-1.5"
          >
            <p className="font-semibold text-slate-900 dark:text-neutral-100">
              {error}
            </p>
            <p className="text-slate-600 dark:text-neutral-300">
              جميع الدروس والقواعد والنصوص وأسئلة الشهادة (67 سؤالاً) متاحة وتعمل الآن بشكل كامل.
            </p>
            <p className="text-slate-500 dark:text-neutral-400">
              لصاحب الموقع: انشر الخادم عبر ملف render.yaml ثم أضف رابطه في متغير{' '}
              <span className="ltr font-mono-code">VITE_API_BASE_URL</span> داخل إعدادات GitHub Actions.
            </p>
          </div>
        )}

        {error && errorKind !== 'offline' && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick actions + input */}
      <div className="border-t border-slate-200 dark:border-neutral-800 p-3 bg-slate-50/60 dark:bg-neutral-900/40 space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.label}
                type="button"
                disabled={loading}
                onClick={() => sendMessage(qa.prompt, qa.mode)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:border-teal-600 dark:hover:border-teal-400 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Icon className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>{qa.label}</span>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor={`tutor-input-${contextKey}`} className="sr-only">
            اكتب سؤالك للمدرس الذكي
          </label>
          <input
            id={`tutor-input-${contextKey}`}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="اكتب سؤالك بالعربية أو الإنجليزية..."
            className="flex-1 min-w-0 rounded-2xl border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#2A2A2A] px-4 py-2.5 text-sm text-slate-900 dark:text-[#ECECEC] dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-teal-600/35 focus:border-teal-600 dark:focus:border-neutral-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="إرسال السؤال"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 dark:bg-[#ECECEC] dark:hover:bg-white dark:text-[#171717] disabled:bg-slate-300 dark:disabled:bg-neutral-700 dark:disabled:text-neutral-400 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">إرسال</span>
          </button>
        </form>
      </div>
    </div>
  );
}

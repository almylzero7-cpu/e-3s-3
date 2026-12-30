import { useState, useEffect, useRef } from 'react';
import { Send, Trash2, Lightbulb, Sparkles, BookOpen, AlertCircle, Loader2, X } from 'lucide-react';
import { apiUrl, isStaticOnlyHost } from '../utils/api';
import {
  TutorMode,
  answerFromCurriculum,
  clearLocalTutorHistory,
  loadLocalTutorHistory,
  saveLocalTutorHistory,
} from '../utils/localTutor';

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
  const [tutorMode, setTutorMode] = useState<'checking' | 'remote' | 'stateless-remote' | 'local'>('checking');
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    if (isStaticOnlyHost()) {
      setTutorMode('local');
      setMessages(loadLocalTutorHistory(contextKey));
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    fetch(apiUrl(`/api/tutor/history?contextKey=${encodeURIComponent(contextKey)}`))
      .then(async (res) => {
        const isJson = (res.headers.get('content-type') ?? '').includes('application/json');
        if (!res.ok || !isJson) {
          throw new Error('static-host');
        }
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (data?.stateless) {
          setTutorMode('stateless-remote');
          setMessages(loadLocalTutorHistory(contextKey));
        } else {
          setTutorMode('remote');
          if (Array.isArray(data.messages)) {
            setMessages(data.messages);
          }
        }
      })
      .catch(() => {
        if (!active) return;
        // Static GitHub Pages or offline: seamlessly run the built-in curriculum assistant
        setTutorMode('local');
        setMessages(loadLocalTutorHistory(contextKey));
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

  const replyLocally = (content: string, mode?: TutorMode) => {
    const reply = answerFromCurriculum({
      message: content,
      contextKey,
      contextLabelAr,
      lessonContext,
      mode,
    });
    const now = Date.now();
    setMessages((prev) => {
      const next: ChatMessage[] = [
        ...prev,
        { id: now, role: 'user', content },
        { id: now + 1, role: 'assistant', content: reply },
      ];
      saveLocalTutorHistory(
        contextKey,
        next.map((m, idx) => ({
          id: m.id ?? idx,
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.content,
        }))
      );
      return next;
    });
  };

  const sendMessage = async (textToSend?: string, mode?: TutorMode) => {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    setError(null);
    if (!textToSend) setInput('');

    // Built-in curriculum assistant mode (100% native on GitHub Pages)
    if (tutorMode === 'local') {
      replyLocally(content, mode);
      return;
    }

    const recentHistory = messages.slice(-8).map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content,
    }));

    setLoading(true);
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
          history: recentHistory,
        }),
      });
      const isJson = (res.headers.get('content-type') ?? '').includes('application/json');
      const data = isJson ? await res.json() : null;
      if (!res.ok) {
        if (res.status === 404 || !isJson || !data) {
          // Remove optimistic preview and seamlessly answer from curriculum
          setTutorMode('local');
          setMessages((prev) => prev.slice(0, -1));
          replyLocally(content, mode);
          return;
        }
        setError(data?.error || 'حدث خطأ أثناء الاتصال بالمدرس الذكي.');
        setMessages((prev) => prev.slice(0, -1));
        return;
      }
      if (!data) {
        setTutorMode('local');
        setMessages((prev) => prev.slice(0, -1));
        replyLocally(content, mode);
        return;
      }
      if (data.stateless && typeof data.reply === 'string') {
        const now = Date.now();
        setTutorMode('stateless-remote');
        setMessages((prev) => {
          const withoutTemp = prev.slice(0, -1);
          const next: ChatMessage[] = [
            ...withoutTemp,
            { id: now, role: 'user', content },
            { id: now + 1, role: 'assistant', content: data.reply },
          ];
          saveLocalTutorHistory(
            contextKey,
            next.map((m, idx) => ({
              id: m.id ?? idx,
              role: m.role === 'user' ? 'user' : 'assistant',
              content: m.content,
            }))
          );
          return next;
        });
      } else if (Array.isArray(data.messages)) {
        setMessages(data.messages);
      } else if (typeof data.reply === 'string') {
        setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
      }
    } catch {
      // Network/CORS unavailable — fall back cleanly to built-in curriculum assistant
      setTutorMode('local');
      setMessages((prev) => prev.slice(0, -1));
      replyLocally(content, mode);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    setError(null);
    if (tutorMode === 'local' || tutorMode === 'stateless-remote') {
      clearLocalTutorHistory(contextKey);
      setMessages([]);
      return;
    }
    try {
      await fetch(apiUrl(`/api/tutor/history?contextKey=${encodeURIComponent(contextKey)}`), {
        method: 'DELETE',
      });
      setMessages([]);
    } catch {
      clearLocalTutorHistory(contextKey);
      setMessages([]);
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

  const subtitle =
    tutorMode === 'local'
      ? 'مساعد المنهج الفوري · يعمل بدون خادم'
      : tutorMode === 'stateless-remote'
      ? 'الذكاء الاصطناعي المباشر · Groq (GPT-OSS / Qwen)'
      : 'المنهج الليبي · الذكاء الاصطناعي المباشر';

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
            {subtitle}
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
              مرحباً بك! أنا مساعدك الذكي لمنهج اللغة الإنجليزية.
            </p>
            <p className="text-xs text-slate-500 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
              اسألني عن أي قاعدة، أو تصريف فعل، أو درس (1 إلى 7)، أو رقم سؤال في أسئلة الشهادة وسأعطيك الشرح والإجابة فوراً من المنهج الليبي.
            </p>
            {tutorMode === 'local' && (
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {[
                  'اشرح الفرق بين pain و sore و hurt',
                  'ما تصريف الفعل break؟',
                  'اشرح قاعدة used to',
                  'سؤال 6 من أسئلة الشهادة',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => sendMessage(sample)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50 dark:bg-[#2A2A2A] text-xs text-slate-700 dark:text-neutral-200 hover:border-teal-600 dark:hover:border-neutral-500 transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          messages.map((m, idx) => (
            <div
              key={m.id ?? idx}
              className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}
            >
              <div
                dir="auto"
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

        {error && (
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

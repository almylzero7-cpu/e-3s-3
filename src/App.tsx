import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  FileText,
  HelpCircle,
  ClipboardCheck,
  Table2,
  MessageSquare,
  FolderOpen,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react';
import { AppSection, ProgressSnapshot, SourceImage } from './data/types';
import { LESSONS } from './data/lessons';
import { GRAMMAR_RULES } from './data/grammar';
import { calculateOverallProgress } from './utils/quizLogic';
import { apiUrl, isStaticOnlyHost } from './utils/api';
import {
  EMPTY_PROGRESS,
  applyGrammarMastery,
  applyLessonProgress,
  applyMistakeUpdate,
  applyQuizAttempt,
  loadLocalProgress,
  saveLocalProgress,
} from './utils/localProgress';
import { DashboardView } from './components/DashboardView';
import { LessonsView } from './components/LessonsView';
import { GrammarView } from './components/GrammarView';
import { ReadingView } from './components/ReadingView';
import { QuestionsView } from './components/QuestionsView';
import { ExamsView } from './components/ExamsView';
import { VerbsView } from './components/VerbsView';
import { SourcesView } from './components/SourcesView';
import { TutorPanel } from './components/TutorPanel';
import { SourceViewerModal } from './components/SourceViewerModal';

const NAV_ITEMS: { id: AppSection; label: string; icon: typeof BookOpen }[] = [
  { id: 'dashboard', label: 'نظرة عامة', icon: LayoutDashboard },
  { id: 'lessons', label: 'الدروس', icon: BookOpen },
  { id: 'grammar', label: 'القواعد', icon: GraduationCap },
  { id: 'reading', label: 'النصوص والقراءة', icon: FileText },
  { id: 'questions', label: 'الأسئلة المهمة', icon: HelpCircle },
  { id: 'exams', label: 'أسئلة الشهادة', icon: ClipboardCheck },
  { id: 'verbs', label: 'جداول الأفعال', icon: Table2 },
  { id: 'tutor', label: 'المدرس الذكي', icon: MessageSquare },
  { id: 'sources', label: 'أرشيف المصادر', icon: FolderOpen },
];

export default function App() {
  const [section, setSection] = useState<AppSection>('dashboard');
  const [subItemId, setSubItemId] = useState<string | undefined>(undefined);
  const [progress, setProgress] = useState<ProgressSnapshot>(EMPTY_PROGRESS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sourceModalImage, setSourceModalImage] = useState<SourceImage | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [backendMode, setBackendMode] = useState<'checking' | 'remote' | 'local'>('checking');

  // Dark / Light mode (defaults to calm dark AI workspace theme)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sanah_theme_v2') !== 'light';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('sanah_theme_v2', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  // Slide-over contextual tutor drawer state
  const [tutorDrawer, setTutorDrawer] = useState<{
    open: boolean;
    contextKey: string;
    label: string;
    contextText: string;
    draft?: string;
  }>({
    open: false,
    contextKey: 'general',
    label: 'الوحدة الأولى',
    contextText: 'المنهج الليبي للصف الثالث الثانوي — الوحدة الأولى.',
  });

  // Load persisted progress from SQLite backend, or silently fall back to localStorage on GitHub Pages
  useEffect(() => {
    if (isStaticOnlyHost()) {
      setBackendMode('local');
      setProgress(loadLocalProgress());
      setApiError(null);
      return;
    }
    fetch(apiUrl('/api/progress'))
      .then(async (res) => {
        const isJson = (res.headers.get('content-type') ?? '').includes('application/json');
        if (!res.ok || !isJson) throw new Error('static-host');
        return res.json();
      })
      .then((data: ProgressSnapshot) => {
        setBackendMode('remote');
        setProgress(data);
        setApiError(null);
      })
      .catch(() => {
        setBackendMode('local');
        setProgress(loadLocalProgress());
        setApiError(null);
      });
  }, []);

  const handleNavigate = useCallback((nextSection: AppSection, itemId?: string) => {
    setSection(nextSection);
    setSubItemId(itemId);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const commitLocalProgress = useCallback((updater: (prev: ProgressSnapshot) => ProgressSnapshot) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveLocalProgress(next);
      return next;
    });
  }, []);

  const handleSaveLessonProgress = useCallback(
    async (lessonId: string, currentStep: number, completed: boolean) => {
      if (backendMode === 'local') {
        commitLocalProgress((prev) => applyLessonProgress(prev, lessonId, currentStep, completed));
        return;
      }
      try {
        const res = await fetch(apiUrl('/api/progress/lesson'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lessonId, currentStep, completed }),
        });
        if (res.ok) {
          const data = await res.json();
          setProgress(data);
          return;
        }
        commitLocalProgress((prev) => applyLessonProgress(prev, lessonId, currentStep, completed));
      } catch {
        setBackendMode('local');
        commitLocalProgress((prev) => applyLessonProgress(prev, lessonId, currentStep, completed));
      }
    },
    [backendMode, commitLocalProgress]
  );

  const handleSaveGrammarMastery = useCallback(
    async (
      grammarId: string,
      score: number,
      total: number,
      mastered: boolean,
      skipped: boolean
    ) => {
      if (backendMode === 'local') {
        commitLocalProgress((prev) =>
          applyGrammarMastery(prev, grammarId, score, total, mastered, skipped)
        );
        return;
      }
      try {
        const res = await fetch(apiUrl('/api/progress/grammar'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ grammarId, score, total, mastered, skipped }),
        });
        if (res.ok) {
          const data = await res.json();
          setProgress(data);
          return;
        }
        commitLocalProgress((prev) =>
          applyGrammarMastery(prev, grammarId, score, total, mastered, skipped)
        );
      } catch {
        setBackendMode('local');
        commitLocalProgress((prev) =>
          applyGrammarMastery(prev, grammarId, score, total, mastered, skipped)
        );
      }
    },
    [backendMode, commitLocalProgress]
  );

  const handleRecordMistake = useCallback(
    async (questionId: string, topic: string, wrongAnswer: string, resolved: boolean) => {
      if (backendMode === 'local') {
        commitLocalProgress((prev) =>
          applyMistakeUpdate(prev, questionId, topic, wrongAnswer, resolved)
        );
        return;
      }
      try {
        const res = await fetch(apiUrl('/api/mistakes'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questionId, topic, wrongAnswer, resolved }),
        });
        if (res.ok) {
          const data = await res.json();
          setProgress(data);
          return;
        }
        commitLocalProgress((prev) =>
          applyMistakeUpdate(prev, questionId, topic, wrongAnswer, resolved)
        );
      } catch {
        setBackendMode('local');
        commitLocalProgress((prev) =>
          applyMistakeUpdate(prev, questionId, topic, wrongAnswer, resolved)
        );
      }
    },
    [backendMode, commitLocalProgress]
  );

  const handleResolveMistake = useCallback(
    async (questionId: string) => {
      if (backendMode === 'local') {
        commitLocalProgress((prev) => applyMistakeUpdate(prev, questionId, '', '', true));
        return;
      }
      try {
        const res = await fetch(apiUrl('/api/mistakes'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questionId, resolved: true }),
        });
        if (res.ok) {
          const data = await res.json();
          setProgress(data);
          return;
        }
        commitLocalProgress((prev) => applyMistakeUpdate(prev, questionId, '', '', true));
      } catch {
        setBackendMode('local');
        commitLocalProgress((prev) => applyMistakeUpdate(prev, questionId, '', '', true));
      }
    },
    [backendMode, commitLocalProgress]
  );

  const handleSaveAttempt = useCallback(
    async (payload: {
      quizId: string;
      quizTitle: string;
      score: number;
      total: number;
      weakTopics: string[];
      wrongItems: { questionId: string; topic: string; userAnswer: string }[];
      correctIds: string[];
    }) => {
      if (backendMode === 'local') {
        commitLocalProgress((prev) => applyQuizAttempt(prev, payload));
        return;
      }
      try {
        const res = await fetch(apiUrl('/api/quiz-attempts'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          setProgress(data);
          return;
        }
        commitLocalProgress((prev) => applyQuizAttempt(prev, payload));
      } catch {
        setBackendMode('local');
        commitLocalProgress((prev) => applyQuizAttempt(prev, payload));
      }
    },
    [backendMode, commitLocalProgress]
  );

  const openTutorWithContext = useCallback(
    (contextKey: string, label: string, contextText: string, draft?: string) => {
      setTutorDrawer({
        open: true,
        contextKey,
        label,
        contextText,
        draft,
      });
    },
    []
  );

  const stats = calculateOverallProgress(progress, LESSONS.length, GRAMMAR_RULES.length);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F6F8FA] dark:bg-[#171717] text-[#0F172A] dark:text-[#ECECEC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-l border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#0F0F0F] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-100 dark:border-neutral-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="text-right cursor-pointer"
          >
            <span className="block text-base font-bold text-slate-900 dark:text-neutral-50 whitespace-nowrap">
              سنة ثالثة علمي
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-neutral-400">
              منصة تعليمية لسنة ثالثة
            </span>
          </button>
        </div>

        <nav aria-label="التنقل الرئيسي" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800 dark:bg-neutral-800/90 dark:text-neutral-100'
                    : 'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800/60 hover:text-slate-900 dark:hover:text-neutral-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'questions' && stats.unresolvedMistakes > 0 && (
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                    {stats.unresolvedMistakes}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar footer progress + theme switch */}
        <div className="p-4 border-t border-slate-100 dark:border-neutral-800 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-neutral-400">تقدم الوحدة الأولى</span>
              <span className="font-semibold text-slate-900 dark:text-neutral-100 tabular-nums">
                {stats.overallPercent}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-neutral-800 overflow-hidden">
              <div
                className="h-full bg-teal-700 dark:bg-teal-400 transition-all duration-300"
                style={{ width: `${stats.overallPercent}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'الوضع الفاتح' : 'الوضع الليلي'}</span>
          </button>

          <p className="text-[11px] text-center text-slate-500 dark:text-neutral-400 leading-relaxed pt-1">
            من إعداد وبرمجة أويس العباس الحواسي
          </p>
        </div>
      </aside>

      {/* Mobile Top Bar (compact single row, well under 15% sticky cap) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-slate-200 dark:border-neutral-800/80 bg-white/95 dark:bg-[#0F0F0F]/95 backdrop-blur-xs flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="فتح القائمة"
          className="p-2 rounded-lg text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="text-base font-bold text-slate-900 dark:text-neutral-50 whitespace-nowrap cursor-pointer"
        >
          سنة ثالثة علمي
        </button>

        <button
          type="button"
          onClick={() => setDarkMode((d) => !d)}
          aria-label={darkMode ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الليلي'}
          className="p-2 rounded-lg text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 cursor-pointer"
        >
          {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 flex justify-start"
          onClick={() => setMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="قائمة التنقل"
        >
          <div
            className="w-72 max-w-[82vw] h-full bg-white dark:bg-[#0F0F0F] border-l border-slate-200 dark:border-neutral-800/80 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 h-14 border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-neutral-50">سنة ثالثة علمي</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="إغلاق القائمة"
                className="p-2 rounded-lg text-slate-600 dark:text-neutral-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-teal-50 text-teal-800 dark:bg-neutral-800/90 dark:text-neutral-100'
                        : 'text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-neutral-800 space-y-1.5 text-xs text-slate-500 dark:text-neutral-400">
              <div>
                نسبة الإنجاز: <strong className="tabular-nums text-slate-900 dark:text-neutral-100">{stats.overallPercent}%</strong>
              </div>
              <p className="text-[11px]">من إعداد وبرمجة أويس العباس الحواسي</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {apiError && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] px-4 py-2.5 text-xs text-slate-600 dark:text-neutral-300 flex items-center justify-between gap-3"
            >
              <span>{apiError}</span>
              <button
                type="button"
                onClick={() => setApiError(null)}
                aria-label="إخفاء التنبيه"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-neutral-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {section === 'dashboard' && (
            <DashboardView progress={progress} onNavigate={handleNavigate} />
          )}

          {section === 'lessons' && (
            <LessonsView
              initialLessonId={subItemId}
              progress={progress}
              onSaveLessonProgress={handleSaveLessonProgress}
              onRecordMistake={handleRecordMistake}
              onOpenSource={setSourceModalImage}
              onOpenTutorWithContext={openTutorWithContext}
            />
          )}

          {section === 'grammar' && (
            <GrammarView
              initialGrammarId={subItemId}
              progress={progress}
              onSaveGrammarMastery={handleSaveGrammarMastery}
              onRecordMistake={handleRecordMistake}
              onOpenSource={setSourceModalImage}
              onOpenTutorWithContext={openTutorWithContext}
            />
          )}

          {section === 'reading' && (
            <ReadingView
              onRecordMistake={handleRecordMistake}
              onOpenSource={setSourceModalImage}
              onOpenTutorWithContext={openTutorWithContext}
            />
          )}

          {section === 'questions' && (
            <QuestionsView
              initialFilter={subItemId}
              progress={progress}
              onResolveMistake={handleResolveMistake}
              onOpenTutorWithContext={openTutorWithContext}
            />
          )}

          {section === 'exams' && (
            <ExamsView
              initialExamId={subItemId}
              progress={progress}
              onSaveAttempt={handleSaveAttempt}
              onOpenSource={setSourceModalImage}
              onOpenTutorWithContext={openTutorWithContext}
            />
          )}

          {section === 'verbs' && <VerbsView />}

          {section === 'tutor' && (
            <div className="space-y-4 view-enter">
              <div className="space-y-1">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-50">
                  المدرس الخصوصي الذكي
                </h1>
                <p className="text-sm text-slate-600 dark:text-neutral-400">
                  اسأل عن أي قاعدة أو درس أو تصريف فعل أو سؤال من أسئلة الشهادة في الوحدة الأولى وسأشرح لك مباشرة خطوة بخطوة.
                </p>
              </div>
              <TutorPanel
                contextKey="general"
                contextLabelAr="الوحدة الأولى كاملة"
                lessonContext="الوحدة الأولى للصف الثالث الثانوي في ليبيا (الدروس 1، 4، 5، 6، 7 وجميع القواعد وجداول الأفعال)."
              />
            </div>
          )}

          {section === 'sources' && (
            <SourcesView onOpenSource={setSourceModalImage} />
          )}

          <footer className="mt-10 pt-5 border-t border-slate-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400">
            <span>سنة ثالثة علمي · منصة تعليمية لسنة ثالثة</span>
            <span className="font-medium text-slate-600 dark:text-neutral-300">
              من إعداد وبرمجة أويس العباس الحواسي
            </span>
          </footer>
        </div>
      </main>

      {/* Contextual AI Tutor Slide-over Drawer */}
      {tutorDrawer.open && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] flex justify-end"
          onClick={() => setTutorDrawer((prev) => ({ ...prev, open: false }))}
          role="dialog"
          aria-modal="true"
          aria-label="المدرس الذكي"
        >
          <div
            className="w-full max-w-lg h-full p-3 sm:p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <TutorPanel
              compact
              contextKey={tutorDrawer.contextKey}
              contextLabelAr={tutorDrawer.label}
              lessonContext={tutorDrawer.contextText}
              initialDraft={tutorDrawer.draft}
              onDraftConsumed={() => setTutorDrawer((prev) => ({ ...prev, draft: undefined }))}
              onClose={() => setTutorDrawer((prev) => ({ ...prev, open: false }))}
            />
          </div>
        </div>
      )}

      {/* Original Source Image Viewer Modal */}
      <SourceViewerModal
        image={sourceModalImage}
        onClose={() => setSourceModalImage(null)}
      />
    </div>
  );
}

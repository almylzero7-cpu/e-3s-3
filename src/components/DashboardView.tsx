import {
  BookOpen,
  FileText,
  GraduationCap,
  ClipboardCheck,
  HelpCircle,
  AlertTriangle,
  ArrowLeft,
  Table2,
  FolderOpen,
  MessageSquare,
} from 'lucide-react';
import { AppSection, ProgressSnapshot } from '../data/types';
import { LESSONS } from '../data/lessons';
import { GRAMMAR_RULES } from '../data/grammar';
import { READINGS } from '../data/readings';
import { QUESTIONS } from '../data/questions';
import { SOURCE_IMAGES } from '../data/sources';
import { CERTIFICATE_EXAM_QUESTIONS } from '../data/certificateExam';
import { calculateOverallProgress } from '../utils/quizLogic';

interface DashboardViewProps {
  progress: ProgressSnapshot;
  onNavigate: (section: AppSection, itemId?: string) => void;
}

export function DashboardView({ progress, onNavigate }: DashboardViewProps) {
  const stats = calculateOverallProgress(progress, LESSONS.length, GRAMMAR_RULES.length);
  const resumeLesson =
    LESSONS.find((l) => l.id === progress.lastVisitedLessonId) ?? LESSONS[0];
  const resumeLessonState = progress.completedLessons[resumeLesson.id];
  const recentAttempts = progress.quizAttempts.slice(0, 4);

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (stats.overallPercent / 100) * circumference;

  const sectionCards: {
    id: AppSection;
    titleAr: string;
    subtitleAr: string;
    meta: string;
    icon: typeof BookOpen;
  }[] = [
    {
      id: 'lessons',
      titleAr: 'الدروس التفاعلية',
      subtitleAr: 'شرح مبسط ومتدرج مع أسئلة فهم بعد كل فقرة.',
      meta: `${stats.lessonsCompleted} / ${LESSONS.length} مكتمل`,
      icon: BookOpen,
    },
    {
      id: 'grammar',
      titleAr: 'القواعد',
      subtitleAr: 'صفحة مستقلة لكل قاعدة مع الأخطاء الشائعة واختبار فوري.',
      meta: `${stats.grammarCompleted} / ${GRAMMAR_RULES.length} متقن`,
      icon: GraduationCap,
    },
    {
      id: 'reading',
      titleAr: 'النصوص والقراءة',
      subtitleAr: 'النصوص الأصلية كاملة مع الترجمة وتمرين كلمات الربط.',
      meta: `${READINGS.length} نصوص أصلية`,
      icon: FileText,
    },
    {
      id: 'questions',
      titleAr: 'الأسئلة المهمة',
      subtitleAr: 'أسئلة كتاب الواجب مصنفة مع الحل خطوة بخطوة.',
      meta: `${QUESTIONS.length} سؤال`,
      icon: HelpCircle,
    },
    {
      id: 'exams',
      titleAr: 'أسئلة الشهادة',
      subtitleAr: '67 سؤالاً كاملاً مع الحل والشرح المباشر.',
      meta: `${CERTIFICATE_EXAM_QUESTIONS.length} سؤال · ${progress.quizAttempts.length} محاولات`,
      icon: ClipboardCheck,
    },
    {
      id: 'verbs',
      titleAr: 'جداول الأفعال',
      subtitleAr: 'جميع الأفعال المنتظمة والشاذة من الملفات المرسلة.',
      meta: 'بحث واختبار سريع',
      icon: Table2,
    },
    {
      id: 'tutor',
      titleAr: 'المدرس الذكي',
      subtitleAr: 'اسأل عن أي قاعدة أو تمرين واحصل على شرح وتلميحات.',
      meta: 'سياق المنهج الليبي',
      icon: MessageSquare,
    },
    {
      id: 'sources',
      titleAr: 'أرشيف المصادر الأصلية',
      subtitleAr: 'جميع الصفحات والصور التي أرسلتها للمراجعة المباشرة.',
      meta: `${SOURCE_IMAGES.length} صفحة أصلية`,
      icon: FolderOpen,
    },
  ];

  return (
    <div className="space-y-8 view-enter">
      {/* Main Hero Overview Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              منصة تعليمية لسنة ثالثة · الوحدة الأولى
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-neutral-50 leading-tight [text-wrap:balance]">
              سنة ثالثة علمي
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-neutral-300 leading-relaxed max-w-2xl">
              منصة تعليمية لسنة ثالثة مبنية على محتوى كتاب الحصة وكتاب الواجب والملفات الرسمية. ادرس بخطوات هادئة، افهم القواعد بعمق، وتدرّب على أسئلة الشهادة قبل الامتحان النهائي.
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-neutral-400">
              من إعداد وبرمجة أويس العباس الحواسي
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('lessons', resumeLesson.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  {resumeLessonState && !resumeLessonState.completed
                    ? `استكمل الدرس ${resumeLesson.number}: ${resumeLesson.titleAr}`
                    : `ابدأ الدرس ${resumeLesson.number}: ${resumeLesson.titleAr}`}
                </span>
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('exams')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 dark:border-neutral-700 text-slate-800 dark:text-neutral-100 hover:bg-slate-50 dark:hover:bg-neutral-800 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>أسئلة الشهادة</span>
              </button>
            </div>
          </div>

          {/* Progress Ring */}
          <div className="lg:col-span-4 flex items-center lg:justify-end gap-5 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-r border-slate-100 dark:border-neutral-800/80 lg:pr-8">
            <div className="relative w-24 h-24 shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-slate-100 dark:text-neutral-800"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="text-teal-700 dark:text-teal-400 transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-bold text-slate-900 dark:text-neutral-100 tabular-nums">
                  {stats.overallPercent}%
                </span>
              </div>
            </div>
            <div className="space-y-1.5 text-sm">
              <p className="font-semibold text-slate-900 dark:text-neutral-100">نسبة إنجاز الوحدة</p>
              <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                الدروس: {stats.lessonsCompleted} من {LESSONS.length}
              </p>
              <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                القواعد: {stats.grammarCompleted} من {GRAMMAR_RULES.length}
              </p>
              <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                أخطاء للمراجعة: {stats.unresolvedMistakes}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Mistake Review Callout (only shown if mistakes exist) */}
      {stats.unresolvedMistakes > 0 && (
        <section className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                لديك {stats.unresolvedMistakes} سؤال مسجل في قائمة الأخطاء للمراجعة
              </h2>
              <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
                مراجعة الأسئلة التي أخطأت فيها تساعدك على تثبيت القاعدة وتجنب تكرارها في الامتحان.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('questions', 'mistakes')}
            className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            راجع الأخطاء الآن
          </button>
        </section>
      )}

      {/* Main Navigation Grid */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100">أقسام المنصة</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {sectionCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="group text-right rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] p-5 hover:border-teal-600/60 dark:hover:border-teal-500/60 transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-neutral-800 flex items-center justify-center text-teal-700 dark:text-teal-400 group-hover:bg-teal-700 group-hover:text-white dark:group-hover:bg-teal-500 dark:group-hover:text-slate-950 transition-colors">
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-neutral-100">
                    {card.titleAr}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
                    {card.subtitleAr}
                  </p>
                </div>
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400 tabular-nums">
                  {card.meta}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Exam Attempts */}
      {recentAttempts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100">آخر نتائج الاختبارات</h2>
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              عرض الكل
            </button>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#212121] divide-y divide-slate-100 dark:divide-neutral-800">
            {recentAttempts.map((att) => {
              const pct = att.total > 0 ? Math.round((att.score / att.total) * 100) : 0;
              return (
                <div key={att.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-neutral-100">{att.quizTitle}</p>
                    <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                      {new Date(att.createdAt).toLocaleDateString('ar-LY')}
                      {att.weakTopics.length > 0 && ` · للمراجعة: ${att.weakTopics.join('، ')}`}
                    </p>
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-slate-900 dark:text-neutral-100">
                    {att.score} / {att.total}{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-neutral-400">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

import { LESSONS } from '../data/lessons';
import { GRAMMAR_RULES } from '../data/grammar';
import { READINGS, LINKING_WORDS_TABLE } from '../data/readings';
import { QUESTIONS } from '../data/questions';
import { CERTIFICATE_EXAM_QUESTIONS } from '../data/certificateExam';
import { VERBS } from '../data/verbs';
import { GrammarRule, Lesson, QuestionItem, VerbEntry } from '../data/types';

export type TutorMode = 'explain' | 'hint' | 'simpler' | 'practice' | 'analyze';

export interface LocalTutorInput {
  message: string;
  contextKey: string;
  contextLabelAr?: string;
  lessonContext?: string;
  mode?: TutorMode;
}

export interface LocalTutorMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

const ALL_QUESTIONS: QuestionItem[] = [...QUESTIONS, ...CERTIFICATE_EXAM_QUESTIONS];

/** Normalize Arabic & English text for forgiving keyword search. */
export function normalizeQuery(input: string): string {
  return input
    .toLowerCase()
    // Remove Arabic diacritics (tashkeel) and tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Normalize Arabic letter variants
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // Replace punctuation with spaces
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'ما', 'هو', 'هي', 'هم', 'من', 'في', 'عن', 'على', 'الي', 'إلى', 'كيف', 'متى', 'اين', 'أين', 'لماذا',
  'لي', 'لنا', 'لو', 'هل', 'هذا', 'هذه', 'ذلك', 'تلك', 'مع', 'او', 'أو', 'و', 'ان', 'أن', 'يا',
  'اشرح', 'شرح', 'اعطني', 'أعطني', 'اريد', 'أريد', 'ممكن', 'ساعدني', 'قاعده', 'قاعدة', 'درس',
  'الدرس', 'سوال', 'سؤال', 'اسيله', 'اسئله', 'أسئلة', 'الوحده', 'الوحدة', 'الاولى', 'الأولى', 'مثال', 'امثله',
  'أمثلة', 'باسلوب', 'بأسلوب', 'ابسط', 'أبسط', 'فهم', 'معني', 'معنى', 'الفرق', 'بين',
  'what', 'is', 'are', 'the', 'a', 'an', 'in', 'on', 'of', 'for', 'to', 'how', 'why', 'when',
  'explain', 'give', 'me', 'tell', 'about', 'can', 'you', 'please', 'example', 'rule',
]);

function extractTokens(text: string): string[] {
  const norm = normalizeQuery(text);
  const raw = norm.split(' ').filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  const out = new Set<string>();
  for (const token of raw) {
    out.add(token);
    if (token.startsWith('ال') && token.length >= 4) {
      out.add(token.slice(2));
    }
  }
  return Array.from(out);
}

function findMatchingLesson(contextKey: string, queryNorm: string): Lesson | undefined {
  const byKey = LESSONS.find((l) => contextKey.includes(l.id));
  if (byKey && !queryNorm) return byKey;

  const lessonNumMatch = queryNorm.match(/(?:درس|الدرس|lesson)\s*([1-7])/i);
  if (lessonNumMatch) {
    const found = LESSONS.find((l) => l.number === lessonNumMatch[1]);
    if (found) return found;
  }

  const lessonKeywords: Record<string, string[]> = {
    'lesson-1': ['accidents', 'accident', 'حوادث', 'اصابات', 'علاج', 'مفاصل', 'bandage', 'wrist', 'ankle', 'elbow', 'knee', 'shoulder', 'swallow', 'sneeze', 'cough', 'faint', 'breathe', 'wb5c', 'wb 5'],
    'lesson-4': ['killer', 'smoking', 'smoke', 'cigarettes', 'passive', 'تدخين', 'سجائر', 'سلبي', '114000', '114', 'قاتل'],
    'lesson-5': ['healthy habits', 'عادات', 'صحيه', 'نوم', 'sleep', 'breakfast', 'water', 'dentist', 'coffee', 'tea'],
    'lesson-6': ['now and then', 'الان والماضي', 'الآن والماضي'],
    'lesson-7': ['eating healthily', 'سمير رمزي', 'samir ramzi', 'diabetics', 'diabetic', 'سكري', 'overweight', 'اكل صحي', 'الأكل الصحي'],
  };

  for (const lesson of LESSONS) {
    const kws = lessonKeywords[lesson.id] ?? [];
    if (kws.some((kw) => queryNorm.includes(normalizeQuery(kw)))) {
      return lesson;
    }
  }
  return byKey;
}

function findMatchingGrammar(contextKey: string, queryNorm: string): GrammarRule | undefined {
  // Check more specific combined rule first
  if (
    queryNorm.includes('while') ||
    queryNorm.includes('when') ||
    queryNorm.includes('ربط') ||
    queryNorm.includes('wb7b') ||
    queryNorm.includes('wb 7') ||
    (queryNorm.includes('بسيط') && queryNorm.includes('مستمر')) ||
    (queryNorm.includes('simple') && queryNorm.includes('continuous'))
  ) {
    return GRAMMAR_RULES.find((g) => g.id === 'past-simple-continuous');
  }
  if (queryNorm.includes('past continuous') || queryNorm.includes('مستمر') || queryNorm.includes('was') || queryNorm.includes('were')) {
    return GRAMMAR_RULES.find((g) => g.id === 'past-continuous');
  }
  if (queryNorm.includes('past simple') || queryNorm.includes('ماضي بسيط') || queryNorm.includes('الماضي البسيط') || queryNorm.includes('didn')) {
    return GRAMMAR_RULES.find((g) => g.id === 'past-simple');
  }
  if (
    queryNorm.includes('phrasal') ||
    queryNorm.includes('مركبه') ||
    queryNorm.includes('مركبة') ||
    queryNorm.includes('اشباه الجمل') ||
    queryNorm.includes('give up') ||
    queryNorm.includes('turn on') ||
    queryNorm.includes('turn off') ||
    queryNorm.includes('turn down') ||
    queryNorm.includes('take up') ||
    queryNorm.includes('try on') ||
    queryNorm.includes('wb12a')
  ) {
    return GRAMMAR_RULES.find((g) => g.id === 'phrasal-verbs');
  }
  if (
    queryNorm.includes('prefix') ||
    queryNorm.includes('بادئات') ||
    queryNorm.includes('بادئه') ||
    queryNorm.includes('منفيه') ||
    queryNorm.includes('عكس الصفات') ||
    queryNorm.includes('illegal') ||
    queryNorm.includes('impolite') ||
    queryNorm.includes('irregular') ||
    queryNorm.includes('unhealthy')
  ) {
    return GRAMMAR_RULES.find((g) => g.id === 'prefixes');
  }
  if (
    queryNorm.includes('quantifier') ||
    queryNorm.includes('محددات') ||
    queryNorm.includes('كميه') ||
    queryNorm.includes('معدود') ||
    queryNorm.includes('a few') ||
    queryNorm.includes('a little') ||
    queryNorm.includes('plenty of') ||
    queryNorm.includes('many') ||
    queryNorm.includes('much')
  ) {
    return GRAMMAR_RULES.find((g) => g.id === 'quantifiers');
  }
  if (
    queryNorm.includes('used to') ||
    queryNorm.includes('use to') ||
    queryNorm.includes('مقارنه') ||
    queryNorm.includes('comparative') ||
    queryNorm.includes('as easy as') ||
    queryNorm.includes('اعتاد') ||
    queryNorm.includes('wb17b')
  ) {
    return GRAMMAR_RULES.find((g) => g.id === 'used-to');
  }

  return GRAMMAR_RULES.find((g) => contextKey.includes(g.id));
}

function findMatchingVerbs(queryNorm: string): VerbEntry[] {
  const isVerbIntent =
    queryNorm.includes('تصريف') ||
    queryNorm.includes('تصاريف') ||
    queryNorm.includes('ماضي') ||
    queryNorm.includes('فعل') ||
    queryNorm.includes('verb') ||
    queryNorm.includes('past of') ||
    queryNorm.includes('pp') ||
    queryNorm.includes('participle') ||
    /^[a-z]{2,14}$/.test(queryNorm);

  if (!isVerbIntent) return [];

  const tokens = extractTokens(queryNorm);
  const exactMatches: VerbEntry[] = [];
  for (const verb of VERBS) {
    const baseClean = verb.base.split(' ')[0].toLowerCase();
    const pastParts = verb.past.toLowerCase().split(/[\/,]/).map((s) => s.trim());
    const ppParts = verb.pp.toLowerCase().replace(/\(.*?\)/g, '').split(/[\/,]/).map((s) => s.trim());
    const arClean = normalizeQuery(verb.ar);

    if (
      tokens.some(
        (t) =>
          t === baseClean ||
          pastParts.includes(t) ||
          ppParts.includes(t) ||
          (t.length >= 3 && arClean.split(/\s+/).includes(t))
      )
    ) {
      exactMatches.push(verb);
    }
  }
  return exactMatches.slice(0, 4);
}

function findCertificateQuestionByNumber(queryNorm: string): QuestionItem | undefined {
  const m =
    queryNorm.match(/(?:cert|شهاده|سوال|سؤال|رقم|#)\s*[-:]?\s*(\d{1,2})\b/) ??
    queryNorm.match(/^\s*(\d{1,2})\s*$/);
  if (!m) return undefined;
  const num = Number(m[1]);
  if (num < 1 || num > CERTIFICATE_EXAM_QUESTIONS.length) return undefined;
  return CERTIFICATE_EXAM_QUESTIONS.find((q) => q.id === `cert-${num}`);
}

function findBestMatchingQuestions(queryNorm: string, tokens: string[], limit = 3): QuestionItem[] {
  if (tokens.length === 0) return [];
  const scored: { q: QuestionItem; score: number }[] = [];
  for (const q of ALL_QUESTIONS) {
    const hay = normalizeQuery(
      `${q.promptEn} ${q.promptAr ?? ''} ${q.answer} ${q.explanationAr} ${q.topic} ${q.sourceRef}`
    );
    let score = 0;
    for (const token of tokens) {
      if (token.length < 2) continue;
      if (hay.includes(token)) {
        score += token.length >= 5 ? 3 : 1;
      }
    }
    if (queryNorm.length >= 12 && hay.includes(queryNorm)) {
      score += 10;
    }
    if (score > 0) {
      scored.push({ q, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).filter((s) => s.score >= 3).map((s) => s.q);
}

const ltr = (text: string) => `\u2066${text}\u2069`;

function formatVerb(v: VerbEntry): string {
  const kind = v.type === 'irregular' ? 'فعل شاذ' : 'فعل منتظم';
  const note = v.noteAr ? `\n  ملاحظة: ${v.noteAr}` : '';
  return `• ${ltr(`${v.base} → ${v.past} → ${v.pp}`)}\n  المعنى: ${v.ar} (${kind})${note}`;
}

function formatGrammar(rule: GrammarRule, simpler = false): string {
  const lines: string[] = [
    `${rule.titleAr} (${ltr(rule.titleEn)})`,
    ltr(rule.bookRef),
    '',
    rule.summaryAr,
  ];
  if (!simpler && rule.whenToUseAr.length > 0) {
    lines.push('', 'متى نستخدمها:');
    for (const u of rule.whenToUseAr.slice(0, 4)) {
      lines.push(`• ${u}`);
    }
  }
  lines.push('', 'الصيغة الأساسية:');
  for (const f of rule.formulas.slice(0, simpler ? 2 : 4)) {
    lines.push(`• ${f.labelAr}: ${ltr(f.formula)}\n  مثال: ${ltr(f.exampleEn)} — ${f.exampleAr}`);
  }
  if (rule.commonMistakes.length > 0) {
    const m = rule.commonMistakes[0];
    lines.push('', 'انتبه لهذا الخطأ الشائع:', `• خطأ: ${ltr(m.wrong)}`, `• صواب: ${ltr(m.correct)}`, `• السبب: ${m.reasonAr}`);
  }
  return lines.join('\n');
}

function formatLesson(lesson: Lesson, simpler = false): string {
  const lines: string[] = [
    `الدرس ${lesson.number}: ${lesson.titleAr} (${ltr(lesson.titleEn)})`,
    ltr(lesson.bookRef),
    '',
    lesson.summaryAr,
  ];
  const exampleStep = lesson.steps.find((s) => s.examples && s.examples.length > 0);
  const bulletStep = lesson.steps.find((s) => s.bullets && s.bullets.length > 0);
  if (bulletStep?.bullets) {
    lines.push('', `${bulletStep.titleAr}:`);
    for (const b of bulletStep.bullets.slice(0, simpler ? 3 : 5)) {
      lines.push(`• ${ltr(b.en)} — ${b.ar}`);
    }
  }
  if (exampleStep?.examples) {
    lines.push('', 'أهم الأمثلة من المنهج:');
    for (const ex of exampleStep.examples.slice(0, simpler ? 3 : 5)) {
      lines.push(`• ${ltr(ex.en)}\n  ${ex.ar}`);
    }
  }
  return lines.join('\n');
}

function formatQuestionWithAnswer(q: QuestionItem): string {
  const typeLabel = q.type === 'tf' ? 'صح / خطأ' : q.type === 'mcq' ? 'اختيار من متعدد' : 'تدريب';
  const lines: string[] = [
    `[${q.sourceRef} · ${typeLabel}]`,
    ltr(q.promptEn),
  ];
  if (q.options && q.options.length > 0 && q.type === 'mcq') {
    lines.push(`الخيارات: ${ltr(q.options.join(' | '))}`);
  }
  lines.push(`الإجابة الصحيحة: ${ltr(q.answer)}`, `الشرح: ${q.explanationAr}`);
  return lines.join('\n');
}

function pickContextQuestions(contextKey: string, queryNorm: string, count = 2): QuestionItem[] {
  const rule = findMatchingGrammar(contextKey, queryNorm);
  if (rule && rule.quizQuestionIds.length > 0) {
    const found = QUESTIONS.filter((q) => rule.quizQuestionIds.includes(q.id));
    if (found.length > 0) return found.slice(0, count);
  }
  const lesson = findMatchingLesson(contextKey, queryNorm);
  if (lesson && lesson.finalQuizIds.length > 0) {
    const found = QUESTIONS.filter((q) => lesson.finalQuizIds.includes(q.id));
    if (found.length > 0) return found.slice(0, count);
  }
  // Pick a deterministic pair from certificate exam + practice questions
  const seed = Math.abs(
    Array.from(`${contextKey}:${queryNorm}`).reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)
  );
  const pool = [...CERTIFICATE_EXAM_QUESTIONS.slice(0, 20), ...QUESTIONS.slice(0, 12)];
  const first = pool[seed % pool.length];
  const second = pool[(seed + 5) % pool.length];
  return first.id === second.id ? [first] : [first, second];
}

function buildHintResponse(contextKey: string, queryNorm: string, contextLabelAr?: string): string {
  const rule = findMatchingGrammar(contextKey, queryNorm);
  if (rule) {
    const tip = rule.commonMistakes[0]
      ? `تجنب هذا الخطأ: ${rule.commonMistakes[0].reasonAr}`
      : rule.whenToUseAr[0] ?? rule.summaryAr;
    return [
      `تلميح سريع حول ${rule.titleAr}:`,
      `• ركّز على الصيغة: ${rule.formulas[0]?.formula ?? ''}`,
      `• ${tip}`,
      'حاول حل السؤال بنفسك ثم أرسل رقم السؤال أو الجملة للتأكد من إجابتك.',
    ].join('\n');
  }
  const lesson = findMatchingLesson(contextKey, queryNorm);
  if (lesson) {
    const callout = lesson.steps.find((s) => s.calloutAr)?.calloutAr;
    return [
      `تلميح للدرس ${lesson.number} (${lesson.titleAr}):`,
      `• ${callout ?? lesson.summaryAr}`,
      'فكّر في الكلمة المفتاحية داخل الجملة قبل اختيار الإجابة.',
    ].join('\n');
  }
  return [
    `تلميح عام (${contextLabelAr || 'الوحدة الأولى'}):`,
    '• في pain / sore / hurt: بعد a/the نختار pain، وبعد is/are نختار sore، وبعد الفاعل نختار hurts.',
    '• في while / when: بعد while نضع was/were + ing، وبعد when نضع الماضي البسيط.',
    '• في الأفعال المركبة: الضمير (it / them) يأتي دائماً بين الفعل وحرف الجر (give it up).',
  ].join('\n');
}

function buildPracticeResponse(contextKey: string, queryNorm: string, contextLabelAr?: string): string {
  const picked = pickContextQuestions(contextKey, queryNorm, 2);
  const lines: string[] = [
    `سؤالان تدريبيان من المنهج (${contextLabelAr || 'الوحدة الأولى'}):`,
    '',
  ];
  picked.forEach((q, idx) => {
    lines.push(`${idx + 1}) ${q.promptEn}`);
    if (q.options && q.options.length > 0) {
      lines.push(`   الخيارات: ${q.options.join(' / ')}`);
    }
    lines.push('');
  });
  lines.push('الإجابات للمراجعة بعد المحاولة:');
  picked.forEach((q, idx) => {
    lines.push(`${idx + 1}) ${q.answer} — ${q.explanationAr}`);
  });
  return lines.join('\n');
}

/**
 * Generates an instant, accurate curriculum-grounded answer directly in the browser
 * (works 100% natively on GitHub Pages without any external server or API key).
 */
export function answerFromCurriculum(input: LocalTutorInput): string {
  const rawMessage = input.message.trim();
  const queryNorm = normalizeQuery(rawMessage);
  const tokens = extractTokens(rawMessage);

  // 1. Explicit quick-action modes
  if (input.mode === 'hint') {
    return buildHintResponse(input.contextKey, queryNorm, input.contextLabelAr);
  }
  if (input.mode === 'practice') {
    return buildPracticeResponse(input.contextKey, queryNorm, input.contextLabelAr);
  }
  if (input.mode === 'simpler') {
    const rule = findMatchingGrammar(input.contextKey, queryNorm);
    if (rule) return formatGrammar(rule, true);
    const lesson = findMatchingLesson(input.contextKey, queryNorm);
    if (lesson) return formatLesson(lesson, true);
    return [
      'ملخص بسيط جداً لأهم 3 قواعد في الوحدة الأولى:',
      '1) pain / sore / hurt: the pain (اسم) · is/are sore (صفة) · back hurts (فعل).',
      '2) while + was/were V-ing | when + ماضي بسيط.',
      '3) الأفعال المركبة مع الضمير: Turn it off (وليس Turn off it).',
      '4) used to: في الإثبات used to، وبعد did / didn’t نكتب use to بدون d.',
    ].join('\n');
  }

  // 2. Greetings
  if (/^(مرحبا|اهلا|سلام|السلام عليكم|هلا|صباح|مساء|hi|hello|hey)\b/.test(queryNorm)) {
    return [
      'أهلاً بك في مساعد المنهج لـ «سنة ثالثة علمي»!',
      'أعمل مباشرة من داخل الموقع لشرح دروس الوحدة الأولى، القواعد، تصاريف الأفعال، وأسئلة الشهادة (67 سؤالاً).',
      '',
      'جرب أن تسأل مثلاً:',
      '• اشرح الفرق بين pain و sore و hurt',
      '• ما تصريف الفعل break؟',
      '• اشرح قاعدة used to',
      '• سؤال 6 من أسئلة الشهادة',
    ].join('\n');
  }

  // 3. Direct Certificate Exam question lookup (e.g., "سؤال 6", "#14")
  const certQ = findCertificateQuestionByNumber(queryNorm);
  if (certQ) {
    return formatQuestionWithAnswer(certQ);
  }

  // 4. Pain / sore / hurt quick distinction
  if (
    queryNorm.includes('pain') ||
    queryNorm.includes('sore') ||
    queryNorm.includes('hurt') ||
    queryNorm.includes('الم') ||
    queryNorm.includes('مؤلم')
  ) {
    return [
      'الفرق السريع بين pain و sore و hurt (الدرس الأول — WB 5.C):',
      '• pain (اسم — ألم): غالباً تسبقه أداة a أو the.\n  مثال: Where exactly is the pain?',
      '• sore (صفة — مؤلم / ملتهب): تأتي بعد is / are أو قبل اسم.\n  مثال: My eyes are sore.',
      '• hurt (فعل — يؤلم، الماضي: hurt): يأتي بعد الفاعل ويأخذ s مع المفرد.\n  مثال: My back hurts all the time.',
    ].join('\n');
  }

  // 5. Linking words table
  if (
    queryNorm.includes('linking') ||
    queryNorm.includes('ربط') ||
    queryNorm.includes('كلمات الربط') ||
    queryNorm.includes('furthermore') ||
    queryNorm.includes('in my opinion') ||
    queryNorm.includes('consequently') ||
    queryNorm.includes('therefore')
  ) {
    const lines = ['مجموعات كلمات الربط (الدرس السابع — Writing Tip):', ''];
    for (const group of LINKING_WORDS_TABLE) {
      lines.push(`• ${group.categoryAr} (${group.categoryEn}):`);
      lines.push(`  ${group.items.map((i) => i.en).join(' | ')}`);
    }
    return lines.join('\n');
  }

  // 6. Verb conjugation lookup (before generic grammar match when user asks for a verb)
  const verbMatches = findMatchingVerbs(queryNorm);
  if (verbMatches.length > 0 && (queryNorm.includes('تصريف') || queryNorm.includes('ماضي') || queryNorm.includes('verb') || queryNorm.includes('past of') || tokens.length <= 2)) {
    return ['تصريف الفعل من جداول المنهج:', '', ...verbMatches.map(formatVerb)].join('\n');
  }

  // 7. Grammar rule lookup (only match from query, not forced context fallback yet)
  const grammarFromQuery = findMatchingGrammar('', queryNorm);
  if (grammarFromQuery) {
    return formatGrammar(grammarFromQuery, false);
  }

  // 8. Lesson lookup from query
  const lessonFromQuery = findMatchingLesson('', queryNorm);
  if (lessonFromQuery) {
    return formatLesson(lessonFromQuery, false);
  }

  // 9. Exact or strong match in Questions & Certificate Exam bank
  const questionMatches = findBestMatchingQuestions(queryNorm, tokens, 2);
  if (questionMatches.length > 0) {
    const lines = ['أقرب إجابة من بنك أسئلة المنهج وأسئلة الشهادة:', ''];
    questionMatches.forEach((q, i) => {
      if (i > 0) lines.push('');
      lines.push(formatQuestionWithAnswer(q));
    });
    return lines.join('\n');
  }

  // 10. Reading passage summary lookup
  if (queryNorm.includes('قطعه') || queryNorm.includes('نص') || queryNorm.includes('قراءه') || queryNorm.includes('reading')) {
    const lines = ['ملخص نصوص القراءة في الوحدة الأولى:', ''];
    for (const r of READINGS) {
      lines.push(`• ${r.titleAr} (${r.bookRef}):`);
      lines.push(`  ${r.mainIdeasAr[0]}`);
    }
    return lines.join('\n');
  }

  // 11. Verb match fallback for longer queries
  if (verbMatches.length > 0) {
    return ['وجدت هذه الأفعال المطابقة في جداول المنهج:', '', ...verbMatches.map(formatVerb)].join('\n');
  }

  // 12. Context fallback if the user asked a short follow-up inside a lesson/grammar drawer
  if (input.contextKey && input.contextKey !== 'general') {
    const ctxGrammar = findMatchingGrammar(input.contextKey, '');
    if (ctxGrammar) return formatGrammar(ctxGrammar, true);
    const ctxLesson = findMatchingLesson(input.contextKey, '');
    if (ctxLesson) return formatLesson(ctxLesson, true);
  }

  // 13. Honest out-of-curriculum / no-match response with helpful prompts
  return [
    'لم أجد إجابة مطابقة تماماً لهذا السؤال داخل ملفات الوحدة الأولى المحفوظة في الموقع.',
    'لأفضل نتيجة في المساعد المباشر، يمكنك سؤالي عن:',
    '• قاعدة محددة: الماضي البسيط، الماضي المستمر، while و when، الأفعال المركبة، البادئات المنفية، محددات الكمية، أو used to.',
    '• درس معين: الدرس 1 إلى الدرس 7 (مثل: الدرس 4 التدخين).',
    '• تصريف فعل: اكتب مثلاً «تصريف break» أو الكلمة الإنجليزية مباشرة.',
    '• سؤال من الشهادة: اكتب مثلاً «سؤال 12 من أسئلة الشهادة».',
    '• الفرق بين pain و sore و hurt أو كلمات الربط.',
  ].join('\n');
}

const HISTORY_PREFIX = 'sanah_tutor_history_v1:';

export function loadLocalTutorHistory(contextKey: string): LocalTutorMessage[] {
  try {
    const raw = localStorage.getItem(`${HISTORY_PREFIX}${contextKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalTutorHistory(contextKey: string, messages: LocalTutorMessage[]): void {
  try {
    const trimmed = messages.slice(-40);
    localStorage.setItem(`${HISTORY_PREFIX}${contextKey}`, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalTutorHistory(contextKey: string): void {
  try {
    localStorage.removeItem(`${HISTORY_PREFIX}${contextKey}`);
  } catch {
    // Ignore storage errors
  }
}

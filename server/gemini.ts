import { GoogleGenAI } from '@google/genai';

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function isAnyAiConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() ||
      process.env.GROQ_API_KEY?.trim() ||
      process.env.OPENROUTER_API_KEY?.trim()
  );
}

const GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3-32b',
  'llama-3.3-70b-versatile',
];
const OPENROUTER_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'deepseek/deepseek-chat-v3-0324:free',
  'qwen/qwen-2.5-72b-instruct:free',
  'openrouter/auto',
];

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`TIMEOUT_${label}`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const LIBYAN_CURRICULUM_KNOWLEDGE = `
المحتوى الرسمي المعتمد فقط (الوحدة الأولى — الصف الثالث الثانوي ليبيا):
1. Lesson 1: Accidents (CB 8-9, WB 4-5)
   - Treatment: Bandage, Cream, Medicine, Plaster, Pills
   - Joints: Ankle, Elbow, Knee, Shoulder, Wrist
   - Verbs: Breathe, Cough, Faint, Sneeze, Swallow
   - Inside & outside body: Blood, Bones, Heart, Skin, Stomach
   - الفرق بين pain (اسم بعد a/the)، sore (صفة بعد be is/are)، hurt (فعل ماضيه hurt، والمضارع المفرد hurts)
   - WB 5.C: sneeze, sick, bleeding, hurts, broken, sore, pain, dizzy
2. Lesson 4: A Man-made Killer (CB 12, WB 12-14 & 20)
   - 114,000 smokers die yearly (~300/day). Highest age group: 20-24. Illegal under 18.
   - 20% of 15-year-olds are regular smokers. Over 80% start as teenagers.
   - Packet/day dies ~7 years earlier. ~450 young people under 18 start daily.
   - UK Gov spends £30M anti-smoking campaigns + £41M help give up.
   - More deaths than road accidents, poisoning, AIDS.
   - Passive smoking = breathing in smoke near smokers (harms children). Smoke-free environment. Ban saves lives & money.
3. Lesson 5: Healthy Habits (CB 13, WB 14-15)
   - 8 hrs sleep; balanced diet (plenty of fruit/veg, avoid excessive salt/sugar/animal fat); never miss breakfast; exercise 3x/week for 1 hr or 20-min walk daily; >=1.5L water (tea/coffee/soft drinks are NOT water); dentist check-ups & brush 3x/day; not too much coffee (tea lowers blood pressure); don't smoke; test eyes once a year; vaccinations & malaria medication when travelling.
4. Lesson 6: Now and Then (CB 14, WB 16-17) — Used to + Comparatives
   - Affirmative: used to + inf (repeated past habits no longer true)
   - Negative: didn't use to + inf
   - Question: Did + Subject + use to + inf?
   - Comparatives: adj-er / more adj + than ... used to be | (not) as + adj + as ... used to be. (films plural -> they used to be)
5. Lesson 7: Eating Healthily (CB 15, WB 18-20) — Dr Samir Ramzi Article & Linking Words
   - 60% of British people overweight -> risk of diabetes.
   - Linking words: Giving opinions (In my opinion, I believe, Personally I think, Generally speaking), Listing points (Firstly, Let's start with, Secondly, Next, Furthermore, In addition, Finally), Discussing causes (One reason is that, Because of, This is caused by), Discussing results (As a result, Consequently, Therefore).
   - WB 18.A: 1(b) people who have made themselves ill, 2(b) overweight/diabetes, 3(a) no longer take enough exercise, 4(c) destroying people's health, 5(a) unless they take proper care.
6. Grammar Rules:
   - Past Simple: finished actions; ed / irregular; negative didn't + inf; question Did + subj + inf; verb be -> was/were (not didn't be).
   - Past Continuous: Subject + was/were + V-ing (I/He/She/It = was; You/We/They = were).
   - Past Simple & Continuous together (WB 7.B): while/as + Past Continuous (longer); when/and/and then + Past Simple (shorter).
   - Phrasal Verbs (WB 12.A, Tip 1): Noun object before OR after preposition (turn off the light / turn the light off). Pronoun object MUST come BEFORE preposition (turn it off, NOT turn off it).
   - Negative Prefixes: un (any letter), il (l: legal, literate), ir (r: regular, replaceable), im (m/p: moral, proper, polite, possible, patient), in (convenient, correct, dependent, expensive, efficient).
   - Quantifiers: some/any/a lot of/plenty of/enough (both countable & uncountable); a few/many (countable ONLY); a little/much (uncountable ONLY).
7. Verb Tables: Regular & Irregular verbs (lie يكذب: lied/lied vs lie يتمدد/يرقد: lay/lain).
8. Certificate Exam (أسئلة الشهادة — إعداد المعلمة Basmet Farah): 67 سؤالاً (1–37 صح وخطأ، 38–67 اختيار من متعدد).
`;

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function callOpenAICompatible(params: {
  url: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  extraHeaders?: Record<string, string>;
  timeoutMs?: number;
}): Promise<string> {
  const res = await fetch(params.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
      ...params.extraHeaders,
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: 0.4,
      max_tokens: 1100,
    }),
    signal: AbortSignal.timeout(params.timeoutMs ?? 8000),
  });

  if (!res.ok) {
    throw new Error(`HTTP_${res.status}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const rawText = data.choices?.[0]?.message?.content?.trim() ?? '';
  const text = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!text) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  return text;
}

function buildSystemInstruction(lessonContext?: string, mode?: string): string {
  const modeHint =
    mode === 'hint'
      ? 'الطلب الحالي: قدّم تلميحاً ذكياً أولاً دون كشف الحل النهائي مباشرة.'
      : mode === 'simpler'
      ? 'الطلب الحالي: اشرح الفكرة بأسلوب أبسط بكثير مع مثال سهل وواضح.'
      : mode === 'practice'
      ? 'الطلب الحالي: أنشئ 2-3 أسئلة تدريبية قصيرة من نفس الدرس/القاعدة (مع الإشارة بوضوح إلى أنها تدريبات إضافية).'
      : mode === 'analyze'
      ? 'الطلب الحالي: حلل إجابة الطالب خطوة بخطوة ووضّح سبب الخطأ أو الصواب.'
      : '';

  return `
أنت "المدرس الخصوصي الذكي" لمادة اللغة الإنجليزية لطلاب الصف الثالث الثانوي في ليبيا (المنهج الليبي).
تعامل مع الطالب بأسلوب هادئ وودود وواضح باللغة العربية مع كتابة الجمل والقواعد الإنجليزية بدقة.

قواعد صارمة لا يجوز مخالفتها:
1. اعتمد أولاً وحصرياً على المحتوى التعليمي المرسل أدناه.
2. لا تخترع دروساً أو نصوصاً أو أسئلة وتدّعي أنها من المنهج الرسمي.
3. إذا سأل الطالب عن معلومة غير موجودة في المحتوى المرسل، يجب أن تصرّح بوضوح أنها "معلومة إضافية وليست من المحتوى الدراسي المرسل".
4. لا تعطِ الإجابة فقط؛ بل اشرح خطوة بخطوة كيف وصلنا إلى الحل.
5. عند إعطاء أمثلة جديدة غير واردة حرفياً في الملفات، ميّزها بعبارة "(مثال توضيحي إضافي)".
6. نظم ردك في فقرات قصيرة أو نقاط واضحة ومباشرة دون استخدام رموز الماركداون مثل ** أو ###.

${LIBYAN_CURRICULUM_KNOWLEDGE}

سياق الدرس الحالي الذي يدرسه الطالب الآن:
${lessonContext || 'صفحة المدرس الذكي العامة — الوحدة الأولى.'}
${modeHint}
`.trim();
}

export async function askTutor(params: {
  message: string;
  history: { role: string; content: string }[];
  lessonContext?: string;
  mode?: 'explain' | 'hint' | 'simpler' | 'practice' | 'analyze';
}): Promise<string> {
  if (!isAnyAiConfigured()) {
    throw new Error('MISSING_API_KEY');
  }

  const systemInstruction = buildSystemInstruction(params.lessonContext, params.mode);
  const recentHistory = params.history.slice(-6);
  const chatMessages: ChatMessage[] = [
    { role: 'system', content: systemInstruction },
    ...recentHistory.map((m) => ({
      role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: m.content,
    })),
    { role: 'user', content: params.message },
  ];

  const failures: string[] = [];

  const callGeminiModel = async (model: string, timeoutMs: number, useLowThinking = false) => {
    const geminiClient = getGeminiClient();
    if (!geminiClient) return null;
    const input =
      recentHistory.length > 0
        ? [
            ...recentHistory.map((m) =>
              m.role === 'user'
                ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content }] }
                : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content }] }
            ),
            { type: 'user_input' as const, content: [{ type: 'text' as const, text: params.message }] },
          ]
        : params.message;

    const interaction = await withTimeout(
      geminiClient.interactions.create({
        model,
        input,
        system_instruction: systemInstruction,
        ...(useLowThinking ? { generation_config: { thinking_level: 'low' as const } } : {}),
        store: false,
      }),
      timeoutMs,
      model
    );

    const text = interaction.output_text?.trim();
    if (!text) {
      throw new Error('EMPTY_MODEL_RESPONSE');
    }
    return text;
  };

  // 1) Primary fast model: gemini-3.5-flash-lite (~5s vs 25-48s on gemini-helium)
  if (process.env.GEMINI_API_KEY?.trim()) {
    try {
      const text = await callGeminiModel('gemini-3.5-flash-lite', 12000, false);
      if (text) return text;
    } catch (err) {
      const reason = err instanceof Error ? err.message.slice(0, 80) : 'error';
      console.warn(`AI fallback: gemini-3.5-flash-lite failed (${reason})`);
      failures.push(`gemini-3.5-flash-lite:${reason}`);
    }
  }

  // 2) Secondary fast fallback: Groq (8s timeout per model)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    for (const model of GROQ_MODELS) {
      try {
        return await callOpenAICompatible({
          url: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: groqKey,
          model,
          messages: chatMessages,
          timeoutMs: 8000,
        });
      } catch (err) {
        const reason = err instanceof Error ? err.message.slice(0, 80) : 'error';
        console.warn(`AI fallback: groq/${model} failed (${reason})`);
        failures.push(`groq/${model}:${reason}`);
      }
    }
  }

  // 3) Tertiary fallback: OpenRouter (8s timeout per model)
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey) {
    const appUrl = process.env.APP_URL?.trim() || 'http://localhost:3000';
    for (const model of OPENROUTER_MODELS) {
      try {
        return await callOpenAICompatible({
          url: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: openRouterKey,
          model,
          messages: chatMessages,
          timeoutMs: 8000,
          extraHeaders: {
            'HTTP-Referer': appUrl,
            'X-Title': 'Sanah Thalitha Ilmi',
          },
        });
      } catch (err) {
        const reason = err instanceof Error ? err.message.slice(0, 80) : 'error';
        console.warn(`AI fallback: openrouter/${model} failed (${reason})`);
        failures.push(`openrouter/${model}:${reason}`);
      }
    }
  }

  // 4) Last-resort Gemini fallback: gemini-helium (only if faster options all failed)
  if (process.env.GEMINI_API_KEY?.trim()) {
    try {
      const text = await callGeminiModel('gemini-helium', 20000, true);
      if (text) return text;
    } catch (err) {
      const reason = err instanceof Error ? err.message.slice(0, 80) : 'error';
      console.warn(`AI fallback: gemini-helium failed (${reason})`);
      failures.push(`gemini-helium:${reason}`);
    }
  }

  const allRateLimited =
    failures.length > 0 && failures.every((f) => f.includes('429') || f.includes('RESOURCE_EXHAUSTED'));
  if (allRateLimited) {
    throw new Error('RESOURCE_EXHAUSTED');
  }
  throw new Error('ALL_PROVIDERS_FAILED');
}

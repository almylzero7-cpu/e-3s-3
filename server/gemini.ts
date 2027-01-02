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
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b',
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

const LIBYAN_CURRICULUM_KNOWLEDGE = `الوحدة الأولى — ثالث ثانوي ليبيا (المحتوى الرسمي فقط):
1) L1 Accidents (CB 8-9, WB 4-5): Treatment(Bandage,Cream,Medicine,Plaster,Pills); Joints(Ankle,Elbow,Knee,Shoulder,Wrist); Verbs(Breathe,Cough,Faint,Sneeze,Swallow); Body(Blood,Bones,Heart,Skin,Stomach). pain=اسم(a/the), sore=صفة(be is/are), hurt=فعل(past:hurt, 3rd:hurts). WB 5.C: sneeze,sick,bleeding,hurts,broken,sore,pain,dizzy.
2) L4 Man-made Killer (CB 12, WB 12-14,20): 114,000 deaths/yr (~300/day); highest age 20-24; illegal <18; 20% of 15yo smoke; >80% start as teens; packet/day dies ~7yrs earlier; ~450 <18 start daily; UK spends £30M campaigns + £41M quit help; >road/poisoning/AIDS; passive smoking harms children; ban saves lives & money.
3) L5 Healthy Habits (CB 13, WB 14-15): 8h sleep; balanced diet (fruit/veg, low salt/sugar/animal fat); never miss breakfast; exercise 3x/wk 1h or 20m daily walk; >=1.5L water (tea/coffee/soft drinks != water); brush 3x/day + dentist; limit coffee (tea lowers blood pressure); no smoking; yearly eye test; vaccinations & malaria meds when travelling.
4) L6 Now & Then (CB 14, WB 16-17): used to+inf | didn't use to+inf | Did+S+use to+inf? Comparatives: adj-er/more adj than...used to be | (not) as+adj+as...used to be (films->they used to be).
5) L7 Eating Healthily (CB 15, WB 18-20, Dr Samir Ramzi): 60% British overweight->diabetes risk. Linking: Opinion(In my opinion,I believe,Personally I think,Generally speaking); Listing(Firstly,Let's start with,Secondly,Next,Furthermore,In addition,Finally); Cause(One reason is that,Because of,This is caused by); Result(As a result,Consequently,Therefore). WB 18.A: 1b,2b,3a,4c,5a.
6) Grammar: Past Simple(ed/irreg, didn't+inf, Did+S+inf, be->was/were); Past Cont(was/were+V-ing); while/as+Past Cont vs when/and/and then+Past Simple; Phrasal Verbs(noun before/after prep; pronoun MUST go before: turn it off); Prefixes: un, il(l:legal,literate), ir(r:regular,replaceable), im(m/p:moral,proper,polite,possible,patient), in(convenient,correct,dependent,expensive,efficient); Quantifiers: some/any/a lot of/plenty of/enough(both), a few/many(countable), a little/much(uncountable).
7) Verbs: lie(يكذب)=lied/lied vs lie(يتمدد)=lay/lain. Certificate Exam: 67 Qs (1-37 T/F, 38-67 MCQ, teacher Basmet Farah).`;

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
  useMaxCompletionTokens?: boolean;
  maxTokens?: number;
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
      temperature: 0.35,
      ...(params.useMaxCompletionTokens
        ? { max_completion_tokens: params.maxTokens ?? 1400 }
        : { max_tokens: params.maxTokens ?? 1100 }),
    }),
    signal: AbortSignal.timeout(params.timeoutMs ?? 10000),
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
  const recentHistory = params.history.slice(-4);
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

  // 1) Primary fast model: gemini-3.5-flash-lite (22s timeout avoids premature kills during 14-18s bursts)
  if (process.env.GEMINI_API_KEY?.trim()) {
    try {
      const text = await callGeminiModel('gemini-3.5-flash-lite', 22000, false);
      if (text) return text;
    } catch (err) {
      const reason = err instanceof Error ? err.message.slice(0, 80) : 'error';
      console.warn(`AI fallback: gemini-3.5-flash-lite failed (${reason})`);
      failures.push(`gemini-3.5-flash-lite:${reason}`);
    }
  }

  // 2) Secondary fast fallback: Groq (10s timeout per model, fast-fail on 401/403)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    for (const model of GROQ_MODELS) {
      try {
        return await callOpenAICompatible({
          url: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: groqKey,
          model,
          messages: chatMessages,
          timeoutMs: 10000,
          useMaxCompletionTokens: true,
          maxTokens: 1400,
        });
      } catch (err) {
        const reason = err instanceof Error ? err.message.slice(0, 80) : 'error';
        console.warn(`AI fallback: groq/${model} failed (${reason})`);
        failures.push(`groq/${model}:${reason}`);
        if (reason === 'HTTP_401' || reason === 'HTTP_403') break;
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

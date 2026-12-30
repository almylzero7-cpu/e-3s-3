/**
 * Cloudflare Worker — Free Serverless AI Tutor Proxy for «سنة ثالثة علمي»
 *
 * Zero dependencies, zero credit card, 100,000 free requests/day, no sleep.
 * Copy-paste this entire file into Cloudflare Dashboard > Workers & Pages > Edit Code.
 *
 * Configure Encrypted Secrets in Worker Settings > Variables and Secrets (Production / Runtime):
 *   - GROQ_API_KEY         (recommended free fast key from https://console.groq.com/keys)
 *   - GEMINI_API_KEY       (optional free key from https://aistudio.google.com/apikey)
 *   - OPENROUTER_API_KEY   (optional free fallback key from https://openrouter.ai)
 * Optional Plaintext Variables:
 *   - ALLOWED_ORIGINS      (comma-separated origins, e.g. "https://almylzero7-cpu.github.io")
 *   - APP_URL              (optional public frontend URL for OpenRouter HTTP-Referer header)
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://almylzero7-cpu.github.io',
  'http://localhost:3000',
  'http://localhost:5173',
];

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

const ALLOWED_MODES = ['explain', 'hint', 'simpler', 'practice', 'analyze'];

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

function stripInvisibleChars(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .trim();
}

export function readSecret(env, key) {
  if (!env || typeof env !== 'object') return '';
  const raw = env[key];
  if (typeof raw !== 'string') return '';
  return stripInvisibleChars(raw)
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
}

function cleanOriginValue(raw) {
  const cleaned = stripInvisibleChars(raw)
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/\/+$/, '');
  if (!cleaned) return '';
  try {
    return new URL(cleaned).origin.toLowerCase();
  } catch {
    return cleaned.toLowerCase();
  }
}

export function parseAllowedOrigins(raw) {
  const cleaned =
    typeof raw === 'string'
      ? raw
          .split(/[\s,]+/)
          .map((o) => cleanOriginValue(o))
          .filter(Boolean)
      : [];
  return cleaned.length > 0 ? cleaned : DEFAULT_ALLOWED_ORIGINS;
}

export function isOriginAllowed(origin, allowedList) {
  const normalized = cleanOriginValue(origin);
  if (!normalized) return false;
  return allowedList.includes(normalized);
}

export function stripThinkTags(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

export function extractGeminiText(data) {
  if (!data || typeof data !== 'object') return '';
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (Array.isArray(data.steps)) {
    const parts = [];
    for (const step of data.steps) {
      if (step && step.type === 'model_output' && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item && item.type === 'text' && typeof item.text === 'string') {
            parts.push(item.text);
          }
        }
      }
    }
    const joined = parts.join('\n').trim();
    if (joined) return joined;
  }
  if (Array.isArray(data.outputs)) {
    const parts = [];
    for (const out of data.outputs) {
      if (out && out.type === 'text' && typeof out.text === 'string') {
        parts.push(out.text);
      }
    }
    const joined = parts.join('\n').trim();
    if (joined) return joined;
  }
  return '';
}

export function classifyUpstreamFailures(failures) {
  if (!Array.isArray(failures) || failures.length === 0) {
    return 'ALL_PROVIDERS_FAILED';
  }
  const hasInvalidKey = failures.some((f) => f.status === 401 || f.status === 403);
  const allInvalidKey = failures.every((f) => f.status === 401 || f.status === 403);
  const allRateLimited = failures.every((f) => f.status === 429);
  const allTimeout = failures.every((f) => f.reason === 'TIMEOUT');

  if (allInvalidKey || (hasInvalidKey && failures.length <= 2)) {
    return 'INVALID_API_KEY';
  }
  if (allRateLimited) {
    return 'RESOURCE_EXHAUSTED';
  }
  if (allTimeout) {
    return 'UPSTREAM_TIMEOUT';
  }
  return 'ALL_PROVIDERS_FAILED';
}

function buildSystemInstruction(lessonContext, mode) {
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

function normalizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter(
      (m) =>
        m &&
        typeof m === 'object' &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    )
    .slice(-6)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 1500),
    }));
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err && typeof err === 'object' && err.name === 'AbortError') {
      const timeoutErr = new Error('TIMEOUT');
      timeoutErr.code = 'TIMEOUT';
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiInteractions({
  apiKey,
  model,
  systemInstruction,
  history,
  message,
  timeoutMs,
  useLowThinking,
}) {
  const input =
    history.length > 0
      ? [
          ...history.map((m) => ({
            type: m.role === 'user' ? 'user_input' : 'model_output',
            content: [{ type: 'text', text: m.content }],
          })),
          { type: 'user_input', content: [{ type: 'text', text: message }] },
        ]
      : message;

  const body = {
    model,
    input,
    system_instruction: systemInstruction,
    store: false,
    ...(useLowThinking ? { generation_config: { thinking_level: 'low' } } : {}),
  };

  const res = await fetchWithTimeout(
    'https://generativelanguage.googleapis.com/v1beta/interactions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
    },
    timeoutMs
  );

  if (!res.ok) {
    const err = new Error(`HTTP_${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const text = extractGeminiText(data);
  if (!text) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  return text;
}

async function callOpenAICompatible({
  url,
  apiKey,
  model,
  messages,
  extraHeaders,
  timeoutMs,
  useMaxCompletionTokens = false,
  maxTokens = 1200,
}) {
  const payload = {
    model,
    messages,
    temperature: 0.4,
    ...(useMaxCompletionTokens
      ? { max_completion_tokens: maxTokens }
      : { max_tokens: maxTokens }),
  };

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...(extraHeaders || {}),
      },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );

  if (!res.ok) {
    const err = new Error(`HTTP_${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content ?? '';
  const text = stripThinkTags(raw);
  if (!text) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  return text;
}

function getConfiguredProviders(env) {
  const list = [];
  if (readSecret(env, 'GEMINI_API_KEY')) list.push('gemini');
  if (readSecret(env, 'GROQ_API_KEY')) list.push('groq');
  if (readSecret(env, 'OPENROUTER_API_KEY')) list.push('openrouter');
  return list;
}

function corsHeaders(origin, allowedList, isPreflight = false) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
  const cleanOrigin = cleanOriginValue(origin);
  if (cleanOrigin && isOriginAllowed(cleanOrigin, allowedList)) {
    headers['Access-Control-Allow-Origin'] = cleanOrigin;
    headers['Vary'] = 'Origin';
    headers['Access-Control-Allow-Methods'] = 'GET,POST,DELETE,OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    if (isPreflight) {
      headers['Access-Control-Max-Age'] = '86400';
    }
  }
  return headers;
}

function jsonResponse(payload, status, origin, allowedList) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin, allowedList, false),
    },
  });
}

async function askTutor(env, { message, history, lessonContext, mode }) {
  const geminiKey = readSecret(env, 'GEMINI_API_KEY');
  const groqKey = readSecret(env, 'GROQ_API_KEY');
  const openRouterKey = readSecret(env, 'OPENROUTER_API_KEY');

  if (!geminiKey && !groqKey && !openRouterKey) {
    throw new Error('MISSING_API_KEY');
  }

  const systemInstruction = buildSystemInstruction(lessonContext, mode);
  const chatMessages = [
    { role: 'system', content: systemInstruction },
    ...history,
    { role: 'user', content: message },
  ];

  const failures = [];
  const recordFailure = (provider, err) => {
    const status = typeof err?.status === 'number' ? err.status : undefined;
    const reason = err?.code === 'TIMEOUT' ? 'TIMEOUT' : err instanceof Error ? err.message : 'ERROR';
    failures.push({ provider, status, reason });
    return status;
  };

  // 1) Primary fast model: Gemini 3.5 Flash-Lite (~4-6s)
  if (geminiKey) {
    try {
      const reply = await callGeminiInteractions({
        apiKey: geminiKey,
        model: 'gemini-3.5-flash-lite',
        systemInstruction,
        history,
        message,
        timeoutMs: 12000,
        useLowThinking: false,
      });
      return { reply, provider: 'gemini-3.5-flash-lite' };
    } catch (err) {
      recordFailure('gemini/gemini-3.5-flash-lite', err);
    }
  }

  // 2) Groq (free, ultra-fast, uses max_completion_tokens for modern reasoning & chat models)
  if (groqKey) {
    for (const model of GROQ_MODELS) {
      try {
        const reply = await callOpenAICompatible({
          url: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: groqKey,
          model,
          messages: chatMessages,
          timeoutMs: 10000,
          useMaxCompletionTokens: true,
          maxTokens: 1800,
        });
        return { reply, provider: `groq/${model}` };
      } catch (err) {
        const status = recordFailure(`groq/${model}`, err);
        // Stop burning retries on the same invalid/forbidden key
        if (status === 401 || status === 403) {
          break;
        }
      }
    }
  }

  // 3) Tertiary fallback: OpenRouter free models
  if (openRouterKey) {
    const appUrl = stripInvisibleChars(env?.APP_URL) || 'https://almylzero7-cpu.github.io/e-3s-3/';
    for (const model of OPENROUTER_MODELS) {
      try {
        const reply = await callOpenAICompatible({
          url: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: openRouterKey,
          model,
          messages: chatMessages,
          timeoutMs: 10000,
          useMaxCompletionTokens: false,
          maxTokens: 1200,
          extraHeaders: {
            'HTTP-Referer': appUrl,
            'X-Title': 'Sanah Thalitha Ilmi',
          },
        });
        return { reply, provider: `openrouter/${model}` };
      } catch (err) {
        const status = recordFailure(`openrouter/${model}`, err);
        if (status === 401 || status === 403) {
          break;
        }
      }
    }
  }

  // 4) Last-resort Gemini fallback (skip if Gemini already returned 401/403)
  const geminiRejectedKey = failures.some(
    (f) => f.provider.startsWith('gemini/') && (f.status === 401 || f.status === 403)
  );
  if (geminiKey && !geminiRejectedKey) {
    try {
      const reply = await callGeminiInteractions({
        apiKey: geminiKey,
        model: 'gemini-helium',
        systemInstruction,
        history,
        message,
        timeoutMs: 20000,
        useLowThinking: true,
      });
      return { reply, provider: 'gemini-helium' };
    } catch (err) {
      recordFailure('gemini/gemini-helium', err);
    }
  }

  throw new Error(classifyUpstreamFailures(failures));
}

export default {
  async fetch(request, env) {
    const safeEnv = env && typeof env === 'object' ? env : {};
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowedList = parseAllowedOrigins(safeEnv.ALLOWED_ORIGINS);

    if (request.method === 'OPTIONS') {
      const allowed = origin ? isOriginAllowed(origin, allowedList) : true;
      return new Response(null, {
        status: allowed ? 204 : 403,
        headers: corsHeaders(origin, allowedList, true),
      });
    }

    if (origin && !isOriginAllowed(origin, allowedList)) {
      return jsonResponse({ error: 'النطاق غير مسموح به.' }, 403, origin, allowedList);
    }

    const providers = getConfiguredProviders(safeEnv);

    // Health check endpoint (never leaks API keys or secret values)
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/api/health')) {
      return jsonResponse(
        {
          ok: true,
          mode: 'cloudflare-worker',
          aiConfigured: providers.length > 0,
          providers,
        },
        200,
        origin,
        allowedList
      );
    }

    // Stateless history endpoints (chat history persists in student's browser localStorage)
    if (url.pathname === '/api/tutor/history') {
      if (request.method === 'GET') {
        return jsonResponse({ messages: [], stateless: true }, 200, origin, allowedList);
      }
      if (request.method === 'DELETE') {
        return jsonResponse({ ok: true, stateless: true }, 200, origin, allowedList);
      }
    }

    // AI Tutor endpoint
    if (request.method === 'POST' && url.pathname === '/api/tutor') {
      let body = null;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'بيانات الطلب غير صالحة.' }, 400, origin, allowedList);
      }

      const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
      if (!rawMessage) {
        return jsonResponse({ error: 'الرجاء كتابة سؤالك أولاً.' }, 400, origin, allowedList);
      }

      const cleanMessage = rawMessage.slice(0, 2000);
      const history = normalizeHistory(body?.history);
      const lessonContext =
        typeof body?.lessonContext === 'string' ? body.lessonContext.slice(0, 1500) : undefined;
      const mode = ALLOWED_MODES.includes(body?.mode) ? body.mode : undefined;

      try {
        const result = await askTutor(safeEnv, {
          message: cleanMessage,
          history,
          lessonContext,
          mode,
        });
        return jsonResponse(
          { reply: result.reply, provider: result.provider, stateless: true },
          200,
          origin,
          allowedList
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'ERROR';
        if (msg === 'MISSING_API_KEY') {
          return jsonResponse(
            {
              error:
                'خدمة المدرس الذكي غير مربوطة بمفتاح API بعد. أضف GROQ_API_KEY أو GEMINI_API_KEY داخل إعدادات Cloudflare Worker (Runtime / Production) ثم اضغط Deploy.',
            },
            503,
            origin,
            allowedList
          );
        }
        if (msg === 'INVALID_API_KEY') {
          return jsonResponse(
            {
              error:
                'مفتاح الذكاء الاصطناعي غير صالح أو مرفوض من المزوّد (401/403). تحقق من قيمة GROQ_API_KEY أو GEMINI_API_KEY في إعدادات Cloudflare Worker.',
            },
            502,
            origin,
            allowedList
          );
        }
        if (msg === 'RESOURCE_EXHAUSTED') {
          return jsonResponse(
            { error: 'تم الوصول للحد المؤقت للخدمة المجانية (429). يرجى المحاولة بعد قليل.' },
            429,
            origin,
            allowedList
          );
        }
        if (msg === 'UPSTREAM_TIMEOUT') {
          return jsonResponse(
            { error: 'استغرق مزوّد الذكاء الاصطناعي وقتاً أطول من المعتاد. اضغط إعادة المحاولة.' },
            504,
            origin,
            allowedList
          );
        }
        return jsonResponse(
          { error: 'تعذر الحصول على رد من المدرس الذكي حالياً. يرجى إعادة المحاولة.' },
          500,
          origin,
          allowedList
        );
      }
    }

    return jsonResponse({ error: 'المسار غير موجود.' }, 404, origin, allowedList);
  },
};

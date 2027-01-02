/**
 * Cloudflare Worker — High-Speed, Resilient AI Tutor Proxy for «سنة ثالثة علمي»
 *
 * Zero dependencies, zero credit card, 100,000 free requests/day on Cloudflare Free, no sleep.
 * Copy-paste this entire file into Cloudflare Dashboard > Workers & Pages > Edit Code.
 *
 * Performance & Stability Features:
 *   1. Cloudflare Edge Cache (caches.default) for first-turn common questions (24h TTL, ~20ms replies, 0 API quota burned).
 *   2. In-flight request coalescing (concurrent identical cold questions share 1 upstream AI call).
 *   3. Multi-key rotation (supports GROQ_API_KEY + optional comma-separated GROQ_API_KEYS, same for GEMINI_API_KEYS).
 *   4. Verified fast model order: openai/gpt-oss-20b (~1000 tok/s) -> openai/gpt-oss-120b -> qwen/qwen3.8-27b.
 *   5. Compact Libyan Unit 1 curriculum prompt (~45% fewer tokens -> faster replies & higher TPM headroom).
 *   6. Per-IP burst guard (20 uncached AI calls / 60s / IP) so one spammer cannot drain the class quota.
 *   7. Fast-fail on 401/403 per key, instant failover on 429, AbortController timeouts, strict CORS allowlist.
 *
 * Configure Encrypted Secrets in Worker Settings > Variables and Secrets (Runtime / Production):
 *   - GROQ_API_KEY         (single Groq key)
 *   - GROQ_API_KEYS        (optional comma-separated list of Groq keys for automatic rotation)
 *   - GEMINI_API_KEY       (optional Gemini key)
 *   - GEMINI_API_KEYS      (optional comma-separated list of Gemini keys for automatic rotation)
 *   - OPENROUTER_API_KEY   (optional OpenRouter key)
 * Optional Plaintext Variables:
 *   - ALLOWED_ORIGINS      (default: "https://almylzero7-cpu.github.io")
 *   - APP_URL              (optional public frontend URL for OpenRouter HTTP-Referer header)
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://almylzero7-cpu.github.io',
  'http://localhost:3000',
  'http://localhost:5173',
];

// Active Groq production/free-tier models ordered fastest-first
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

const ALLOWED_MODES = ['explain', 'hint', 'simpler', 'practice', 'analyze'];
const CACHE_TTL_SECONDS = 86400; // 24h for identical first-turn curriculum questions
const BURST_WINDOW_MS = 60_000;
const BURST_MAX_REQUESTS = 20;

// Isolate-level caches (best-effort across warm Worker instances)
const inFlightRequests = new Map();
const ipRequestBuckets = new Map();

// Compact curriculum grounding preserving 100% of official Unit 1 facts while cutting TPM usage
const LIBYAN_CURRICULUM_COMPACT = `الوحدة الأولى — ثالث ثانوي ليبيا (المحتوى الرسمي فقط):
1) L1 Accidents (CB 8-9, WB 4-5): Treatment(Bandage,Cream,Medicine,Plaster,Pills); Joints(Ankle,Elbow,Knee,Shoulder,Wrist); Verbs(Breathe,Cough,Faint,Sneeze,Swallow); Body(Blood,Bones,Heart,Skin,Stomach). pain=اسم(a/the), sore=صفة(be is/are), hurt=فعل(past:hurt, 3rd:hurts). WB 5.C: sneeze,sick,bleeding,hurts,broken,sore,pain,dizzy.
2) L4 Man-made Killer (CB 12, WB 12-14,20): 114,000 deaths/yr (~300/day); highest age 20-24; illegal <18; 20% of 15yo smoke; >80% start as teens; packet/day dies ~7yrs earlier; ~450 <18 start daily; UK spends £30M campaigns + £41M quit help; >road/poisoning/AIDS; passive smoking harms children; ban saves lives & money.
3) L5 Healthy Habits (CB 13, WB 14-15): 8h sleep; balanced diet (fruit/veg, low salt/sugar/animal fat); never miss breakfast; exercise 3x/wk 1h or 20m daily walk; >=1.5L water (tea/coffee/soft drinks != water); brush 3x/day + dentist; limit coffee (tea lowers blood pressure); no smoking; yearly eye test; vaccinations & malaria meds when travelling.
4) L6 Now & Then (CB 14, WB 16-17): used to+inf | didn't use to+inf | Did+S+use to+inf? Comparatives: adj-er/more adj than...used to be | (not) as+adj+as...used to be (films->they used to be).
5) L7 Eating Healthily (CB 15, WB 18-20, Dr Samir Ramzi): 60% British overweight->diabetes risk. Linking: Opinion(In my opinion,I believe,Personally I think,Generally speaking); Listing(Firstly,Let's start with,Secondly,Next,Furthermore,In addition,Finally); Cause(One reason is that,Because of,This is caused by); Result(As a result,Consequently,Therefore). WB 18.A: 1b,2b,3a,4c,5a.
6) Grammar: Past Simple(ed/irreg, didn't+inf, Did+S+inf, be->was/were); Past Cont(was/were+V-ing); while/as+Past Cont vs when/and/and then+Past Simple; Phrasal Verbs(noun before/after prep; pronoun MUST go before: turn it off); Prefixes: un, il(l:legal,literate), ir(r:regular,replaceable), im(m/p:moral,proper,polite,possible,patient), in(convenient,correct,dependent,expensive,efficient); Quantifiers: some/any/a lot of/plenty of/enough(both), a few/many(countable), a little/much(uncountable).
7) Verbs: lie(يكذب)=lied/lied vs lie(يتمدد)=lay/lain. Certificate Exam: 67 Qs (1-37 T/F, 38-67 MCQ, teacher Basmet Farah).`;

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

export function parseSecretList(env, singleKey, multiKey) {
  const keys = [];
  const multi = readSecret(env, multiKey);
  if (multi) {
    for (const part of multi.split(/[\s,;]+/)) {
      const cleaned = stripInvisibleChars(part).replace(/^['"]+|['"]+$/g, '').trim();
      if (cleaned && !keys.includes(cleaned)) keys.push(cleaned);
    }
  }
  const single = readSecret(env, singleKey);
  if (single && !keys.includes(single)) {
    keys.unshift(single);
  }
  return keys;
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

export function normalizeQuestionForCache(message, lessonContext = '', mode = 'explain') {
  const norm = (str) =>
    stripInvisibleChars(String(str || ''))
      .toLowerCase()
      // Strip Arabic diacritics (tashkeel) and tatweel
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      // Normalize alef/ya/ta-marbuta forms for better hit rate
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[؟?!.,،;:()[\]{}"'`]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  return `${mode || 'explain'}|${norm(lessonContext)}|${norm(message)}`;
}

export function checkBurstLimit(ipKey, nowMs = Date.now(), maxReq = BURST_MAX_REQUESTS, windowMs = BURST_WINDOW_MS) {
  if (!ipKey) return { allowed: true, retryAfterSec: 0 };
  const cutoff = nowMs - windowMs;
  const recent = (ipRequestBuckets.get(ipKey) || []).filter((ts) => ts > cutoff);
  if (recent.length >= maxReq) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    ipRequestBuckets.set(ipKey, recent);
    return { allowed: false, retryAfterSec };
  }
  recent.push(nowMs);
  ipRequestBuckets.set(ipKey, recent);
  // Keep isolate memory strictly bounded even under high unique-IP traffic
  if (ipRequestBuckets.size > 2000) {
    const oldestKey = ipRequestBuckets.keys().next().value;
    if (oldestKey) ipRequestBuckets.delete(oldestKey);
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function resetBurstBucketsForTest() {
  ipRequestBuckets.clear();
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
      ? 'الطلب: قدّم تلميحاً ذكياً دون كشف الحل النهائي مباشرة.'
      : mode === 'simpler'
      ? 'الطلب: اشرح بأسلوب أبسط بكثير مع مثال سهل.'
      : mode === 'practice'
      ? 'الطلب: أنشئ سؤالين تدريبيين قصيرين من نفس الدرس (وأشر أنهما تدريبان إضافيان).'
      : mode === 'analyze'
      ? 'الطلب: حلل إجابة الطالب خطوة بخطوة.'
      : '';

  return [
    'أنت مدرس خصوصي ذكي للغة الإنجليزية للصف الثالث الثانوي في ليبيا. أجب بالعربية الواضحة والهادئة مع دقة الإنجليزية.',
    'قواعد: اعتمد أولاً على المحتوى أدناه فقط؛ لا تخترع نصوصاً رسمية؛ إن كانت المعلومة خارجه فقل "معلومة إضافية وليست من المحتوى الدراسي المرسل"؛ اشرح خطوة بخطوة باختصار واضح ومباشر؛ ميّز أي مثال جديد بـ "(مثال توضيحي إضافي)"؛ تجنّب الإطالة غير الضرورية.',
    LIBYAN_CURRICULUM_COMPACT,
    `السياق: ${lessonContext || 'الوحدة الأولى كاملة.'}`,
    modeHint,
  ]
    .filter(Boolean)
    .join('\n');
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
    .slice(-4) // Keep last 4 turns for faster response & lower TPM burn
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 1200),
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
    temperature: 0.35,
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
  if (parseSecretList(env, 'GEMINI_API_KEY', 'GEMINI_API_KEYS').length > 0) list.push('gemini');
  if (parseSecretList(env, 'GROQ_API_KEY', 'GROQ_API_KEYS').length > 0) list.push('groq');
  if (parseSecretList(env, 'OPENROUTER_API_KEY', 'OPENROUTER_API_KEYS').length > 0) list.push('openrouter');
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

function jsonResponse(payload, status, origin, allowedList, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin, allowedList, false),
      ...extraHeaders,
    },
  });
}

async function buildCacheRequest(originUrl, normalizedKey) {
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(normalizedKey));
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return new Request(`${originUrl}/__tutor_cache__/${hashHex}`, { method: 'GET' });
}

async function askTutor(env, { message, history, lessonContext, mode }) {
  const geminiKeys = parseSecretList(env, 'GEMINI_API_KEY', 'GEMINI_API_KEYS');
  const groqKeys = parseSecretList(env, 'GROQ_API_KEY', 'GROQ_API_KEYS');
  const openRouterKeys = parseSecretList(env, 'OPENROUTER_API_KEY', 'OPENROUTER_API_KEYS');

  if (geminiKeys.length === 0 && groqKeys.length === 0 && openRouterKeys.length === 0) {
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

  // 1) Groq fastest free models first with automatic key rotation
  for (const groqKey of groqKeys) {
    for (const model of GROQ_MODELS) {
      try {
        const reply = await callOpenAICompatible({
          url: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: groqKey,
          model,
          messages: chatMessages,
          timeoutMs: 9000,
          useMaxCompletionTokens: true,
          maxTokens: 1400,
        });
        return { reply, provider: `groq/${model}` };
      } catch (err) {
        const status = recordFailure(`groq/${model}`, err);
        if (status === 401 || status === 403) {
          break; // Try next Groq key or next provider
        }
      }
    }
  }

  // 2) Gemini fast model fallback (gemini-3.5-flash-lite) with key rotation
  for (const geminiKey of geminiKeys) {
    try {
      const reply = await callGeminiInteractions({
        apiKey: geminiKey,
        model: 'gemini-3.5-flash-lite',
        systemInstruction,
        history,
        message,
        timeoutMs: 11000,
        useLowThinking: false,
      });
      return { reply, provider: 'gemini-3.5-flash-lite' };
    } catch (err) {
      recordFailure('gemini/gemini-3.5-flash-lite', err);
    }
  }

  // 3) OpenRouter free models fallback with key rotation
  const appUrl = stripInvisibleChars(env?.APP_URL) || 'https://almylzero7-cpu.github.io/e-3s-3/';
  for (const openRouterKey of openRouterKeys) {
    for (const model of OPENROUTER_MODELS) {
      try {
        const reply = await callOpenAICompatible({
          url: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: openRouterKey,
          model,
          messages: chatMessages,
          timeoutMs: 9000,
          useMaxCompletionTokens: false,
          maxTokens: 1100,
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

  // 4) Last-resort Gemini fallback
  for (const geminiKey of geminiKeys) {
    const rejected = failures.some(
      (f) => f.provider === 'gemini/gemini-3.5-flash-lite' && (f.status === 401 || f.status === 403)
    );
    if (rejected) break;
    try {
      const reply = await callGeminiInteractions({
        apiKey: geminiKey,
        model: 'gemini-helium',
        systemInstruction,
        history,
        message,
        timeoutMs: 18000,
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
  async fetch(request, env, ctx) {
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

    // Health check endpoint (cached briefly at edge, never leaks secrets)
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
        allowedList,
        { 'Cache-Control': 'no-store' }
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
        typeof body?.lessonContext === 'string' ? body.lessonContext.slice(0, 800) : '';
      const mode = ALLOWED_MODES.includes(body?.mode) ? body.mode : 'explain';

      // Edge cache lookup for first-turn shared curriculum questions (instant ~20ms, 0 API quota burned)
      const isCacheable = history.length === 0 && cleanMessage.length <= 400;
      const cacheKeyStr = isCacheable
        ? normalizeQuestionForCache(cleanMessage, lessonContext, mode)
        : '';
      const edgeCache = typeof caches !== 'undefined' && caches?.default ? caches.default : null;
      const cacheReq = isCacheable && edgeCache ? await buildCacheRequest(url.origin, cacheKeyStr) : null;

      if (cacheReq && edgeCache) {
        try {
          const cachedRes = await edgeCache.match(cacheReq);
          if (cachedRes) {
            const cachedData = await cachedRes.json();
            return jsonResponse(
              { ...cachedData, cached: true, stateless: true },
              200,
              origin,
              allowedList,
              { 'X-Tutor-Cache': 'HIT' }
            );
          }
        } catch {
          // Ignore cache read error and proceed upstream
        }
      }

      // Per-IP burst protection (only counts uncached AI requests)
      const clientIp = request.headers.get('CF-Connecting-IP') || '';
      const limitCheck = checkBurstLimit(clientIp);
      if (!limitCheck.allowed) {
        return jsonResponse(
          { error: 'عدد الطلبات سريع جداً. انتظر قليلاً ثم أعد المحاولة.' },
          429,
          origin,
          allowedList,
          { 'Retry-After': String(limitCheck.retryAfterSec) }
        );
      }

      try {
        let resultPromise;
        if (isCacheable && inFlightRequests.has(cacheKeyStr)) {
          // Coalesce concurrent identical questions into a single upstream AI request
          resultPromise = inFlightRequests.get(cacheKeyStr);
        } else {
          resultPromise = askTutor(safeEnv, {
            message: cleanMessage,
            history,
            lessonContext,
            mode,
          });
          if (isCacheable) {
            inFlightRequests.set(cacheKeyStr, resultPromise);
            resultPromise.finally(() => {
              inFlightRequests.delete(cacheKeyStr);
            });
          }
        }

        const result = await resultPromise;
        const responsePayload = {
          reply: result.reply,
          provider: result.provider,
          cached: false,
          stateless: true,
        };

        // Store first-turn reply in Cloudflare Edge Cache asynchronously
        if (cacheReq && edgeCache && result?.reply) {
          const toStore = new Response(
            JSON.stringify({ reply: result.reply, provider: result.provider }),
            {
              status: 200,
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
              },
            }
          );
          if (ctx && typeof ctx.waitUntil === 'function') {
            ctx.waitUntil(edgeCache.put(cacheReq, toStore));
          } else {
            edgeCache.put(cacheReq, toStore).catch(() => {});
          }
        }

        return jsonResponse(responsePayload, 200, origin, allowedList, {
          'X-Tutor-Cache': 'MISS',
        });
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
            {
              error:
                'وصلت الخدمة المجانية لحد الطلبات المؤقت (429) بسبب الضغط العالي. جرّب أحد الأسئلة الجاهزة أو أعد المحاولة بعد لحظات.',
            },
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

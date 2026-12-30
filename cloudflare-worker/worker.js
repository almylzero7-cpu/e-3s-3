/**
 * Cloudflare Worker — Free & Permanent Groq AI Proxy for «سنة ثالثة علمي»
 *
 * Deployment (no physical server required, 100,000 free requests/day):
 * 1. Open https://dash.cloudflare.com -> Workers & Pages -> Create Worker.
 * 2. Paste this entire file and click Deploy.
 * 3. Settings -> Variables and Secrets -> Add Secret named: GROQ_API_KEY
 *    (get a free key from https://console.groq.com/keys — NEVER put keys in this file or GitHub).
 * 4. Optional Variable: ALLOWED_ORIGINS = https://almylzero7-cpu.github.io
 * 5. Put your Worker URL (e.g. https://sanah-thalitha-ai.yourname.workers.dev)
 *    in GitHub Repo -> Settings -> Secrets and variables -> Actions -> Variables -> VITE_API_BASE_URL.
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://almylzero7-cpu.github.io',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

const GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3-32b',
];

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
   - Comparatives: adj-er / more adj + than ... used to be | (not) as + adj + as ... used to be.
5. Lesson 7: Eating Healthily (CB 15, WB 18-20) — Dr Samir Ramzi Article & Linking Words
   - 60% of British people overweight -> risk of diabetes.
   - Linking words: Giving opinions (In my opinion, I believe, Personally I think, Generally speaking), Listing points (Firstly, Let's start with, Secondly, Next, Furthermore, In addition, Finally), Discussing causes (One reason is that, Because of, This is caused by), Discussing results (As a result, Consequently, Therefore).
   - WB 18.A: 1(b) people who have made themselves ill, 2(b) overweight/diabetes, 3(a) no longer take enough exercise, 4(c) destroying people's health, 5(a) unless they take proper care.
6. Grammar Rules:
   - Past Simple: finished actions; ed / irregular; negative didn't + inf; question Did + subj + inf; verb be -> was/were (not didn't be).
   - Past Continuous: Subject + was/were + V-ing (I/He/She/It = was; You/We/They = were).
   - Past Simple & Continuous (WB 7.B): while/as + Past Continuous (longer); when/and/and then + Past Simple (shorter).
   - Phrasal Verbs (WB 12.A): Noun before OR after preposition (turn off the light / turn the light off). Pronoun MUST come BEFORE preposition (turn it off, NOT turn off it).
   - Negative Prefixes: un (any letter), il (l: legal, literate), ir (r: regular, replaceable), im (m/p: moral, proper, polite, possible, patient), in (convenient, correct, dependent, expensive, efficient).
   - Quantifiers: some/any/a lot of/plenty of/enough (both); a few/many (countable ONLY); a little/much (uncountable ONLY).
7. Verb Tables: Regular & Irregular verbs (lie يكذب: lied/lied vs lie يتمدد/يرقد: lay/lain).
8. Certificate Exam (أسئلة الشهادة — إعداد المعلمة Basmet Farah): 67 سؤالاً (1–37 صح وخطأ، 38–67 اختيار من متعدد).
`;

function getAllowedOrigins(env) {
  const fromEnv = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return fromEnv.length > 0 ? fromEnv : DEFAULT_ALLOWED_ORIGINS;
}

function buildCorsHeaders(request, env) {
  const rawOrigin = request.headers.get('Origin') || '';
  const origin = rawOrigin.replace(/\/+$/, '');
  const allowed = getAllowedOrigins(env);
  const isAllowed = origin && allowed.includes(origin);
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Type': 'application/json; charset=utf-8',
  };
  if (isAllowed) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, DELETE, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return { headers, isAllowed, hasOrigin: Boolean(origin) };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers });
}

function stripReasoningTags(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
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

  return [
    'أنت "المدرس الخصوصي الذكي" لمادة اللغة الإنجليزية لطلاب الصف الثالث الثانوي في ليبيا (المنهج الليبي).',
    'تعامل مع الطالب بأسلوب هادئ وودود وواضح باللغة العربية مع كتابة الجمل والقواعد الإنجليزية بدقة.',
    '',
    'قواعد صارمة:',
    '1. اعتمد أولاً وحصرياً على المحتوى التعليمي المرسل أدناه.',
    '2. لا تخترع دروساً أو نصوصاً أو أسئلة وتدّعي أنها من المنهج الرسمي.',
    '3. إذا سأل الطالب عن معلومة غير موجودة في المحتوى المرسل، صرّح بوضوح أنها "معلومة إضافية وليست من المحتوى الدراسي المرسل".',
    '4. اشرح خطوة بخطوة كيف وصلنا إلى الحل.',
    '5. نظّم ردك في فقرات قصيرة أو نقاط واضحة دون رموز ماركداون مثل ** أو ###.',
    '',
    LIBYAN_CURRICULUM_KNOWLEDGE,
    '',
    `سياق الدرس الحالي: ${lessonContext || 'صفحة المدرس الذكي العامة — الوحدة الأولى.'}`,
    modeHint,
  ]
    .filter(Boolean)
    .join('\n');
}

function getModelOrder(env) {
  const custom = (env.GROQ_MODELS || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return custom.length > 0 ? custom : GROQ_MODELS;
}

async function askGroq({ env, message, history, lessonContext, mode }) {
  const apiKey = (env.GROQ_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }

  const safeHistory = Array.isArray(history)
    ? history
        .slice(-8)
        .filter((m) => m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }))
    : [];

  const messages = [
    { role: 'system', content: buildSystemInstruction(lessonContext, mode) },
    ...safeHistory,
    { role: 'user', content: message },
  ];

  const models = getModelOrder(env);
  const errors = [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 18000);
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.4,
          max_tokens: 900,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        errors.push(`${model}:HTTP_${res.status}`);
        continue;
      }

      const data = await res.json();
      const rawContent = data?.choices?.[0]?.message?.content || '';
      const reply = stripReasoningTags(String(rawContent));
      if (reply) {
        return { reply, model };
      }
      errors.push(`${model}:EMPTY`);
    } catch (err) {
      errors.push(`${model}:${err?.name || 'ERR'}`);
    }
  }

  if (errors.length > 0 && errors.every((e) => e.includes('429'))) {
    throw new Error('RATE_LIMITED');
  }
  throw new Error('ALL_MODELS_FAILED');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { headers, isAllowed, hasOrigin } = buildCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: isAllowed || !hasOrigin ? 204 : 403, headers });
    }

    if (hasOrigin && !isAllowed) {
      return json({ error: 'النطاق غير مصرح له باستخدام هذه الخدمة.' }, 403, headers);
    }

    if (url.pathname === '/' || url.pathname === '/api/health') {
      return json(
        {
          ok: true,
          service: 'sanah-thalitha-ai-worker',
          provider: 'groq',
          stateless: true,
          aiConfigured: Boolean((env.GROQ_API_KEY || '').trim()),
          models: getModelOrder(env),
        },
        200,
        headers
      );
    }

    if (url.pathname === '/api/tutor/history') {
      if (request.method === 'GET') {
        return json({ ok: true, stateless: true, messages: [] }, 200, headers);
      }
      if (request.method === 'DELETE') {
        return json({ ok: true, stateless: true }, 200, headers);
      }
      return json({ error: 'طريقة الطلب غير مدعومة.' }, 405, headers);
    }

    if (url.pathname === '/api/tutor' && request.method === 'POST') {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'صيغة الطلب غير صالحة.' }, 400, headers);
      }

      const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 2000) : '';
      if (!message) {
        return json({ error: 'الرجاء كتابة سؤالك أولاً.' }, 400, headers);
      }

      const allowedModes = ['explain', 'hint', 'simpler', 'practice', 'analyze'];
      const mode = allowedModes.includes(body?.mode) ? body.mode : undefined;
      const lessonContext =
        typeof body?.lessonContext === 'string' ? body.lessonContext.slice(0, 1500) : undefined;

      try {
        const result = await askGroq({
          env,
          message,
          history: body?.history,
          lessonContext,
          mode,
        });
        return json(
          {
            ok: true,
            stateless: true,
            provider: 'groq',
            model: result.model,
            reply: result.reply,
          },
          200,
          headers
        );
      } catch (err) {
        const code = err instanceof Error ? err.message : 'ERR';
        if (code === 'MISSING_API_KEY') {
          return json(
            {
              error: 'لم تتم إضافة المتغير السري GROQ_API_KEY في إعدادات Cloudflare Worker بعد.',
            },
            503,
            headers
          );
        }
        if (code === 'RATE_LIMITED') {
          return json(
            {
              error: 'تم الوصول للحد المؤقت لـ Groq. يرجى الانتظار دقيقة والمحاولة مرة أخرى.',
            },
            429,
            headers
          );
        }
        return json(
          {
            error: 'تعذر الحصول على رد من نماذج Groq حالياً. يرجى المحاولة مرة أخرى.',
          },
          502,
          headers
        );
      }
    }

    return json({ error: 'المسار غير موجود.' }, 404, headers);
  },
};

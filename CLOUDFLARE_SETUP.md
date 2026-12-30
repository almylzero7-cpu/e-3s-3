# تشغيل المدرس الذكي (Groq) مجاناً وبشكل دائم على GitHub Pages

هذا الحل **مجاني ودائم** ولا يحتاج سيرفر أرضي أو بطاقة بنكية:
- **Cloudflare Workers** يعطيك **100,000 طلب مجاني يومياً** بدون نوم للسيرفر.
- **Groq** يعطيك استخداماً مجانياً سريعاً لنماذج **GPT-OSS** و **Qwen**:
  - `openai/gpt-oss-120b`
  - `openai/gpt-oss-20b`
  - `qwen/qwen3-32b`
- مفتاحك `GROQ_API_KEY` يبقى مخفياً تماماً داخل أسرار Cloudflare (ولا يظهر أبداً للزوار أو على GitHub).

## الخطوات (تستغرق حوالي 3 دقائق من المتصفح فقط)

### 1) احصل على مفتاح Groq المجاني
1. افتح [console.groq.com/keys](https://console.groq.com/keys) وسجّل الدخول.
2. اضغط **Create API Key** وانسخ المفتاح.

### 2) أنشئ Cloudflare Worker مجاني
1. افتح [dash.cloudflare.com](https://dash.cloudflare.com) وسجّل حساباً مجانياً.
2. من القائمة الجانبية اختر **Workers & Pages** ثم **Create** ثم **Create Worker**.
3. سمِّ الخدمة مثلاً `sanah-thalitha-ai` واضغط **Deploy**.
4. اضغط **Edit code**، احذف الكود الموجود، والصق كامل محتوى الملف `cloudflare-worker/worker.js` ثم اضغط **Deploy**.

### 3) أضف المفتاح السري في Cloudflare
1. داخل صفحة الـ Worker اختر **Settings** ثم **Variables and Secrets**.
2. اضغط **Add**:
   - **Type:** Secret
   - **Name:** `GROQ_API_KEY`
   - **Value:** الصق مفتاح Groq الذي نسخته.
3. اضغط **Deploy / Save**.

### 4) انسخ رابط الـ Worker
ستجد رابطاً مشابهاً لـ:
`https://sanah-thalitha-ai.<اسمك>.workers.dev`

*(للتأكد أنه يعمل، افتحه في المتصفح مع `/api/health` في نهايته، يجب أن ترى `"ok": true` و `"aiConfigured": true`).*

### 5) اربطه بموقعك في GitHub Pages
1. افتح مستودعك على GitHub: **Settings** ← **Secrets and variables** ← **Actions**.
2. اختر تبويب **Variables** (وليس Secrets).
3. أضف متغيراً جديداً:
   - **Name:** `VITE_API_BASE_URL`
   - **Value:** رابط الـ Worker (بدون `/` في النهاية).
4. افتح تبويب **Actions** وشغّل آخر workflow مرة أخرى (**Re-run all jobs**).

بعد انتهاء البناء بدقيقة، سيعمل المدرس الذكي مباشرة بنماذج **Groq (GPT-OSS + Qwen)** داخل موقعك `https://almylzero7-cpu.github.io/e-3s-3/` — وتُحفظ المحادثات وتقدم كل طالب تلقائياً في متصفحه!

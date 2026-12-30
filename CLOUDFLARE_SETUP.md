# تشغيل المدرس الذكي مجاناً عبر Cloudflare Workers (بدون بطاقة بنكية)

هذا الدليل يربط موقعك المجاني على GitHub Pages:
`https://almylzero7-cpu.github.io/e-3s-3/`
بوكيل مجاني دائم على **Cloudflare Workers** (100 ألف طلب يومياً مجاناً، بدون نوم، وبدون إظهار مفتاح الـ API للطلاب).

---

## الخطوة 1: احصل على مفتاح مجاني (بدون بطاقة)
اختر واحداً أو أكثر (يمكنك وضع الاثنين للتبديل التلقائي):
- **Groq (الأسرع، بدون بطاقة):** افتح `https://console.groq.com/keys` وأنشئ مفتاحاً جديداً.
- **Gemini (موصى به مع Groq):** افتح `https://aistudio.google.com/apikey` وأنشئ مفتاحاً مجانياً.

---

## الخطوة 2: إنشاء Worker في Cloudflare
1. سجّل دخولاً مجانياً على `https://dash.cloudflare.com`.
2. من القائمة الجانبية اختر **Workers & Pages** ثم اضغط **Create**.
3. اختر **Start with Hello World!** ثم سمّه مثلاً `sanah-thalitha-tutor` واضغط **Deploy**.
4. اضغط **Edit code** في أعلى الصفحة.
5. امسح الكود القديم بالكامل، والصق محتوى الملف **`cloudflare-worker/worker.js`** من هذا المستودع.
6. اضغط **Deploy** لحفظ الكود.

---

## الخطوة 3: إضافة المفتاح السري داخل Cloudflare (بأمان تام)
1. ارجع لصفحة الـ Worker ثم افتح **Settings** > **Variables and Secrets**.
2. اضغط **Add** وأضف المتغيرات التالية (اختر النوع **Secret** للمفاتيح):
   - الاسم: `GROQ_API_KEY` — القيمة: مفتاح Groq الخاص بك (اختياري لكن ممتاز جداً).
   - الاسم: `GEMINI_API_KEY` — القيمة: مفتاح Gemini الخاص بك (اختياري).
   - الاسم (نوع Text): `ALLOWED_ORIGINS` — القيمة:
     ```
     https://almylzero7-cpu.github.io
     ```
3. اضغط **Deploy / Save**.
4. انسخ رابط الـ Worker الظاهر لديك (شكله يشبه):
   ```
   https://sanah-thalitha-tutor.<اسم-حسابك>.workers.dev
   ```

> **فحص سريع:** افتح الرابط في المتصفح؛ يجب أن ترى:
> `{"ok":true,"mode":"cloudflare-worker","aiConfigured":true,"providers":[...]}`

---

## الخطوة 4: ربط الرابط بمستودع GitHub Pages
1. افتح مستودعك `almylzero7-cpu/e-3s-3` على GitHub.
2. ادخل **Settings** > **Secrets and variables** > **Actions**.
3. افتح تبويب **Variables** (وليس Secrets) ثم اضغط **New repository variable**.
4. أضف المتغير التالي:
   - Name: `VITE_API_BASE_URL`
   - Value: رابط الـ Worker بدون شرطة `/` في النهاية، مثلاً:
     `https://sanah-thalitha-tutor.yourname.workers.dev`
5. افتح تبويب **Actions** وشغّل **Deploy Frontend to GitHub Pages** (أو ارفع أي تعديل إلى `main`).

بعد انتهاء البناء بدقيقة، سيعمل **المدرس الذكي** مباشرة على `https://almylzero7-cpu.github.io/e-3s-3/` مجاناً وبشكل دائم، ويُحفظ تقدم الطالب وسجل محادثاته تلقائياً في جهازه.

---

## ملاحظات مهمة
- لا تضع أبداً أي مفتاح API داخل GitHub أو داخل متغيرات تبدأ بـ `VITE_`.
- إذا ظهرت رسالة CORS، تأكد أن `ALLOWED_ORIGINS` يحتوي على `https://almylzero7-cpu.github.io` فقط بدون `/e-3s-3/`.

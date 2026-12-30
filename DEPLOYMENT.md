# دليل النشر — سنة ثالثة علمي

منصة تعليمية لسنة ثالثة — **من إعداد وبرمجة أويس العباس الحواسي**.

يتكوّن المشروع من ثلاثة أجزاء:
- **الواجهة الأمامية (Frontend):** React 19 + Vite + Tailwind CSS v4 (مجلد `src/` و`public/`).
- **الخادم (Backend):** Node.js (>=22.5) + Express (`server.ts` و`server/`).
- **قاعدة البيانات (Database):** SQLite عبر وحدة Node المدمجة `node:sqlite` (`server/db.ts`).

---

## 1. الواجهة الأمامية (GitHub Pages)

الرابط العام للواجهة: `https://almylzero7-cpu.github.io/e-3s-3/`

- يعمل ملف `.github/workflows/deploy.yml` تلقائياً عند كل `push` إلى فرع `main`.
- يجب أن يكون **Settings → Pages → Source** مضبوطاً على **GitHub Actions**.
- بعد نشر الخادم الخلفي في الخطوة 2، أضف رابطه كـ **Repository Variable** (وليس Secret):
  **Settings → Secrets and variables → Actions → Variables → New repository variable**
  - الاسم: `VITE_API_BASE_URL`
  - القيمة: `https://sanah-thalitha-api.onrender.com` *(استبدله برابط خادمك الفعلي بدون `/` في النهاية)*
- بعد حفظ المتغير، افتح تبويب **Actions → Deploy Frontend to GitHub Pages → Run workflow** لإعادة البناء وربط المدرس الذكي تلقائياً.

> **تنبيه أمني:** لا تضع أبداً مفاتيح `GEMINI_API_KEY` أو `GROQ_API_KEY` أو `OPENROUTER_API_KEY` في متغيرات `VITE_*` أو داخل كود الواجهة الأمامية.

---

## 2. نشر الخادم الخلفي (Express + SQLite) عبر Render

تم تجهيز ملف `render.yaml` جاهز في جذر المشروع:

1. أنشئ حساباً أو سجّل الدخول على [render.com](https://render.com) واربطه بحساب GitHub.
2. اضغط **New → Blueprint** واختر مستودع `e-3s-3`.
3. سيكتشف Render الإعدادات تلقائياً من `render.yaml` (Node 22 + أمر البناء + أمر التشغيل + قرص دائم `/var/data` لقاعدة SQLite + `ALLOWED_ORIGINS=https://almylzero7-cpu.github.io`).
4. أدخل المفاتيح السرية التالية في لوحة Render عند الطلب:
   - `GEMINI_API_KEY` (اختياري إذا وفرت مفتاحاً آخر)
   - `GROQ_API_KEY` (للتبديل التلقائي)
   - `OPENROUTER_API_KEY` (للتبديل التلقائي)
   - `APP_URL` (رابط الخدمة نفسها على Render)
5. بعد اكتمال النشر، انسخ رابط الخدمة والصقه في متغير `VITE_API_BASE_URL` على GitHub (الخطوة 1).

> **ملاحظة:** على منصات الاستضافة الأخرى (Railway / Fly.io / VPS)، استخدم Node.js **>=22.5** وأمر البناء `npm install && npm run build:server` وأمر التشغيل `npm run start:prod`، مع قرص دائم ومتغير `SQLITE_DB_PATH=/var/data/itqan_libya.sqlite`.

---

## 3. خطوات التحقق بعد الربط

1. افتح `https://<backend-url>/api/health` وتأكد من ظهور `{"ok":true,"aiConfigured":true}`.
2. افتح `https://almylzero7-cpu.github.io/e-3s-3/` وأرسل سؤالاً في **المدرس الذكي** — يجب أن يصلك الرد مباشرة.
3. حلّ سؤالاً في **أسئلة الشهادة** ثم أعد تحميل الصفحة للتأكد من حفظ التقدم في SQLite.

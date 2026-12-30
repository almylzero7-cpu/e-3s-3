# دليل النشر — إتقان الإنجليزية

يتكوّن المشروع من ثلاثة أجزاء:
- **الواجهة الأمامية (Frontend):** React 19 + Vite + Tailwind CSS v4 (مجلد `src/` و`public/`).
- **الخادم (Backend):** Node.js (>=22.5) + Express (`server.ts` و`server/`).
- **قاعدة البيانات (Database):** SQLite عبر وحدة Node المدمجة `node:sqlite` (`server/db.ts`).

---

## 1. نشر الواجهة الأمامية على GitHub Pages

1. تأكد أن الفرع الرئيسي هو `main` وأن جميع التعديلات (بما فيها ملف `.github/workflows/deploy.yml`) مرفوعة إلى المستودع.
2. افتح المستودع على GitHub ثم انتقل إلى:
   **Settings → Pages → Build and deployment → Source**
   واختر **GitHub Actions**.
3. بعد نشر الخادم الخلفي (الخطوة 2)، أضف رابط الخادم العام كـ **متغير عام (Variable)** وليس سراً:
   **Settings → Secrets and variables → Actions → Variables → New repository variable**
   - الاسم: `VITE_API_BASE_URL`
   - القيمة: `https://your-backend-url.example.com` *(بدون `/` في النهاية)*
4. عند كل `push` إلى فرع `main` سيعمل Workflow تلقائياً:
   - يحسب `VITE_BASE_PATH` تلقائياً حسب اسم المستودع الحقيقي (`/` إذا كان المستودع باسم `username.github.io`، وإلا `/<repo-name>/`).
   - يثبّت الحزم ويبني مجلد `dist` مع حل مسارات الصور في `public/assets/aistudio/` تلقائياً.
   - ينسخ `dist/index.html` إلى `dist/404.html` لدعم التنقل الداخلي.
   - ينشر الموقع على GitHub Pages.

> **تنبيه:** لا تضع أي مفاتيح API (`GEMINI_API_KEY` أو `GROQ_API_KEY` أو `OPENROUTER_API_KEY`) في متغيرات `VITE_*` أو في GitHub Actions الخاصة بالواجهة.

---

## 2. نشر الخادم (Express + SQLite) بشكل منفصل

لأن GitHub Pages يستضيف ملفات ثابتة فقط، يجب تشغيل Express على استضافة تدعم Node.js **الإصدار 22.5 فأعلى** وتوفر **قرصاً دائماً (Persistent Disk / Volume)** لحفظ ملف SQLite.

### أوامر البناء والتشغيل للإنتاج
- **إصدار Node المطلوب:** `>=22.5.0`
- **أمر البناء (Build Command):**
  ```bash
  npm install && npm run build:server
  ```
- **أمر التشغيل (Start Command):**
  ```bash
  npm run start:prod
  ```
  *(أو `npm start` إذا كانت الاستضافة تُبقي حزم `devDependencies` متاحة لتشغيل `tsx`.)*

### متغيرات البيئة المطلوبة على استضافة الخادم
| المتغير | النوع | القيمة / الوصف |
|---|---|---|
| `NODE_ENV` | إعداد | `production` |
| `PORT` | إعداد | تضيفه الاستضافة عادة تلقائياً (الافتراضي `3000`) |
| `ALLOWED_ORIGINS` | إعداد | رابط GitHub Pages **بدون مسار المستودع**، مثل: `https://username.github.io` (يمكن فصل أكثر من رابط بفاصلة) |
| `SQLITE_DB_PATH` | إعداد | مسار ملف قاعدة البيانات داخل القرص الدائم، مثل: `/var/data/itqan_libya.sqlite` |
| `APP_URL` | إعداد | رابط الخادم العام (يُستخدم في ترويسة OpenRouter) |
| `GEMINI_API_KEY` | سر | مفتاح Gemini (اختياري إذا كان لديك مفتاح آخر) |
| `GROQ_API_KEY` | سر | مفتاح Groq للتبديل التلقائي |
| `OPENROUTER_API_KEY` | سر | مفتاح OpenRouter للتبديل التلقائي |

---

## 3. متطلبات التخزين الدائم لقاعدة بيانات SQLite

- في الإعداد المحلي، تُحفظ قاعدة البيانات داخل `./data/itqan_libya.sqlite`.
- على منصات السحابة (مثل Render أو Railway أو Fly.io)، **يُمسح نظام الملفات المؤقت** عند إعادة التشغيل أو إعادة النشر.
- **الحل الإلزامي:** فعّل **Persistent Disk / Volume** (مثلاً مُركَّب على `/var/data`) واضبط المتغير:
  ```
  SQLITE_DB_PATH=/var/data/itqan_libya.sqlite
  ```
- تم تفعيل وضع `WAL` و`busy_timeout = 5000` والإغلاق الآمن للقاعدة عند إيقاف الخادم لضمان سلامة البيانات وعدم تلفها.
- خادم Express يتكفّل بإنشاء الجداول تلقائياً عند أول تشغيل، وملفات `data/` و`*.sqlite*` مستبعدة من Git عبر `.gitignore`.

---

## 4. خطوات اختبار الموقع بعد النشر

1. افتح رابط الخادم الخلفي متبوعاً بـ `/api/health`:
   `https://your-backend-url.example.com/api/health`
   يجب أن يعود بـ `{ "ok": true, "aiConfigured": true }`.
2. افتح رابط GitHub Pages وتأكد من تحميل جميع الأقسام والصور الأصلية (32 صورة في أرشيف المصادر و5 صفحات في أسئلة الشهادة).
3. افتح أدوات المطور في المتصفح (`F12 → Console / Network`) وتأكد من عدم وجود أخطاء **CORS** أو **404**.
4. جرّب فتح درس واحد أو حل سؤال في **أسئلة الشهادة** ثم أعد تحميل الصفحة للتأكد من حفظ التقدم في SQLite.
5. أرسل سؤالاً قصيراً للمدرس الذكي للتأكد من استجابته، ثم أعد تشغيل الخادم وتأكد أن التقدم وسجل المحادثة لم يُفقدا.

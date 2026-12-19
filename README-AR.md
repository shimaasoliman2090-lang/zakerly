# تحويل "ذاكرلي" إلى APK

التطبيق محتاج خطوتين: (1) خادم صغير مجاني يحمل مفتاح Claude، (2) بناء ملف APK.
المفتاح **ما ينفعش** يتحط جوه التطبيق نفسه، لأن أي حد يفك الـ APK يقدر يسحبه.

## الطريقة الأسهل: بناء الـ APK على GitHub (من غير Android Studio)
1. أنهي **الخطوة 1** (الخادم) الأول، وجهّزي رابط الخادم وكلمة السر `APP_KEY`.
2. اعملي حساب على github.com، وأنشئي مستودع جديد (New repository) باسم `zakerly`.
3. فكّي الضغط عن الملف المضغوط، وارفعي **محتويات** مجلد `lesson-app` للمستودع (Add file ← Upload files).
   - لو مجلد `.github` ما ظهرش عندك (مجلدات النقطة بتتخبّى أحيانًا): اختاري Add file ← Create new file، واكتبي في خانة الاسم `.github/workflows/build-apk.yml` وانسخي محتوى الملف اللي في الملف المضغوط.
4. من Settings ← Secrets and variables ← Actions ← New repository secret، ضيفي سرّين:
   - `API_URL` = رابط الخادم
   - `APP_KEY` = كلمة السر اللي حطيتيها للخادم
5. افتحي تبويب **Actions** ← **Build APK** ← **Run workflow**.
6. بعد حوالي 5 إلى 10 دقايق، افتحي التشغيل الناجح ونزّلي الملف **Zakerly-apk** من آخر الصفحة. فكّي ضغطه وفيه `app-debug.apk`.
7. انقليه لموبايلك وثبّتيه (لازم تسمحي بالتثبيت من مصادر غير معروفة).

ده APK تجريبي (debug) للاستخدام الشخصي. للنشر على Google Play هتحتاجي نسخة موقّعة (Signed).

---

## الخطوة 1: الخادم (Cloudflare Worker)
1. اعملي حساب مجاني على cloudflare.com، وجيبي مفتاح API من console.anthropic.com.
2. من مجلد `server`:
```
npm install -g wrangler
wrangler login
wrangler secret put ANTHROPIC_API_KEY     # الصقي مفتاح Claude
wrangler secret put APP_KEY               # اكتبي أي كلمة سر طويلة من عندك
wrangler deploy
```
3. هيطلع لك رابط زي `https://lesson-summary-api.xxx.workers.dev`.
4. افتحي `www/js/config.js` وحطي الرابط في `API_URL` ونفس كلمة السر في `APP_KEY`.

## الخطوة 2: بناء الـ APK
محتاجة: Node.js و Android Studio.
من المجلد الرئيسي للمشروع:
```
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx @capacitor/assets@3 generate --android
npx cap sync android
```
علشان زر **الطباعة** يشتغل على الموبايل: انسخي الملف `native/MainActivity.java` وحطيه مكان الملف الموجود في
`android/app/src/main/java/com/lesson/summary/MainActivity.java` (اعملي Replace).

افتحي الملف `android/app/src/main/AndroidManifest.xml` وضيفي السطرين دول جوه وسم `<manifest>` (فوق `<application>`):
```
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.CAMERA" />
```
بعدين:
```
npx cap open android
```
ومن Android Studio: **Build > Build Bundle(s) / APK(s) > Build APK(s)**. الملف بيطلع في `android/app/build/outputs/apk/debug/`.
للنشر على Google Play اختاري **Generate Signed Bundle / APK**.

## بعد أي تعديل في مجلد www
```
npx cap sync android
```

## ملاحظات
- كل صورة بتتبعت للخادم وبتتحسب على رصيد مفتاحك، فراقبي الاستهلاك من console.anthropic.com.
- الدروس المحفوظة بتتخزّن على الجهاز نفسه.

## المواد المدعومة
اختاري المادة من الأزرار أعلى الصفحة: تلقائي، عربي، إنجليزي، ألماني، علوم، رياضيات. كل مادة ليها توجيهات خاصة (مثلًا في الألماني بيكتب der/die/das، وفي الرياضيات بيعرض خطوات الحل). التعديل في `www/js/prompts.js`.

## هيكل المشروع
```
zakerly/
├── .github/workflows/
│   ├── build-apk.yml      بناء الـ APK على GitHub
│   └── pages.yml          نشر نسخة ويب على GitHub Pages (اختياري)
├── assets/                أيقونة التطبيق والـ Splash (تتحوّل لمقاسات أندرويد)
├── native/MainActivity.java   زر الطباعة في أندرويد
├── server/                الخادم (Cloudflare Worker)
├── www/
│   ├── index.html         الصفحة
│   ├── css/style.css      التصميم
│   ├── js/
│   │   ├── config.js      رابط الخادم وكلمة السر
│   │   ├── utils.js       أدوات مشتركة وحفظ الدروس
│   │   ├── api.js         الاتصال بالخادم
│   │   ├── prompts.js     نصوص الأوامر للذكاء الاصطناعي
│   │   ├── summary.js     التلخيص والاختبار والدروس السابقة
│   │   ├── qa.js          حلّ الأسئلة وتظليل مكان الإجابة
│   │   └── app.js         نقطة البداية
│   ├── icons/             أيقونات الويب
│   ├── manifest.json
│   └── service-worker.js
├── capacitor.config.json
└── package.json
```
لتغيير الأيقونة استبدلي ملفات `assets/` بنفس الأسماء (الأيقونات 1024×1024 والـ Splash 2732×2732).

## نشر نسخة ويب على GitHub Pages (اختياري)
1. من Settings ← Pages اختاري Source = **GitHub Actions**.
2. من Actions شغّلي **Deploy web version to GitHub Pages**.
3. الرابط هيظهر في آخر التشغيل.
- في الحسابات المجانية الـ Pages بتحتاج مستودع **Public**.
- نسخة الويب بتكشف `APP_KEY` لأي حد يفتح الصفحة (زي الـ APK بالظبط)، فراقبي الاستهلاك من console.anthropic.com وغيّري `APP_KEY` لو حسّيتي بأي استخدام غريب.

# Zakerly (ذاكرلي)

An easy, simple app that helps you explain a lesson to yourself or your child.
Snap a photo of a lesson and get a bilingual summary (English then Arabic), word meanings, step-by-step answers to lesson questions, a quick self-quiz, and a printable explanation.

- `www/` the app: `index.html`, `css/style.css`, `js/*.js`
- `server/` tiny Cloudflare Worker that keeps the Claude API key private
- `native/MainActivity.java` Android print support
- `.github/workflows/build-apk.yml` builds the APK in the cloud
- `.github/workflows/pages.yml` optional web version on GitHub Pages

See `README-AR.md` for the setup steps (Arabic).

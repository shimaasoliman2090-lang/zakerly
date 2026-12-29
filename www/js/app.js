// ذاكرلي | Zakerly: كود التطبيق كله في ملف واحد.
// الأقسام: utils ، store ، api ، prompts ، speech ، summary ، qa ، teacher ، history ، app
// إعدادات الخادم في ملف config.js (منفصل).

// ============================================================
// 1) utils  (أدوات مشتركة)
// ============================================================
// أدوات مشتركة + حالة التطبيق
var state = { mode: 'kid', subject: 'auto', age: '8-10', teach: null, curId: null, hf: 'all', hq: '', voice: 'both', slow: false, last: null, blobs: [], qblobs: [] };

function $(id) { return document.getElementById(id); }

function el(parent, tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  parent.appendChild(e);
  return e;
}

function showMsg(id, msg) { var e = $(id); e.textContent = msg; e.hidden = false; }

function errText(x) {
  var c = x && x.code;
  if (c === 'config') return 'التطبيق لسه مش متوصّل بالخادم. انزلي لآخر الصفحة لكارت ⚙️ إعدادات الخادم وحطي الرابط وكلمة السر.';
  if (c === 'auth') return 'كلمة السر (APP_KEY) غلط. صحّحيها من ⚙️ إعدادات الخادم في آخر الصفحة.';
  if (c === 'rate_limited') return 'استنّى شوية وجرّب تاني.';
  if (c === 'network') return 'مفيش اتصال بالإنترنت. اتأكد من النت وجرّب تاني.';
  return 'حصلت مشكلة. جرّب صورة أوضح أو حاول مرة تانية.';
}

// تصغير الصورة قبل الإرسال (أسرع وأرخص)
async function shrink(file) {
  var bmp = await createImageBitmap(file);
  var s = Math.min(1, 1500 / Math.max(bmp.width, bmp.height));
  var c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.82); });
}

function blobToB64(blob) {
  return new Promise(function (res, rej) {
    var r = new FileReader();
    r.onload = function () { res(String(r.result).split(',')[1]); };
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

// أسماء المواد
var SUBJECTS = { ar: 'عربي', en: 'إنجليزي', de: 'ألماني', sci: 'علوم', math: 'رياضيات', auto: 'أخرى' };

function selectSeg(id, attr, val) {
  document.querySelectorAll('#' + id + ' button').forEach(function (x) { x.classList.toggle('on', x.dataset[attr] === val); });
}

// ============================================================
// 2) store  (تخزين الدروس)
// ============================================================
// تخزين الدروس على الجهاز (آخر 50 درس) + نسخة احتياطية
var Store = (function () {
  var KEY = 'lessons_v2', MAX = 50;

  function save(list) {
    list.length = Math.min(list.length, MAX);
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }

  // ترحيل الدروس المحفوظة بالنسخة القديمة
  function migrate() {
    var out = [];
    try {
      var old = JSON.parse(localStorage.getItem('lessons') || '[]');
      out = old.filter(function (x) { return x && x.r; }).map(function (x, i) {
        return { id: 'm' + i + Date.now().toString(36), d: null, dl: x.d, title: x.r.title || 'درس', title_en: x.r.title_en || '', subject: 'auto', sum: x.r, teach: null, qa: [] };
      });
      if (out.length) save(out);
    } catch (e) {}
    return out;
  }

  function load() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (Array.isArray(v)) return v;
    } catch (e) {}
    return migrate();
  }

  function get(id) { return load().filter(function (x) { return x.id === id; })[0] || null; }

  function keyOf(a) { return String(a.n || '') + '|' + String(a.question || ''); }

  // يحفظ جزء (sum / teach / qa) في الدرس الحالي، وينشئه لو مش موجود
  function saveField(field, value, meta) {
    meta = meta || {};
    var list = load(), rec = null;
    if (state.curId) rec = list.filter(function (x) { return x.id === state.curId; })[0] || null;
    if (!rec) {
      rec = { id: 'l' + Date.now().toString(36) + Math.floor(Math.random() * 1000), d: new Date().toISOString(),
        subject: state.subject, title: meta.title || 'درس', title_en: meta.title_en || '', sum: null, teach: null, qa: [] };
      list.unshift(rec);
      state.curId = rec.id;
    }
    if (field === 'qa') {
      var cur = rec.qa || [];
      (value || []).forEach(function (a) {
        var k = keyOf(a), at = -1;
        cur.forEach(function (x, i) { if (keyOf(x) === k) at = i; });
        if (at >= 0) cur[at] = a; else cur.push(a);
      });
      rec.qa = cur;
    } else {
      rec[field] = value;
    }
    if (!rec.renamed && meta.title) { rec.title = meta.title; rec.title_en = meta.title_en || rec.title_en || ''; }
    if (!save(list)) {
      showMsg('err', 'مقدرتش أحفظ الدرس (مساحة التخزين ممتلئة). اعملي نسخة احتياطية واحذفي دروس قديمة.');
      return null;
    }
    return rec;
  }

  function remove(id) { save(load().filter(function (x) { return x.id !== id; })); }

  function rename(id, title) {
    var list = load();
    list.forEach(function (x) { if (x.id === id) { x.title = title; x.renamed = true; } });
    save(list);
  }

  function exportJson() { return JSON.stringify({ app: 'zakerly', v: 2, lessons: load() }); }

  // يرجّع عدد الدروس الجديدة اللي اتضافت
  function importJson(text) {
    var o = JSON.parse(text);
    var arr = Array.isArray(o) ? o : o && o.lessons;
    if (!Array.isArray(arr)) throw new Error('bad file');
    var list = load(), ids = {}, added = 0;
    list.forEach(function (x) { ids[x.id] = 1; });
    arr.forEach(function (x) {
      if (!x || typeof x.id !== 'string' || ids[x.id] || !(x.sum || x.teach || (x.qa && x.qa.length))) return;
      ids[x.id] = 1;
      list.push({ id: x.id, d: x.d || null, dl: x.dl || null, title: String(x.title || 'درس'), title_en: String(x.title_en || ''),
        subject: SUBJECTS[x.subject] ? x.subject : 'auto', renamed: !!x.renamed,
        sum: x.sum || null, teach: x.teach || null, qa: Array.isArray(x.qa) ? x.qa : [] });
      added++;
    });
    list.sort(function (a, b) { return String(b.d || '').localeCompare(String(a.d || '')); });
    if (!save(list)) throw new Error('quota');
    return added;
  }

  return { load: load, get: get, saveField: saveField, remove: remove, rename: rename, exportJson: exportJson, importJson: importJson };
})();

// ============================================================
// 3) api  (الاتصال بالخادم)
// ============================================================
// الاتصال بالخادم الصغير الذي يحمل مفتاح Claude
// إعدادات الخادم: اللي اتحفظ من شاشة الإعدادات يغلب على config.js
function serverCfg() {
  var c = { API_URL: (window.CONFIG && CONFIG.API_URL) || '', APP_KEY: (window.CONFIG && CONFIG.APP_KEY) || '' };
  try {
    var o = JSON.parse(localStorage.getItem('server_cfg') || 'null');
    if (o && o.API_URL) { c.API_URL = o.API_URL; c.APP_KEY = o.APP_KEY || ''; }
  } catch (e) {}
  return c;
}

async function askAI(prompt, images) {
  var cfg = serverCfg();
  if (!/^https:\/\/[^ ]+$/.test(cfg.API_URL) || cfg.API_URL.indexOf('YOUR-NAME') >= 0) throw { code: 'config' };
  var imgs = [];
  for (var i = 0; i < (images || []).length; i++) {
    imgs.push({ media_type: 'image/jpeg', data: await blobToB64(images[i]) });
  }
  var res;
  try {
    res = await fetch(cfg.API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-app-key': cfg.APP_KEY },
      body: JSON.stringify({ prompt: prompt, images: imgs })
    });
  } catch (e) { throw { code: 'network' }; }
  if (res.status === 403) throw { code: 'auth' };
  if (!res.ok) throw { code: res.status === 429 ? 'rate_limited' : 'error' };
  var t = ((await res.json()).text || '').replace(/```json|```/g, '').trim();
  var s = t.indexOf('{'), e = t.lastIndexOf('}');
  return JSON.parse(t.slice(s, e + 1));
}

// ============================================================
// 4) prompts  (نصوص الأوامر)
// ============================================================
// نصوص الأوامر المرسلة للذكاء الاصطناعي
// توجيهات خاصة بكل مادة
var SUBJECT_HINTS = {
  auto: '',
  ar: 'مادة اللغة العربية: ركّز على القاعدة النحوية أو النص الأدبي مع أمثلة من الدرس.',
  en: 'مادة اللغة الإنجليزية: ركّز على القواعد والمفردات والأمثلة. في الكلمات اكتب الكلمة بالإنجليزية ومعناها بالعربي ومثالًا بالإنجليزية.',
  de: 'مادة اللغة الألمانية: ركّز على القواعد والمفردات مع الأداة der/die/das للأسماء. في الكلمات اكتب الكلمة بالألمانية ومعناها بالعربي ومثالًا بالألمانية.',
  sci: 'مادة العلوم: ركّز على المفاهيم والتعريفات والمصطلحات العلمية والأسباب والنتائج مع مثال من الحياة.',
  math: 'مادة الرياضيات: ركّز على القانون أو القاعدة ثم مثال محلول خطوة بخطوة. اكتب المعادلات بصيغة نصية بسيطة (× ÷ = وكسور مثل 3/4) وكل خطوة في سطر، واعرض خطوات الحل كاملة وتحقّق من الناتج.'
};
function subjectHint(subject) { return SUBJECT_HINTS[subject] ? ' ' + SUBJECT_HINTS[subject] : ''; }

function summaryPrompt(mode, subject) {
  var who = mode === 'kid'
    ? 'اكتب للطفل بلغة بسيطة جدًا وجمل قصيرة وأمثلة من حياته.'
    : 'اكتب بوضوح لولي الأمر ليشرح لابنه بسهولة.';
  return 'الصور المرفقة هي صفحة/صفحات من درس مدرسي. اقرأ النص بدقة (عربي أو إنجليزي) ثم أعد JSON فقط بدون أي نص آخر وبدون علامات ```.\n'
    + who + subjectHint(subject) + '\nالشكل المطلوب:\n{"title_en":"Lesson title in English","title":"عنوان الدرس بالعربي","subject":"المادة والمستوى إن عُرف","sections":[{"heading_en":"Section heading in English","heading":"عنوان القسم بالعربي","points":[{"en":"One short, clear point in English","ar":"نفس النقطة بالعربي"}]}],"words":[{"word":"الكلمة كما وردت","lang":"لغة الكلمة: en أو de أو ar","meaning":"معناها بالعربي ببساطة","example":"جملة قصيرة تستخدمها (اختياري)"}],"parent_tip":"نصيحة قصيرة للأب والأم لمراجعة الدرس مع الطفل","quiz":[{"q":"سؤال من الدرس","options":["اختيار","اختيار","اختيار"],"answer":0,"why":"سبب الإجابة الصحيحة في جملة"}]}\n'
    + 'الاختبار: 4 أسئلة اختيار من متعدد من الدرس نفسه، لكل سؤال 3 اختيارات وإجابة واحدة صحيحة، وanswer رقم الاختيار الصحيح بادئًا من 0، ونوّع مكان الإجابة الصحيحة. الشرح: قسّم الدرس إلى 2 إلى 4 أقسام بعناوين، وتحت كل قسم من 2 إلى 4 نقاط قصيرة ومنظمة، وكل نقطة تُكتب بالإنجليزية أولًا (en) ثم بالعربي (ar). الكلمات: اختر الكلمات الصعبة أو المصطلحات المهمة (من 4 إلى 10). لو الكلمة إنجليزية فاكتب معناها بالعربي. لو الصورة غير واضحة أو ليست درسًا فاجعل points قائمة فيها جملة واحدة تطلب صورة أوضح.';
}

function qaPrompt(mode, subject, n, m) {
  var who = mode === 'kid'
    ? 'اشرح للطفل بلغة بسيطة جدًا وجمل قصيرة.'
    : 'اشرح بوضوح لولي الأمر ليعلّم ابنه.';
  return 'أنت معلّم صبور. أول ' + n + ' صورة (ترقيمها من 0) هي صفحات الدرس، وآخر ' + m + ' صورة هي أسئلة الدرس. حلّ كل سؤال ظاهر في صور الأسئلة اعتمادًا على الدرس أولًا. ' + who + subjectHint(subject)
    + '\nأعد JSON فقط بدون أي نص آخر وبدون ```:\n{"answers":[{"n":"رقم السؤال","question":"نص السؤال","answer_en":"Correct answer in English","answer":"الإجابة الصحيحة بالعربي","explain_en":"Step-by-step explanation in English","explain":"نفس الشرح بالعربي","quote":"الجملة التي تحتوي الإجابة من الدرس كما هي قدر الإمكان، أو فارغة لو الإجابة ليست في الدرس","img":0,"box":[x,y,w,h]}]}\n'
    + 'المربع box يحدد مكان الجملة داخل صورة الدرس رقم img بنسب من 0 إلى 1 (x,y الزاوية العلوية اليسرى، w العرض، h الارتفاع) وليكن محكمًا حول السطر أو الفقرة فقط. لو الإجابة ليست في الدرس فاكتب ذلك في explain وأجب من معلوماتك واجعل quote فارغة وbox null. إن لم تظهر أسئلة واضحة فاجعل answers مصفوفة فارغة.';
}

// ---------- شرح مبسّط للأطفال ----------
var AGE_HINTS = {
  '5-7': 'عمر الطفل 5 إلى 7 سنين: جمل قصيرة جدًا (من 5 إلى 8 كلمات)، وكلمات بسيطة جدًا، وتشبيهات من اللعب والحيوانات والأكل.',
  '8-10': 'عمر الطفل 8 إلى 10 سنين: جمل قصيرة وواضحة، وأمثلة من البيت والمدرسة، وفسّر أي كلمة صعبة في نفس الجملة.',
  '11-14': 'عمر الطفل 11 إلى 14 سنة: شرح واضح ومنظم مع المصطلحات الصحيحة بعد تبسيطها، وأمثلة من الحياة اليومية.'
};

function teachPrompt(subject, age) {
  return 'الصور المرفقة صفحة/صفحات من درس مدرسي. أنت معلّم ودود وصبور تشرح الدرس لطفل وجهًا لوجه كأنك تتكلم معه (مثل: تعالى نتعلّم سوا). '
    + (AGE_HINTS[age] || AGE_HINTS['8-10']) + subjectHint(subject)
    + '\nأعد JSON فقط بدون أي نص آخر وبدون ```:\n{"title_en":"Lesson title in English","title":"عنوان الدرس بالعربي","steps":[{"emoji":"إيموجي واحد يناسب الفكرة","en":"شرح الفكرة ببساطة بالإنجليزية","ar":"نفس الشرح بالعربي","example_en":"A simple everyday example","example_ar":"مثال بسيط من حياة الطفل","think_en":"A small question for the child to think about","think_ar":"سؤال صغير يفكر فيه الطفل"}],"recap_en":"A fun recap in 1-2 sentences","recap_ar":"ملخص ممتع من جملة أو جملتين بالعربي","challenge_en":"One challenge question","challenge_ar":"سؤال تحدٍّ واحد"}\n'
    + 'التعليمات: من 4 إلى 7 خطوات، كل خطوة فكرة واحدة فقط بترتيب منطقي من الأسهل للأصعب. اكتب كل شيء بالإنجليزية أولًا (en) ثم بالعربي (ar) بنفس المعنى. استخدم تشبيهًا أو مثالًا من حياة الطفل في كل خطوة. لا تنقل جمل الكتاب كما هي بل أعد صياغتها ببساطة، ولا تضف معلومات غير موجودة في الدرس. لو الصورة غير واضحة أو ليست درسًا فاجعل steps خطوة واحدة تطلب صورة أوضح.';
}

// ============================================================
// 5) speech  (القراءة بالصوت)
// ============================================================
// القراءة بالصوت: إضافة Capacitor TextToSpeech في الـ APK، وصوت المتصفح كبديل
var Speech = (function () {
  var token = 0, active = null, label = '';
  var LANG = { en: 'en-US', de: 'de-DE', ar: 'ar-SA' };

  function plugin() { return window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.TextToSpeech; }
  function rate() { return state.slow ? 0.65 : 0.95; }

  function say(text, lang) {
    var l = LANG[lang] || lang || 'en-US', p = plugin();
    if (p) return p.speak({ text: text, lang: l, rate: rate(), pitch: 1.0, volume: 1.0 });
    if (!('speechSynthesis' in window)) return Promise.reject({ code: 'nospeech' });
    return new Promise(function (res, rej) {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = l;
      u.rate = rate();
      u.onend = res;
      u.onerror = function (e) { (e.error === 'canceled' || e.error === 'interrupted') ? res() : rej(e); };
      speechSynthesis.speak(u);
    });
  }

  function reset() { if (active) { active.textContent = label; active = null; } }

  function stop() {
    token++;
    reset();
    try {
      var p = plugin();
      if (p) { var r = p.stop(); if (r && r.catch) r.catch(function () {}); }
      else if (window.speechSynthesis) speechSynthesis.cancel();
    } catch (e) {}
  }

  async function run(items, btn) {
    stop();
    var my = token;
    if (btn) { active = btn; label = btn.textContent; btn.textContent = '⏹️ إيقاف'; }
    for (var i = 0; i < items.length; i++) {
      if (my !== token) return;
      if (items[i].cb) items[i].cb();
      try { await say(items[i].text, items[i].lang); }
      catch (e) {
        if (my !== token) return;
        showMsg('err', 'القراءة بالصوت مش متاحة على الجهاز ده. اتأكد إن صوت النطق (Text-to-speech) متثبّت.');
        break;
      }
    }
    if (my === token) reset();
  }

  return {
    toggle: function (items, btn) { if (active === btn) { stop(); return; } run(items, btn); },
    once: function (text, lang) { run([{ text: text, lang: lang }], null); },
    stop: stop
  };
})();

// عناصر القراءة حسب اختيار اللغة (إنجليزي أولًا ثم عربي)
function speechPairs(out, en, ar) {
  if (en && state.voice !== 'ar') out.push({ text: en, lang: 'en' });
  if (ar && state.voice !== 'en') out.push({ text: ar, lang: 'ar' });
}

function lessonItems(r) {
  var out = [];
  speechPairs(out, r.title_en, r.title);
  var secs = r.sections || [{ points: (r.points || []).map(function (p) { return { ar: p }; }) }];
  secs.forEach(function (s) {
    speechPairs(out, s.heading_en, s.heading);
    (s.points || []).forEach(function (p) { speechPairs(out, p.en, p.ar); });
  });
  return out;
}

function qaItems(a) {
  var out = [];
  speechPairs(out, a.answer_en, a.answer);
  speechPairs(out, a.explain_en, a.explain);
  return out;
}

function wordLang(x) {
  if (x.lang === 'en' || x.lang === 'de' || x.lang === 'ar') return x.lang;
  if (/[\u0600-\u06FF]/.test(x.word || '')) return 'ar';
  return state.subject === 'de' ? 'de' : 'en';
}

// ============================================================
// 6) summary  (التلخيص والاختبار)
// ============================================================
// تصوير الدرس + التلخيص + الاختبار + الدروس السابقة
function initSummary() {
  $('f').onchange = async function (e) {
    $('err').hidden = true;
    var files = Array.from(e.target.files).slice(0, 4);
    state.blobs = [];
    state.curId = null;
    $('th').textContent = '';
    for (var i = 0; i < files.length; i++) {
      try {
        var b = await shrink(files[i]);
        state.blobs.push(b);
        el($('th'), 'img').src = URL.createObjectURL(b);
      } catch (x) { showMsg('err', 'تعذّر قراءة إحدى الصور.'); }
    }
    $('go').disabled = !state.blobs.length;
    $('teach').disabled = !state.blobs.length;
  };
  $('go').onclick = summarize;
}

async function summarize() {
  var go = $('go');
  $('err').hidden = true;
  go.disabled = true;
  go.innerHTML = 'جارٍ قراءة الدرس<span class="spin"></span>';
  try {
    var r = await askAI(summaryPrompt(state.mode, state.subject), state.blobs);
    if (render(r)) { Store.saveField('sum', r, { title: r.title, title_en: r.title_en }); renderHistory(); }
  } catch (x) { showMsg('err', errText(x)); }
  go.disabled = false;
  go.textContent = 'لخّص الدرس';
}

function render(r, quiet) {
  if (!r || !(Array.isArray(r.sections) || Array.isArray(r.points))) {
    showMsg('err', 'مقدرتش أقرأ الدرس. صوّر الصفحة تاني بإضاءة أحسن.');
    return false;
  }
  Speech.stop();
  state.last = r;
  var T = $('t');
  T.textContent = '';
  if (r.title_en) el(T, 'div', 'en', r.title_en);
  el(T, 'div', null, r.title || 'الدرس');
  $('subj').textContent = r.subject || '';

  var secs = r.sections || [{ points: r.points.map(function (p) { return { ar: p }; }) }];
  var P = $('pts');
  P.textContent = '';
  secs.forEach(function (s) {
    if (s.heading_en || s.heading) {
      var h = el(P, 'div', 'sh');
      if (s.heading_en) el(h, 'div', 'en', s.heading_en);
      if (s.heading) el(h, 'div', null, s.heading);
    }
    var ul = el(P, 'ul', 'pts');
    (s.points || []).forEach(function (p) {
      var li = el(ul, 'li');
      if (p.en) el(li, 'div', 'en', p.en);
      el(li, 'div', 'ar', p.ar || '');
    });
  });

  var w = $('words');
  w.textContent = '';
  (r.words || []).forEach(function (x) {
    var d = el(w, 'div', 'w');
    el(d, 'b', null, x.word);
    d.appendChild(document.createTextNode(' : ' + (x.meaning || '')));
    var sp = el(d, 'button', 'spk', '🔈');
    sp.title = 'اسمع النطق';
    sp.onclick = function () { Speech.once(x.word, wordLang(x)); };
    if (x.example) { var e = el(d, 'div', 'sub', 'مثال: ' + x.example); e.style.margin = '2px 0 0'; }
  });

  var pc = $('pcard');
  if (state.mode === 'parent' && r.parent_tip) { $('tip').textContent = r.parent_tip; pc.hidden = false; }
  else pc.hidden = true;

  buildQuiz(r.quiz);
  $('out').hidden = false;
  if (!quiet) $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

function buildQuiz(qs) {
  var box = $('quiz'), qc = $('qcard'), sc = $('score');
  box.textContent = '';
  sc.textContent = '';
  if (!Array.isArray(qs) || !qs.length) { qc.hidden = true; return; }
  qc.hidden = false;
  var score = 0, done = 0;
  qs.forEach(function (q, i) {
    var d = el(box, 'div', 'q');
    el(d, 'b', null, (i + 1) + '. ' + q.q);
    var why = el(d, 'div', 'sub', q.why || '');
    why.hidden = true;
    var btns = [];
    (q.options || []).forEach(function (o, j) {
      var b = el(d, 'button', 'opt', o);
      btns.push(b);
      b.onclick = function () {
        if (d.dataset.done) return;
        d.dataset.done = '1';
        done++;
        if (j === q.answer) { score++; b.classList.add('ok'); }
        else { b.classList.add('no'); if (btns[q.answer]) btns[q.answer].classList.add('ok'); }
        why.hidden = false;
        if (done === qs.length) {
          sc.textContent = 'نتيجتك: ' + score + ' من ' + qs.length + (score === qs.length ? ' 🎉 ممتاز!' : ' 👏 كمّل مذاكرة!');
        }
      };
    });
    d.appendChild(why);
  });
}

// ============================================================
// 7) qa  (حلّ الأسئلة)
// ============================================================
// حلّ أسئلة الدرس مع تظليل مكان الإجابة
function initQA() {
  $('qf').onchange = async function (e) {
    $('qerr').hidden = true;
    var files = Array.from(e.target.files).slice(0, 4);
    state.qblobs = [];
    $('qth').textContent = '';
    for (var i = 0; i < files.length; i++) {
      try {
        var b = await shrink(files[i]);
        state.qblobs.push(b);
        el($('qth'), 'img').src = URL.createObjectURL(b);
      } catch (x) {}
    }
    $('qgo').disabled = !state.qblobs.length;
  };
  $('qgo').onclick = solveQuestions;
}

async function solveQuestions() {
  var qb = $('qgo');
  $('qerr').hidden = true;
  if (!state.blobs.length) { showMsg('qerr', 'صوّر صفحة الدرس الأول من فوق، علشان أحلّ الأسئلة منه.'); return; }
  qb.disabled = true;
  qb.innerHTML = 'المعلّم بيحلّ الأسئلة<span class="spin"></span>';
  try {
    var prompt = qaPrompt(state.mode, state.subject, state.blobs.length, state.qblobs.length);
    var r = await askAI(prompt, state.blobs.concat(state.qblobs));
    if (renderQA(r)) { Store.saveField('qa', r.answers, {}); renderHistory(); }
  } catch (x) { showMsg('qerr', errText(x)); }
  qb.disabled = false;
  qb.textContent = 'حلّ الأسئلة';
}

function renderQA(r, quiet) {
  var o = $('qout');
  o.textContent = '';
  if (!r || !Array.isArray(r.answers) || !r.answers.length) {
    showMsg('qerr', 'ما لقيتش أسئلة واضحة. صوّر الأسئلة تاني من قريب.');
    return false;
  }
  r.answers.forEach(function (a) {
    var d = el(o, 'div', 'ans');
    el(d, 'b', null, (a.n ? a.n + ') ' : '') + (a.question || ''));
    if (a.answer_en) el(d, 'div', 'en', '✅ ' + a.answer_en);
    el(d, 'div', null, '✅ الإجابة: ' + (a.answer || ''));
    if (a.explain_en) el(d, 'div', 'en', '📘 ' + a.explain_en);
    el(d, 'div', null, '📘 ' + (a.explain || ''));
    var sp = el(d, 'button', 'opt', '🔊 اقرأ الإجابة');
    sp.onclick = function () { Speech.toggle(qaItems(a), sp); };
    if (a.quote) el(d, 'div', 'cite', '📍 مكانها في الدرس: ' + a.quote);

    var bx = a.box, im = state.blobs[Number(a.img) || 0];
    if (a.quote && Array.isArray(bx) && bx.length === 4 && im) {
      var v = bx.map(Number);
      if (v.every(isFinite)) {
        var c = function (z) { return Math.max(0, Math.min(1, z)) * 100; };
        var pg = el(d, 'div', 'pg');
        el(pg, 'img').src = URL.createObjectURL(im);
        var h = el(pg, 'div', 'hl');
        h.style.left = c(v[0]) + '%';
        h.style.top = c(v[1]) + '%';
        h.style.width = Math.min(c(v[2]), 100 - c(v[0])) + '%';
        h.style.height = Math.min(c(v[3]), 100 - c(v[1])) + '%';
        el(d, 'div', 'sub', 'التظليل البرتقالي تقريبي، والجملة المكتوبة فوق هي المرجع.');
      }
    }
  });
  if (!quiet) o.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

// ============================================================
// 8) teacher  (شرح الطفل خطوة بخطوة)
// ============================================================
// المعلّم يشرح الدرس للطفل خطوة خطوة (نص + صوت)
function initTeacher() {
  $('teach').onclick = teach;
  $('tprev').onclick = function () { Speech.stop(); showStep(state.teach.i - 1); };
  $('tnext').onclick = function () { Speech.stop(); showStep(state.teach.i + 1); };
  $('tsay').onclick = function () {
    var T = state.teach;
    if (T) Speech.toggle(stepItems(T.steps[T.i]), $('tsay'));
  };
  $('tall').onclick = function () {
    var T = state.teach;
    if (T) Speech.toggle(teachItems(T.steps, showStep), $('tall'));
  };
}

async function teach() {
  var b = $('teach'), old = b.textContent;
  $('err').hidden = true;
  b.disabled = true;
  b.innerHTML = 'المعلّم بيجهّز الشرح<span class="spin"></span>';
  try {
    var r = await askAI(teachPrompt(state.subject, state.age), state.blobs);
    if (buildTeacher(r)) { Store.saveField('teach', r, { title: r.title, title_en: r.title_en }); renderHistory(); }
  } catch (x) { showMsg('err', errText(x)); }
  b.disabled = false;
  b.textContent = old;
}

function buildTeacher(r, quiet) {
  if (!r || !Array.isArray(r.steps) || !r.steps.length) {
    showMsg('err', 'مقدرتش أقرأ الدرس. صوّر الصفحة تاني بإضاءة أحسن.');
    return false;
  }
  var steps = r.steps.slice();
  if (r.recap_en || r.recap_ar) {
    steps.push({ emoji: '🎉', en: r.recap_en, ar: r.recap_ar, think_en: r.challenge_en, think_ar: r.challenge_ar });
  }
  Speech.stop();
  state.teach = { r: r, steps: steps, i: 0 };
  var t = $('ttitle');
  t.textContent = '';
  if (r.title_en) el(t, 'div', 'en', r.title_en);
  el(t, 'div', null, r.title || '');
  $('tcard').hidden = false;
  showStep(0);
  if (!quiet) $('tcard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

function showStep(i) {
  var T = state.teach;
  if (!T) return;
  i = Math.max(0, Math.min(T.steps.length - 1, i));
  T.i = i;
  var s = T.steps[i];
  $('tprog').textContent = 'الخطوة ' + (i + 1) + ' من ' + T.steps.length;
  $('tbar').style.width = ((i + 1) / T.steps.length * 100) + '%';
  var box = $('tstep');
  box.textContent = '';
  el(box, 'div', 'emo', s.emoji || '📘');
  if (s.en) el(box, 'p', 'en tbig', s.en);
  if (s.ar) el(box, 'p', 'tbig', s.ar);
  if (s.example_en || s.example_ar) {
    var ex = el(box, 'div', 'box ex');
    el(ex, 'b', null, '💡 Example • مثال');
    if (s.example_en) el(ex, 'div', 'en', s.example_en);
    if (s.example_ar) el(ex, 'div', null, s.example_ar);
  }
  if (s.think_en || s.think_ar) {
    var th = el(box, 'div', 'box th');
    el(th, 'b', null, (i === T.steps.length - 1 && s.emoji === '🎉') ? '🏆 Challenge • تحدّي' : '🤔 Think with me • فكّر معايا');
    if (s.think_en) el(th, 'div', 'en', s.think_en);
    if (s.think_ar) el(th, 'div', null, s.think_ar);
  }
  $('tprev').disabled = i === 0;
  $('tnext').disabled = i === T.steps.length - 1;
}

// عناصر القراءة بالصوت لخطوة واحدة
function stepItems(s) {
  var out = [];
  speechPairs(out, s.en, s.ar);
  speechPairs(out, s.example_en && 'For example. ' + s.example_en, s.example_ar && 'مثال. ' + s.example_ar);
  speechPairs(out, s.think_en && 'Think with me. ' + s.think_en, s.think_ar && 'فكّر معايا. ' + s.think_ar);
  return out;
}

// الدرس كله: الصفحة بتتنقل مع الصوت
function teachItems(steps, onStep) {
  var all = [];
  steps.forEach(function (s, i) {
    var its = stepItems(s);
    if (its.length) its[0].cb = function () { onStep(i); };
    all = all.concat(its);
  });
  return all;
}

// ============================================================
// 9) history  (الدروس السابقة)
// ============================================================
// دروسي السابقة: عرض وبحث وفلتر وفتح وتغيير اسم وحذف ونسخة احتياطية
function initHistory() {
  var f = $('hfilter');
  [['all', 'الكل']].concat(['ar', 'en', 'de', 'sci', 'math', 'auto'].map(function (k) { return [k, SUBJECTS[k]]; })).forEach(function (p) {
    var b = el(f, 'button', p[0] === 'all' ? 'on' : null, p[1]);
    b.dataset.f = p[0];
    b.onclick = function () { state.hf = p[0]; selectSeg('hfilter', 'f', p[0]); renderHistory(); };
  });
  $('hsearch').oninput = function () { state.hq = this.value; renderHistory(); };
  $('hexport').onclick = exportLessons;
  $('himport').onclick = function () { $('hfile').click(); };
  $('hfile').onchange = async function (e) {
    var file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      var n = Store.importJson(await file.text());
      hmsg(n ? 'تم استرجاع ' + n + ' درس ✅' : 'مفيش دروس جديدة في الملف ده.');
      renderHistory();
    } catch (x) { hmsg('الملف ده مش نسخة احتياطية صحيحة.'); }
  };
  renderHistory();
}

function hmsg(m) { var e = $('hmsg'); e.textContent = m; e.hidden = false; }

function fmtDate(r) {
  if (r.d) { try { return new Date(r.d).toLocaleDateString('ar-EG'); } catch (e) {} }
  return r.dl || '';
}

function searchText(r) {
  var t = [r.title, r.title_en], s = r.sum;
  if (s) {
    t.push(s.title, s.title_en);
    (s.sections || []).forEach(function (x) {
      t.push(x.heading, x.heading_en);
      (x.points || []).forEach(function (p) { t.push(p.en, p.ar); });
    });
    (s.points || []).forEach(function (p) { if (typeof p === 'string') t.push(p); });
    (s.words || []).forEach(function (w) { t.push(w.word, w.meaning); });
  }
  return t.filter(Boolean).join(' ').toLowerCase();
}

function renderHistory() {
  var all = Store.load(), h = $('hist');
  h.textContent = '';
  $('hcount').textContent = all.length ? '(' + all.length + ')' : '';
  var q = (state.hq || '').trim().toLowerCase();
  var list = all.filter(function (r) {
    if (state.hf !== 'all' && (r.subject || 'auto') !== state.hf) return false;
    return !q || searchText(r).indexOf(q) >= 0;
  });
  if (!list.length) {
    el(h, 'div', 'sub', all.length ? 'مفيش نتائج.' : 'مفيش دروس محفوظة لسه. لخّصي أول درس وهيظهر هنا.');
    return;
  }
  list.forEach(function (r) { historyRow(h, r); });
}

function historyRow(h, r) {
  var d = el(h, 'div', 'hrow');
  var tt = el(d, 'div', 'hrow-t');
  el(tt, 'b', null, r.title || 'درس');
  if (r.title_en) el(tt, 'div', 'en sub', r.title_en);
  var badges = [];
  if (r.sum) badges.push('📝 ملخّص');
  if (r.teach) badges.push('🧑‍🏫 شرح');
  if (r.qa && r.qa.length) badges.push('❓ أسئلة ' + r.qa.length);
  el(d, 'div', 'sub', [fmtDate(r), SUBJECTS[r.subject || 'auto']].filter(Boolean).join(' • ') + '   ' + badges.join(' '));

  var btns = el(d, 'div', 'trow');
  el(btns, 'button', 'opt', '📂 فتح').onclick = function () { openLesson(r.id); };
  var rn = el(btns, 'button', 'opt', '✏️');
  rn.title = 'تغيير الاسم';
  rn.onclick = function () { renameRow(tt, r); };
  var del = el(btns, 'button', 'opt', '🗑️');
  del.title = 'حذف';
  del.onclick = function () {
    if (del.dataset.arm) {
      Store.remove(r.id);
      if (state.curId === r.id) state.curId = null;
      renderHistory();
      return;
    }
    del.dataset.arm = '1';
    del.textContent = 'تأكيد الحذف؟';
    setTimeout(function () { if (del.isConnected) { del.dataset.arm = ''; del.textContent = '🗑️'; } }, 3000);
  };
}

function renameRow(tt, r) {
  tt.textContent = '';
  var inp = el(tt, 'input', 'rn');
  inp.value = r.title || '';
  inp.maxLength = 80;
  var ok = el(tt, 'button', 'opt', 'حفظ الاسم');
  function done() { var v = inp.value.trim(); if (v) Store.rename(r.id, v); renderHistory(); }
  ok.onclick = done;
  inp.onkeydown = function (e) { if (e.key === 'Enter') done(); if (e.key === 'Escape') renderHistory(); };
  inp.focus();
}

// فتح درس محفوظ بكل أجزائه (الملخّص والشرح المبسّط وحلّ الأسئلة)
function openLesson(id) {
  var rec = Store.get(id);
  if (!rec) return;
  Speech.stop();
  state.curId = id;
  state.blobs = [];
  state.qblobs = [];
  ['th', 'qth'].forEach(function (i) { $(i).textContent = ''; });
  ['go', 'teach', 'qgo'].forEach(function (i) { $(i).disabled = true; });
  $('err').hidden = true;
  $('qerr').hidden = true;
  state.subject = rec.subject || 'auto';
  selectSeg('subject', 's', state.subject);

  if (rec.sum) render(rec.sum, true); else $('out').hidden = true;
  if (rec.teach) buildTeacher(rec.teach, true); else { $('tcard').hidden = true; state.teach = null; }
  if (rec.qa && rec.qa.length) renderQA({ answers: rec.qa }, true); else $('qout').textContent = '';
  (rec.sum ? $('out') : $('tcard')).scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function exportLessons() {
  if (!Store.load().length) { hmsg('مفيش دروس تتصدّر.'); return; }
  var json = Store.exportJson();
  var name = 'zakerly-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  var C = window.Capacitor && Capacitor.Plugins;
  if (C && C.Filesystem && C.Share) {            // داخل الـ APK
    try {
      var r = await C.Filesystem.writeFile({ path: name, data: json, directory: 'CACHE', encoding: 'utf8' });
      await C.Share.share({ title: 'نسخة احتياطية - ذاكرلي', url: r.uri, dialogTitle: 'احفظي النسخة الاحتياطية' });
      hmsg('جاهزة. احفظيها في Drive أو أرسليها لنفسك ✅');
    } catch (e) {
      if (!/cancel/i.test(String((e && e.message) || e))) hmsg('تعذّر إنشاء النسخة الاحتياطية.');
    }
    return;
  }
  var a = document.createElement('a');           // المتصفح
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  hmsg('اتنزّلت النسخة الاحتياطية ✅');
}

// ============================================================
// 10) app  (نقطة البداية (تشغيل التطبيق))
// ============================================================
// نقطة البداية: ربط الأزرار وتشغيل التطبيق
document.querySelectorAll('#mode button').forEach(function (b) {
  b.onclick = function () {
    state.mode = b.dataset.m;
    document.querySelectorAll('#mode button').forEach(function (x) { x.classList.toggle('on', x === b); });
  };
});

document.querySelectorAll('#subject button').forEach(function (b) {
  b.onclick = function () {
    state.subject = b.dataset.s;
    document.querySelectorAll('#subject button').forEach(function (x) { x.classList.toggle('on', x === b); });
  };
});

document.querySelectorAll('#voice button').forEach(function (b) {
  b.onclick = function () {
    state.voice = b.dataset.v;
    document.querySelectorAll('#voice button').forEach(function (x) { x.classList.toggle('on', x === b); });
  };
});
$('slow').onclick = function () { state.slow = !state.slow; this.classList.toggle('sel', state.slow); };
$('say').onclick = function () { if (state.last) Speech.toggle(lessonItems(state.last), $('say')); };
document.addEventListener('visibilitychange', function () { if (document.hidden) Speech.stop(); });

$('pr').onclick = function () {
  if (window.AndroidPrint) { AndroidPrint.print(); return; }   // أندرويد (native/MainActivity.java)
  try { window.print(); } catch (e) {}
  $('prh').hidden = false;
};

document.querySelectorAll('#age button').forEach(function (b) {
  b.onclick = function () {
    state.age = b.dataset.a;
    document.querySelectorAll('#age button').forEach(function (x) { x.classList.toggle('on', x === b); });
  };
});

initTeacher();
initSummary();
initQA();
initHistory();

if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  navigator.serviceWorker.register('service-worker.js').catch(function () {});
}

// ============================================================
// 11) settings  (إعدادات الخادم من داخل التطبيق)
// ============================================================
function initSettings() {
  var cfg = serverCfg();
  if (cfg.API_URL.indexOf('YOUR-NAME') < 0) $('surl').value = cfg.API_URL;
  if (cfg.APP_KEY !== 'CHANGE_ME_APP_KEY') $('skey').value = cfg.APP_KEY;

  function smsg(m) { var e = $('smsg'); e.textContent = m; e.hidden = false; }
  function save() {
    var url = $('surl').value.trim().replace(/\/+$/, '');
    if (!/^https:\/\/[^ ]+$/.test(url)) { smsg('الرابط لازم يبدأ بـ https://'); return false; }
    try { localStorage.setItem('server_cfg', JSON.stringify({ API_URL: url, APP_KEY: $('skey').value.trim() })); }
    catch (e) { smsg('مقدرتش أحفظ الإعدادات.'); return false; }
    return true;
  }
  $('ssave').onclick = function () { if (save()) smsg('اتحفظت ✅ جرّبي الاتصال.'); };
  $('stest').onclick = async function () {
    if (!save()) return;
    var b = $('stest'), old = b.textContent;
    b.disabled = true;
    b.textContent = 'جارٍ التجربة...';
    try {
      var r = await askAI('أعد JSON فقط بهذا الشكل بالضبط: {"ok":true}', []);
      smsg(r && r.ok ? 'الاتصال شغّال ✅' : 'الخادم رد بشكل غير متوقع.');
    } catch (x) { smsg(errText(x)); }
    b.disabled = false;
    b.textContent = old;
  };
}
initSettings();

// تصوير الدرس + التلخيص + الاختبار + الدروس السابقة
function initSummary() {
  $('f').onchange = async function (e) {
    $('err').hidden = true;
    var files = Array.from(e.target.files).slice(0, 4);
    state.blobs = [];
    $('th').textContent = '';
    for (var i = 0; i < files.length; i++) {
      try {
        var b = await shrink(files[i]);
        state.blobs.push(b);
        el($('th'), 'img').src = URL.createObjectURL(b);
      } catch (x) { showMsg('err', 'تعذّر قراءة إحدى الصور.'); }
    }
    $('go').disabled = !state.blobs.length;
  };
  $('go').onclick = summarize;
}

async function summarize() {
  var go = $('go');
  $('err').hidden = true;
  go.disabled = true;
  go.innerHTML = 'جارٍ قراءة الدرس<span class="spin"></span>';
  try {
    render(await askAI(summaryPrompt(state.mode, state.subject), state.blobs));
  } catch (x) { showMsg('err', errText(x)); }
  go.disabled = false;
  go.textContent = 'لخّص الدرس';
}

function render(r, noSave) {
  if (!r || !(Array.isArray(r.sections) || Array.isArray(r.points))) {
    showMsg('err', 'مقدرتش أقرأ الدرس. صوّر الصفحة تاني بإضاءة أحسن.');
    return;
  }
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
    if (x.example) { var e = el(d, 'div', 'sub', 'مثال: ' + x.example); e.style.margin = '2px 0 0'; }
  });

  var pc = $('pcard');
  if (state.mode === 'parent' && r.parent_tip) { $('tip').textContent = r.parent_tip; pc.hidden = false; }
  else pc.hidden = true;

  buildQuiz(r.quiz);
  if (!noSave) { storeLesson(r); renderHistory(); }
  $('out').hidden = false;
  $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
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

function renderHistory() {
  var a = loadLessons(), h = $('hist');
  h.textContent = '';
  $('hcard').hidden = !a.length;
  a.forEach(function (x) {
    var b = el(h, 'button', 'opt', (x.r.title || 'درس') + ' — ' + x.d);
    b.onclick = function () { render(x.r, true); };
  });
}

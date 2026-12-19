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
    renderQA(await askAI(prompt, state.blobs.concat(state.qblobs)));
  } catch (x) { showMsg('qerr', errText(x)); }
  qb.disabled = false;
  qb.textContent = 'حلّ الأسئلة';
}

function renderQA(r) {
  var o = $('qout');
  o.textContent = '';
  if (!r || !Array.isArray(r.answers) || !r.answers.length) {
    showMsg('qerr', 'ما لقيتش أسئلة واضحة. صوّر الأسئلة تاني من قريب.');
    return;
  }
  r.answers.forEach(function (a) {
    var d = el(o, 'div', 'ans');
    el(d, 'b', null, (a.n ? a.n + ') ' : '') + (a.question || ''));
    if (a.answer_en) el(d, 'div', 'en', '✅ ' + a.answer_en);
    el(d, 'div', null, '✅ الإجابة: ' + (a.answer || ''));
    if (a.explain_en) el(d, 'div', 'en', '📘 ' + a.explain_en);
    el(d, 'div', null, '📘 ' + (a.explain || ''));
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
  o.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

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

$('pr').onclick = function () {
  if (window.AndroidPrint) { AndroidPrint.print(); return; }   // أندرويد (native/MainActivity.java)
  try { window.print(); } catch (e) {}
  $('prh').hidden = false;
};

initSummary();
initQA();
renderHistory();

if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  navigator.serviceWorker.register('service-worker.js').catch(function () {});
}

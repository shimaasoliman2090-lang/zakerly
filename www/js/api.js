// الاتصال بالخادم الصغير الذي يحمل مفتاح Claude
async function askAI(prompt, images) {
  if (!window.CONFIG || !CONFIG.API_URL || CONFIG.API_URL.indexOf('YOUR-NAME') >= 0) throw { code: 'config' };
  var imgs = [];
  for (var i = 0; i < (images || []).length; i++) {
    imgs.push({ media_type: 'image/jpeg', data: await blobToB64(images[i]) });
  }
  var res;
  try {
    res = await fetch(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-app-key': CONFIG.APP_KEY },
      body: JSON.stringify({ prompt: prompt, images: imgs })
    });
  } catch (e) { throw { code: 'network' }; }
  if (!res.ok) throw { code: res.status === 429 ? 'rate_limited' : 'error' };
  var t = ((await res.json()).text || '').replace(/```json|```/g, '').trim();
  var s = t.indexOf('{'), e = t.lastIndexOf('}');
  return JSON.parse(t.slice(s, e + 1));
}

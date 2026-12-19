// Cloudflare Worker: يخبّي مفتاح Claude بعيد عن التطبيق
export default {
  async fetch(req, env) {
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type,x-app-key',
      'access-control-allow-methods': 'POST,OPTIONS'
    };
    const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'content-type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST' || req.headers.get('x-app-key') !== env.APP_KEY) return json({ error: 'forbidden' }, 403);
    let b;
    try { b = await req.json(); } catch { return json({ error: 'bad request' }, 400); }
    const content = (b.images || []).slice(0, 8).map(i => ({
      type: 'image',
      source: { type: 'base64', media_type: i.media_type || 'image/jpeg', data: i.data }
    }));
    content.push({ type: 'text', text: String(b.prompt || '').slice(0, 8000) });
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 4000, messages: [{ role: 'user', content }] })
    });
    const d = await r.json();
    if (!r.ok) return json({ error: d }, r.status);
    const text = (d.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
    return json({ text });
  }
};

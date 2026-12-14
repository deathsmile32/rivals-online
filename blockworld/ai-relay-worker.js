// ECHO（AI 夥伴模式）的 Gemini 轉接伺服器：放在 Cloudflare Workers 上
// API 金鑰放在 Worker 的祕密變數 GEMINI_KEY 裡，不會出現在網頁上
export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return new Response('POST only', { status: 405, headers: cors });
    let body;
    try { body = await req.json(); } catch (e) { return new Response('bad json', { status: 400, headers: cors }); }
    const system = String(body.system || '').slice(0, 1500);
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const message = String(body.message || '').slice(0, 300);
    const contents = history.map(h => ({ role: h.r === 'player' ? 'user' : 'model', parts: [{ text: String(h.t).slice(0, 300) }] }));
    if (!contents.length || contents[contents.length - 1].role !== 'user') contents.push({ role: 'user', parts: [{ text: message }] });
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + env.GEMINI_KEY;
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: 120, temperature: 0.9 } }) });
    const j = await r.json();
    const reply = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts.map(p => p.text).join('') || '';
    return new Response(JSON.stringify({ reply }), { headers: Object.assign({ 'Content-Type': 'application/json' }, cors) });
  },
};

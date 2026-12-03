// Servidor de sincronização do GHMusic (Cloudflare Worker + D1).
// Guarda só um pacote criptografado por "canal". O canal e a chave nascem de um código de pareamento que existe apenas
// nos aparelhos da pessoa: o servidor não sabe de quem é nem consegue ler o conteúdo (criptografia de ponta a ponta).
// GET  /v1/<canal>                 -> { ver, data } (404 se ainda não existe)
// PUT  /v1/<canal>  { base, data } -> { ver }      (409 + { ver, data } se outro aparelho gravou antes: o app mescla e tenta de novo)
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const MAX = 2_500_000; // pacote criptografado (base64), bem acima do que um usuário usa

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const m = new URL(req.url).pathname.match(/^\/v1\/([0-9a-f]{64})$/); // canal = SHA-256 do código (64 hex)
    if (!m) return json({ error: 'not found' }, 404);
    const chan = m[1];
    if (req.method === 'GET') {
      const row = await env.DB.prepare('SELECT ver, data FROM sync WHERE chan = ?').bind(chan).first();
      return row ? json({ ver: row.ver, data: row.data }) : json({ error: 'empty' }, 404);
    }
    if (req.method === 'PUT') {
      const len = +req.headers.get('content-length') || 0;
      if (len > MAX + 200) return json({ error: 'too large' }, 413);
      let body; try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
      const { base, data } = body || {};
      if (!Number.isInteger(base) || base < 0 || typeof data !== 'string' || data.length > MAX || !/^[A-Za-z0-9+/=._-]+$/.test(data)) return json({ error: 'bad body' }, 400);
      // grava só se ninguém gravou depois da versão que o aparelho leu (sem perder dados de outro aparelho)
      const res = base === 0
        ? await env.DB.prepare('INSERT INTO sync (chan, ver, data, at) VALUES (?, 1, ?, ?) ON CONFLICT(chan) DO NOTHING').bind(chan, data, Date.now()).run()
        : await env.DB.prepare('UPDATE sync SET ver = ver + 1, data = ?, at = ? WHERE chan = ? AND ver = ?').bind(data, Date.now(), chan, base).run();
      if (res.meta.changes === 1) return json({ ver: base + 1 });
      const row = await env.DB.prepare('SELECT ver, data FROM sync WHERE chan = ?').bind(chan).first();
      return json(row ? { ver: row.ver, data: row.data } : { ver: 0 }, 409);
    }
    return json({ error: 'method' }, 405);
  },
};

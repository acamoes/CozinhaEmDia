// Serve a app e o servidor no computador, como no Vercel: DATABASE_URL=... CODIGO_FAMILIA=... npm run servidor
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as familia from '../api/familia.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), PORTA = +process.env.PORT || 3000;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://' + q.headers.host);
  if (u.pathname === '/api/familia') {
    const c = []; for await (const x of q) c.push(x);
    const f = familia[q.method]; if (!f) return r.writeHead(405).end();
    const s = await f(new Request(u, { method: q.method, headers: { ...q.headers, 'x-forwarded-for': q.headers['x-teste-ip'] || '127.0.0.1' }, body: c.length ? Buffer.concat(c) : undefined }));
    return r.writeHead(s.status, Object.fromEntries(s.headers)).end(Buffer.from(await s.arrayBuffer()));
  }
  try {
    const p = normalize(decodeURIComponent(u.pathname)).replace(/\/$/, '/index.html');
    if (!TIPOS[extname(p)]) throw 0;
    r.writeHead(200, { 'Content-Type': TIPOS[extname(p)] }).end(await readFile(join(RAIZ, p)));
  } catch { r.writeHead(404).end('404'); }
}).listen(PORTA, '127.0.0.1', () => console.log('http://localhost:' + PORTA));

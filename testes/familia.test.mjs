// Testes do servidor. Precisam de um Postgres vazio, que apagam: TESTE_PG=postgres://... npm run teste
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const url = process.env.TESTE_PG;
if (!url) { console.log('Falta TESTE_PG'); process.exit(1); }
delete process.env.DATABASE_URL; delete process.env.CODIGO_FAMILIA;
const { GET, POST, DELETE } = await import('../api/familia.mjs');
const adm = new pg.Client({ connectionString: url });
const H = 'http://app.teste/api/familia', COD = 'Panela-Lua Sábado';
const get = (c = '', d = 0) => GET(new Request(H + '?desde=' + d, { headers: { cookie: c } }));
const post = (x, { c = '', ip = '10.0.0.1', h = {} } = {}) => POST(new Request(H, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, cookie: c, ...h }, body: typeof x === 'string' ? x : JSON.stringify(x) }));
const bolo = r => r.headers.get('set-cookie')?.split(';')[0];
const limpaT = () => adm.query('DELETE FROM tentativas');
let C;
before(async () => { await adm.connect(); await adm.query('DROP TABLE IF EXISTS documentos, relogio, tentativas'); });
after(async () => { await adm.end(); });

test('sem as variáveis diz o que falta e não responde a mais nada', async () => {
  const f = async () => { const r = await get(); return [r.status, (await r.json()).falta]; };
  assert.deepEqual(await f(), [503, 'base']);
  process.env.DATABASE_URL = url; assert.deepEqual(await f(), [503, 'codigo']);
  process.env.CODIGO_FAMILIA = 'sopa 1'; assert.deepEqual(await f(), [503, 'codigo-fraco']);
  process.env.CODIGO_FAMILIA = '04-07-2026'; assert.deepEqual(await f(), [503, 'codigo-fraco']);
  assert.equal((await post({ codigo: '04072026' })).status, 503);
  process.env.CODIGO_FAMILIA = COD;
});
test('encontra a base de dados com um prefixo no nome', async () => {
  delete process.env.DATABASE_URL; process.env.STORAGE_DATABASE_URL = url; assert.equal((await get()).status, 401);
  delete process.env.STORAGE_DATABASE_URL; process.env.DATABASE_URL = url;
});
test('sem sessão não lê nem escreve', async () => {
  assert.equal((await get()).status, 401);
  assert.equal((await post({ docs: [{ k: 'plan/x', d: { r: 'a' }, b: 0 }] })).status, 401);
  assert.equal((await get('__Host-familia=1798000000.' + 'a'.repeat(43))).status, 401);
});
test('entra com o código, sem ligar a maiúsculas, acentos e espaços', async () => {
  assert.equal((await post({ codigo: 'errado mesmo' })).status, 401);
  const r = await post({ codigo: ' panela lua sabado ' }); assert.equal(r.status, 200);
  const s = r.headers.get('set-cookie'); for (const p of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(s.includes(p), p);
  C = bolo(r); assert.equal((await get(C)).status, 200); assert.equal((await adm.query("SELECT 1 FROM tentativas WHERE chave <> 'todos'")).rowCount, 0);
});
test('pedidos de outros sites são recusados', async () => {
  assert.equal((await post({ codigo: COD }, { h: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal((await post({ codigo: COD }, { h: { origin: 'https://mau.teste' } })).status, 403);
  assert.equal((await post({ docs: [] }, { c: C, h: { 'content-type': 'text/plain' } })).status, 403);
});
test('trava as tentativas repetidas, por aparelho e ao todo', async () => {
  await limpaT();
  const v = await Promise.all([...Array(20)].map(() => post({ codigo: 'nao e este' }, { ip: '10.9.9.9' })));
  assert.equal(v.filter(r => r.status === 401).length, 8); assert.equal(v.filter(r => r.status === 429).length, 12);
  const r = await post({ codigo: COD }, { ip: '10.9.9.9' }); assert.equal(r.status, 429); assert.ok((await r.json()).segundos > 800);
  assert.equal((await post({ codigo: COD }, { ip: '10.9.9.8' })).status, 200);
  // Na mesma rede IPv6 conta como um só
  await limpaT(); const w = []; for (let i = 0; i < 10; i++) w.push((await post({ codigo: 'nao e este' }, { ip: `2001:db8:1:2:${i}::1` })).status);
  assert.deepEqual(w, [...Array(8).fill(401), 429, 429]);
  await limpaT(); let n = 0; for (let i = 0; i < 60; i++) if ((await post({ codigo: 'nao e este' }, { ip: '10.1.0.' + i })).status === 401) n++;
  assert.equal(n, 40); assert.equal((await get(C)).status, 200);
  await adm.query("UPDATE tentativas SET desde = now() - interval '2 hours'"); assert.equal((await post({ codigo: COD }, { ip: '10.1.0.1' })).status, 200);
  await limpaT();
});
test('guarda, lê só o que mudou, apaga e mantém a ordem das chaves', async () => {
  const d = { zebra: 1, a: { 2: 'x', b: null }, l: [1, 'é"\'\\'] };
  const r = await (await post({ docs: [{ k: 'settings/familia', d, b: 0 }, { k: 'plan/2027-01-04_jantar', d: { r: 'x' }, b: 0 }] }, { c: C })).json();
  assert.deepEqual(Object.keys(r.ok).sort(), ['plan/2027-01-04_jantar', 'settings/familia']); assert.deepEqual([r.conf, r.mau], [[], []]);
  const t = await (await get(C)).json(); assert.equal(t.docs.length, 2); assert.equal(JSON.stringify(t.docs.find(x => x[0] === 'settings/familia')[2]), JSON.stringify(d));
  await post({ docs: [{ k: 'plan/2027-01-04_jantar', d: null, b: r.ok['plan/2027-01-04_jantar'] }] }, { c: C });
  const m = await (await get(C, t.v)).json(); assert.equal(m.tudo, false); assert.deepEqual(m.docs, [['plan/2027-01-04_jantar', t.v + 1, null]]);
  assert.deepEqual((await (await get(C, m.v)).json()).docs, []);
  const z = await (await get(C, 9999)).json(); assert.equal(z.tudo, true); assert.equal(z.docs.length, 2);
});
test('não escreve por cima do que outro aparelho mudou', async () => {
  const a = await (await post({ docs: [{ k: 'tries/1', d: { n: 1 }, b: 0 }] }, { c: C })).json(), v = a.ok['tries/1'];
  const r = await (await post({ docs: [{ k: 'tries/1', d: { n: 2 }, b: 0 }, { k: 'tries/2', d: { n: 3 }, b: 0 }, { k: 'tries/9', d: { n: 3 }, b: 77 }] }, { c: C })).json();
  assert.deepEqual(r.conf.sort(), [['tries/1', v, { n: 1 }], ['tries/9', 0, null]]); assert.deepEqual(Object.keys(r.ok), ['tries/2']);
});
test('muitas escritas ao mesmo tempo: só uma ganha e nenhuma se perde na leitura', async () => {
  const v = await Promise.all([...Array(20)].map((_, i) => post({ docs: [{ k: 'shop/igual', d: { i }, b: 0 }, { k: 'shop/' + i, d: { i }, b: 0 }] }, { c: C }).then(r => r.json())));
  assert.equal(v.filter(r => r.ok['shop/igual']).length, 1); assert.equal(v.filter((r, i) => r.ok['shop/' + i]).length, 20);
  assert.equal(new Set(v.map((r, i) => r.ok['shop/' + i])).size, 20);
});
test('recusa o que não é da app', async () => {
  const r = await (await post({ docs: [{ k: 'outra/1', d: {}, b: 0 }, { k: 'plan/', d: {}, b: 0 }, { k: 'plan/a/b', d: {}, b: 0 }, { k: 'plan/x', d: 'texto', b: 0 }, { k: 'plan/y', d: {}, b: -1 }, { k: 'plan/z', d: { t: '\u0000' }, b: 0 }, { k: "plan/'; DROP TABLE documentos;--", d: { ok: 1 }, b: 0 }] }, { c: C })).json();
  assert.equal(r.mau.length, 6); assert.equal(Object.keys(r.ok).length, 1); assert.equal((await get(C)).status, 200);
  assert.equal((await post('{', { c: C })).status, 400); assert.equal((await post({ docs: Array(501).fill({}) }, { c: C })).status, 400);
  assert.equal((await post('"' + 'x'.repeat(4.1e6) + '"', { c: C })).status, 413);
});
test('mudar o código fecha as sessões, e sair apaga a deste aparelho', async () => {
  process.env.CODIGO_FAMILIA = 'outro codigo novo'; assert.equal((await get(C)).status, 401);
  process.env.CODIGO_FAMILIA = COD; assert.equal((await get(C)).status, 200);
  const r = await DELETE(new Request(H, { method: 'DELETE' })); assert.match(r.headers.get('set-cookie'), /^__Host-familia=; .*Max-Age=0/);
});

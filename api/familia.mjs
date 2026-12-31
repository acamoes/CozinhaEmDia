// Servidor da Cozinha em Dia (Vercel + Neon): entrada com o código da família e os dados, iguais em todos os aparelhos.
// Só precisa de duas variáveis no Vercel, nunca no código: DATABASE_URL (posta pela Neon) e CODIGO_FAMILIA (escolhido pela família).
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import pg from 'pg';
import { attachDatabasePool } from '@vercel/functions/db-connections';

const COLS = new Set(['settings', 'plan', 'tries', 'recipes', 'shop', 'notas', 'prep']);
const BOLO = '__Host-familia', DIA = 86400, VALE = 400 * DIA;   // 400 dias é o máximo que os navegadores aceitam; renova-se com o uso
const POR_IP = [8, 15 * 60], POR_TODOS = [40, 60 * 60];          // tentativas de código falhadas: [quantas, em quantos segundos]
const MAX_DOCS = 500, MAX_CORPO = 4e6, MAX_DOC = 2e5;

/* ---------- configuração ---------- */
const urlBase = () => {
  const e = process.env, ks = ['DATABASE_URL', 'POSTGRES_URL', ...Object.keys(e).filter(k => /_(DATABASE|POSTGRES)_URL$/.test(k)).sort()];
  return ks.map(k => e[k]).find(v => /^postgres(ql)?:\/\//.test(v || '')) || '';
};
// Maiúsculas, acentos, espaços e pontuação não contam: o código escreve-se num telemóvel
const limpa = c => String(c ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const codigo = () => limpa(process.env.CODIGO_FAMILIA);
const falta = () => !urlBase() ? 'base' : !process.env.CODIGO_FAMILIA?.trim() ? 'codigo' : codigo().length < 8 || /^\d+$/.test(codigo()) ? 'codigo-fraco' : '';

/* ---------- base de dados ---------- */
let bd = null, pronta = null;
const CRIA = `BEGIN;
SELECT pg_advisory_xact_lock(20261231);
CREATE TABLE IF NOT EXISTS documentos (colecao text NOT NULL, id text NOT NULL, dados json, versao bigint NOT NULL, mudado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (colecao, id));
CREATE INDEX IF NOT EXISTS documentos_versao ON documentos (versao);
CREATE TABLE IF NOT EXISTS relogio (um boolean PRIMARY KEY DEFAULT true CHECK (um), v bigint NOT NULL);
INSERT INTO relogio (v) VALUES (0) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS tentativas (chave text PRIMARY KEY, n int NOT NULL, desde timestamptz NOT NULL);
COMMIT;`;
async function base() {
  if (!bd) {
    bd = new pg.Pool({ connectionString: urlBase(), max: 4, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 });
    bd.on('error', e => console.error('ligação parada:', e.code || e.name));
    attachDatabasePool(bd);
  }
  pronta ??= bd.query(CRIA).catch(e => { pronta = null; throw e; });
  await pronta;
  return bd;
}

/* ---------- sessão ---------- */
// A chave sai do código e da base de dados: mudar o código no Vercel fecha a sessão em todos os aparelhos
const assina = t => createHmac('sha256', urlBase() + '\n' + codigo()).update(t).digest('base64url');
const resumo = t => createHash('sha256').update(t).digest();
const igual = (a, b) => timingSafeEqual(resumo(a), resumo(b));
const agora = () => Math.floor(Date.now() / 1000);
const bolo = (v, dura) => `${BOLO}=${v}; Path=/; Max-Age=${dura}; HttpOnly; Secure; SameSite=Strict`;
const novoBolo = () => { const t = String(agora()); return bolo(t + '.' + assina('sessao:' + t), VALE); };
// Há quantos segundos foi aberta a sessão, ou -1 se não houver uma válida
function sessao(req) {
  const m = (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(BOLO + '='))?.slice(BOLO.length + 1).match(/^(\d{1,12})\.([\w-]{43})$/);
  if (!m || !igual(m[2], assina('sessao:' + m[1]))) return -1;
  const idade = agora() - +m[1];
  return idade > VALE || idade < -300 ? -1 : Math.max(0, idade);
}

/* ---------- travão às tentativas ---------- */
const quem = req => {
  const ip = (req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'desconhecido';
  let r = ip;
  if (ip.includes(':') && !ip.includes('.')) { const [a, b = ''] = ip.split('::'), x = a.split(':').filter(Boolean), y = b.split(':').filter(Boolean); r = (ip.includes('::') ? [...x, ...Array(Math.max(0, 8 - x.length - y.length)).fill('0'), ...y] : x).slice(0, 4).map(h => h.replace(/^0+(?=.)/, '')).join(':'); }   // em IPv6 conta a rede toda da casa
  return 'ip:' + assina('ip:' + r).slice(0, 24);   // não se guarda o endereço
};
async function conta(b, chave, [max, seg]) {
  const { rows: [x] } = await b.query(`INSERT INTO tentativas AS t (chave, n, desde) VALUES ($1, 1, now()) ON CONFLICT (chave) DO UPDATE SET
    n = CASE WHEN t.desde < now() - make_interval(secs => $2) THEN 1 ELSE t.n + 1 END,
    desde = CASE WHEN t.desde < now() - make_interval(secs => $2) THEN now() ELSE t.desde END
    RETURNING n, ceil(extract(epoch FROM desde - now()) + $2)::int AS espera`, [chave, seg]);
  return x.n > max ? Math.max(1, x.espera) : 0;
}

/* ---------- respostas ---------- */
const diz = (dados, status = 200, h = {}) => Response.json(dados, { status, headers: { 'Cache-Control': 'no-store', ...h } });
const deFora = req => {
  const s = req.headers.get('sec-fetch-site'), o = req.headers.get('origin');
  if (s) return s !== 'same-origin';
  try { return !!o && new URL(o).host !== req.headers.get('host'); } catch { return true; }
};
const guarda = f => async req => {
  try {
    const x = falta();
    return x ? diz({ erro: 'por-configurar', falta: x }, 503) : await f(req);
  } catch (e) {
    console.error('familia:', e.code || '', e.message);
    return diz({ erro: 'servidor' }, 500);
  }
};

// O que mudou desde a última vez: [chave, versão, dados], com dados a null no que foi apagado
export const GET = guarda(async req => {
  const idade = sessao(req);
  if (idade < 0) return diz({ erro: 'codigo' }, 401);
  let desde = +new URL(req.url, 'http://x').searchParams.get('desde'); if (!Number.isSafeInteger(desde) || desde < 0) desde = 0;
  const b = await base(), ler = d => b.query('SELECT r.v, d.colecao, d.id, d.versao, d.dados FROM relogio r LEFT JOIN documentos d ON d.versao > $1 ORDER BY d.versao', [d]);
  let { rows } = await ler(desde), tudo = !desde;
  if (+rows[0].v < desde) { ({ rows } = await ler(0)); tudo = true; }   // a base de dados foi trocada
  return diz({ v: +rows[0].v, tudo, docs: rows.filter(r => r.id != null).map(r => [r.colecao + '/' + r.id, +r.versao, r.dados]) }, 200, idade > DIA ? { 'Set-Cookie': novoBolo() } : {});
});

export const POST = guarda(async req => {
  if (deFora(req) || !/^application\/json\b/i.test(req.headers.get('content-type') || '')) return diz({ erro: 'pedido' }, 403);
  if (+req.headers.get('content-length') > MAX_CORPO) return diz({ erro: 'grande' }, 413);
  const t = await req.text(); if (t.length > MAX_CORPO) return diz({ erro: 'grande' }, 413);
  let x; try { x = JSON.parse(t); } catch { x = null; }
  if (typeof x?.codigo === 'string') return entra(req, x.codigo);
  if (sessao(req) < 0) return diz({ erro: 'codigo' }, 401);
  if (!Array.isArray(x?.docs) || x.docs.length > MAX_DOCS) return diz({ erro: 'pedido' }, 400);
  return escreve(x.docs);
});

export const DELETE = guarda(async req => deFora(req) ? diz({ erro: 'pedido' }, 403) : diz({ ok: true }, 200, { 'Set-Cookie': bolo('', 0) }));

async function entra(req, cod) {
  const b = await base(), eu = quem(req);
  // Conta-se antes de comparar, para muitas tentativas ao mesmo tempo não passarem o limite
  const espera = await conta(b, eu, POR_IP) || await conta(b, 'todos', POR_TODOS);
  if (espera) return diz({ erro: 'espera', segundos: espera }, 429, { 'Retry-After': String(espera) });
  if (!igual(limpa(cod.slice(0, 200)), codigo())) return diz({ erro: 'codigo-errado' }, 401);
  await b.query('DELETE FROM tentativas WHERE chave = $1 OR (chave <> $2 AND desde < now() - interval \'1 day\')', [eu, 'todos']);
  await b.query('UPDATE tentativas SET n = greatest(n - 1, 0) WHERE chave = $1', ['todos']);
  return diz({ ok: true }, 200, { 'Set-Cookie': novoBolo() });
}

// Cada documento diz a versão em que se baseou (b). Se entretanto outro aparelho o mudou, não se escreve por cima: devolve-se o que lá está
async function escreve(docs) {
  const bons = new Map(), mau = [];
  for (const x of docs) {
    const k = String(x?.k), i = k.indexOf('/'), c = k.slice(0, i), id = k.slice(i + 1), d = x?.d ?? null, t = JSON.stringify(d);
    if (!COLS.has(c) || !/^[^\u0000-\u001f/]{1,200}$/.test(id) || typeof d !== 'object' || Array.isArray(d) || t.length > MAX_DOC || t.includes('\\u0000') || !Number.isSafeInteger(x.b) || x.b < 0) mau.push(k); else bons.set(k, { c, id, d, b: x.b });
  }
  const ok = {}, conf = [];
  if (bons.size) {
    const l = await (await base()).connect(); let erro;
    try {
      await l.query('BEGIN');
      // Quem escreve espera aqui pela sua vez: as versões entram sempre por ordem e nenhuma leitura salta uma
      const v = +(await l.query('UPDATE relogio SET v = v + 1 RETURNING v')).rows[0].v;
      const feitos = await l.query(`INSERT INTO documentos (colecao, id, dados, versao)
        SELECT x.c, x.id, x.d, $2 FROM json_to_recordset($1::json) AS x(c text, id text, d json, b bigint) LEFT JOIN documentos a ON a.colecao = x.c AND a.id = x.id WHERE coalesce(a.versao, 0) = x.b
        ON CONFLICT (colecao, id) DO UPDATE SET dados = EXCLUDED.dados, versao = EXCLUDED.versao, mudado = now() RETURNING colecao, id`, [JSON.stringify([...bons.values()]), v]);
      feitos.rows.forEach(r => ok[r.colecao + '/' + r.id] = v);
      const resto = [...bons].filter(([k]) => !(k in ok));
      if (resto.length) {
        const ha = Object.fromEntries((await l.query('SELECT colecao, id, versao, dados FROM documentos WHERE (colecao, id) IN (SELECT * FROM unnest($1::text[], $2::text[]))', [resto.map(([, x]) => x.c), resto.map(([, x]) => x.id)])).rows.map(r => [r.colecao + '/' + r.id, r]));
        resto.forEach(([k]) => conf.push([k, +(ha[k]?.versao || 0), ha[k]?.dados ?? null]));
      }
      await l.query('COMMIT');
    } catch (e) { erro = e; await l.query('ROLLBACK').catch(() => {}); throw e; } finally { l.release(erro); }
  }
  return diz({ ok, conf, mau });
}

{
/* ---------- utilitários ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const de = s => { const [a, m, d] = String(s).split('-').map(Number); return new Date(a, m - 1, d); };
const mais = (s, n) => { const d = de(s); d.setDate(d.getDate() + n); return iso(d); };
const dif = (a, b) => Math.round((de(b) - de(a)) / 864e5);
const hoje = () => iso(new Date());
const seg = s => mais(s, -((de(s).getDay() + 6) % 7));
const fmt = (s, o) => de(s).toLocaleDateString('pt-PT', o);
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const curta = s => `${de(s).getDate()} ${MESES[de(s).getMonth()]}`;
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const lig = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
const min1 = s => s ? s[0].toLowerCase() + s.slice(1) : '';
const mai1 = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const semAc = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const slug = s => semAc(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'x';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const A = Object.fromEntries(ALIMENTOS.map(a => [a.id, a]));
const nomeA = id => A[id]?.n || id;
const nP = a => a === 'ovo' ? 'ovo' : curtoA(a);
const curtoA = id => min1(nomeA(id).replace(/ \(.*\)/, ''));

/* ---------- dados guardados ---------- */
// settings/familia, plan/{data}_{refeicao}, tries/{id}, recipes/{id}, shop/{semana}_{item}
const COLS = ['settings', 'plan', 'tries', 'recipes', 'shop'];
const S = Object.fromEntries(COLS.map(c => [c, {}]));
const PADRAO = { pessoas: [{ id: 'a1', n: 'Adulto 1', t: 'adulto', dose: 1, al: [] }, { id: 'a2', n: 'Adulto 2', t: 'adulto', dose: 1, al: [] }], bebe: { gap: 1 }, almocos: false, peq: true, evitar: '' };
let db = null, modo = 'espera', prontas = new Set(), falhou = false;
// familia.abertas[segunda] = { 'data_refeicao': receita }: sugestões ainda por guardar numa semana em que já se mexeu
const fila = {};           // uma escrita de cada vez por documento
const LS = 'cozinha-em-dia';
const guardaLocal = () => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch { /* sem armazenamento */ } };

function grava(col, id, dados) {
  if (modo === 'espera') { toast('Ainda a ligar aos dados. Tenta daqui a um instante.'); return false; }
  if (dados) S[col][id] = dados; else delete S[col][id];
  solta();
  if (modo === 'local') { guardaLocal(); return true; }
  const k = col + '/' + id;
  const corre = async () => {
    const r = db.doc(k), f = () => dados ? r.set(dados) : r.delete();
    try { await f(); } catch (e) {
      if (e?.code === 'unavailable') { await new Promise(r => setTimeout(r, 600 + Math.random() * 600)); try { await f(); return; } catch (x) { e = x; } }
      aviso(e?.code === 'quota_exceeded' ? 'O espaço de dados está cheio: esta alteração não ficou guardada.' : e?.code === 'invalid_argument' ? 'Só podes ver: para alterar, pede acesso de Colaborador a quem partilhou.' : 'A última alteração não ficou guardada. Verifica a ligação e repete.');
    }
  };
  fila[k] = (fila[k] || Promise.resolve()).then(corre);
  return true;
}
const fam = () => { const f = S.settings.familia || PADRAO; return { ...PADRAO, ...f, bebe: { ...PADRAO.bebe, ...(f.bebe || {}) } }; };
const gravaFam = m => { const f = structuredClone(fam()); m(f); return grava('settings', 'familia', f); };

async function liga() {
  const local = () => {
    if (modo !== 'espera') return;
    modo = 'local';
    try { const g = JSON.parse(localStorage.getItem(LS) || '{}'); COLS.forEach(c => Object.assign(S[c], g[c] || {})); solta(); } catch { /* vazio */ }
    aviso('Os dados ficam guardados só neste navegador.'); desenha();
  };
  if (!window.claude?.use) return local();
  const t = setTimeout(() => { if (modo === 'espera') aviso('Está a demorar a ligar aos dados da família…'); }, 10000);
  try { db = await claude.use('db'); } catch { db = null; }
  if (!db) { clearTimeout(t); return local(); }
  COLS.forEach(c => db.collection(c).limit(1000).onSnapshot(s => {
    S[c] = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); solta();
    if (!s.metadata.fromCache) prontas.add(c);
    if (modo === 'espera' && prontas.size === COLS.length) { modo = 'db'; clearTimeout(t); if (!falhou) aviso(''); }
    if (modo === 'db') pedeDesenho();
  }, () => { falhou = true; clearTimeout(t); aviso('Perdeu-se a ligação aos dados. Fecha e volta a abrir a página para continuar.'); }));
}
function aviso(t) { const a = $('#aviso'); a.textContent = t; a.hidden = !t; }
let tt;
function toast(txt, anula) {
  const t = $('#toast'), b = $('button', t); $('span', t).textContent = txt; b.hidden = !anula; t.hidden = false;
  b.onclick = () => { t.hidden = true; anula?.(); }; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 7000);
}

// Contas feitas uma vez por alteração
let _b = null, _sug = {};
const solta = () => { _b = null; _sug = {}; };

/* ---------- família ---------- */
const receitas = () => [...RECEITAS, ...Object.entries(S.recipes).map(([id, r]) => ({ al: [], bf: [], ing: [], passos: [], t: 'outro', min: 0, ...r, id, minha: true }))];
const receita = id => receitas().find(r => r.id === id);
const doses = () => fam().pessoas.reduce((s, p) => s + (+p.dose || 0), 0) || 1;
// Porque é que a receita não serve à família
function conflitos(r) {
  const f = fam(), out = [];
  f.pessoas.forEach(p => { const c = (p.al || []).filter(a => r.al.includes(a)); if (c.length) out.push(`${p.n}: ${lig(c.map(x => min1(ALERGENIOS[x] || x)))}`); });
  const ev = String(f.evitar || '').split(',').map(x => semAc(x.trim())).filter(x => x.length > 2);
  const txt = semAc(r.n + ' ' + r.ing.map(i => i[0]).join(' '));
  ev.filter(e => txt.includes(e)).forEach(e => out.push('a evitar: ' + e));
  return out;
}

/* ---------- plano da semana ---------- */
const V = { v: 'semana', modo: 'semana', mes: hoje().slice(0, 7), s: seg(hoje()), duas: dif(hoje(), mais(seg(hoje()), 6)) < 5, sem: {}, q: '', t: '' };
const refeicoes = d => { const f = fam(), fds = [0, 6].includes(de(d).getDay()); return [...(f.peq || S.plan[d + '_peq'] ? ['peq'] : []), ...(fds || f.almocos || S.plan[d + '_almoco'] || f.abertas?.[seg(d)]?.[d + '_almoco'] ? ['almoco'] : []), 'jantar']; };
const SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'], nomeD = d => SEMANA[(de(d).getDay() + 6) % 7];
const cat = r => !r ? '' : ['leg', 'ovo', 'veg'].includes(r.t) ? 'veg' : CATS[r.t] ? r.t : 'outro';
const icone = c => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[c]}</svg>`, etiq = c => `<span class="etq e-${c}">${c === 'peq' ? 'Peq.-almoço' : CATS[c]}</span>`;
const NR = { peq: 'Pequeno-almoço', almoco: 'Almoço', jantar: 'Jantar' };
const diasSem = s => [...Array(7)].map((_, i) => mais(s, i));
const planoSem = s => diasSem(s).flatMap(d => refeicoes(d).map(m => ({ d, m, p: S.plan[d + '_' + m] })));
const nomeP = p => !p ? '' : p.r === '@sobras' ? 'Sobras' : p.r === '@fora' ? 'Fora de casa' : p.r === '@livre' ? p.txt : receita(p.r)?.n || 'Receita apagada';
function rnd(n) { let x = n >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// Equilíbrio: peixe e leguminosas várias vezes, carne vermelha no máximo duas
const semDe = s => V.sem[s] || 1;
const doZero = s => (fam().zero || []).includes(s);
const semPlano = s => !planoSem(s).some(x => x.p);
// Sugestões por guardar: as que ficaram de uma semana já mexida ou, numa semana ainda vazia, as calculadas agora. Uma semana guardada não tem nenhuma.
const sugestao = s => _sug[s] ??= (() => {
  const g = fam().abertas?.[s]; if (mais(s, 6) < hoje()) return {};
  if (g) return Object.fromEntries(Object.entries(g).filter(([k]) => !S.plan[k]).map(([k, r]) => { const [d, m] = k.split('_'); return [k, { d, m, r }]; }));
  return semPlano(s) && !doZero(s) ? sugere(s, semDe(s)) : {};
})();
const temSug = s => Object.keys(sugestao(s)).length > 0;
// O que está num espaço do calendário: o prato guardado ou, se não houver, o sugerido
const plano1 = (d, m) => S.plan[d + '_' + m] || sugestao(seg(d))[d + '_' + m] || null;
// A receita prevista, guardada ou sugerida
const prato = (d, m) => receita(plano1(d, m)?.r) || null;
// A semana como vai ser: o que está guardado e, no resto, a sugestão
const planeado = s => planoSem(s).map(x => ({ ...x, p: x.p || sugestao(s)[x.d + '_' + x.m] }));
function sugere(s, sem) {
  const r = rnd(dif('2024-01-01', s) * 31 + sem * 977), todos = planoSem(s).filter(x => x.p || x.d >= hoje()), slots = todos.filter(x => x.m !== 'peq'), usados = new Set(slots.filter(x => x.p).map(x => x.p.r));
  const antes = new Set(planeado(mais(s, -7)).filter(x => x.p).map(x => x.p.r));
  const base = ['leg', 'peixe', 'aves', 'ovo', 'peixe', 'carne', 'aves', 'peixe', 'leg', 'ovo', 'leg', 'peixe', 'carne', 'aves'];
  const conta = {}; slots.filter(x => x.p).forEach(x => { const t = receita(x.p.r)?.t; if (t) conta[t] = (conta[t] || 0) + 1; });
  const falta = base.filter(t => !(conta[t] > 0 && conta[t]--));
  const servem = receitas().filter(x => !conflitos(x).length), boas = servem.filter(x => x.t !== 'peq'), out = {}; let ant = '';
  slots.forEach(({ d, m, p }) => {
    if (p) { ant = receita(p.r)?.t || ''; return; }
    const fds = [0, 6].includes(de(d).getDay()), serve = x => !usados.has(x.id) && (fds || x.min <= 45);
    const ini = m === 'jantar' && d === mais(inicioB(), -1) ? boas.filter(x => serve(x) && x.bf.filter(a => INICIAIS.includes(a)).length > 1) : [];  // véspera da primeira refeição: um prato que o bebé possa partilhar
    let k = ini.length ? falta.indexOf(ini[0].t) : falta.findIndex(t => t !== ant && boas.some(x => x.t === t && serve(x))); if (k < 0) k = 0;
    const t = falta.splice(k, 1)[0];
    let c = ini.length ? ini : boas.filter(x => x.t === t && serve(x)); if (!c.length) c = boas.filter(serve); if (!c.length) c = boas; if (!c.length) return;
    c = c.map(x => [r() + (antes.has(x.id) ? 1 : 0) - (fds && x.min > 45 ? .4 : 0) + (d >= inicioB() ? (x.aviso ? .35 : 0) + Math.max(0, 4 - x.bf.length) * .15 : 0), x]).sort((a, b) => a[0] - b[0]);
    const e = c[0][1]; usados.add(e.id); ant = e.t; out[d + '_' + m] = { d, m, r: e.id };
  });
  // Pequenos-almoços: variar a forma, panquecas ao fim de semana e papas no máximo duas vezes
  const peqs = todos.filter(x => x.m === 'peq'), pa = servem.filter(x => x.t === 'peq'), ja = {}; let fa = '';
  const conta1 = x => { ja[x.id] = (ja[x.id] || 0) + 1; ja['f-' + x.forma] = (ja['f-' + x.forma] || 0) + 1; };
  peqs.forEach(({ p }) => { const x = p && receita(p.r); if (x) conta1(x); });
  peqs.forEach(({ d, m, p }) => {
    if (p) { fa = receita(p.r)?.forma || ''; return; } if (!pa.length) return;
    const fds = [0, 6].includes(de(d).getDay());
    const e = pa.map(x => [r() + (ja[x.id] || 0) * 3 + (antes.has(x.id) ? .6 : 0) + (x.forma === fa ? 1 : 0) + (x.forma === 'papa' && ja['f-papa'] >= 2 ? 4 : 0) + (!fds && x.min > 15 ? 2.5 : 0) - (fds && x.forma === 'panqueca' ? 1.2 : 0), x]).sort((a, b) => a[0] - b[0])[0][1];
    conta1(e); fa = e.forma; out[d + '_' + m] = { d, m, r: e.id };
  });
  return out;
}

/* ---------- bebé ---------- */
function mesesEm(d) {
  const b = fam().bebe;
  const nasc = b.nasc || (b.meses != null && b.em ? iso(new Date(de(b.em).getFullYear(), de(b.em).getMonth() - b.meses, de(b.em).getDate())) : null);
  if (!nasc) return null;
  const n = de(nasc), x = de(d); return Math.max(0, (x.getFullYear() - n.getFullYear()) * 12 + x.getMonth() - n.getMonth() - (x.getDate() < n.getDate() ? 1 : 0));
}
// Por omissão, começa no dia em que faz 6 meses
function seisM() { const n = fam().bebe.nasc; if (!n) return null; const x = de(n), y = new Date(x.getFullYear(), x.getMonth() + 6, 1), u = new Date(y.getFullYear(), y.getMonth() + 1, 0).getDate(); y.setDate(Math.min(x.getDate(), u)); return iso(y); }
const inicioB = () => { const b = fam().bebe, x = seisM(); return b.inicio || (x && x > hoje() ? x : mais(hoje(), 1)); };
const faseEm = d => { const m = mesesEm(d) ?? 6; return FASES.find(f => m < f.ate); };
const provas = () => Object.entries(S.tries).map(([id, t]) => ({ id, ...t })).filter(t => A[t.a]).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : (b.ts || 0) - (a.ts || 0));
const RES = { gostou: 'Gostou', assim: 'Assim-assim', recusou: 'Recusou', reacao: 'Teve reação' };
// O almoço do bebé é o prato da família: o almoço do próprio dia ou, se não houver, o jantar da véspera
const pratoB = d => { const x = prato(d, 'almoco'), y = !x && prato(mais(d, -1), 'jantar'); return x ? { r: x, m: 'almoco' } : y ? { r: y, m: 'jantar' } : null; };
const daMesa = d => new Set([...(pratoB(d)?.r.bf || []), ...(prato(d, 'peq')?.bf || [])]);
const eSopa = r => !!r && /^(sopa|creme|canja|caldo)\b/.test(semAc(r.n));
// Alergénios a dar o quanto antes, pela ordem pedida pela família; o ovo inteiro entra 14 dias depois da gema
const INICIAIS = ['lentilhas', 'brocolos', 'batata'];
const CEDO = ['trigo', 'gema', 'pescada', 'camarao', 'iogurte', 'amendoim', 'amendoa', 'tofu', 'ovo'];
// Fontes fortes de vitamina C, sem contar com a batata; e alimentos ricos em ferro ou vitamina C
const VC = TEM.vc.filter(a => !['batata', 'batata-doce'].includes(a)), rico = a => TEM.fe.includes(a) || TEM.vc.includes(a);
// Estado do bebé: o que já comeu, o que reagiu e o calendário dos próximos alimentos
function bebe() {
  if (_b) return _b;
  const b = fam().bebe;
  const ps = provas(), reac = new Set(), alr = new Set(b.al || []), intro = {}, ult = {};
  ps.forEach(t => { ult[t.a] ??= t.d; if (t.r === 'reacao') { reac.add(t.a); if (A[t.a].al) alr.add(A[t.a].al); } });
  ps.forEach(t => { if (!reac.has(t.a) && (t.r !== 'recusou' || !A[t.a].al) && t.r !== 'reacao') intro[t.a] = intro[t.a] && intro[t.a] < t.d ? intro[t.a] : t.d; });
  const travaAl = b.risco && !b.medico;
  const proibido = a => reac.has(a.id) || (a.al && (alr.has(a.al) || travaAl));
  const inicio = inicioB();
  let cur = inicio > hoje() ? inicio : hoje();
  const reacD = ps.find(t => t.r === 'reacao')?.d; if (reacD && mais(reacD, 3) > cur) cur = mais(reacD, 3);
  const frente = (b.frente || []).filter(i => A[i]), tras = (b.tras || []).filter(i => A[i] && !frente.includes(i));
  let q = [...frente.map(i => A[i]), ...ALIMENTOS.filter(a => !frente.includes(a.id) && !tras.includes(a.id)), ...tras.map(i => A[i])].filter(a => !intro[a.id] && !proibido(a));
  // Calendário dia a dia:
  // - a primeira refeição estreia lentilhas, brócolos e batata juntos (com azeite), para ter logo os quatro grupos;
  // - depois, um alergénio a cada 3 dias, e nos outros dias alimentos novos sem alergénio (nunca dois no mesmo dia);
  // - a primeira carne, o frango que a família já compra, entra logo nos primeiros dias (a vaca só depois de duas semanas);
  // - nos do meio ganham os ricos em ferro ou vitamina C e os que saem do prato da família.
  const cal = {}, sim = { ...intro }, maior = l => l.filter(Boolean).sort().pop() || null, salto = {};
  let uNovo = maior(Object.values(intro)), uAl = maior(ps.filter(t => A[t.a].al && (intro[t.a] === t.d || !intro[t.a])).map(t => t.d));
  const ini = INICIAIS.map(i => q.find(a => a.id === i)).filter(a => a && !tras.includes(a.id));
  if (ini.length && Object.keys(sim).every(k => INICIAIS.includes(k))) { cal[cur] = ini.map(a => a.id); ini.forEach(a => { sim[a.id] = cur; }); q = q.filter(a => !ini.includes(a)); uNovo = cur; }
  for (let i = 0; q.length && i < 260; i++, cur = mais(cur, 1)) {
    if (uNovo && dif(uNovo, cur) < 1) continue;
    const m = mesesEm(cur) ?? 6, livreAl = !uAl || dif(uAl, cur) >= 3, livre = !uNovo || dif(uNovo, cur) >= b.gap;
    const pode = q.filter(a => (a.min || 0) <= m && (!a.apos || frente.includes(a.id) || dif(inicio, cur) >= a.apos) && (!a.req || (sim[a.req[0]] && dif(sim[a.req[0]], cur) >= a.req[1])) && (!a.al || livreAl)), p0 = pode[0];
    if (!p0) continue;
    let a = null;
    if (frente.includes(p0.id)) a = livre ? p0 : null;
    else a = CEDO.map(i => pode.find(x => x.id === i && !tras.includes(i))).find(Boolean) || null;
    if (!a && livre && !frente.includes(p0.id)) {
      const mesa = daMesa(cur), l = pode.filter(x => !tras.includes(x.id)), c = (l.length ? l : pode).slice(0, 16);
      a = c.map((x, k) => [(rico(x.id) ? 2 : 0) + (x.g === 'prot' && !Object.keys(sim).some(i => A[i].g === 'prot' && !A[i].al) ? (x.id === 'frango' ? 6 : 3) : 0) + (mesa.has(x.id) ? 2 : 0) + (salto[x.id] || 0) * .4 - k * .15, x]).sort((x, y) => y[0] - x[0])[0][1];
      c.forEach(x => { if (x !== a && mesa.has(x.id)) salto[x.id] = (salto[x.id] || 0) + 1; });
    }
    if (!a) continue;
    q = q.filter(x => x !== a); cal[cur] = [a.id]; sim[a.id] = cur; uNovo = cur; if (a.al) uAl = cur;
  }
  return _b = { ps, intro, reac, alr, ult, cal, sim, inicio, travaAl, proibido, prox: Object.entries(cal)[0] };
}
// O que o bebé tira de um prato da família. Enquanto só provou a gema, o ovo passa a gema.
const doPrato = (r, ok) => { const l = [...new Set((r?.bf || []).map(a => a === 'ovo' && !ok('ovo') ? 'gema' : a))].filter(ok); return l.every(a => ['cebola', 'alho-frances'].includes(a)) ? [] : l; };
const OVO = ['ovo', 'gema'], temOvo = l => l.some(a => OVO.includes(a));
// Monta um pratinho: primeiro o prato da família, depois os alimentos novos do dia e só o que faltar para ter os quatro grupos
function monta(r, ok, n, { novos = [], semOvo = false, evita = [] } = {}) {
  const noPrato = a => A[a].g !== 'out' && a !== 'aveia', dele = doPrato(r, ok).filter(a => noPrato(a) && !(semOvo && OVO.includes(a))), l = [...dele];
  const poe = a => a && !l.includes(a) && l.push(a), escolhe = (c, k = 0) => { c = c.filter(a => ok(a) && !l.includes(a)); const x = c.filter(a => !evita.includes(a)); if (x.length) c = x; return c[(n + k) % c.length]; };
  novos.forEach(poe);
  const animal = l.some(a => A[a].g === 'prot');
  // Camarão e tofu uma vez por semana, para os alergénios ficarem na rotina; fígado no máximo uma vez por semana
  const rot = { 5: 'camarao', 1: 'tofu', 3: 'figado' }[n % 7]; if (rot && ok(rot) && !novos.length && !(rot === 'figado' && animal)) poe(rot);
  if (!l.some(a => TEM.fe.includes(a))) poe(escolhe(['lentilhas', 'ervilhas', 'feijao', 'grao', ...(animal ? [] : ['vaca', 'borrego', ...(semOvo ? [] : ['ovo'])])]) || escolhe(['vaca', 'lentilhas']));
  if (!l.some(a => VC.includes(a))) poe(escolhe(['brocolos', 'couve', 'couve-flor', 'abobora']));
  if (!l.some(a => TEM.en.includes(a))) poe(escolhe(['batata', 'batata-doce', 'trigo']));
  if (l.filter(a => A[a].g === 'leg').length < 2 && l.length < 5) poe(escolhe(['cenoura', 'curgete', 'feijao-verde', 'abobora', 'tomate', 'couve-flor'], 1));
  return { r: dele.length ? r : null, dele, junta: l.filter(a => !dele.includes(a)), l };
}
const nPr = a => a === 'trigo' ? 'massa' : nP(a);
const textoPrato = (x, onde = '') => !x.r ? `prato com ${lig(x.l.map(nPr))}, com azeite` : `${min1(x.r.n)}${onde}: ${eSopa(x.r) ? 'sopa de ' : ''}${lig(x.dele.map(nPr))}, com azeite${x.junta.length ? '. Junta ' + lig(x.junta.map(nPr)) : ''}`;
const ovoEm = (d, m) => !!prato(d, m)?.bf.includes('ovo');
function ementa(d) {
  const B = bebe(); if (d < B.inicio && !B.ps.some(t => t.d <= d)) return null;
  const passado = d < hoje(), log = B.ps.filter(t => t.d === d && B.intro[t.a] === d).map(t => t.a), novos = [...new Set([...log, ...(passado ? [] : B.cal[d] || [])])], novo = novos.length === 1 ? novos[0] : null;
  const sabe = Object.keys(B.sim).filter(a => B.sim[a] < d && (B.intro[a] || !passado) && !B.reac.has(a)), n = dif('2024-01-01', d);
  const ok = a => sabe.includes(a) || novos.includes(a), src = pratoB(d), bf = src?.r.bf || [];
  const roda = (l, k = 0) => { l = l.filter(ok); return l.includes(novo) ? novo : l.length ? l[(n + k) % l.length] : null; };
  // Pão ou massa novos: no prato se a família comer massa ou se faltar energia; se não, ao lanche
  const noPrato = novos.filter(a => ['leg', 'prot', 'lgm', 'cer'].includes(A[a].g) && a !== 'aveia' && (a !== 'trigo' || bf.includes('trigo') || !doPrato(src?.r, ok).some(x => TEM.en.includes(x))));
  const x = monta(src?.r, ok, n, { novos: noPrato, semOvo: !bf.includes('ovo') && ((peqB(d) && ovoEm(d, 'peq')) || (dois(d) && ovoEm(d, 'jantar'))) });
  const doce = ['pera', 'banana', 'maca', 'abacate', 'pessego'], acida = ['kiwi', 'laranja', 'manga', 'morango'];
  const fruta = roda(n % 3 && acida.some(ok) && !doce.includes(novo) ? acida : [...doce, ...acida]);
  const pastas = ['amendoim', 'amendoa', 'sesamo'], cer = roda(['aveia', 'trigo']), pasta = pastas.includes(novo) ? novo : n % 2 === 0 ? roda(pastas, Math.floor(n / 2) - n) : null, iog = ok('iogurte') && 'iogurte', lan = [];
  if (['trigo', 'aveia'].includes(novo) && !x.l.includes(novo)) lan.push(novo); else if (iog && (n % 3 || novo === iog)) lan.push(iog); else if (cer && n % 3 === 0 && !peqB(d)) lan.push(cer); else if (iog) lan.push(iog);
  if (pasta) lan.push(pasta);
  return { novos, fruta, lan, sabe, n, x, m: src?.m, alm: x.l };
}
const textoLan = l => { const [a, b] = l; const n = { iogurte: 'iogurte natural', trigo: 'tiras finas de pão torrado sem sal', aveia: 'papa de aveia' }[a]; return !n ? (a ? 'fruta esmagada com ' + curtoA(a) : '') : n + (b ? ', com ' + curtoA(b) : ''); };
// Com pequeno-almoço, o lanche não repete o que ele já comeu
const lanB = (e, pq) => e.lan.filter(a => e.novos.includes(a) || !pq?.l.includes(a));
const grupos = l => Object.keys(PRATO).filter(g => g === 'go' || l.some(a => TEM[g].includes(a)));
// Pequeno-almoço do bebé: a versão dele do da família, a partir da idade escolhida em Família
const mesPeq = () => fam().bebe.peq ?? 7;
const peqB = d => mesPeq() < 99 && (mesesEm(d) ?? 6) >= mesPeq() && d >= inicioB() && d >= hoje();
function pequenoB(d, e) {
  if (!peqB(d)) return null;
  const r = prato(d, 'peq'), n = e.n, ovoJ = r?.forma !== 'panqueca' && (temOvo(e.alm) || (dois(d) && ovoEm(d, 'jantar'))), sabe = a => e.sabe.includes(a) && !(a === 'ovo' && ovoJ), s = r ? r.bf.filter(sabe) : [], l = [...s];  // ovo uma vez por dia; numa panqueca é tão pouco que não conta
  const LISTA = { en: ['aveia', 'trigo'], fe: ['aveia', 'amendoim', 'amendoa', 'sesamo'], vc: ['kiwi', 'laranja', 'morango', 'manga'], go: ['amendoim', 'abacate', 'amendoa', 'sesamo'] };
  Object.entries(LISTA).forEach(([g, x]) => { if (l.some(a => (g === 'vc' ? VC : TEM[g]).includes(a))) return; const c = x.filter(sabe); if (c.length) l.push(c[n % c.length]); });
  if (grupos(l).length < 4) return null;  // só há pequeno-almoço quando dá para ter os quatro grupos
  const f = r?.forma, tem = a => s.includes(a), sem = (...x) => l.filter(a => !x.includes(a));
  const [nome, resto] = f === 'panqueca' && tem('ovo') && (tem('aveia') || tem('trigo')) ? ['panqueca em tiras moles, de ' + lig(s.map(nP)), sem(...s)]
    : f === 'iogurte' && tem('iogurte') ? ['iogurte natural', sem('iogurte')]
    : f === 'ovos' && tem('ovo') ? ['ovo mexido bem cozinhado', sem('ovo')]
    : f === 'torrada' && tem('trigo') ? ['tiras finas de pão torrado sem sal', sem('trigo')]
    : l.includes('aveia') ? ['papa de aveia', sem('aveia')] : l.includes('trigo') ? ['tiras finas de pão torrado sem sal', sem('trigo')] : [nP(l[0]), sem(l[0])];
  const pao = a => a === 'trigo' ? 'tiras de pão torrado sem sal' : a === 'aveia' ? 'aveia cozida' : nP(a), az = !l.some(a => TEM.go.includes(a));
  return { t: nome + (resto.length ? ' com ' + lig(resto.map(pao)) : '') + (az ? ' e um fio de azeite' : ''), g: grupos(l), l };
}
function textoEmenta(e, d) {
  const o = [], pq = pequenoB(d, e); if (pq) o.push(['Pequeno-almoço', pq.t, pq.g, pq.l]);
  if (e.alm.length) o.push(['Almoço', textoPrato(e.x, e.m === 'jantar' ? ', do jantar da véspera' : ', com a família'), grupos(e.alm), e.alm]);
  const j = jantarB(d, e); if (j) o.push(['Jantar', textoPrato(j, ', com a família'), grupos(j.l), j.l]);
  const la = lanB(e, pq), x = [e.fruta && curtoA(e.fruta), la.length && textoLan(la)].filter(Boolean); if (x.length) o.push(['Fruta e lanche', x.join('; '), null, [e.fruta, ...la].filter(Boolean)]);
  return o;
}
// Segundo pratinho: o jantar da família, completado com o que faltar dos quatro grupos
const dois = d => { const x = fam().bebe.dois; return !!x && x <= d; };
const jantarB = (d, e) => d < hoje() || d < inicioB() || !dois(d) || !e.sabe.length ? null : monta(prato(d, 'jantar'), a => e.sabe.includes(a) && !['camarao', 'figado', 'tofu'].includes(a), e.n + 1, { semOvo: temOvo(e.alm) || (!ovoEm(d, 'jantar') && peqB(d) && ovoEm(d, 'peq')), evita: e.alm });
const pontos = g => `<span class="gs">${Object.entries(PRATO).map(([k, n]) => `<span class="${g.includes(k) ? 'on' : ''}">${g.includes(k) ? '' : 'falta '}${min1(n)}</span>`).join('')}</span>`;
// O que guardar do jantar, antes do sal, para o almoço do bebé no dia seguinte
function guardar(d) {
  const am = mais(d, 1), e = d >= hoje() && ementa(am); if (!e || e.m !== 'jantar') return [];
  return e.x.dele.map(a => nPr(a) + (e.novos.includes(a) ? ' (novo)' : ''));
}
// O que o bebé pode tirar do prato da família
function partilha(r, d) {
  const B = bebe(), bf = r.bf || [], ok = a => !!B.sim[a] && B.sim[a] < d && !B.reac.has(a), sabe = [...new Set(bf.map(a => a === 'ovo' && !ok('ovo') ? 'gema' : a))].filter(ok);
  return { sabe, nao: bf.filter(a => !sabe.includes(a) && !B.proibido(A[a])), pro: bf.filter(a => B.proibido(A[a])) };
}

/* ---------- compras ---------- */
const arred = (q, u) => u === 'g' || u === 'ml' ? (q >= 100 ? Math.ceil(q / 50) * 50 : Math.ceil(q / 10) * 10) : Math.ceil(q - .15) || 1;
const qt = (q, u) => !q ? '' : u === 'g' && q >= 1000 ? (q / 1000).toLocaleString('pt-PT', { maximumFractionDigits: 2 }) + ' kg' : u === 'ml' && q >= 1000 ? (q / 1000).toLocaleString('pt-PT') + ' l' : q.toLocaleString('pt-PT') + ' ' + (u === 'latas' && q === 1 ? 'lata' : u === 'molho' && q > 1 ? 'molhos' : u);
const semanasL = () => V.duas ? [V.s, mais(V.s, 7)] : [V.s];
const chaveL = () => V.s + (V.duas ? 'x2' : '');
// Uma refeição de hoje que já passou não entra na lista
const passou = (d, m) => d < hoje() || (d === hoje() && new Date().getHours() >= { peq: 11, almoco: 15, jantar: 22 }[m]);
function compras() {
  const L = {}, f = doses() / 4, ks = chaveL(), ss = semanasL(), velha = mais(ss[ss.length - 1], 6) < hoje();
  const poe = (n, q, u, c, bb, novo) => { const i = L[semAc(n) + '|' + u] ??= { n, q: 0, u, c: SECCOES[c] ? c : 'ou' }; i.q += q; if (bb) i.bb = 1; if (novo) i.novo = 1; };
  ss.flatMap(planeado).forEach(({ d, m, p }) => { const r = p && (velha || !passou(d, m)) && receita(p.r); if (r) r.ing.forEach(([n, q, u, c]) => poe(n, (+q || 0) * f, u, c)); });
  // O bebé come do prato da família; aqui entra só o que a app manda juntar, a fruta e o lanche
  ss.flatMap(diasSem).filter(d => d >= hoje()).forEach(d => {
    const e = ementa(d); if (!e) return; const pq = pequenoB(d, e), pr = prato(d, 'peq')?.bf || [], j = jantarB(d, e);
    const junta = (a, pao) => { const x = a === 'trigo' && pao ? PAO_BEBE : COMPRA[a]; if (x) poe(x[0], x[2], x[1], x[3], 1, e.novos.includes(a)); };
    if (!passou(d, 'almoco')) e.x.junta.concat(e.x.r ? [] : e.x.dele).forEach(a => junta(a)); j?.junta.forEach(a => junta(a));
    [e.fruta, ...lanB(e, pq)].filter(Boolean).forEach(a => junta(a, 1)); pq?.l.filter(a => a === 'trigo' || !pr.includes(a)).forEach(a => junta(a, 1));
  });
  const its = Object.values(L).map(i => ({ ...i, q: i.q ? arred(i.q, i.u) : 0, k: ks + '_' + slug(i.n + '-' + i.u) }));
  Object.entries(S.shop).filter(([, x]) => ss.includes(x.s) && x.man).forEach(([k, x]) => its.push({ n: x.n, c: 'man', q: 0, u: '', k, man: 1 }));
  return its.map(i => ({ ...i, f: !!S.shop[i.k]?.f, t: !!S.shop[i.k]?.t })).sort((a, b) => a.n.localeCompare(b.n, 'pt'));
}
const NOMESEC = { man: 'Acrescentado por ti', ...SECCOES };

/* ---------- ecrãs ---------- */
const navSem = () => { const f = mais(V.s, 6), at = seg(hoje()) === V.s; return `<div class="acoes"><button class="b i" id="s-ant" data-a="sem" data-n="-7" aria-label="Semana anterior">‹</button>${at ? '' : '<button class="b" id="s-hoje" data-a="sem" data-n="0">Esta semana</button>'}<button class="b i" id="s-seg" data-a="sem" data-n="7" aria-label="Semana seguinte">›</button></div>`; };
const titSem = () => `${curta(V.s)} a ${curta(mais(V.s, 6))}`;

const chipsCat = (v, a, id) => Object.entries({ '': 'Todas', ...CATS }).filter(([k]) => k !== 'outro' || v === k || receitas().some(r => cat(r) === 'outro')).map(([k, n]) => `<button class="chip ${k ? 'e-' + k : ''}" id="${id}-${k}" data-a="${a}" data-t="${k}" aria-pressed="${v === k}">${k ? '<span class="cor"></span>' : ''}${n}</button>`).join('');
// Cartões da primeira página: primeiro os que ainda não estão na semana
function cartoes(q, t) {
  const x = semAc(q), onde = {};
  const mes = V.modo === 'mes'; (mes ? diasMes(V.mes).filter(d => d.slice(0, 7) === V.mes) : diasSem(V.s)).forEach(d => ['peq', 'almoco', 'jantar'].forEach(m => { const p = plano1(d, m); if (p) (onde[p.r] ??= []).push(mes ? de(d).getDate() : DIAS[de(d).getDay()]); }));
  const l = receitas().filter(r => (!t || cat(r) === t) && (!x || semAc(r.n + ' ' + r.ing.map(i => i[0]).join(' ')).includes(x))).map(r => [r, cat(r), conflitos(r)]).sort((a, b) => !!a[2].length - !!b[2].length || (a[1] === 'peq') - (b[1] === 'peq') || !!onde[a[0].id] - !!onde[b[0].id]);
  return l.map(([r, c, cf]) => `<button class="rc c-${c}" id="rc-${esc(r.id)}" data-a="por" data-id="${esc(r.id)}" data-arr="@${esc(r.id)}"><span class="rt">${icone(c)}${etiq(c)}<span class="pega" data-pega aria-hidden="true"></span></span><b>${esc(r.n)}</b><small>${[r.min && esc(r.min) + ' min', r.minha && 'tua', onde[r.id] && (mes ? 'dia ' : 'já em ') + lig([...new Set(onde[r.id])].map(String))].filter(Boolean).join(' · ')}</small>${cf.length ? `<small class="mau">Não serve, ${esc(cf.join('; '))}</small>` : ''}</button>`).join('') || '<p>Nenhuma receita com esses termos.</p>';
}
function diaBebe(d) {
  const B = bebe(), e = ementa(d), reg = B.ps.filter(t => t.d === d);
  const gd = guardar(d), gt = gd.length ? `<small>Guarda do jantar para o almoço dele de amanhã, antes do sal: ${esc(lig(gd))}</small>` : '';
  const pil = x => { const j = reg.find(t => t.a === x); return `<button class="pil ${j ? 'feito' : ''}" id="n-${d}-${x}" data-a="alim" data-id="${x}" data-d="${d}">${j ? RES[j.r] + ': ' : 'Novo: '}${esc(curtoA(x))}</button>`; };
  const bb = !e ? `<span>${d < hoje() ? 'Sem registos.' : 'Só leite.'}</span>${gt}` : `${e.novos.length + reg.length ? `<div class="novo">${[...new Set([...e.novos, ...reg.map(t => t.a)])].map(pil).join('')}${e.novos.some(x => A[x].al && !reg.some(t => t.a === x)) ? '<small>Alergénio: dar de dia, com atenção</small>' : ''}</div>` : ''}<div>${textoEmenta(e, d).map(([k, t, g]) => `<div><b>${k}</b> ${esc(t)}${g ? pontos(g) : ''}</div>`).join('') || (e.novos.length + reg.length ? '' : 'Sem registos.')}</div>${e.alm.length ? `<button class="b t" id="s-${d}" data-a="servir" data-d="${d}">Como servir</button>` : ''}${gt}`;
  return bb;
}
const semanaBebe = () => `<section><h2>O prato do bebé, dia a dia</h2><div class="cab"><p style="flex:1 1 200px">${titSem()}</p>${navSem()}</div><div class="semana">${diasSem(V.s).map(d => `<div class="dia ${d === hoje() ? 'hoje' : ''}"><div class="data"><span>${DIAS[de(d).getDay()]}</span><b>${de(d).getDate()}</b>${d === hoje() ? '<span>hoje</span>' : ''}</div><div class="bb">${diaBebe(d)}</div></div>`).join('')}</div></section>`;
// Semanas inteiras, de segunda a domingo, que cobrem o mês (m = 'aaaa-mm')
const diasMes = m => { const l = [], a = de(m + '-01'), ult = iso(new Date(a.getFullYear(), a.getMonth() + 1, 0)); for (let d = seg(m + '-01'); d <= ult; d = mais(d, 7)) l.push(...diasSem(d)); return l; };
const refs3 = dias => fam().peq || dias.some(d => plano1(d, 'peq')) ? ['peq', 'almoco', 'jantar'] : ['almoco', 'jantar'];
// Um espaço do calendário: d = dia, m = refeição, a = o que faz ao tocar
const NL = ['peq', 'almoco', 'jantar'], lin = (ms, m) => `--r:${m === 'bebe' ? ms.length + 1 : ms.indexOf(m) + 1}`;
function cel(d, m, a = 'escolhe', ms = NL) {
  const k = d + '_' + m, p = plano1(d, m), r = p && receita(p.r), c = cat(r), cf = r ? conflitos(r) : [];
  return `<button class="ref cel s-${m} ${p ? 'c-' + (c || 'outro') : 'vazia'} ${p && !S.plan[k] ? 'prev' : ''}" id="r-${k}" data-a="${a}" data-d="${d}" data-m="${m}" style="${lin(ms, m)}" ${p ? `data-arr="${k}" title="${esc(nomeP(p))}"` : ''}><small>${NR[m]}</small>${p ? `<span class="ic">${icone(c || 'outro')}</span>` : ''}${p ? `${r && c !== 'peq' ? etiq(c) : ''}<b>${esc(nomeP(p))}</b>${cf.length ? `<small class="mau">Atenção, ${esc(cf.join('; '))}</small>` : ''}` : `<i aria-label="${m === 'almoco' ? 'Almoço' : NR[m]} por escolher">+</i>`}</button>`;
}
const novosB = d => { const e = ementa(d); return e ? e.novos : []; };
function celBebe(d, ms = NL) {
  const e = ementa(d), reg = bebe().ps.some(t => t.d === d), n = e?.novos || [], nada = !e || (!n.length && !e.alm.length && !reg);
  return `<button class="cel bebeC ${nada ? 'nada' : ''}" id="b-${d}" style="${lin(ms, 'bebe')}" data-a="servir" data-d="${d}"><small>Bebé</small><span class="ic">${nada ? '' : n.length ? 'Novo' : icone('outro')}</span>${nada ? `<span>${d < hoje() ? 'Sem registos' : 'Só leite'}</span>` : `<b>${n.length ? 'Novo: ' + esc(lig(n.map(curtoA))) : 'Prato da família'}</b>`}</button>`;
}
const classeD = d => `${d === hoje() ? 'hoje' : ''} ${d < hoje() ? 'foi' : ''}`;
// No telemóvel vê-se um dia de cada vez por extenso, por baixo dos sete dias
const tel = matchMedia('(max-width:760px)');
const diaV = () => { const l = diasSem(V.s); return l.includes(V.d) ? V.d : l.includes(hoje()) ? hoje() : V.s; };
function calSemana(dias) {
  const ms = refs3(dias), v = diaV();
  return `<div class="cal" id="cal"><div class="rot" aria-hidden="true"><span></span>${ms.map(m => `<span style="${lin(ms, m)}">${NR[m]}</span>`).join('')}<span style="${lin(ms, 'bebe')}">Bebé</span></div>${dias.map(d => `<div class="cd ${classeD(d)} ${d === v ? 'sel' : ''}" role="group" aria-label="${nomeD(d)}, ${curta(d)}"><button class="cdia" id="h-${d}" data-a="vdia" data-d="${d}" aria-label="Ver ${nomeD(d)}, ${curta(d)}"><span>${nomeD(d)}</span><b>${de(d).getDate()}</b></button>${ms.map(m => cel(d, m, 'escolhe', ms)).join('')}${celBebe(d, ms)}</div>`).join('')}</div>`;
}
const linhasDia = (d, arr) => [...refs3([d]).map(m => cel(d, m)), celBebe(d)].join('').replace(/ id="[^"]*"/g, '').replace(arr ? /$^/ : / data-arr="[^"]*"/g, '');
const diaExt = d => `<div class="diad" id="diad" aria-live="polite"><h2>${nomeD(d)}, ${fmt(d, { day: 'numeric', month: 'long' })}</h2><div class="diaf">${linhasDia(d, true)}</div></div>`;
// Nas semanas que já passaram do mês atual fica só o dia e a cor de cada prato
function calMes(dias) {
  const atual = V.mes === hoje().slice(0, 7);
  return `<div class="cal mes" id="cal">${SEMANA.map(n => `<div class="cs"><abbr title="${n}">${n}</abbr></div>`).join('')}${dias.map(d => {
    const cl = `${classeD(d)} ${d.slice(0, 7) === V.mes ? '' : 'fora'}`, n = novosB(d);
    if (atual && mais(seg(d), 6) < hoje()) { const ps = NL.map(m => plano1(d, m)).filter(Boolean); return `<button class="dm enc ${cl}" id="m-${d}" data-a="dia" data-d="${d}" aria-label="Ver ${nomeD(d)}, ${curta(d)}${ps.length ? ', ' + esc(lig(ps.map(nomeP))) : ''}"><b>${de(d).getDate()}</b>${ps.map(p => `<i class="c-${cat(receita(p.r)) || 'outro'}"></i>`).join('')}</button>`; }
    return `<div class="dm ${cl}" role="group" aria-label="${nomeD(d)}, ${curta(d)}"><button class="num" id="m-${d}" data-a="dia" data-d="${d}" aria-label="Ver ${nomeD(d)}, ${curta(d)}"><b>${de(d).getDate()}</b>${n.length ? `<span class="nb">${esc(n.length > 1 ? n.length + ' novos' : curtoA(n[0]))}</span>` : ''}</button>${NL.map(m => cel(d, m, 'dia')).join('')}</div>`; }).join('')}</div>`;
}
const ecra = {
  semana() {
    const B = bebe(), b = fam().bebe, mes = V.modo === 'mes', dias = mes ? diasMes(V.mes) : diasSem(V.s), porG = [...new Set(dias.map(seg))].filter(temSug), conta = {};
    dias.filter(d => !mes || d.slice(0, 7) === V.mes).forEach(d => NL.forEach(m => { const c = cat(prato(d, m)); if (c) conta[c] = (conta[c] || 0) + 1; }));
    const vazio = semPlano(V.s), falta = !mes && !porG.length && planoSem(V.s).some(x => !x.p && x.d >= hoje()), agora = mes ? V.mes === hoje().slice(0, 7) : V.s === seg(hoje()), q = mes ? 'Mês' : 'Semana';
    const legenda = onde => `<div class="legenda ${onde}" aria-label="Pratos ${mes ? 'do mês' : 'da semana'}">${['carne', 'peixe', 'aves', 'veg'].map(c => `<span>${etiq(c)} ${conta[c] || 0}</span>`).join('')}</div>`;
    return `<div class="barra"><div class="per"><button class="b i" id="s-ant" data-a="${mes ? 'mes' : 'sem'}" data-n="${mes ? -1 : -7}" aria-label="${q} anterior">‹</button><h1>${mes ? mai1(fmt(V.mes + '-01', { month: 'long' })) + ' <span>' + V.mes.slice(0, 4) + '</span>' : titSem()}</h1><button class="b i" id="s-seg" data-a="${mes ? 'mes' : 'sem'}" data-n="${mes ? 1 : 7}" aria-label="${q} seguinte">›</button></div>
      ${legenda('so-pc')}<div class="modo" role="group" aria-label="Vista do calendário"><button id="v-sem" data-a="modo" data-v="semana" aria-pressed="${!mes}">Semana</button><button id="v-mes" data-a="modo" data-v="mes" aria-pressed="${mes}">Mês</button></div></div>
    ${b.inicio ? '' : `<div class="sug lar"><p><b>Quando começa o bebé?</b> ${seisM() === B.inicio ? `A proposta é ${fmt(B.inicio, { day: 'numeric', month: 'long' })}, o dia em que faz 6 meses.` : 'Põe a data de nascimento em <a href="#familia">Família</a>, ou escolhe aqui o primeiro dia.'}</p><input class="campo" style="width:auto" type="date" id="ini" aria-label="Primeiro dia" value="${B.inicio}"><button class="b c" id="ini-ok" data-a="inicio">Confirmar dia</button></div>`}
    <div class="faixa">${porG.length ? `<p><span class="trac" aria-hidden="true"></span><b>A tracejado são sugestões.</b> <span class="so-pc">Troca as que quiseres e guarda.</span></p>` : `<p>${mes || !vazio ? 'Arrasta uma receita para um dia, ou toca nela.' : 'Semana vazia. Arrasta uma receita para um dia, ou toca nela.'}</p>`}<div>${agora ? '' : `<button class="b" id="s-hoje" data-a="${mes ? 'mes' : 'sem'}" data-n="0">Hoje</button>`}${porG.length ? `<button class="b p" id="sug-ok" data-a="aceita">Guardar</button>${mes ? '' : '<button class="b" id="sug-o" data-a="outra">Outras</button>'}<button class="b t" id="zero" data-a="zero">${porG.every(semPlano) ? 'Começar do zero' : 'Tirar sugestões'}</button>` : `${falta ? `<button class="b ${vazio ? 'p' : ''}" id="resto" data-a="resto">${vazio ? 'Preencher com sugestões' : 'Preencher o que falta'}</button>` : ''}${mes || vazio ? '' : '<button class="b t" id="limpa" data-a="limpa">Limpar semana</button>'}${vazio && !mes ? '' : '<a class="b so-pc" href="#compras">Lista de compras</a>'}`}</div></div>
    <div class="calw" id="calw"><div class="tabu">${mes ? calMes(dias) : calSemana(dias)}<p class="alvo" id="alvo" hidden></p></div></div>
    ${mes ? '' : diaExt(diaV())}${legenda('so-tel')}
    <section class="recs ${V.todas ? 'aberta' : 'fita'}" aria-labelledby="rec-t"><div class="rcab"><h2 id="rec-t">Receitas</h2><input class="campo" type="search" id="hq" data-i="hq" placeholder="Prato ou ingrediente" aria-label="Procurar receita" value="${esc(V.hq || '')}"><div class="chips" id="chips-h">${chipsCat(V.hc || '', 'hcat', 'hc')}</div><button class="b" id="todas" data-a="todas" aria-expanded="${!!V.todas}" aria-controls="lista-h">${V.todas ? 'Ver em faixa' : 'Ver todas'}</button></div>
      <div class="fitaw"><button class="b i seta" data-a="fita" data-n="-1" aria-label="Receitas anteriores">‹</button><div class="cartoes" id="lista-h">${cartoes(V.hq || '', V.hc || '')}</div><button class="b i seta" data-a="fita" data-n="1" aria-label="Mais receitas">›</button></div></section>`;
  },
  bebe() {
    const B = bebe(), b = fam().bebe, m = mesesEm(hoje()), antes = hoje() < B.inicio && !B.ps.length, f = faseEm(antes ? B.inicio : hoje()), px = B.prox, px1 = px ? px[1] : [], a = px && A[px1[0]], varios = px1.length > 1, hj = px && px[0] <= hoje();
    const als = ['trigo', 'ovo', 'peixe', 'marisco', 'leite', 'amendoim', 'nozes', 'soja', 'sesamo'];
    const est = x => { const fs = ALIMENTOS.filter(y => y.al === x); if (B.alr.has(x)) return ['mau', 'Não dar, falar com o médico']; const i = fs.filter(y => B.intro[y.id]);
      if (i.length) { const u = i.map(y => B.ult[y.id]).sort().pop(), n = dif(u, hoje()); return n > 7 ? ['', `Há ${n} dias sem registo: mantém na rotina`] : ['ok', 'Já come']; }
      if (B.travaAl) return ['', 'À espera do médico']; const d = fs.map(y => B.sim[y.id]).filter(Boolean).sort()[0]; return ['', d ? 'Previsto: ' + curta(d) : 'Por provar']; };
    return `<div class="bebetopo"><div><p class="idade">${m ?? '?'}<small>${m === 1 ? 'mês' : 'meses'}</small></p>
      ${antes ? `<p style="margin-top:14px"><b>Por agora, só leite.</b> Começa a ${fmt(B.inicio, { day: 'numeric', month: 'long' })}${seisM() === B.inicio ? ', quando faz 6 meses' : ''}. Antes, confirma três sinais: senta-se e segura bem a cabeça, leva a comida à boca com a mão, e engole em vez de empurrar para fora com a língua. Se faltar algum, espera e fala com o pediatra.</p>` : ''}<dl><div><dt>${f.nome}</dt><dd>${f.textura}</dd></div><div><dt>Quanto</dt><dd>${f.quanto} O bebé decide quando chega.</dd></div><div><dt>Sempre</dt><dd>Ferro, vitamina C, energia e gordura em todas as refeições. Alimentos novos todos os dias, mas só um alergénio de cada vez, com 3 dias entre eles. Nada de sal.</dd></div><div><dt>Como a família</dt><dd>Come o prato da família, com os alimentos separados: o almoço do próprio dia ou o que guardaste do jantar da véspera, antes do sal. Sopa só quando a família come sopa. ${b.dois ? 'Ao jantar também come com a família.' : 'Quando aceitar bem a comida, passa a 2 pratinhos e janta com a família.'}</dd></div></dl>
      ${b.nasc ? '' : '<p style="margin-top:12px">Idade aproximada. <a href="#familia">Põe a data de nascimento</a>.</p>'}</div>
      <div class="prox">${a ? `<p>${hj ? (varios ? 'Para provar hoje' : 'Alimento novo de hoje') : (varios ? 'Primeira refeição, ' : 'Próximo alimento novo, ') + fmt(px[0], { weekday: 'long', day: 'numeric', month: 'long' })}</p><h2>${varios ? esc(mai1(lig(px1.map(curtoA)))) + ', com azeite' : esc(a.n)}</h2>${px1.map(x => `<p>${varios ? `<b>${esc(A[x].n)}.</b> ` : ''}${esc(A[x].como)}</p>`).join('')}${notaAl(a)}
      ${daMesa(px[0]).has(a.id) ? `<p><b>Sai do prato da família:</b> ${esc(origem(px[0], a.id))}.</p>` : ''}${antes ? '' : `<div class="quad">${botoesRes(px1.join(), '')}</div>`}${varios ? '' : `<div class="acoes"><button class="b t" id="adia" data-a="adia" data-id="${a.id}">Deixar para mais tarde</button></div>`}<div><b>A seguir</b><ul class="seg">${Object.entries(B.cal).slice(1, 9).map(([d, x]) => `<li><span>${curta(d)}</span> ${esc(lig(x.map(nomeA)))}${x.some(i => A[i].al) ? ' (alergénio)' : ''}</li>`).join('')}</ul></div>` : '<h2>Tudo provado</h2><p>O bebé já provou todos os alimentos que pode comer nesta idade.</p>'}</div></div>
    ${!b.dois && Object.keys(B.intro).length >= 4 ? `<div class="sug lar"><p><b>Já aceita bem a comida?</b> Então passa também a jantar com a família, com o que já provou.</p><button class="b c" id="dois" data-a="dois">Passar a 2 pratinhos</button></div>` : ''}
    ${semanaBebe()}
    <section><h2>Em cada pratinho</h2><p>Um de cada grupo. O ferro é o mais importante nesta idade, e a vitamina C ajuda a aproveitá-lo. Os alimentos a cheio já foram provados.</p><div class="pratos">${Object.entries(PRATO).map(([g, n]) => `<div><h3>${n}</h3><p>${TEM[g].filter(x => x === 'azeite' || (A[x] && !B.reac.has(x))).map(x => x === 'azeite' ? '<b>azeite</b>' : B.intro[x] ? `<b>${esc(curtoA(x))}</b>` : esc(curtoA(x))).join(', ')}</p></div>`).join('')}</div></section>
    ${B.travaAl ? '<p class="nota mau">Os alergénios estão em pausa até indicares, em Família, que o médico já deu orientação.</p>' : ''}
    <section><h2>Alergénios</h2><p>Entram logo a seguir à primeira refeição, um de cada vez e com 3 dias entre eles. Nos dias do meio entram outros alimentos novos, nunca no mesmo dia. Dá pouco da primeira vez, em casa e de dia. Os que correrem bem ficam na rotina.</p><ul class="aler">${als.map(x => { const [c, t] = est(x); return `<li class="${c}">${ALERGENIOS[x]}<small>${t}</small></li>`; }).join('')}</ul></section>
    <section><h2>Alimentos</h2><p>${Object.keys(B.intro).length} de ${ALIMENTOS.length} provados. Toca num para ver como dar, registar ou passar à frente.</p>${Object.entries(GRUPOS).map(([g, n]) => `<div class="grupo"><h3>${n}</h3><div class="chips">${ALIMENTOS.filter(x => x.g === g).map(x => { const c = B.proibido(x) && !B.travaAl ? 'mau' : B.intro[x.id] ? 'ok' : px1.includes(x.id) ? 'prx' : (x.min || 0) > (m ?? 6) ? 'esp' : ''; return `<button class="chip ${c}" id="al-${x.id}" data-a="alim" data-id="${x.id}">${esc(x.n)}${c === 'mau' ? ' · não dar' : c === 'esp' ? ` · ${x.min} meses` : ''}</button>`; }).join('')}</div></div>`).join('')}</section>
    <section class="urg"><h2>Em caso de urgência, 112</h2><div class="dois"><div><h3>Reação alérgica</h3><p>Dificuldade em respirar, lábios, língua ou garganta inchados, ou bebé muito mole: liga já 112.</p><p style="margin-top:8px">Manchas na pele, comichão, vómitos ou diarreia: para o alimento e fala com o médico ou com o SNS 24, <a href="tel:808242424">808 24 24 24</a>.</p></div>
      <div><h3>Engasgamento, menos de 1 ano</h3><p>Fazer caretas, ânsias, ter os olhos a lacrimejar e pôr a língua de fora é normal quando aprende a comer: fica calmo e ao lado dele. </p><p>Se tosse com força, deixa tossir. Se não consegue tossir nem chorar:</p><ol><li>De bruços sobre a tua perna, 5 pancadas nas costas.</li><li>De barriga para cima, 5 compressões no peito.</li><li>Vê a boca. Tira o objeto só se o vires bem, nunca às cegas.</li><li>Repete. Pede a alguém que ligue 112. Se perder os sentidos, começa a reanimação.</li></ol></div></div></section>
    <section><h2>Não dar ao bebé</h2><ul class="lista">${EVITAR.slice(0, 4).map(liEv).join('')}</ul></section>
    <section><h2>Avisos de segurança</h2><p>Das fontes oficiais e do guia, por risco de engasgamento, infeção ou contaminantes.</p><ul class="lista">${EVITAR.slice(4).map(liEv).join('')}</ul></section>
    <section><h2>Cortar sem perigo</h2><p>Sempre sentado direito, com um adulto a ver, do princípio ao fim da refeição.</p><ul class="lista">${CORTAR.map(([q, p]) => `<li><b>${q}</b><span>${p}</span></li>`).join('')}</ul></section>
    <section><h2>Registos</h2>${B.ps.length ? `<ul class="lista hist">${B.ps.slice(0, 60).map(t => `<li><span>${curta(t.d)}</span><span><b>${esc(nomeA(t.a))}</b>, ${min1(RES[t.r] || '')}${t.nota ? '. ' + esc(t.nota) : ''}</span><button class="b t" data-a="apagaprova" data-id="${esc(t.id)}" aria-label="Apagar registo de ${esc(nomeA(t.a))}">Apagar</button></li>`).join('')}</ul>` : '<p>Ainda sem registos. O primeiro aparece quando registares o alimento de cima.</p>'}</section>
    <section><h2>Fontes</h2><p>Consultadas em dezembro de 2026. Não substituem o pediatra: se ele te disse outra coisa, segue o pediatra.</p><ul class="fontes">${FONTES.map(([n, u]) => u ? `<li><a href="${u}">${n}</a></li>` : `<li>${n}</li>`).join('')}</ul></section>`;
  },
  compras() {
    const l = compras(), falta = l.filter(i => !i.t), tenho = l.filter(i => i.t), fe = falta.filter(i => i.f).length, ss = semanasL(), porG = ss.filter(temSug), ini = V.s < hoje() && mais(ss[ss.length - 1], 6) >= hoje() ? hoje() : V.s;
    const marca = i => `${esc(i.n)}${i.novo ? ' <em>novo do bebé</em>' : i.bb ? ' <em>também do bebé</em>' : ''}`;
    return `<div class="cab"><div><h1>Lista de compras</h1><p>${curta(ini)} a ${curta(mais(ss[ss.length - 1], 6))}${l.length ? `. Falta comprar ${falta.length - fe}, já tens ${tenho.length}${fe ? `, ${fe} no cesto` : ''}.` : ''}</p></div>${navSem()}</div>
    <div class="chips" style="margin-bottom:16px"><button class="chip" id="l-1" data-a="semanas" data-n="1" aria-pressed="${!V.duas}">Uma semana</button><button class="chip" id="l-2" data-a="semanas" data-n="2" aria-pressed="${!!V.duas}">Duas semanas</button></div>
    ${porG.length ? `<div class="sug"><p><b>${porG.every(semPlano) && porG.length === ss.length ? 'Esta lista vem dos pratos sugeridos.' : 'Esta lista também conta com pratos sugeridos.'}</b> Se ainda quiseres trocar algum, fá-lo primeiro no <a href="#semana">Calendário</a>. Depois guarda os pratos, para a lista não mudar.</p><button class="b p" id="guarda-l" data-a="guardal">Guardar estes pratos</button></div>` : ''}
    <p style="margin-bottom:14px">Vê o que há em casa e toca em <b>Já tenho</b>. O que ficar é para comprar.</p>
    <form class="junta" data-f="item"><input class="campo" id="novo-item" placeholder="Acrescentar, por exemplo leite" aria-label="Acrescentar à lista" autocomplete="off"><button class="b p">Juntar</button></form>
    <div class="colunas">${Object.entries(NOMESEC).map(([c, n]) => { const x = falta.filter(i => i.c === c); return x.length ? `<div class="bloco"><h3>${n}</h3>${x.map(i => `<div class="item ${i.f ? 'f' : ''}"><label><input type="checkbox" id="c-${esc(i.k)}" data-c="risca" data-k="${esc(i.k)}" ${i.f ? 'checked' : ''} aria-label="${esc(i.n)}, no cesto"><span>${marca(i)}<small>${esc(qt(i.q, i.u))}</small></span></label>${i.man ? `<button class="b t" data-a="tiraitem" data-k="${esc(i.k)}" aria-label="Tirar ${esc(i.n)}">Tirar</button>` : `<button class="b tenho" id="h-${esc(i.k)}" data-a="tenho" data-k="${esc(i.k)}" aria-label="Já tenho ${esc(i.n)}">Já tenho</button>`}</div>`).join('')}</div>` : ''; }).join('')}</div>
    ${tenho.length ? `<section><h2>Já tens em casa</h2><p>Confirma se chega para a quantidade indicada.</p>${tenho.map(i => `<div class="item"><span>${marca(i)}<small>${esc(qt(i.q, i.u))}</small></span><button class="b" id="h-${esc(i.k)}" data-a="tenho" data-k="${esc(i.k)}" aria-label="Afinal falta ${esc(i.n)}">Afinal falta</button></div>`).join('')}</section>` : ''}
    ${falta.length ? '<button class="b" id="copia" data-a="copia" style="margin-top:20px">Copiar o que falta comprar</button>' : ''}`;
  },
  receitas() {
    return `<div class="cab"><div><h1>Receitas</h1><p>Todas dizem o que é que o bebé pode comer delas.</p></div><button class="b p" id="nova" data-a="nova">Juntar receita</button></div>
    <div class="filtros"><input class="campo" type="search" id="q" data-i="q" placeholder="Procurar prato ou ingrediente" aria-label="Procurar" value="${esc(V.q)}"><div class="chips">${chipsCat(V.t, 'tipo', 't')}</div></div><div class="rec" id="lista-r">${listaR(V.q, V.t, 'ver')}</div>`;
  },
  familia() {
    const f = fam(), b = f.bebe;
    return `<div class="cab"><div><h1>Família</h1><p>As doses acertam as quantidades da lista de compras.</p></div></div>
    ${f.pessoas.map(p => `<div class="pess"><div class="lin"><label class="r">Nome<input class="campo" id="pn-${esc(p.id)}" data-c="pessoa" data-id="${esc(p.id)}" data-k="n" value="${esc(p.n)}"></label><label class="r">Idade<input class="campo" id="pi-${esc(p.id)}" inputmode="numeric" data-c="pessoa" data-id="${esc(p.id)}" data-k="i" value="${esc(p.i ?? '')}" placeholder="${p.t === 'adulto' ? 'adulto' : 'anos'}"></label><label class="r">Dose<select class="campo" id="pd-${esc(p.id)}" data-c="pessoa" data-id="${esc(p.id)}" data-k="dose">${[[.5, 'Meia'], [.75, 'Três quartos'], [1, 'Inteira'], [1.25, 'Reforçada']].map(([v, n]) => `<option value="${v}" ${+p.dose === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="b t" data-a="tirapessoa" data-id="${esc(p.id)}" aria-label="Tirar ${esc(p.n)}">Tirar</button></div>
      <details id="da-${esc(p.id)}" ${abertos.has('da-' + p.id) ? 'open' : ''}><summary>${p.al?.length ? 'Alergias: ' + esc(lig(p.al.map(a => min1(ALERGENIOS[a] || a)))) : 'Sem alergias. Alterar'}</summary><div class="chips">${chipsAl(p.al, 'alergia', p.id)}</div></details></div>`).join('')}
    <button class="b" id="mais-p" data-a="maispessoa">Juntar pessoa</button>
    <section><h2>Bebé</h2><div class="dois" style="margin-top:14px"><label class="r">Data de nascimento<input class="campo" type="date" id="bn" data-c="bebe" data-k="nasc" value="${esc(b.nasc || '')}"></label><label class="r">Primeiro dia da introdução alimentar<input class="campo" type="date" id="bi" data-c="bebe" data-k="inicio" value="${esc(b.inicio || '')}">${b.inicio ? '' : `<span style="font-weight:400">Por confirmar. Proposta: ${curta(inicioB())}.</span>`}</label>
      <label class="r">Alimento novo a cada<select class="campo" id="bg" data-c="bebe" data-k="gap">${[1, 2, 3, 4].map(n => `<option value="${n}" ${+b.gap === n ? 'selected' : ''}>${n === 1 ? 'dia (todos os dias)' : n + ' dias'}</option>`).join('')}</select><span style="font-weight:400">Entre dois alergénios passam sempre pelo menos 3 dias.</span></label>
      <label class="r">Pequeno-almoço do bebé<select class="campo" id="bp" data-c="bebe" data-k="peq">${[[6, 'Assim que puder ter os 4 grupos'], [7, 'A partir dos 7 meses'], [8, 'A partir dos 8 meses'], [9, 'A partir dos 9 meses'], [99, 'Ainda não']].map(([v, n]) => `<option value="${v}" ${mesPeq() === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="tog"><input type="checkbox" id="bj" data-c="bebe" data-k="dois" ${b.dois ? 'checked' : ''}><span>Já aceita bem a comida: planear 2 pratinhos por dia, almoço e jantar com a família</span></label>
      <div><label class="tog"><input type="checkbox" id="br" data-c="bebe" data-k="risco" ${b.risco ? 'checked' : ''}><span>Tem eczema, ou a família tem alergias, asma ou rinite alérgica</span></label>${b.risco ? `<label class="tog"><input type="checkbox" id="bm" data-c="bebe" data-k="medico" ${b.medico ? 'checked' : ''}><span>O médico já orientou a introdução dos alergénios</span></label>` : ''}</div></div></section>
    <section><h2>À mesa</h2><label class="tog"><input type="checkbox" id="fp" data-c="fam" data-k="peq" ${f.peq ? 'checked' : ''}><span>Planear também os pequenos-almoços</span></label><label class="tog"><input type="checkbox" id="fa" data-c="fam" data-k="almocos" ${f.almocos ? 'checked' : ''}><span>Planear também os almoços de segunda a sexta</span></label><label class="r" style="max-width:520px">Ingredientes que a família não quer, separados por vírgulas<input class="campo" id="fe" data-c="fam" data-k="evitar" value="${esc(f.evitar)}" placeholder="pimento, coentros"></label></section>
    <section><h2>Cópia dos dados</h2><p>Serve para passar a família, o plano, os registos do bebé e as receitas para outro aparelho.</p><div class="acoes"><button class="b" id="cp-d" data-a="copiadados">Copiar os dados</button><button class="b" id="cl-d" data-a="coladados">Colar dados de outro aparelho</button></div></section>`;
  }
};
const liEv = e => `<li><span><b>${e.q}</b><em>${e.ate}</em></span><span>${e.p}</span></li>`;
const origem = (d, a) => { const tem = (x, m) => prato(x, m)?.bf.includes(a), v = mais(d, -1); return tem(v, 'jantar') ? prato(v, 'jantar').n + ', na véspera' : tem(d, 'peq') ? prato(d, 'peq').n : prato(d, 'almoco')?.n || ''; };
const abertos = new Set();
const chipsAl = (sel = [], a, id) => Object.entries(ALERGENIOS).map(([k, n]) => `<button type="button" class="chip" id="${a}-${esc(id)}-${k}" data-a="${a}" data-id="${esc(id)}" data-k="${k}" aria-pressed="${(sel || []).includes(k)}">${n}</button>`).join('');
const notaAl = a => a.al ? `<p class="nota"><b>Alergénio: ${min1(ALERGENIOS[a.al])}</b><span>Muito pouco da primeira vez, em casa e de dia. Fica por perto, não estreies mais nada nesse dia e espera 3 dias até ao próximo alergénio. Se o bebé tem eczema grave ou outra alergia, fala antes com o médico.</span></p>` : '';
const botoesRes = (id, d) => Object.entries(RES).map(([k, n]) => `<button class="b ${k === 'gostou' ? 'c' : k === 'reacao' ? 'm' : ''}" data-a="regista" data-id="${id}" data-r="${k}" data-d="${d}">${n}</button>`).join('');
function listaR(q, t, acao, extra = '') {
  const pq = F?.arg.m === 'peq';
  const x = semAc(q), l = receitas().filter(r => (acao !== 'poe' || (r.t === 'peq') === pq) && (!t || cat(r) === t) && (!x || semAc(r.n + ' ' + r.ing.map(i => i[0]).join(' ')).includes(x)));
  const serve = l.map(r => [conflitos(r), r]).sort((a, b) => !!a[0].length - !!b[0].length);
  return serve.map(([c, r]) => `<button class="cartao" data-a="${acao}" data-id="${esc(r.id)}" ${extra}>${etiq(cat(r))}<b>${esc(r.n)}</b><small>${r.min ? `${esc(r.min)} min` : ''}${r.minha ? ' · tua' : ''}</small>${acao === 'poe' && F?.arg.d >= inicioB() ? (x => x.length ? `<small style="display:block">Bebé: ${esc(lig(x.map(curtoA)))}</small>` : '')(partilha(r, F.arg.d).sabe) : ''}${c.length ? `<small class="al">Não serve, ${esc(c.join('; '))}</small>` : ''}</button>`).join('') || '<p>Nenhuma receita com esses termos.</p>';
}

/* ---------- folhas (janelas) ---------- */
let F = null;
const folha = {
  escolhe: ({ d, m }) => { const p = plano1(d, m); const r = p && receita(p.r); return [`${NR[m]}, ${fmt(d, { weekday: 'long', day: 'numeric' })}`, `${p ? `<div class="acoes"><b style="flex:1 1 100%">Agora: ${esc(nomeP(p))}</b>${r ? `<button class="b" data-a="ver" data-id="${esc(p.r)}" data-d="${d}">Ver receita</button>` : ''}<button class="b m" data-a="tira" data-d="${d}" data-m="${m}">Tirar</button></div>` : ''}
    <div class="acoes"><button class="b" data-a="poe" data-id="@sobras">Sobras</button><button class="b" data-a="poe" data-id="@fora">Fora de casa</button></div>
    <input class="campo" type="search" id="fq" data-i="fq" placeholder="Procurar, ou escrever outro prato" aria-label="Procurar prato" autocomplete="off"><div id="lista-f">${listaR('', '', 'poe')}</div>`]; },
  dia: ({ d }) => [mai1(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })), `<div class="diaf">${linhasDia(d)}</div>${V.modo === 'mes' ? `<div class="acoes"><button class="b" data-a="verSem" data-d="${d}">Ver esta semana</button></div>` : ''}`],
  por: ({ id, s = V.modo === 'mes' ? seg(V.mes === hoje().slice(0, 7) ? hoje() : V.mes + '-01') : V.s }) => { const r = receita(id); if (!r) return ['Receita apagada', '<p>Esta receita já não existe.</p>']; const ms = r.t === 'peq' ? ['peq'] : ['almoco', 'jantar'];
    return [r.n, `<p>${etiq(cat(r))} ${r.min ? esc(r.min) + ' minutos' : ''}</p><div class="acoes"><button class="b" data-a="ver" data-id="${esc(id)}" data-d="${s > hoje() ? s : hoje()}">Ver receita</button></div><div class="cab" style="margin:0;align-items:center"><div style="flex:1 1 180px"><h3>Em que dia?</h3><p style="margin:0">${curta(s)} a ${curta(mais(s, 6))}</p></div><div class="acoes"><button class="b i" data-a="porS" data-id="${esc(id)}" data-s="${mais(s, -7)}" aria-label="Semana anterior">‹</button><button class="b i" data-a="porS" data-id="${esc(id)}" data-s="${mais(s, 7)}" aria-label="Semana seguinte">›</button></div></div><div class="ondep">${diasSem(s).map(d => `<div><b>${nomeD(d)} <span>${de(d).getDate()}</span></b>${ms.map(m => { const p = plano1(d, m), x = p && receita(p.r); return `<button class="cel ${p ? 'c-' + (cat(x) || 'outro') : 'vazia'}" data-a="poeem" data-id="${esc(id)}" data-d="${d}" data-m="${m}"><small>${p ? `${NR[m]}, troca` : NR[m]}</small>${p ? `<span>${esc(nomeP(p))}</span>` : '<span>Pôr aqui</span>'}</button>`; }).join('')}</div>`).join('')}</div>`]; },
  ver: ({ id, d }) => { const r = receita(id); if (!r) return ['Receita apagada', '<p>Esta receita já não existe.</p>']; const k = doses() / 4, c = conflitos(r), dia = d || hoje(), P = partilha(r, dia), al = r.al.map(a => min1(ALERGENIOS[a] || a));
    return [r.n, `<p>${etiq(cat(r))} ${r.min ? `${esc(r.min)} minutos. ` : ''} ${al.length ? 'Contém ' + esc(lig(al)) + '.' : r.minha ? 'Sem alergénios indicados.' : 'Sem os alergénios principais.'}</p>${c.length ? `<p class="nota mau">Não serve, ${esc(c.join('; '))}</p>` : ''}
    <div class="nota"><b>Para o bebé</b>${r.aviso ? `<span>${esc(r.aviso)}</span>` : ''}${P.sabe.length ? `<span>${r.t === 'peq' ? 'Pode comer, sem açúcar nem mel' : 'Tira antes do sal'}: ${esc(lig(P.sabe.map(curtoA)))}, ${faseEm(dia).curto}.</span>` : '<span>Ainda não há aqui nada que o bebé já tenha provado.</span>'}${P.nao.length ? `<span>Por provar: ${esc(lig(P.nao.map(curtoA)))}.</span>` : ''}${P.pro.length ? `<span><b>Não dar: ${esc(lig(P.pro.map(curtoA)))}.</b></span>` : ''}</div>
    ${r.ing.length ? `<h3>Ingredientes para a família</h3><ul class="ings">${r.ing.map(([n, q, u]) => `<li>${esc(n)}${q ? ', ' + esc(qt(arred(q * k, u), u)) : ''}</li>`).join('')}</ul>` : ''}${r.passos.length ? `<h3>Preparação</h3><ol>${r.passos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
    ${r.minha ? `<div class="acoes"><button class="b" data-a="edita" data-id="${esc(id)}">Editar</button><button class="b m" data-a="apagareceita" data-id="${esc(id)}">Apagar</button></div>` : ''}`]; },
  alim: ({ id, d }) => { const a = A[id], B = bebe(), dia = d && d <= hoje() ? d : hoje(), h = B.ps.filter(t => t.a === id), m = mesesEm(hoje()) ?? 6;
    return [a.n, `${(a.min || 0) > m ? `<p class="nota mau">Só a partir dos ${a.min} meses.</p>` : ''}${B.reac.has(id) ? '<p class="nota mau">Teve reação. Não voltes a dar sem falar com o médico.</p>' : ''}<p>${esc(a.como)}</p>${notaAl(a)}
    ${B.intro[id] || B.reac.has(id) || (a.min || 0) > m ? '' : `<div class="acoes"><p style="flex:1 1 220px">${B.sim[id] ? 'Previsto para ' + curta(B.sim[id]) + '.' : ''}</p><button class="b" data-a="frente" data-id="${id}">Dar a seguir</button><button class="b" data-a="adia" data-id="${id}">Mais tarde</button></div>`}
    <h3>Registar</h3><label class="r">Dia<input class="campo" type="date" id="ad" max="${hoje()}" value="${dia}"></label><label class="r">Nota<input class="campo" id="an" placeholder="Comeu duas colheres" autocomplete="off"></label><div class="quad">${botoesRes(id, 'form')}</div>
    ${h.length ? `<h3>Já registado</h3><ul class="lista hist">${h.map(t => `<li><span>${curta(t.d)}</span><span>${RES[t.r] || ''}${t.nota ? '. ' + esc(t.nota) : ''}</span><button class="b t" data-a="apagaprova" data-id="${esc(t.id)}">Apagar</button></li>`).join('')}</ul>` : ''}`]; },
  servir: ({ d }) => { const e = ementa(d); const tt = 'Bebé, ' + fmt(d, { weekday: 'long', day: 'numeric' }), dia = `<div class="bb folhab">${diaBebe(d).replace(/<button class="b t" id="s-.*?<\/button>/, '')}</div>`; if (!e || !e.alm.length) return [tt, dia]; const f = faseEm(d);
    return [tt, `${dia}<h3>Como servir</h3><p>${f.textura}</p><p class="nota"><b>Sempre sentado direito e com um adulto ao lado.</b><span>Cada alimento separado no prato, sem sal. Prova tu primeiro: se não se esmaga entre a língua e o céu da boca, coze mais.</span></p>${textoEmenta(e, d).map(([k, , , l]) => `<h3>${k}</h3><ul class="lista">${l.map(a => `<li><b>${esc(k !== 'Almoço' && k !== 'Jantar' ? mai1(curtoA(a)) : mai1(nPr(a)))}${e.novos.includes(a) ? ' (novo)' : ''}</b><span>${esc(A[a].como)}</span></li>`).join('')}</ul>`).join('')}`]; },
  reacao: ({ id }) => ['Reação registada', `<p class="nota mau"><b>Dificuldade em respirar, inchaço dos lábios, língua ou garganta, ou bebé muito mole: liga já 112.</b></p><p>Para já de dar ${esc(lig(id.split(',').map(curtoA)))}.${id.includes(',') ? ' Como foram provados juntos, só o médico pode ajudar a perceber qual deles foi.' : ''} Se forem manchas, comichão, vómitos ou diarreia, fala com o médico ou com o SNS 24: <a href="tel:808242424">808 24 24 24</a>.</p><p>A app tirou ${A[id]?.al ? `todos os alimentos com ${esc(min1(ALERGENIOS[A[id].al]))}` : id.includes(',') ? 'estes alimentos' : 'este alimento'} do plano do bebé e não propõe nada novo durante 3 dias. Anota o que viste e a que horas, para contares ao médico.</p><button class="b p" data-a="fecha">Percebi</button>`],
  coladados: () => ['Colar dados', `<form data-f="dados" class="fb" style="padding:0"><p>No outro aparelho, toca em "Copiar os dados". Depois cola aqui o texto. O que tiver o mesmo dia ou o mesmo nome fica com a versão colada.</p><label class="r">Dados copiados<textarea class="campo" id="dd" required></textarea></label><button class="b p">Juntar estes dados</button></form>`],
  copiadados: ({ t }) => ['Copiar os dados', `<p>O navegador não deixou copiar sozinho. Seleciona o texto e copia-o.</p><textarea class="campo" id="dc" readonly>${esc(t)}</textarea>`],
  nova: ({ id }) => { const r = id ? receita(id) : null; return [r ? 'Editar receita' : 'Juntar receita', `<form data-f="receita" class="fb" style="padding:0"><label class="r">Nome<input class="campo" id="rn" required value="${esc(r?.n)}"></label><div class="dois"><label class="r">Tipo<select class="campo" id="rt">${Object.entries(TIPOS).map(([k, n]) => `<option value="${k}" ${(r?.t || 'outro') === k ? 'selected' : ''}>${n}</option>`).join('')}</select><span style="font-weight:400">Ovos e leguminosas contam como vegetariano.</span></label><label class="r">Minutos<input class="campo" id="rm" inputmode="numeric" value="${esc(r?.min || '')}"></label></div>
    <label class="r">Ingredientes para 4 adultos, um por linha<textarea class="campo" id="ri" placeholder="600 g pescada&#10;2 cebolas&#10;azeite">${esc((r?.ing || []).map(([n, q, u]) => q ? `${q} ${u === 'un' ? '' : u + ' '}${n}` : n).join('\n'))}</textarea></label><label class="r">Preparação, um passo por linha<textarea class="campo" id="rp">${esc((r?.passos || []).join('\n'))}</textarea></label>
    <div><b>Contém</b><div class="chips" id="ra" style="margin-top:8px">${chipsAl(r?.al, 'alrec', 'nova')}</div></div><button class="b p">Guardar receita</button></form>`]; }
};
function abre(k, arg = {}, vals) {
  F = { k, arg }; const f = $('#folha'), [t, h] = folha[k](arg);
  f.innerHTML = `<div class="fc"><h2 id="folha-t" tabindex="-1">${esc(t)}</h2><button class="b i" data-a="fecha" aria-label="Fechar">×</button></div><div class="fb">${h}</div>`;
  if (!f.open) f.showModal(); f.scrollTop = 0; $('#folha-t').focus({ preventScroll: true });
  if (vals) for (const [i, v] of Object.entries(vals)) { const e = document.getElementById(i); if (e && f.contains(e)) { e.value = v; if (i === 'fq') filtraF(v); } }
}
const fecha = () => $('#folha').open && $('#folha').close();
$('#folha').addEventListener('close', () => F = null);
$('#folha').addEventListener('click', e => { if (e.target === $('#folha')) fecha(); });
const filtraF = v => { $('#lista-f').innerHTML = (v.trim() ? `<button class="cartao" data-a="poe" data-id="@livre"><b>Usar "${esc(v.trim())}"</b><small>Outro prato, sem receita</small></button>` : '') + listaR(v, '', 'poe'); };

/* ---------- desenhar ---------- */
let adiado = false, arr = null;
const aEscrever = () => { const e = document.activeElement; return e && $('#main').contains(e) && e.matches('input:not([type=checkbox]),textarea'); };
function pedeDesenho() { if (arr || aEscrever()) adiado = true; else desenha(); }
function desenha() {
  if (modo === 'espera') return;
  solta();
  adiado = false; const f = document.activeElement?.id, rasc = $('#novo-item')?.value;
  const pos = V.fitaIni ? {} : Object.fromEntries(['chips-h', 'lista-h'].map(i => [i, document.getElementById(i)?.scrollLeft || 0])); V.fitaIni = 0;
  $('#main').innerHTML = ecra[V.v]();
  document.body.dataset.v = V.v;
  // A faixa e os filtros ficam onde estavam, com o filtro escolhido sempre à vista
  for (const [i, x] of Object.entries(pos)) { const e = document.getElementById(i); if (e) e.scrollLeft = x; }
  const ch = $('#chips-h'), at = ch && $('[aria-pressed=true]', ch); if (at) { const a = at.getBoundingClientRect(), c = ch.getBoundingClientRect(); if (a.left < c.left || a.right > c.right) ch.scrollLeft += a.left - c.left - 40; }
  document.querySelectorAll('#nav a').forEach(a => a.dataset.v === V.v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (rasc && $('#novo-item')) $('#novo-item').value = rasc;
  if (f && !$('#folha').open) document.getElementById(f)?.focus({ preventScroll: true });
}
document.addEventListener('focusout', () => setTimeout(() => adiado && pedeDesenho()));
function rota() { const h = location.hash.slice(1), v = ecra[h] ? h : 'semana'; if (v !== V.v) { V.v = v; scrollTo(0, 0); } fecha(); desenha(); }
addEventListener('hashchange', rota);

/* ---------- ações ---------- */
// Muda as sugestões por guardar de várias semanas: { segunda: sugestões }, ou null quando a semana fica fechada
const gravaSug = g => { const l = Object.entries(g); return !l.length || gravaFam(f => { const x = f.abertas = Object.fromEntries(Object.entries(f.abertas || {}).filter(([s]) => mais(s, 6) >= hoje())); l.forEach(([s, o]) => { if (o) x[s] = Object.fromEntries(Object.entries(o).map(([k, p]) => [k, p.r])); else delete x[s]; }); }); };
const repoeSug = a => gravaFam(f => { f.abertas = a || {}; });
// Põe v no espaço; se veio de outro espaço (deK), trocam de lugar. Só fica guardado o que se pôs: as sugestões à volta continuam sugestões, e as mesmas.
function coloca(d, m, v, deK) {
  const k = d + '_' + m, s = seg(d); if (deK === k) return;
  const g = { [s]: { ...sugestao(s) } }, la = plano1(d, m), laG = !!S.plan[k], era = fam().abertas, nova = semPlano(s), o = { [k]: v && { ...v, d, m } }, ant = {}; delete g[s][k];
  if (deK) { const [d0, m0] = deK.split('_'), s0 = seg(d0), x = la && { ...la, d: d0, m: m0 }; g[s0] ??= { ...sugestao(s0) }; delete g[s0][deK]; o[deK] = laG ? x : null; if (x && !laG) g[s0][deK] = x; }
  if (V.modo === 'mes') aVista().filter(temSug).forEach(i => g[i] ??= sugestao(i));   // no mês, as outras semanas à vista também não mudam
  Object.keys(o).forEach(i => ant[i] = S.plan[i] || null);
  // Uma semana que ficou sem nada guarda isso, para as sugestões não voltarem sozinhas
  for (const i of Object.keys(g)) if (!Object.keys(g[i]).length && !era?.[i] && planoSem(i).some(x => { const y = x.d + '_' + x.m; return y in o ? o[y] : x.p; })) delete g[i];
  if (!gravaSug(g) || !Object.entries(o).every(([i, x]) => (!x && !S.plan[i]) || grava('plan', i, x))) return;
  V.d = d; fecha(); desenha();
  toast(v ? `${nomeP(o[k])}: ${min1(nomeD(d))} ${de(d).getDate()}, ${min1(NR[m])}.${deK && la ? ' Trocaram de lugar.' : ''}${nova && temSug(s) ? ' O resto continua a tracejado.' : ''}` : 'Prato tirado.', () => { Object.entries(ant).forEach(([i, x]) => (x || S.plan[i]) && grava('plan', i, x)); repoeSug(era); desenha(); });
}
const aVista = () => V.modo === 'mes' ? [...new Set(diasMes(V.mes).map(seg))] : [V.s];
// Guarda as sugestões das semanas l e fecha-as; devolve como anular, ou nada se não deu
function guardaSug(l) { const o = Object.assign({}, ...l.map(sugestao)), era = fam().abertas; if (!guardaPlano(o) || !gravaSug(Object.fromEntries(l.filter(s => era?.[s]).map(s => [s, null])))) return; return () => { Object.keys(o).forEach(k => grava('plan', k, null)); repoeSug(era); desenha(); }; }
const guardaPlano = o => Object.entries(o).every(([k, v]) => grava('plan', k, v));
function regista(id, r, d, nota) {
  const ids = id.split(','), ks = ids.map(() => uid()); if (!ids.every((a, i) => grava('tries', ks[i], { a, r, d, nota: nota || '', ts: Date.now() }))) return;
  const b = fam().bebe; if (!b.inicio || b.inicio > d) gravaFam(f => f.bebe.inicio = d);
  desenha(); if (r === 'reacao') return abre('reacao', { id });
  fecha(); toast(`${mai1(lig(ids.map(curtoA)))}: ${min1(RES[r])}.${r === 'recusou' ? ' Volta a oferecer noutro dia.' : ''}`, () => { ks.forEach(k => grava('tries', k, null)); desenha(); });
}
// A ESPGHAN não recomenda alimentos antes das 17 semanas
const cedo = v => { const n = fam().bebe.nasc; if (!v || !n || dif(n, v) >= 119) return false; toast('Antes das 17 semanas o bebé só deve beber leite. Escolhe um dia mais tarde.'); return true; };
const suave = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
function mostraDia(d) {
  V.d = d; desenha();
  // Sobe o preciso para os pratos do dia não ficarem tapados pelas receitas, sem perder o calendário
  const r = $('#diad')?.getBoundingClientRect(), f = $('.recs.fita')?.getBoundingClientRect(); if (!r || !f) return;
  const y = Math.min(r.bottom + 8 - f.top, $('#calw').getBoundingClientRect().top - $('.topo').offsetHeight - 6); if (y > 0 && f.top < r.bottom) scrollBy({ top: y, behavior: suave() });
}
const acoes = {
  copiadados: async () => { const t = JSON.stringify({ app: LS, ...S }); try { await navigator.clipboard.writeText(t); toast('Dados copiados. Cola-os no outro aparelho.'); } catch { abre('copiadados', { t }); } },
  coladados: () => abre('coladados'),
  modo: x => { if (x.v === V.modo) return; if (x.v === 'mes') V.mes = (V.s === seg(hoje()) ? hoje() : V.s).slice(0, 7); else { const p = diasMes(V.mes); if (!p.includes(V.s)) V.s = seg(V.mes + '-01'); if (V.mes === hoje().slice(0, 7)) V.s = seg(hoje()); } V.modo = x.v; desenha(); },
  mes: x => { const a = de((x.n === '0' ? hoje().slice(0, 7) : V.mes) + '-01'); a.setMonth(a.getMonth() + +x.n); V.mes = iso(a).slice(0, 7); desenha(); },
  dia: x => abre('dia', { d: x.d }), verSem: x => { V.modo = 'semana'; V.s = seg(x.d); fecha(); desenha(); scrollTo(0, 0); }, porS: x => abre('por', { id: x.id, s: x.s }),
  zero: () => { const era = fam().abertas, l = aVista().filter(temSug), so = l.every(semPlano); if (gravaSug(Object.fromEntries(l.map(s => [s, {}])))) { desenha(); toast(so ? 'Calendário vazio. Arrasta as tuas receitas.' : 'Sugestões tiradas. Ficou o que escolheste.', () => { repoeSug(era); desenha(); }); } },
  fecha, sem: x => { V.s = x.n === '0' ? seg(hoje()) : mais(V.s, +x.n); desenha(); },
  outra: () => { const s = V.s, g = fam().abertas?.[s] && sugestao(s), era = JSON.stringify(g); if (!g) { V.sem[s] = semDe(s) + 1; return desenha(); }
    for (let i = 0, n = g; i < 5; i++) { V.sem[s] = semDe(s) + 1; n = { ...g, ...Object.fromEntries(Object.entries(sugere(s, V.sem[s])).filter(([k]) => g[k])) }; if (JSON.stringify(n) !== era) { gravaSug({ [s]: n }); break; } } desenha(); },
  aceita: () => { const v = guardaSug(aVista().filter(temSug)); if (v) { desenha(); toast(V.modo === 'mes' ? 'Sugestões guardadas.' : 'Semana guardada.', v); } },
  resto: () => { const s = V.s, era = fam().abertas, o = sugere(s, (V.sem[s] = semDe(s) + 1)); if (guardaPlano(o) && gravaSug(era?.[s] ? { [s]: null } : {})) { desenha(); toast('Preenchi o que faltava.', () => { Object.keys(o).forEach(k => grava('plan', k, null)); repoeSug(era); desenha(); }); } },
  limpa: () => { const s = V.s, o = {}, era = fam().abertas; diasSem(s).forEach(d => NL.forEach(m => { const k = d + '_' + m; if (S.plan[k]) o[k] = S.plan[k]; }));
    if (gravaSug({ [s]: {} }) && Object.keys(o).every(k => grava('plan', k, null))) { desenha(); toast('Semana vazia. Arrasta as tuas receitas.', () => { repoeSug(era); guardaPlano(o); desenha(); }); } },
  inicio: () => { const v = $('#ini').value; if (cedo(v)) return; if (v && gravaFam(f => f.bebe.inicio = v)) { desenha(); toast(`O bebé começa a ${curta(v)}.`); } },
  dois: () => { if (gravaFam(f => f.bebe.dois = hoje())) { desenha(); toast('A partir de hoje, almoço e jantar.', () => { gravaFam(f => f.bebe.dois = null); desenha(); }); } },
  // No telemóvel, tocar num dia mostra os pratos dele por baixo; aí é que se escolhe
  vdia: x => tel.matches ? mostraDia(x.d) : abre('dia', { d: x.d }),
  todas: () => { V.todas = !V.todas; if (!V.todas && tel.matches) V.hq = ''; V.fitaIni = 1; desenha(); if (V.todas) { const y = $('.recs').getBoundingClientRect().top - $('.topo').offsetHeight - 8; if (y > innerHeight * .4) scrollBy({ top: y, behavior: suave() }); } },
  fita: x => { const l = $('#lista-h'); l.scrollBy({ left: x.n * l.clientWidth * .8, behavior: suave() }); },
  escolhe: (x, b) => tel.matches && b.closest('#cal') ? mostraDia(x.d) : abre('escolhe', { d: x.d, m: x.m }), ver: x => abre('ver', { id: x.id, d: x.d }),
  poe: x => { const { d, m } = F.arg, v = { r: x.id }; if (x.id === '@livre') v.txt = $('#fq').value.trim().slice(0, 120); coloca(d, m, v); },
  por: x => abre('por', { id: x.id }), poeem: x => coloca(x.d, x.m, { r: x.id }), hcat: x => { V.hc = x.t; desenha(); $('#lista-h').scrollLeft = 0; },
  tira: x => coloca(x.d, x.m, null),
  servir: (x, b) => tel.matches && b.closest('#cal') ? mostraDia(x.d) : abre('servir', { d: x.d }),
  alim: x => abre('alim', { id: x.id, d: x.d }),
  regista: x => { const f = x.d === 'form', d = f ? $('#ad').value || hoje() : hoje(); if (d > hoje()) return toast('Só podes registar dias que já passaram, ou hoje.'); regista(x.id, x.r, d, f ? $('#an').value.trim().slice(0, 300) : ''); },
  adia: x => { if (gravaFam(f => { f.bebe.frente = (f.bebe.frente || []).filter(i => i !== x.id); f.bebe.tras = [...(f.bebe.tras || []).filter(i => i !== x.id), x.id]; })) { fecha(); desenha(); toast(`${nomeA(x.id)} fica para o fim.`); } },
  frente: x => { if (gravaFam(f => { f.bebe.tras = (f.bebe.tras || []).filter(i => i !== x.id); f.bebe.frente = [x.id, ...(f.bebe.frente || []).filter(i => i !== x.id)]; })) { fecha(); desenha(); toast(`${nomeA(x.id)} é o próximo.`); } },
  apagaprova: x => { const a = S.tries[x.id]; if (a && grava('tries', x.id, null)) { fecha(); desenha(); toast('Registo apagado.', () => { grava('tries', x.id, a); desenha(); }); } },
  tipo: x => { V.t = x.t; desenha(); }, nova: () => abre('nova'), edita: x => abre('nova', { id: x.id }),
  apagareceita: x => { const a = S.recipes[x.id]; if (grava('recipes', x.id, null)) { fecha(); desenha(); toast('Receita apagada.', () => { grava('recipes', x.id, a); desenha(); }); } },
  alrec: (x, b) => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'),
  alergia: x => { gravaFam(f => { const p = f.pessoas.find(p => p.id === x.id), l = new Set(p.al || []); l.has(x.k) ? l.delete(x.k) : l.add(x.k); p.al = [...l]; }); desenha(); },
  maispessoa: () => { gravaFam(f => f.pessoas.push({ id: uid(), n: 'Nova pessoa', t: 'crianca', dose: .75, al: [] })); desenha(); },
  tirapessoa: x => { const a = fam(); if (a.pessoas.length < 2) return toast('Tem de ficar pelo menos uma pessoa.'); if (gravaFam(f => f.pessoas = f.pessoas.filter(p => p.id !== x.id))) { desenha(); toast('Pessoa tirada.', () => { grava('settings', 'familia', a); desenha(); }); } },
  tenho: x => { const a = S.shop[x.k], v = !a?.t; if (grava('shop', x.k, v ? { s: chaveL(), t: true } : null)) { desenha(); if (v) toast('Já tens. Saiu da lista de compras.', () => { grava('shop', x.k, a || null); desenha(); }); } },
  semanas: x => { V.duas = x.n === '2'; desenha(); },
  guardal: () => { const v = guardaSug(semanasL().filter(temSug)); if (v) { desenha(); toast('Pratos guardados.', v); } },
  tiraitem: x => { const a = S.shop[x.k]; if (grava('shop', x.k, null)) { desenha(); toast('Tirado da lista.', () => { grava('shop', x.k, a); desenha(); }); } },
  copia: async () => { const l = compras().filter(i => !i.f && !i.t), t = Object.entries(NOMESEC).map(([c, n]) => { const x = l.filter(i => i.c === c); return x.length ? n + '\n' + x.map(i => '- ' + i.n + (i.q ? ', ' + qt(i.q, i.u) : '')).join('\n') : ''; }).filter(Boolean).join('\n\n'); try { await navigator.clipboard.writeText(t); toast('Lista copiada. Cola-a numa mensagem.'); } catch { toast('O navegador não deixou copiar.'); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.closest('label')) e.preventDefault(); acoes[b.dataset.a]?.({ ...b.dataset }, b); });
document.addEventListener('input', e => { const t = e.target; if (t.dataset.i === 'q') { V.q = t.value; $('#lista-r').innerHTML = listaR(V.q, V.t, 'ver'); } if (t.dataset.i === 'fq') filtraF(t.value); if (t.dataset.i === 'hq') { V.hq = t.value; $('#lista-h').innerHTML = cartoes(V.hq, V.hc || ''); $('#lista-h').scrollLeft = 0; } });
document.addEventListener('change', e => {
  const t = e.target, x = t.dataset, v = t.type === 'checkbox' ? t.checked : t.value;
  if (x.c === 'risca') { const a = S.shop[x.k]; grava('shop', x.k, a?.man ? { ...a, f: v } : v ? { s: chaveL(), f: true } : null); desenha(); }
  if (x.c === 'pessoa') { if (x.k === 'n' && !v.trim()) return pedeDesenho(); gravaFam(f => { const p = f.pessoas.find(p => p.id === x.id); if (p) p[x.k] = x.k === 'dose' ? +v : v.trim().slice(0, 40); }); pedeDesenho(); }
  if (x.c === 'bebe') { if (x.k === 'inicio' && cedo(v)) return pedeDesenho(); gravaFam(f => f.bebe[x.k] = ['gap', 'peq'].includes(x.k) ? +v : x.k === 'dois' ? (v ? hoje() : null) : v || null); pedeDesenho(); }
  if (x.c === 'fam') { gravaFam(f => f[x.k] = v); pedeDesenho(); }
});
document.addEventListener('toggle', e => { if (e.target.id?.startsWith('da-')) e.target.open ? abertos.add(e.target.id) : abertos.delete(e.target.id); }, true);
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target.dataset.f;
  if (f === 'dados') {
    let x; try { x = JSON.parse($('#dd').value); } catch { x = null; }
    const obj = v => v && typeof v === 'object' && !Array.isArray(v), l = obj(x) && x.app === LS ? COLS.flatMap(c => obj(x[c]) ? Object.entries(x[c]).filter(([k, v]) => /^[\w-]{1,120}$/.test(k) && obj(v)).map(([k, v]) => [c, k, v]) : []) : [];
    if (l.some(([c, k, v]) => c === 'settings' && (k !== 'familia' || !Array.isArray(v.pessoas) || !v.pessoas.length))) l.length = 0;
    if (!l.length) return toast('Este texto não é uma cópia dos dados desta app.');
    if (l.every(([c, k, v]) => grava(c, k, v))) { fecha(); desenha(); toast('Dados juntos.'); }
  }
  if (f === 'item') { const i = $('#novo-item'), n = i.value.trim().slice(0, 80); if (n && grava('shop', V.s + '_m-' + uid(), { s: V.s, n, man: true, f: false })) { i.value = ''; desenha(); $('#novo-item').focus(); } }
  if (f === 'receita') {
    const id = F.arg.id || 'm-' + uid(), ant = F.arg.id && receita(id);
    const ing = $('#ri').value.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 60).map(l => {
      const m = l.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l|latas?|molhos?|un)?\s+(?:de\s+)?(.+)$/i); if (!m) { const v = ant?.ing.find(i => semAc(i[0]) === semAc(l)); return [mai1(l), 0, '', v?.[3] || 'ou']; }
      let q = parseFloat(m[1].replace(',', '.')), u = (m[2] || 'un').toLowerCase(); if (u === 'kg') { q *= 1000; u = 'g'; } if (u === 'l') { q *= 1000; u = 'ml'; } if (u === 'cl') { q *= 10; u = 'ml'; } if (u === 'lata') u = 'latas'; if (u === 'molhos') u = 'molho';
      return [mai1(m[3]), q, u, seccao(m[3])]; });
    const txt = semAc(ing.map(i => i[0]).join(' ')), bf = ALIMENTOS.filter(a => txt.includes(semAc(a.n).split(' (')[0].replace(/s$/, ''))).map(a => a.id);
    const r = { n: $('#rn').value.trim().slice(0, 100), t: $('#rt').value, min: parseInt($('#rm').value) || 0, ing, passos: $('#rp').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 40), al: [...document.querySelectorAll('#ra [aria-pressed=true]')].map(b => b.dataset.k), bf };
    if (r.n && grava('recipes', id, r)) { fecha(); desenha(); toast('Receita guardada.'); }
  }
});
const seccao = n => { const x = semAc(n).replace(/s$/, ''); for (const r of RECEITAS) for (const i of r.ing) { const y = semAc(i[0]).replace(/s$/, ''); if (y === x || y.startsWith(x + ' ') || x.startsWith(y + ' ')) return i[3]; } return 'ou'; };

/* ---------- arrastar e largar ---------- */
// data-arr: "@receita" num cartão, ou "data_refeicao" num prato já no calendário. Rato: mexer. Dedo: pega, ou manter premido.
let prep = null, engole = false;
const cabe = (o, m) => o.k ? (m === 'peq') === o.k.endsWith('_peq') : (m === 'peq') === (receita(o.id)?.t === 'peq');
function comeca(x, y) {
  const { el, k, id } = prep, p = k && plano1(...k.split('_')), n = k ? nomeP(p) : receita(id)?.n, c = cat(receita(k ? p?.r : id)) || 'outro'; clearTimeout(prep.t);
  if (!$('#cal') || !n) { prep = null; return; }
  const g = document.createElement('div'); g.className = 'fantasma c-' + c; g.innerHTML = `${c === 'outro' ? '' : etiq(c)}<b>${esc(n)}</b>`; document.body.append(g);
  arr = { g, k, id, el, p, alvo: null }; el.classList.add('leva'); fecha();
  const w = $('#calw'), q = w.getBoundingClientRect(), topo = $('.topo').offsetHeight;
  const fundo = tel.matches ? $('#nav').getBoundingClientRect().top : innerHeight, fita = $('.recs.fita');
  if (fita && fita.getBoundingClientRect().top < q.bottom) document.body.classList.add('sai');   // as receitas saem da frente do calendário
  if (q.top < topo || q.bottom > fundo) { w.style.height = q.height + 'px'; w.classList.add('flutua'); w.style.setProperty('--topo', topo + 'px'); }
  document.body.classList.add('arrasta'); document.body.classList.toggle('arr-peq', !cabe(arr, 'jantar')); $('#alvo').hidden = false;
  document.querySelectorAll('#cal .ref').forEach(e => e.classList.toggle('naoda', !cabe(arr, e.dataset.m)));
  if (k) { const t = document.createElement('div'); t.className = 'tirar'; t.id = 'tirar'; t.textContent = 'Larga aqui para tirar da semana'; document.body.append(t); }
  navigator.vibrate?.(15); move(x, y);
}
function move(x, y) {
  arr.g.style.transform = `translate(${Math.min(Math.max(x - 85, 4), innerWidth - 178)}px,${y - arr.g.offsetHeight - 14}px)`;
  const e = document.elementFromPoint(x, y), t = e?.closest('#cal .ref:not(.naoda)') || e?.closest('#tirar') || null;
  if (t !== arr.alvo) { arr.alvo?.classList.remove('sobre'); t?.classList.add('sobre'); arr.alvo = t; }
  const o = t?.dataset.d && plano1(t.dataset.d, t.dataset.m);
  $('#alvo').textContent = !t ? 'Leva até ao dia e à refeição' : t.id === 'tirar' ? 'Tirar da semana' : `${nomeD(t.dataset.d)} ${de(t.dataset.d).getDate()}, ${min1(NR[t.dataset.m])}${o && t.dataset.arr !== arr.k ? `: ${arr.k ? 'troca com' : 'substitui'} ${min1(nomeP(o))}` : ''}`;
}
function larga(vale) {
  clearTimeout(prep?.t); prep = null; if (!arr) return; const { g, k, id, el, p, alvo } = arr; arr = null; engole = true; setTimeout(() => engole = false, 60);
  g.remove(); $('#tirar')?.remove(); el.classList.remove('leva'); document.body.classList.remove('arrasta', 'arr-peq', 'sai');
  const w = $('#calw'); if (w) { w.classList.remove('flutua'); w.style.height = ''; $('#alvo').hidden = true; w.querySelectorAll('.naoda,.sobre').forEach(e => e.classList.remove('naoda', 'sobre')); }
  if (vale && alvo) { if (alvo.id === 'tirar') { const [d, m] = k.split('_'); coloca(d, m, null); } else coloca(alvo.dataset.d, alvo.dataset.m, k ? p : { r: id }, k); }
  if (adiado) pedeDesenho();
}
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-arr]'); if (!el || !e.isPrimary || e.button || arr) return; const a = el.dataset.arr;
  prep = { el, x: e.clientX, y: e.clientY, id: a[0] === '@' ? a.slice(1) : null, k: a[0] === '@' ? null : a, rato: e.pointerType === 'mouse' || !!e.target.closest('[data-pega]') };
  if (!prep.rato) prep.t = setTimeout(() => prep && comeca(prep.x, prep.y), 380);
});
document.addEventListener('pointermove', e => {
  if (arr) { if (e.isPrimary) move(e.clientX, e.clientY); return; } if (!prep || !e.isPrimary) return;
  if (Math.hypot(e.clientX - prep.x, e.clientY - prep.y) > (prep.rato ? 6 : 10)) { if (prep.rato) comeca(e.clientX, e.clientY); else { clearTimeout(prep.t); prep = null; } }
});
document.addEventListener('pointerup', e => e.isPrimary && larga(true));
document.addEventListener('pointercancel', () => larga(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && arr) larga(false); });
document.addEventListener('touchmove', e => { if (arr) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (arr || (prep && !prep.rato)) e.preventDefault(); });
document.addEventListener('dragstart', e => { if (e.target.closest?.('[data-arr]')) e.preventDefault(); });
document.addEventListener('click', e => { if (engole) { e.preventDefault(); e.stopPropagation(); engole = false; } }, true);

/* ---------- arranque ---------- */
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ V, F, vals: F ? Object.fromEntries([...document.querySelectorAll('#folha input,#folha textarea,#folha select')].filter(e => e.id).map(e => [e.id, e.value])) : null, item: $('#novo-item')?.value }));
const arranca = d => { if (d?.V) Object.assign(V, d.V); if (ecra[location.hash.slice(1)]) V.v = location.hash.slice(1);
  liga().then(() => { const i = setInterval(() => { if (modo === 'espera') return; clearInterval(i); if (d?.item && $('#novo-item')) $('#novo-item').value = d.item; if (d?.F && folha[d.F.k]) abre(d.F.k, d.F.arg, d.vals); }, 100); }); };
hot?.ready ? hot.ready(arranca) : arranca(hot?.data);
}

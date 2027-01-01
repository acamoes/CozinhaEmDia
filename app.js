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
// settings/familia, settings/cozinha, plan/{data}_{refeicao}, tries/{id}, recipes/{id}, shop/{semana}_{item}, notas/{receita}_{pessoa}, prep/{dia de preparar}_{tarefa}
const COLS = ['settings', 'plan', 'tries', 'recipes', 'shop', 'notas', 'prep'];
const S = Object.fromEntries(COLS.map(c => [c, {}]));
const PADRAO = { pessoas: [{ id: 'a1', n: 'Adulto 1', t: 'adulto', dose: 1, al: [] }, { id: 'a2', n: 'Adulto 2', t: 'adulto', dose: 1, al: [] }], bebe: { gap: 1 }, almocos: false, peq: true, dobrar: 2, evitar: '' };
let db = null, modo = 'espera', prontas = new Set(), falhou = false, online = false;   // online = dados no servidor da família (nuvem.js)
// familia.dobrar = quantas vezes por semana as sugestões põem um jantar também no dia seguinte; familia.dobro[receita] = se dá ou não para dois dias, quando a família mudou o que a app diz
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
  if (online) { Nuvem.grava(k, dados || null); return true; }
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
  const local = (t = '') => {
    if (modo !== 'espera') return;
    modo = 'local';
    try { const g = JSON.parse(localStorage.getItem(LS) || '{}'); COLS.forEach(c => Object.assign(S[c], g[c] || {})); solta(); } catch { /* vazio */ }
    aviso(t); desenha();
  };
  if (!window.claude?.use) return ligaNuvem(local);
  const t = setTimeout(() => { if (modo === 'espera') aviso('Está a demorar a ligar aos dados da família…'); }, 10000);
  try { db = await claude.use('db'); } catch { db = null; }
  if (!db) { clearTimeout(t); return local('Não deu para ligar aos dados da família. O que mudares agora fica só neste navegador.'); }
  COLS.forEach(c => db.collection(c).limit(1000).onSnapshot(s => {
    S[c] = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); solta();
    if (!s.metadata.fromCache) prontas.add(c);
    if (modo === 'espera' && prontas.size === COLS.length) { modo = 'db'; clearTimeout(t); if (!falhou) aviso(''); }
    if (modo === 'db') pedeDesenho();
  }, () => { falhou = true; clearTimeout(t); aviso('Perdeu-se a ligação aos dados. Fecha e volta a abrir a página para continuar.'); }));
}
// Fora do claude.ai: com o servidor da família os dados são os mesmos em todos os aparelhos; sem ele ficam no navegador
async function ligaNuvem(local) {
  const t = setTimeout(() => modo === 'espera' && aviso('Está a demorar a ligar aos dados da família…'), 8000);
  const r = await Nuvem.liga({
    muda: (c, id, d) => { if (!S[c]) return; if (d) S[c][id] = d; else delete S[c][id]; },
    desenha: () => { solta(); if (modo === 'db') pedeDesenho(); },
    codigo: () => { modo = 'espera'; pedeCodigo(); },
    recusado: () => toast('Uma alteração não ficou guardada. Repete-a, por favor.'),
    estado: (p, n) => aviso(!p ? '' : `${p === 'rede' ? 'Sem ligação à internet.' : 'Não deu para ligar aos dados da família.'} ${n ? 'O que mudaste está guardado neste aparelho e segue assim que houver ligação.' : 'Podes continuar: o que mudares segue assim que houver ligação.'}`)
  });
  clearTimeout(t); if (r === 'local') return local(); aviso(''); entrou(r);
}
function entrou(r) {
  if (r === 'codigo') return pedeCodigo(); if (r !== 'nuvem') return semRede();
  online = true; modo = 'db'; document.body.classList.remove('entrada'); desenha();
  if (Nuvem.vazia() && !Nuvem.vistoVazia) { Nuvem.vistoVazia = true; abre('primeira'); }
}
function porta(h) { fecha(); document.body.classList.add('entrada'); delete document.body.dataset.v; aviso(''); $('#main').innerHTML = `<section class="porta">${h}</section>`; }
function pedeCodigo() {
  porta(`<h1>Código da família</h1><p>Escreve-o uma vez neste aparelho. A partir daí, o plano é o mesmo para todos.</p>
    <form data-f="codigo"><input type="text" name="username" autocomplete="username" value="familia" hidden><label for="cod">Código</label><div class="cod"><input class="campo" id="cod" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="200" required aria-describedby="cod-n cod-e"><button class="b" type="button" id="cod-v" data-a="verCod" aria-pressed="false">Mostrar</button></div>
    <small id="cod-n">Maiúsculas, acentos e espaços não contam.</small><p id="cod-e" class="mau" role="alert"></p><button class="b p" id="cod-b">Entrar</button></form>`);
  $('#cod').focus({ preventScroll: true });
}
function semRede() {
  porta('<h1>Sem ligação</h1><p>Não deu para chegar aos dados da família. Verifica a internet e tenta outra vez.</p><button class="b p" data-a="outraVez">Tentar outra vez</button>');
  addEventListener('online', () => location.reload(), { once: true });
}
const espera = s => s > 90 ? `${Math.ceil(s / 60)} minutos` : 'um minuto';
// O que ficou guardado só neste navegador, de antes de haver código
const antigos = () => { let g; try { g = JSON.parse(localStorage.getItem(LS) || '{}'); } catch { g = null; } return g ? COLS.flatMap(c => Object.entries(g[c] || {}).filter(([, v]) => v && typeof v === 'object').map(([k, v]) => [c, k, v])) : []; };
const porJuntar = () => antigos().filter(([c, k]) => !S[c][k]);
function aviso(t) { const a = $('#aviso'); a.textContent = t; a.hidden = !t; }
let tt;
function toast(txt, anula) {
  const t = $('#toast'), b = $('button', t); $('span', t).textContent = txt; b.hidden = !anula; t.hidden = false;
  b.onclick = () => { t.hidden = true; anula?.(); }; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 7000);
}

// Contas feitas uma vez por alteração
let _b = null, _E = null, _sug = {}, _rec = null, _fq = null, _pl = null, _tr = {}, _pn = {};   // _E = o plano do bebé enquanto está a ser feito
const solta = () => { _b = null; _sug = {}; _rec = null; _fq = null; _pl = null; _tr = {}; _pn = {}; };

/* ---------- família ---------- */
// Numa receita da família, bb diz se já foi verificada para o bebé: 'sim', 'nao' ou nada. Sem 'sim', a app não tira dela nada para ele.
const receitas = () => _rec ??= [...RECEITAS, ...Object.entries(S.recipes).map(([id, r]) => ({ al: [], ing: [], passos: [], t: 'outro', min: 0, ...r, id, minha: true, bf: r.bb === 'sim' ? r.bf || [] : [], bfx: r.bf || [] }))];
const receita = id => receitas().find(r => r.id === id);
// Receitas que dão na airfryer: as que são feitas nela, as de forno que trazem o modo e as da família que falam dela
const RE_AF = /\bair ?fryer\b|\bfritadeira (?:de|a) ar\b/, temAF = r => !!r.af || (!!r.minha && RE_AF.test(semAc([r.n, ...r.passos].join(' ')).replace(/-/g, ' ')));
// Com o filtro Airfryer, primeiro as que são mesmo feitas nela
const antesAF = (a, b, t) => t === 'af' ? (typeof a.af === 'string') - (typeof b.af === 'string') : 0;
// O texto em que se procura, e o filtro por tipo de prato (af = airfryer)
const txtR = r => semAc(r.n + ' ' + r.ing.map(i => i[0]).join(' ')) + (temAF(r) ? ' airfryer air fryer' : '') + (r.ideia ? ' ' + semAc(r.ideia[0]) : ''), doTipo = (r, t) => !t || (t === 'af' ? temAF(r) : t === 'd2' ? dobra(r) : cat(r) === t || secR(r) === t);
const porVer = () => receitas().filter(r => r.minha && !r.bb);

/* ---------- notas ---------- */
const nota1 = (r, p) => +S.notas[r + '_' + p]?.n || 0;
// Média de quem ainda está na família; má = uma criança deu 1 estrela
const notaDe = id => { const l = fam().pessoas.map(p => [nota1(id, p.id), p.t !== 'adulto']).filter(x => x[0]); return { m: l.length ? l.reduce((s, x) => s + x[0], 0) / l.length : 0, ma: l.some(([n, c]) => c && n === 1) }; };
const baixa = x => { const { m } = notaDe(x.id); return m > 0 && m <= 2; };
// Menos é melhor: as preferidas sobem, as que uma criança detestou descem
const pesoNota = x => { const { m, ma } = notaDe(x.id); return (m >= 4 ? -.45 : 0) + (ma ? .7 : 0); };
const txtM = m => m.toLocaleString('pt-PT', { maximumFractionDigits: 1 });
const media = id => { const { m } = notaDe(id); return m ? `<span class="med" aria-label="Média ${txtM(m)} em 5"><i aria-hidden="true">★</i> ${txtM(m)}</span>` : ''; };
const estrelas = id => { const { m } = notaDe(id); return `<div class="estr" id="estr" data-r="${esc(id)}"><h3>O que acharam?${m ? ` <small>Média ${txtM(m)}</small>` : ''}</h3>${fam().pessoas.map(p => { const n = nota1(id, p.id); return `<div role="group" aria-label="Nota de ${esc(p.n)}"><span>${esc(p.n)}</span><span class="est">${[1, 2, 3, 4, 5].map(i => `<button class="${i <= n ? 'on' : ''}" id="e-${esc(p.id)}-${i}" data-a="nota" data-id="${esc(id)}" data-p="${esc(p.id)}" data-n="${i}" aria-pressed="${i === n}" aria-label="${i} ${i === 1 ? 'estrela' : 'estrelas'}">★</button>`).join('')}</span></div>`; }).join('')}</div>`; };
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
// No telemóvel a semana é uma lista com os nomes dos pratos, e as receitas abrem sempre recolhidas para não a taparem
const tel = matchMedia('(max-width:760px)');
try { V.min = tel.matches || localStorage.getItem(LS + '-receitas') === 'min'; } catch { V.min = tel.matches; }
try { V.loja = localStorage.getItem(LS + '-compras') || ''; } catch { V.loja = ''; }
const refeicoes = d => { const f = fam(), fds = [0, 6].includes(de(d).getDay()); return [...(f.peq || S.plan[d + '_peq'] ? ['peq'] : []), ...(fds || f.almocos || S.plan[d + '_almoco'] || f.abertas?.[seg(d)]?.[d + '_almoco'] ? ['almoco'] : []), 'jantar']; };
const SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'], nomeD = d => SEMANA[(de(d).getDay() + 6) % 7];
const cat = r => !r ? '' : ['leg', 'ovo', 'veg'].includes(r.t) ? 'veg' : CATS[r.t] ? r.t : 'outro';
const icone = c => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[c]}</svg>`, etiq = c => `<span class="etq e-${c}">${c === 'peq' ? 'Peq.-almoço' : CATS[c]}</span>`;
const FRITA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10a3 3 0 0 1 3 3v11a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V6a3 3 0 0 1 3-3zM4 10.500h16M10 14h4v3h-4zM9 7h6"/></svg>';
const TACHO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM3 10h18M9 6.500c-1-1.300 1-2.200 0-3.500M14 6.500c-1-1.300 1-2.200 0-3.500"/></svg>';
const NR = { peq: 'Pequeno-almoço', almoco: 'Almoço', sopa: 'Sopa', jantar: 'Jantar' };
const diasSem = s => [...Array(7)].map((_, i) => mais(s, i));
// O plano guardado, sem os dias por vir cuja receita saiu da app: esses espaços recebem uma sugestão
const saiu = k => k.slice(0, 10) >= hoje() && !!TIRADAS[S.plan[k]?.r || fam().abertas?.[seg(k.slice(0, 10))]?.[k]];
// Os espaços guardados com uma receita que saiu, nos dias dados
const saidas = dias => dias.flatMap(d => ['peq', 'almoco', 'sopa', 'jantar'].map(m => d + '_' + m)).filter(k => S.plan[k] && saiu(k));
const PL = () => _pl ??= Object.fromEntries(Object.entries(S.plan).filter(([k]) => !saiu(k)));
const planoSem = s => diasSem(s).flatMap(d => refeicoes(d).map(m => ({ d, m, p: PL()[d + '_' + m] })));
const nomeP = p => !p ? '' : p.r === '@sobras' ? 'Sobras' : p.r === '@fora' ? 'Fora de casa' : p.r === '@livre' ? p.txt : receita(p.r)?.n || TIRADAS[p.r] || 'Receita apagada';
function rnd(n) { let x = n >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// Um número entre 0 e 1, sempre o mesmo para o mesmo texto: trocar um prato não baralha as sugestões dos outros dias
const sorte = x => { let h = 2166136261; for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619); return rnd(h)(); };
// Equilíbrio: peixe e leguminosas várias vezes, carne vermelha no máximo duas
const semDe = s => V.sem[s] || 1;
const doZero = s => (fam().zero || []).includes(s);
const semPlano = s => !planoSem(s).some(x => x.p) && !diasSem(s).some(d => PL()[d + '_sopa']);
// Todos os jantares têm sopa (plan/{data}_sopa), menos fora de casa ou quando o próprio prato já é uma sopa
const eSopa = r => !!r && (r.t === 'sopa' || /^(sopa|creme|canja|caldo)\b/.test(semAc(r.n)));
const pedeSopa = p => !!p && p.r !== '@fora' && !eSopa(receita(p.r));
// Sugestões por guardar: as que ficaram de uma semana já mexida ou, numa semana ainda vazia, as calculadas agora. Numa semana guardada só faltam as sopas que não houver.
const sugestao = s => {
  if (!_sug[s] && !_b && !_E) bebe();   // as sugestões contam com o que o bebé já terá provado nessa semana
  return _sug[s] ??= (() => {
    if (mais(s, 6) < hoje()) return {};
    const fx = presas(s); return { ...fx, ...sugere(s, semDe(s), fx, !fam().abertas?.[s] && semPlano(s) && !doZero(s)) };
  })();
};
// As sugestões de uma semana já mexida, que não mudam sozinhas
function presas(s) {
  const fx = Object.fromEntries(Object.entries(fam().abertas?.[s] || {}).filter(([k, r]) => !PL()[k] && !TIRADAS[r]).map(([k, r]) => { const [d, m] = k.split('_'); return [k, { d, m, r }]; }));
  Object.keys(fx).forEach(k => { const j = k.replace('_sopa', '_jantar'); if (j !== k && !pedeSopa(PL()[j] || fx[j])) delete fx[k]; });
  return fx;
}
// O bebé guia: numa semana guardada antes de as sugestões contarem com ele, que jantares trocar para ele comer quase o mesmo. Só se propõe; quem decide é a família.
// O que se guarda a partir daí leva b: 1 (já se decidiu a contar com o bebé) e não volta a ser posto em causa.
function trocasB(s) {
  if (_tr[s]) return _tr[s];
  const nada = { l: [], resto: {} }; if (mais(s, 6) < hoje() || semData() || !diasSem(s).some(d => d >= hoje() && PL()[d + '_jantar'] && !PL()[d + '_jantar'].b)) return _tr[s] = nada;
  bebe(); const fx = presas(s), o = sugere(s, semDe(s), fx, false, null, true), l = Object.entries(o).filter(([k]) => PL()[k]);
  return _tr[s] = l.length ? { l: l.map(([k, p]) => ({ ...p, k, era: PL()[k] })), resto: { ...fx, ...Object.fromEntries(Object.entries(o).filter(([k]) => !PL()[k])) } } : nada;
}
// Faz uma conta como se estes pratos já estivessem guardados, sem guardar nada
function comoSe(o, abertas, f) {
  const plan = S.plan, fm = S.settings.familia, v = V.sem; S.plan = { ...plan, ...o }; S.settings.familia = { ...fm, abertas: { ...(fm?.abertas || {}), ...abertas } }; solta();
  try { return f(); } finally { S.plan = plan; S.settings.familia = fm; V.sem = v; solta(); }
}
const temSug = s => Object.keys(sugestao(s)).length > 0, soSopas = s => Object.keys(sugestao(s)).every(k => k.endsWith('_sopa'));
// O que está num espaço do calendário: o prato guardado ou, se não houver, o sugerido
const plano1 = (d, m) => { const p = PL()[d + '_' + m] || sugestao(seg(d))[d + '_' + m] || null; return m === 'sopa' && p && plano1(d, 'jantar')?.r === '@fora' ? null : p; };
// A receita prevista, guardada ou sugerida
const prato = (d, m) => receita(plano1(d, m)?.r) || null;
// Dá para fazer a dobrar e comer também no dia seguinte
const deOrigem = r => !!DOBRO[r.id] || (!!r.minha && r.t !== 'peixe' && RE_DOBRO.test(semAc(r.n))), dobra = r => !!r && r.t !== 'peq' && !eSopa(r) && (fam().dobro?.[r.id] ?? deOrigem(r));
const comoD = r => DOBRO[r.id]?.t || 'Aquece em lume brando com um pouco de água.', guardaD = r => DOBRO[r.id]?.g || '';
// Cozinha-se uma vez, come-se em mais do que um dia: a mesma sopa em jantares seguidos (até três) e um prato que dá para dois dias, posto também no dia seguinte.
// d, m = a refeição para que se cozinha; us = todas as refeições a que essa panela chega. Duas semanas diferentes só se juntam com os pratos guardados: uma sugestão pode não se cumprir.
function panela(d, m) {
  return _pn[d + '_' + m] ??= (() => {
    const r = prato(d, m), sopa = m === 'sopa', n = sopa ? 3 : 2; if (!r || m === 'peq' || (!sopa && !dobra(r))) return { d, m, us: [{ d, m }] };
    const em = x => (sopa ? ['sopa'] : ['almoco', 'jantar']).filter(y => prato(x, y)?.id === r.id).map(y => ({ d: x, m: y })), certo = x => em(x).some(u => PL()[u.d + '_' + u.m]);
    const junto = x => { const y = mais(x, 1); return em(x).length > 0 && em(y).length > 0 && (seg(x) === seg(y) || (certo(x) && certo(y))); };
    let a = d; while (dif(a, d) < 30 && junto(mais(a, -1))) a = mais(a, -1);
    a = mais(a, Math.floor(dif(a, d) / n) * n); const us = em(a); for (let i = 1; i < n && junto(mais(a, i - 1)); i++) us.push(...em(mais(a, i)));
    return { ...us[0], us };
  })();
}
const diaP = ({ d, m }) => `${nomeD(d).toLowerCase()}${m ? ` ao ${m === 'almoco' ? 'almoço' : 'jantar'}` : ''}`, quandoP = x => ([0, 6].includes(de(x.d).getDay()) ? 'no ' : 'na ') + diaP(x);
// Já está feito: esta refeição vem da panela de outra
const jaFeito = (d, m) => { const t = panela(d, m); return t.d !== d || t.m !== m ? t : null; };
// A semana como vai ser: o que está guardado e, no resto, a sugestão
const planeado = s => [...planoSem(s).map(x => ({ ...x, p: x.p || sugestao(s)[x.d + '_' + x.m] })), ...diasSem(s).map(d => ({ d, m: 'sopa', p: plano1(d, 'sopa') }))];
// Quanto é que um prato fica diferente para o bebé (0 = come-o igual): o que ainda não provou, o que nunca pode comer e o que não se separa
const foraP = x => (x.fora || []).filter(f => f !== 'salada').length;
const ESTRELA = /porco|bacalhau|dourada|atum|soja texturizada|^ovo/;
function custoB(x, ok, pode) {
  if (!x.bf.length || falta1(x, ok).length) return 6;
  const sei = x.bf.reduce((n, a) => n + (ok(a) ? 1 : a === 'ovo' && ok('gema') ? .5 : 0), 0), nv = x.bf.filter(a => !ok(a) && pode(a)), n = x.bf.length;
  // No princípio pesa mais; quando ele já come de quase tudo, a família volta a ter mais por onde variar
  const w = ok.leve ??= ALIMENTOS.filter(a => ok(a.id)).length > 15 ? .5 : 1;
  return (1 - (sei + (nv.length ? 1 : 0)) / n) * (2 + 2 * w) + (Math.min(3, foraP(x)) * .3 + ((x.fora || []).some(f => ESTRELA.test(semAc(f))) ? .9 : 0)) * w + (sei ? 0 : 1.5) - (nv.length ? Math.max(...nv.map(a => frequencia(a))) * .4 : 0);
}
// O mesmo, em palavras: como é que ele come este prato nesse dia
function comoCome(x, ok, pode) {
  const nv = x.bf.filter(a => !ok(a) && pode(a)).sort((a, b) => frequencia(b) - frequencia(a))[0], tem = x.bf.filter(a => ok(a) || a === nv || (a === 'ovo' && ok('gema'))), sem = [...x.bf.filter(a => !tem.includes(a)).map(nPr), ...(x.bf.includes('ovo') && !ok('ovo') && ok('gema') ? ['clara de ovo'] : []), ...(x.fora || [])].filter(a => a !== 'salada');
  return !x.bf.length ? '' : falta1(x, ok).length || !tem.length ? 'versão adaptada' : sem.length ? 'sem ' + poucos(sem) : 'come igual';
}
// Ingredientes a usar pouco: as receitas ficam na lista, mas as sugestões só trazem uma de duas em duas semanas, no máximo
const POUCO = /\bervilhas?\b/, usaPouco = x => !!x && (POUCO.test(semAc(x.n)) || x.ing.some(i => POUCO.test(semAc(i[0]))));
// Preenche os espaços vazios de uma semana. fx = sugestões que já não mudam; cheia = false põe só as sopas que faltam e o que ficou por preencher porque a receita saiu da app.
// Vai dia a dia, com o que o bebé já provou nesse dia, para a refeição da família lhe servir o mais inteira possível.
// casa = função que diz quanto falta em casa para uma receita (null = não dá para fazer): só entram pratos que se façam com o que há.
// rever = olha também para os jantares guardados e, no lugar dos que servem pouco ao bebé, põe outros (trocasB)
function sugere(s, sem, fx = {}, cheia = true, casa = null, rever = false) {
  const r = (d, m, x) => sorte(s + sem + d + m + x.id), out = {}, ha = (d, m) => out[d + '_' + m] || PL()[d + '_' + m] || fx[d + '_' + m] || null, la = (d, m) => seg(d) === s ? ha(d, m) : plano1(d, m);
  const por = (d, m) => cheia || saiu(d + '_' + m), todos = planoSem(s).map(x => ({ ...x, p: ha(x.d, x.m) })).filter(x => x.p || x.d >= hoje()), slots = todos.filter(x => x.m !== 'peq'), usados = new Set(slots.filter(x => x.p).map(x => x.p.r));
  const antes = new Set(planeado(mais(s, -7)).filter(x => x.p).map(x => x.p.r)), E = estadoB(s);
  const poucoA = [...antes].some(i => usaPouco(receita(i))), pouco = x => !usaPouco(x) ? 0 : poucoA || diasSem(s).some(d => ['almoco', 'jantar', 'sopa'].some(m => usaPouco(receita(ha(d, m)?.r)))) ? 5 : casa ? 0 : .8;
  const base = ['leg', 'peixe', 'aves', 'ovo', 'peixe', 'carne', 'aves', 'peixe', 'leg', 'ovo', 'leg', 'peixe', 'carne', 'aves'];
  const conta = {}; slots.filter(x => x.p).forEach(x => { const t = receita(x.p.r)?.t; if (t) conta[t] = (conta[t] || 0) + 1; });
  const falta = base.filter(t => !(conta[t] > 0 && conta[t]--)).slice(0, slots.filter(x => !x.p).length);
  const semBaixas = l => { const x = l.filter(y => !baixa(y)); return x.length ? x : l; }, servem = receitas().filter(x => !conflitos(x).length && (!casa || casa(x) != null)), emC = x => casa ? casa(x) : 0, boas = semBaixas(servem.filter(x => x.t !== 'peq' && !eSopa(x))), sopas = semBaixas(servem.filter(x => x.t === 'sopa' || (x.minha && x.t !== 'peq' && eSopa(x)))), panelas = {};
  // Pequenos-almoços: variar a forma, panquecas ao fim de semana e papas no máximo duas vezes
  const peqs = todos.filter(x => x.m === 'peq'), pa = semBaixas(servem.filter(x => x.t === 'peq')), ja = {}; let fa = '';
  const conta1 = x => { ja[x.id] = (ja[x.id] || 0) + 1; ja['f-' + x.forma] = (ja['f-' + x.forma] || 0) + 1; };
  peqs.forEach(({ p }) => { const x = p && receita(p.r); if (x) conta1(x); });
  peqs.forEach(({ d, m, p }, i) => {
    if (p) { fa = receita(p.r)?.forma || ''; return; } if (!pa.length || !por(d, m)) return;
    const fds = [0, 6].includes(de(d).getDay()), bb = peqB(d), ok = a => !!E.sim[a];
    const pc = casa ? pa.filter(x => !(ja[x.id] > 1)) : pa; if (!pc.length) return;   // com o que há em casa, cada um duas vezes no máximo
    const e = pc.map(x => [r(d, m, x) + pesoNota(x) + emC(x) + (ja[x.id] || 0) * 3 + (antes.has(x.id) ? .6 : 0) + (x.forma === fa || (peqs[i + 1]?.p && receita(peqs[i + 1].p.r)?.forma === x.forma) ? 1 : 0) + (x.forma === 'papa' && ja['f-papa'] >= 2 ? 4 : 0) + (!fds && x.min > 15 ? 2.5 : 0) - (fds && x.forma === 'panqueca' ? 1.2 : 0) + (bb ? custoB(x, ok, () => false) * .45 : 0), x]).sort((a, b) => a[0] - b[0])[0][1];
    conta1(e); fa = e.forma; out[d + '_' + m] = { d, m, r: e.id };
  });
  const tp = i => receita(slots[i]?.p?.r)?.t;
  // Fazer a dobrar: nos dias dd procura-se um prato que dê também para o jantar seguinte, e nesse não se cozinha. Só de segunda a sexta e só entre jantares ainda vazios: o que já foi escolhido não se mexe.
  const D2 = new Set(boas.filter(dobra).map(x => x.id)), jS = d => slots.find(x => x.d === d && x.m === 'jantar'), livre = d => d >= hoje() && jS(d) && !jS(d).p, ja2 = diasSem(s).filter(d => { const a = ha(d, 'jantar')?.r; return D2.has(a) && ha(mais(d, 1), 'jantar')?.r === a; }).length;
  const podeD = cheia && !casa && !rever ? diasSem(s).slice(0, 4).filter(d => livre(d) && livre(mais(d, 1))) : [], dd = new Set(), poeD = d => podeD.includes(d) && ![-1, 1].some(i => dd.has(mais(d, i))) && dd.add(d), feitos = new Set(), cozer = new Set();
  // Com dois pares, o primeiro é quinta e sexta: assim o dia que sobra fica a meio da semana, e o peixe não se junta todo no fim
  const maxD = Math.max(0, (+fam().dobrar || 0) - ja2); podeD.map((d, i) => [sorte(s + sem + d + 'dobrar') - (maxD > 1 && dif(s, d) === 3 ? 1 : 0), d]).sort((a, b) => a[0] - b[0]).forEach(([, d]) => dd.size < maxD && poeD(d));
  const antes2 = new Set(dd.size ? planeado(mais(s, -14)).filter(x => x.p).map(x => x.p.r) : []);   // poucos pratos dão para dois dias: o mesmo não volta logo
  // Um tipo de prato que, mais à frente na semana, já só caberia ao lado de outro igual convém pô-lo já. cabem = quantos pratos do tipo u ainda entram depois do espaço i, sem ficarem seguidos nem em dois jantares seguidos; os dias a dobrar levam os dois o mesmo prato
  const T2 = new Set(boas.filter(x => D2.has(x.id)).map(x => x.t)), cabem = (u, i, t) => { let n = 0, a = t === u, aj = a && slots[i].m === 'jantar'; for (let k = i + 1; k < slots.length; k++) { const y = slots[k], j = y.m === 'jantar'; if (y.p) { a = tp(k) === u; if (j) aj = a; continue; } if (j && dd.has(mais(y.d, -1)) && !feitos.has(y.d)) continue; if (a || (j && aj) || tp(k + 1) === u || (j && dd.has(y.d) && !T2.has(u))) { a = false; if (j) aj = false; continue; } n++; a = true; if (j) aj = true; } return n; };
  const aperta = (t, i) => { const l = falta.slice(), j = l.indexOf(t); if (j >= 0) l.splice(j, 1); const pend = [...dd].some(d => d > slots[i].d); return [...new Set(l)].some(u => (pend && u !== 'peixe' ? 1 : l.filter(x => x === u).length) > cabem(u, i, t)); };
  const serve2 = (x, bb, ok, pode) => D2.has(x.id) && (!bb || custoB(x, ok, pode) <= 1.2);   // são dois dias: só um prato que o bebé também coma quase todo
  let ant = '';
  const LEG = a => ['leg', 'lgm'].includes(A[a].g) && !['cebola', 'alho-frances'].includes(a), veR = (x, v) => x.bf.reduce((n, a) => n + (LEG(a) && v[a] || 0), 0);
  diasSem(s).forEach(d => {
    // Legumes e leguminosas dos últimos três jantares: a família não há de comer brócolos todos os dias só porque o bebé já os conhece
    const v3 = {}; [1, .6, .3].forEach((w, i) => new Set(['jantar', 'sopa'].flatMap(m => receita(la(mais(d, -i - 1), m)?.r)?.bf || [])).forEach(a => { v3[a] = (v3[a] || 0) + w; }));
    const hj = devido(E, d), ok = a => !!E.sim[a] || (!!hj.fixo?.includes(a) && !A[a].al), pode = a => !hj.fixo && hj.pode.some(x => x.id === a && !x.al);
    slots.filter(x => x.d === d).forEach(({ m }) => {
      const p = ha(d, m), bb = comeB(d, m), velho = rever && bb && d >= hoje() && PL()[d + '_' + m] && !p.b && receita(p.r), cV = velho ? custoB(velho, ok, pode) : 0, trocar = cV > 2.8;
      if (p && !trocar) { ant = receita(p.r)?.t || ''; return; } if (!p && !por(d, m)) return; if (trocar) falta.push(velho.t);
      const fds = [0, 6].includes(de(d).getDay()), serve = x => !usados.has(x.id) && (fds || x.min <= 45), tipos = [...new Set(falta)], nS = slots.findIndex(x => x.d === d && x.m === m), seg1 = tp(nS + 1);
      // Se o bebé come desta refeição, o tipo de prato pode trocar de dia dentro da semana para lhe servir melhor
      let ts = tipos.filter(t => t !== ant && boas.some(x => x.t === t && serve(x)));
      // Se não come, fica aqui o tipo de prato que menos lhe serve, e os outros sobram para as refeições dele
      if (!bb) { const c = t => d < inicioB() ? 0 : Math.round(Math.min(...boas.filter(x => x.t === t && serve(x)).map(x => custoB(x, ok, pode)))); ts = ts.map(t => [c(t), t]).sort((a, b) => b[0] - a[0]).slice(0, 1).map(x => x[1]); } if (!ts.length) ts = tipos.slice(0, 1);
      // Ao almoço vai antes o tipo de prato que já não cabe só nos jantares sem ficar em dias seguidos
      const jA = receita(la(mais(d, -1), 'jantar')?.r)?.t, nJ = slots.filter(x => x.m === 'jantar' && x.d >= d && !x.p).length, cheio = m === 'almoco' && !bb && tipos.find(t => t !== ant && falta.filter(y => y === t).length > (jA === t ? Math.floor(nJ / 2) : Math.ceil(nJ / 2)) && boas.some(x => x.t === t && serve(x))); if (cheio) ts = [cheio];
      let c = casa ? [] : boas.filter(x => ts.includes(x.t) && serve(x)); if (!c.length) c = boas.filter(serve); if (!c.length && !casa) c = boas; if (!c.length) return;
      c = c.map(x => [r(d, m, x) + pesoNota(x) + pouco(x) + (aperta(x.t, nS) ? dd.size > 1 ? .8 : 1.5 : 0) + (casa ? emC(x) + (falta.includes(x.t) ? 0 : 1.2) + (x.t === ant ? .7 : 0) : 0) + (antes.has(x.id) ? bb ? 1.8 : 1 : 0) + (x.t === seg1 ? .8 : 0) - (m === 'jantar' && dd.has(d) && serve2(x, bb, ok, pode) ? antes2.has(x.id) ? .7 : 1.5 : 0) - (fds && x.min > 45 ? .4 : 0) + (m === 'jantar' ? veR(x, v3) * .3 : 0) + (bb ? custoB(x, ok, pode) + Math.max(0, ts.indexOf(x.t)) * .06 + (m === 'almoco' ? ['fe', 'vc', 'en'].filter(g => !doPrato(x, ok).some(a => TEM[g].includes(a))).length * .5 : 0) : 0), x]).sort((a, b) => a[0] - b[0]);
      const e = c[0][1], i = falta.indexOf(e.t); if (trocar && custoB(e, ok, pode) > cV - 1) { falta.pop(); ant = velho.t; return; }
       if (i >= 0 || !casa) falta.splice(Math.max(0, i), 1); usados.add(e.id); ant = e.t; out[d + '_' + m] = { d, m, r: e.id };
      if (m !== 'jantar' || !dd.has(d)) return; const am = mais(d, 1);
      if (!serve2(e, bb, ok, pode)) { dd.delete(d); poeD(am); return; }   // não calhou: tenta-se no dia a seguir
      jS(am).p = out[am + '_jantar'] = { d: am, m, r: e.id }; cozer.add(d); feitos.add(am);
      // O segundo dia gasta um prato do mesmo tipo ou, se não houver, o último da lista que não seja peixe
      const t = falta.indexOf(e.t); falta.splice(t >= 0 ? t : Math.max(0, falta.findLastIndex(y => y !== 'peixe')), 1);
    });
    // Sopa: cada panela dá para dois jantares seguidos. Para o bebé conta ter ferro, vitamina C e energia, e ele já conhecer o que leva.
    const j = ha(d, 'jantar');
    if (d >= hoje() && pedeSopa(j) && !ha(d, 'sopa') && sopas.length) {
      const ont = la(mais(d, -1), 'sopa')?.r, ante = la(mais(d, -2), 'sopa')?.r, rj = receita(j.r), bb = comeB(d, 'jantar'), pr = rj ? doPrato(rj, ok) : [], nvP = !!rj?.bf.some(pode);
      const e = sopas.map(x => {
        let n = r(d, 'sopa', x) * .7 + pesoNota(x) + emC(x) + (x.id === ont ? (ont === ante ? 5 : feitos.has(d) ? -7 : cozer.has(d) ? 3 : -2.5) : pouco(x) + (panelas[x.id] || 0) * 1.3 + (antes.has(x.id) ? .35 : 0) + veR(x, v3) * .25) + (rj ? x.bf.filter(a => A[a].g === 'leg' && a !== 'cebola' && rj.bf.includes(a)).length * .6 + x.bf.filter(a => ['lgm', 'prot'].includes(A[a].g) && rj.bf.includes(a)).length * .9 : 0);
        if (bb) {
          const nao = x.bf.filter(a => !ok(a) && !x.sep?.includes(a)), nv = nao.filter(pode), l = [...pr, ...doPrato(x, ok), ...nv.slice(0, 1)], tem = g => l.some(a => g.includes(a));
          n += foraP(x) * .3 + (x.bf.length ? 0 : 2) + (nv.length ? (nvP ? 2 : -.3) + (nv.length - 1) * 1.5 : 0) + (nao.length - nv.length) * 2.6 + (tem(TEM.fe) ? 0 : 3.2) + (tem(VC) ? 0 : 1.6) + (tem(TEM.en) ? 0 : 3.2);
        }
        return [n, x];
      }).sort((a, b) => a[0] - b[0])[0][1];
      if (e.id !== ont) panelas[e.id] = (panelas[e.id] || 0) + 1; out[d + '_sopa'] = { d, m: 'sopa', r: e.id };
    }
    novoDia(E, d, mesaB(d, E.sim, la), new Set(receita(la(d, 'peq')?.r)?.bf || []));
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
const seisM = () => fam().bebe.nasc ? fazM(fam().bebe.nasc, 6) : null;
function fazM(nasc, n) { const x = de(nasc), y = new Date(x.getFullYear(), x.getMonth() + n, 1), u = new Date(y.getFullYear(), y.getMonth() + 1, 0).getDate(); y.setDate(Math.min(x.getDate(), u)); return iso(y); }
// Sem data de nascimento, sem primeiro dia e sem registos não há plano do bebé: o início fica num dia que nunca chega
const semData = () => { const b = fam().bebe; return !b.inicio && !b.nasc && !Object.keys(S.tries).length; };
const inicioB = () => { const b = fam().bebe, x = seisM(); return semData() ? '9999-01-01' : b.inicio || (x && x > hoje() ? x : mais(hoje(), 1)); };
const faseEm = d => { const m = mesesEm(d) ?? 6; return FASES.find(f => m < f.ate); };
const provas = () => Object.entries(S.tries).map(([id, t]) => ({ id, ...t })).filter(t => A[t.a]).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : (b.ts || 0) - (a.ts || 0));
const RES = { gostou: 'Gostou', assim: 'Assim-assim', recusou: 'Recusou', reacao: 'Teve reação' };
// O bebé come o mesmo que a família, no mesmo dia: um pratinho é o jantar; dois são o almoço e o jantar.
// Quando não há almoço planeado, o almoço dele é o jantar da véspera, guardado antes do sal.
const modoB = d => dois(d) ? 'dois' : fam().bebe.um === 'almoco' ? 'almoco' : 'jantar';
const comeB = (d, m) => { const i = bebe().inicio, a = mais(d, 1); return m === 'almoco' ? d >= i && modoB(d) !== 'jantar' : (d >= i && modoB(d) !== 'almoco') || (a >= i && modoB(a) !== 'jantar' && !refeicoes(a).includes('almoco')); };
function refsB(d, pl = plano1) {
  const x = (k, dia, m) => ({ k, d: dia, m, r: receita(pl(dia, m)?.r) || null, s: m === 'jantar' && receita(pl(dia, 'sopa')?.r) || null }), q = modoB(d), a = q !== 'jantar' && x('almoco', d, 'almoco');
  return [a && (a.r ? a : x('almoco', mais(d, -1), 'jantar')), q !== 'almoco' && x('jantar', d, 'jantar')].filter(Boolean);
}
// Os alimentos dessas refeições, tirando os pratos com um alergénio misturado que ele ainda não provou
// A cebola só conta se ele comer mais alguma coisa desse prato. Os da sopa vão também em .sopa: numa sopa triturada não se separa nada, por isso convém estreá-los primeiro
const mesaB = (d, sim, pl) => { const ok = a => sim[a] < d, l = refsB(d, pl), sopa = new Set(l.flatMap(x => bfDe(x.s, ok))); const so = ['cebola', 'alho-frances'], prt = r => { const b = bfDe(r, ok); return b.some(a => !so.includes(a) && (ok(a) || (a === 'ovo' && ok('gema')))) ? b : b.filter(a => !so.includes(a)); }; return Object.assign(new Set([...sopa, ...l.flatMap(x => prt(x.r))]), { sopa }); };
// Alergénios a dar o quanto antes, pela ordem pedida pela família; o ovo inteiro entra 14 dias depois da gema
const INICIAIS = ['lentilhas', 'brocolos', 'batata'];
const CEDO = ['trigo', 'gema', 'pescada', 'camarao', 'iogurte', 'amendoim', 'amendoa', 'tofu', 'ovo'];
// Fontes fortes de vitamina C, sem contar com a batata; e alimentos ricos em ferro ou vitamina C
const VC = TEM.vc.filter(a => !['batata', 'batata-doce'].includes(a)), rico = a => TEM.fe.includes(a) || TEM.vc.includes(a);
// Estado do bebé: o que já comeu, o que reagiu e o calendário dos próximos alimentos
function bebe() {
  if (_b || _E) return _b || _E;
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
  const q = [...frente.map(i => A[i]), ...ALIMENTOS.filter(a => !frente.includes(a.id) && !tras.includes(a.id)), ...tras.map(i => A[i])].filter(a => !semData() && !intro[a.id] && !proibido(a));
  let uNovo = null, uAl = null; const maior = l => l.filter(Boolean).sort().pop() || null;
  uNovo = maior(Object.values(intro)); uAl = maior(ps.filter(t => A[t.a].al && (intro[t.a] === t.d || !intro[t.a])).map(t => t.d));
  let ini = INICIAIS.map(i => q.find(a => a.id === i)).filter(a => a && !tras.includes(a.id)); if (!Object.keys(intro).every(k => INICIAIS.includes(k))) ini = [];
  const B = _E = { ps, intro, reac, alr, ult, cal: {}, sim: { ...intro }, inicio, cur0: cur, ini, q, q0: q, uNovo, uAl, u0: uNovo, a0: uAl, frente, tras, travaAl, proibido };
  try { for (let i = 0; B.q.length && i < 260; i++) { const d = mais(cur, i); if (!i || d === seg(d)) sugestao(seg(d)); novoDia(B, d, mesaB(d, B.sim), new Set(prato(d, 'peq')?.bf || [])); } } finally { _E = null; }
  B.prox = Object.entries(B.cal)[0]; return _b = B;
}
// O que o bebé já provou antes do dia d0, para sugerir a semana que começa nesse dia
function estadoB(d0) {
  const B = bebe(), sim = Object.fromEntries(Object.entries(B.sim).filter(([a, d]) => B.intro[a] || d < d0)), nv = Object.entries(sim).filter(([a]) => !B.intro[a]), maior = l => l.filter(Boolean).sort().pop() || null;
  return { sim, cal: {}, q: B.q0.filter(a => !sim[a.id]), uNovo: maior([B.u0, ...nv.map(x => x[1])]), uAl: maior([B.a0, ...nv.filter(([a]) => A[a].al).map(x => x[1])]) };
}
// O que se pode estrear no dia d: fixo = decidido sem olhar para a ementa (a primeira refeição, o que se pediu para dar a seguir, um alergénio); pode = o resto
// - a primeira refeição estreia lentilhas, brócolos e batata juntos (com azeite), para ter logo os quatro grupos;
// - depois, um alergénio a cada 3 dias, e nos outros dias alimentos novos sem alergénio (nunca dois no mesmo dia).
function devido(E, d) {
  const B = bebe(), nada = { fixo: null, pode: [] }; if (d < B.cur0 || !E.q.length) return nada;
  if (d === B.cur0 && B.ini.length) return { fixo: B.ini.map(a => a.id), pode: [] };
  if (E.uNovo && dif(E.uNovo, d) < 1) return nada;
  const m = mesesEm(d) ?? 6, livreAl = !E.uAl || dif(E.uAl, d) >= 3, livre = !E.uNovo || dif(E.uNovo, d) >= fam().bebe.gap;
  const l = E.q.filter(a => (a.min || 0) <= m && (!a.apos || B.frente.includes(a.id) || dif(B.inicio, d) >= a.apos) && (!a.req || (E.sim[a.req[0]] && dif(E.sim[a.req[0]], d) >= a.req[1])) && (!a.al || livreAl)); if (!l.length) return nada;
  if (B.frente.includes(l[0].id)) return livre ? { fixo: [l[0].id], pode: [] } : nada;
  const al = CEDO.find(i => l.some(x => x.id === i) && !B.tras.includes(i)); if (al) return { fixo: [al], pode: [] };
  const x = l.filter(a => !B.tras.includes(a.id)); return livre ? { fixo: null, pode: x.length ? x : l } : nada;
}
// Alimentos que entram em mais pratos e sopas da família: quanto mais cedo os provar, mais cedo come igual
const frequencia = a => { if (!_fq) { _fq = {}; receitas().filter(r => r.t !== 'peq').forEach(r => r.bf.forEach(i => _fq[i] = (_fq[i] || 0) + 1)); _fq.max = Math.max(1, ...Object.values(_fq)); } return (_fq[a] || 0) / _fq.max; };
// Estreia o alimento do dia d. Fora dos fixos, só entra o que a família come nessa refeição ou, se não houver nada por provar, uma fruta
function novoDia(E, d, mesa, peq) {
  const h = devido(E, d); let l = h.fixo;
  if (!l) {
    let c = h.pode.filter(x => mesa.has(x.id)); if (!c.length) c = h.pode.filter(x => x.g === 'fru' || x.g === 'out' || peq.has(x.id)); if (!c.length) return;
    const carne = Object.keys(E.sim).some(i => A[i].g === 'prot' && !A[i].al), v = x => (mesa.sopa?.has(x.id) ? 4 : 0) + (rico(x.id) ? 2 : 0) + (x.g === 'prot' && !carne ? 3 : 0) + frequencia(x.id) * 2 + (peq.has(x.id) ? .5 : 0) - h.pode.indexOf(x) * .05;
    l = [c.map(x => [v(x), x]).sort((a, b) => b[0] - a[0])[0][1].id];
  }
  l.forEach(a => { E.sim[a] = d; if (A[a].al) E.uAl = d; }); E.q = E.q.filter(x => !l.includes(x.id)); E.uNovo = d; E.cal[d] = l;
}
// O que o bebé tira de um prato da família. Enquanto só provou a gema, o ovo passa a gema.
// Numa receita da família, um alergénio misturado no prato toca em tudo: o bebé só come dela depois de o ter provado
const falta1 = (r, ok) => (r?.mix || []).filter(x => { const l = ALIMENTOS.filter(y => y.al === x); return l.length && (bebe().alr.has(x) || !(x === 'ovo' ? ok('ovo') : l.some(y => ok(y.id)))); });
const bfDe = (r, ok) => falta1(r, ok).length ? [] : r?.bf || [];
const doPrato = (r, ok) => { const l = [...new Set(bfDe(r, ok).map(a => a === 'ovo' && !ok('ovo') ? 'gema' : a))].filter(ok); return l.every(a => ['cebola', 'alho-frances'].includes(a)) ? [] : l; };
const OVO = ['ovo', 'gema'], temOvo = l => l.some(a => OVO.includes(a));
// O papel de cada coisa num prato. O que o bebé não come troca-se por outra do mesmo papel, para o prato dele ser sempre uma versão do da família
const papel = a => ['cebola', 'alho-frances', 'aveia'].includes(a) ? '' : { prot: 'prot', lgm: 'prot', cer: 'en', leg: 'leg' }[A[a].g] || '', papelF = f => ESTRELA.test(semAc(f)) ? 'prot' : /batata palha|tortilha/.test(semAc(f)) ? 'en' : '';
const TROCA = { prot: ['feijao', 'lentilhas', 'grao', 'ervilhas', 'frango', 'peru', 'borrego', 'gema'], en: ['batata', 'batata-doce', 'arroz', 'trigo'], leg: ['brocolos', 'cenoura', 'abobora', 'couve-flor', 'curgete', 'couve', 'feijao-verde'] };
// Uma refeição do bebé: a sopa e o prato da família, com o que ele já pode comer. O que lhe falta vem primeiro da panela da sopa ou do jantar da véspera, que já estão feitos;
// só se coze alguma coisa à parte se faltar ferro, vitamina C ou energia, ou se não sobrar nada do prato.
function monta(x, ok, n, extra = [], semOvo = false) {
  const tira = r => r ? doPrato(r, ok).filter(a => !(semOvo && OVO.includes(a))) : [], sem = (r, c) => (r?.bf || []).filter(a => !c.includes(a) && !(a === 'ovo' && c.includes('gema')));
  const sopa = tira(x.s), main = tira(x.r), mix = falta1(x.r, ok), dele = [...new Set([...sopa, ...main])], l = [...dele], poe = a => a && !l.includes(a) && l.push(a), falta = g => !l.some(a => TEM[g].includes(a)), trocas = [], veio = {};
  const on = mais(x.d, -1), rOn = x.m === 'jantar' && on >= bebe().inicio ? prato(on, 'jantar') : null, ontem = doPrato(rOn, ok), sopaOn = x.s && on >= bebe().inicio && prato(on, 'sopa')?.id === x.s.id;
  const fonte = a => sopa.includes(a) ? (sopaOn ? 'sopaOn' : 'sopa') : ontem.includes(a) ? 'ontem' : '', escolhe = c => { c = c.filter(a => ok(a) && !l.includes(a)); const o = c.filter(a => ontem.includes(a)); return o[0] || c[n % c.length]; };
  const por = (a, de) => { trocas.push({ a, de }); veio[a] = fonte(a); poe(a); }, deG = g => [...sem(x.r, main).filter(a => papel(a) === g), ...(x.r?.fora || []).filter(f => papelF(f) === g)], jaT = new Set();
  extra.forEach(poe);
  if (x.r) ['prot', 'en', 'leg'].forEach(g => {
    // Um legume só se troca se o prato dele ainda estiver quase vazio: a sopa já tem legumes
    if (main.some(a => papel(a) === g) || (g === 'leg' && main.length + trocas.length > 1)) return; const q = deG(g); if (!q.length) return;
    const c = TROCA[g].filter(a => ok(a) && !main.includes(a)), a = (mix.length && q.find(y => A[y] && ok(y))) || c.find(y => sopa.includes(y)) || c.find(y => ontem.includes(y)) || (!main.length && c[0]); if (a) { jaT.add(g); por(a, q.filter(y => y !== a)); }
  });
  // O que falta aos quatro grupos entra, se der, no lugar do que ele não come
  const junta = (g, c) => { const a = escolhe(c), p = a && papel(a), q = x.r && !jaT.has(p) ? deG(p) : []; if (!a) return; if (q.length) { jaT.add(p); por(a, q); } else { veio[a] = fonte(a); poe(a); } };
  if (falta('fe')) junta('fe', ['lentilhas', 'feijao', 'grao'].some(a => ok(a) && !l.includes(a)) ? ['lentilhas', 'feijao', 'grao'] : ok('ervilhas') ? ['ervilhas'] : ['borrego', 'vaca', 'gema']);
  if (falta('vc') || (!dele.length && !l.some(a => VC.includes(a)))) junta('vc', ['brocolos', 'couve', 'couve-flor', 'abobora']);
  if (falta('en')) junta('en', ['batata', 'batata-doce', 'arroz', 'trigo']);
  return { ...x, sopa, main, trocas, veio, junta: l.filter(a => !dele.includes(a) && !trocas.some(y => y.a === a)), l, semS: sem(x.s, sopa), semP: sem(x.r, main), mix };
}
// O que se compra para ele além do prato da família, e o que dele se coze à parte
const aMais = x => [...new Set([...x.junta, ...x.trocas.map(y => y.a)])], aParte = x => aMais(x).filter(a => !x.veio[a]);
const nPr = a => a === 'trigo' ? 'massa' : nP(a);
// As partes de uma refeição: [receita, o que ele come, nomes do que fica de fora]
const partesB = x => [x.s && ['Sopa', x.s, x.sopa, x.semS], x.r && ['Prato', x.r, x.main, x.semP]].filter(Boolean).map(([k, r, c, s]) => ({ k, r, c, mix: r === x.r ? x.mix : [], sem: [...s.map(nPr), ...(r.bf.includes('ovo') && c.includes('gema') ? ['clara de ovo'] : []), ...(r.fora || [])] }));
const igualB = x => { const p = partesB(x); return p.length > 0 && !x.junta.length && !x.trocas.length && p.every(y => y.c.length && !y.sem.length); };
// Depois das trocas, o que fica mesmo de fora do prato
const restoB = x => { const q = x.trocas.flatMap(y => [y.a, ...y.de]); return (partesB(x).find(p => p.k === 'Prato')?.sem || []).filter(n => !q.some(a => n === (A[a] ? nPr(a) : a))); };
const nomeT = a => A[a] ? nPr(a) : a, VEIO = { sopa: 'Da panela da sopa, antes de triturar', sopaOn: 'Guardado ontem da panela da sopa, antes de triturar', ontem: 'Guardado do jantar de ontem, antes do sal' };
function textoRef(x) {
  const p = partesB(x), o = [], a1 = aMais(x);
  if (igualB(x)) o.push('igual ao vosso');
  p.forEach(({ k, r, c, sem, mix }) => {
    if (k === 'Prato' && x.trocas.length) { const s = restoB(x); return o.push(`prato: ${min1(r.n)}, na versão dele: ${[...x.trocas.map(y => nPr(y.a) + (y.de.length ? ` em vez de ${lig(y.de.map(nomeT))}` : ' à parte')), s.length && `sem ${lig(s)}`].filter(Boolean).join('; ')}`); }
    o.push(`${k === 'Sopa' ? '' : 'prato: '}${min1(r.n)}${!c.length ? ', ainda não' + (mix.length ? `, porque leva ${lig(mix.map(a => min1(ALERGENIOS[a]).split(' e ')[0]))} e ele ainda não provou` : sem.length ? `, porque leva ${lig(sem)}` : '') : sem.length ? ', sem ' + lig(sem) : ''}`);
  });
  Object.entries(VEIO).forEach(([f, t]) => { const l = a1.filter(a => x.veio[a] === f); if (l.length) o.push(`${t}: ${lig(l.map(nPr))}`); });
  const s = aParte(x).filter(a => !x.trocas.some(y => y.a === a && !y.de.length)); if (s.length) o.push(`${p.length ? 'à parte' : 'prato só dele'}: ${lig(s.map(nPr))}`);
  return (x.k === 'almoco' && x.m === 'jantar' ? 'Do jantar da véspera. ' : x.main.length && x.d >= hoje() && jaFeito(x.d, x.m) ? 'O prato foi feito na véspera: dá-lhe a parte que guardaste antes do sal. ' : '') + o.map(mai1).join('. ');
}
// Coisas pequenas: sem elas o prato dele continua a ser o vosso
const MIUDO = ['salada', 'cebola', 'alho-francês', 'manteiga', 'pão ralado', 'molho de soja', 'agrião', 'espinafres'];
// Uma linha curta para o calendário: come igual, sem o quê, ou o que troca
const poucos = l => l.length > 3 ? l.slice(0, 2).join(', ') + ` e mais ${l.length - 2}` : lig(l);
function resumoB(e) {
  return e.refs.map(x => {
    const p = partesB(x), k = NR[x.k], sem = [...new Set(p.flatMap(y => y.c.length ? y.sem : []))], nao = p.filter(y => !y.c.length), so = p.length > 1 && nao.length === 1;
    if (!p.length) return `${k}: prato só dele`; if (igualB(x)) return `Igual ao ${k.toLowerCase()}`;
    if (x.trocas.length === 1 && x.main.length) { const { a, de } = x.trocas[0], s = [...new Set([...(p[0].k === 'Sopa' && p[0].c.length ? p[0].sem : []), ...restoB(x)])].filter(n => n !== 'salada'); return `${k} com ${nPr(a)}${de.length ? ` em vez de ${poucos(de.map(nomeT))}` : ''}${s.length ? ', sem ' + poucos(s) : ''}`; }
    if (x.trocas.length) return `${k} adaptado, com ${lig(x.trocas.map(y => nPr(y.a)))}`;
    if (so) return `${k}: só ${nao[0].k === 'Sopa' ? 'o prato' : 'a sopa'}`; if (nao.length) return `${k}: prato só dele`;
    return !sem.length ? `${k}, com ${lig(x.junta.map(nPr))} à parte` : sem.length < 3 && sem.every(n => MIUDO.includes(n)) ? `Igual ao ${k.toLowerCase()}, sem ${lig(sem)}` : `${k} sem ${poucos(sem)}`;
  }).map(t => e.refs.length > 1 ? t : mai1(t.replace(/^(Jantar|Almoço)[,:]? /, '')));   // com uma só refeição não é preciso dizer qual
}
function ementa(d) {
  const B = bebe(); if (d < B.inicio && !B.ps.some(t => t.d <= d)) return null;
  const passado = d < hoje(), log = B.ps.filter(t => t.d === d && B.intro[t.a] === d).map(t => t.a), novos = [...new Set([...log, ...(passado ? [] : B.cal[d] || [])])], novo = novos.length === 1 ? novos[0] : null;
  const sabe = Object.keys(B.sim).filter(a => B.sim[a] < d && (B.intro[a] || !passado) && !B.reac.has(a)), n = dif('2024-01-01', d);
  const ok = a => sabe.includes(a) || novos.includes(a), solido = a => ['leg', 'prot', 'lgm', 'cer'].includes(A[a].g) && a !== 'aveia';
  const roda = (l, k = 0) => { l = l.filter(ok); return l.includes(novo) ? novo : l.length ? l[(n + k) % l.length] : null; };
  // Um alergénio estreia-se de dia: ao almoço, se o prato o levar, ou à parte. Nunca ao jantar.
  const mesa = refsB(d).map(x => ({ x, ok: a => sabe.includes(a) || (novos.includes(a) && (!A[a].al || x.k === 'almoco')) }));
  const extra = novos.filter(a => solido(a) && !A[a].al && !mesa.some(y => [y.x.s, y.x.r].some(r => r && doPrato(r, y.ok).includes(a))));
  const refs = []; mesa.forEach((y, i) => refs.push(monta(y.x, y.ok, n + i, i ? [] : extra, i > 0 && temOvo(refs[0].l))));
  const alm = [...new Set(refs.flatMap(x => x.l))], prova = novos.filter(a => A[a].al && solido(a) && a !== 'trigo' && !alm.includes(a));
  const doce = ['pera', 'banana', 'maca', 'abacate', 'pessego'], acida = ['kiwi', 'laranja', 'manga', 'morango'];
  const fruta = roda(n % 3 && acida.some(ok) && !doce.includes(novo) ? acida : [...doce, ...acida]);
  const pastas = ['amendoim', 'amendoa', 'sesamo'], cer = roda(['aveia', 'trigo']), pasta = pastas.includes(novo) ? novo : n % 2 === 0 ? roda(pastas, Math.floor(n / 2) - n) : null, iog = ok('iogurte') && 'iogurte', lan = [];
  if (['trigo', 'aveia'].includes(novo) && !alm.includes(novo)) lan.push(novo); else if (iog && (n % 3 || novo === iog)) lan.push(iog); else if (cer && n % 3 === 0 && !peqB(d)) lan.push(cer); else if (iog) lan.push(iog);
  if (pasta) lan.push(pasta);
  return { novos, fruta, lan, prova, sabe, n, refs, alm };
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
  const r = prato(d, 'peq'), n = e.n, ovoJ = !['panqueca', 'queque'].includes(r?.forma) && temOvo(e.alm), sabe = a => e.sabe.includes(a) && !(a === 'ovo' && ovoJ), s = r ? bfDe(r, a => e.sabe.includes(a)).filter(sabe) : [], l = [...s];  // ovo uma vez por dia; numa panqueca ou num queque é tão pouco que não conta
  const LISTA = { en: ['aveia', 'trigo'], fe: ['aveia', 'amendoim', 'amendoa', 'sesamo'], vc: ['kiwi', 'laranja', 'morango', 'manga'], go: ['amendoim', 'abacate', 'amendoa', 'sesamo'] };
  Object.entries(LISTA).forEach(([g, x]) => { if (l.some(a => (g === 'vc' ? VC : TEM[g]).includes(a))) return; const c = x.filter(sabe); if (c.length) l.push(c[n % c.length]); });
  if (grupos(l).length < 4) return null;  // só há pequeno-almoço quando dá para ter os quatro grupos
  const f = r?.forma, tem = a => s.includes(a), sem = (...x) => l.filter(a => !x.includes(a));
  const [nome, resto] = ['panqueca', 'queque'].includes(f) && (tem('ovo') || !r.bf.includes('ovo')) && (tem('aveia') || tem('trigo')) ? [(/waffle/.test(semAc(r.n)) ? 'waffle' : f) + ' em tiras moles, de ' + lig(s.map(nP)), sem(...s)]
    : f === 'iogurte' && tem('iogurte') ? ['iogurte natural', sem('iogurte')]
    : f === 'ovos' && tem('ovo') ? ['ovo mexido bem cozinhado', sem('ovo')]
    : f === 'torrada' && tem('trigo') ? ['tiras finas de pão torrado sem sal', sem('trigo')]
    : l.includes('aveia') ? ['papa de aveia', sem('aveia')] : l.includes('trigo') ? ['tiras finas de pão torrado sem sal', sem('trigo')] : [nP(l[0]), sem(l[0])];
  const pao = a => a === 'trigo' ? 'tiras de pão torrado sem sal' : a === 'aveia' ? 'aveia cozida' : nP(a), az = !l.some(a => TEM.go.includes(a));
  return { t: nome + (resto.length ? ' com ' + lig(resto.map(pao)) : '') + (az ? ' e um fio de azeite' : ''), g: grupos(l), l };
}
function textoEmenta(e, d) {
  const o = [], pq = pequenoB(d, e); if (pq) o.push(['Pequeno-almoço', pq.t, pq.g, pq.l]);
  if (e.prova.length) o.push(['Prova, de dia', `${lig(e.prova.map(curtoA))}, muito pouco${e.prova.some(a => prato(d, 'almoco')?.bf.includes(a)) ? ', do vosso almoço' : ''}`, null, e.prova]);
  e.refs.forEach(x => { if (x.l.length) o.push([NR[x.k], textoRef(x), grupos(x.l), x.l]); });
  const la = lanB(e, pq), x = [e.fruta && curtoA(e.fruta), la.length && textoLan(la)].filter(Boolean); if (x.length) o.push(['Fruta e lanche', x.join('; '), null, [e.fruta, ...la].filter(Boolean)]);
  return o;
}
// Dois pratinhos por dia, a partir da data escolhida
const dois = d => { const x = fam().bebe.dois; return !!x && x <= d; };
const pontos = g => `<span class="gs">${Object.entries(PRATO).map(([k, n]) => `<span class="${g.includes(k) ? 'on' : ''}">${g.includes(k) ? '' : 'falta '}${min1(n)}</span>`).join('')}</span>`;
// O que guardar do jantar, antes do sal, para o almoço do bebé no dia seguinte
function guardar(d) {
  const e = d >= hoje() && ementa(mais(d, 1)), x = e && e.refs.find(y => y.k === 'almoco' && y.m === 'jantar'); if (!x) return [];
  return [x.sopa.length && 'sopa', ...x.main.map(a => nPr(a) + (e.novos.includes(a) ? ' (novo)' : ''))].filter(Boolean);
}
// O que guardar hoje para o prato adaptado de amanhã, da panela da sopa e do jantar
function guardaAm(d) {
  const am = mais(d, 1), e = d >= hoje() && ementa(am), x = e && e.refs.find(y => y.m === 'jantar' && y.k === 'jantar'), l = f => x ? aMais(x).filter(a => x.veio[a] === f).map(nPr) : [], de1 = (m, y) => y && jaFeito(am, m)?.d === d && y.length;
  // Se amanhã só se aquece o que se fez hoje, a parte dele de amanhã também se tira hoje
  const al = e && e.refs.find(y => y.m === 'almoco' && y.d === am), p2 = x && de1('jantar', x.main) ? x.main.map(nPr) : [], a = l('sopaOn'), b = [...new Set([...p2, ...l('ontem')])], c = al && de1('almoco', al.main) ? al.main.map(nPr) : [];
  return [x && de1('sopa', x.sopa) && 'a sopa, antes do sal', c.length && `para o almoço, antes do sal, ${lig(c)}`, a.length && `da panela da sopa, antes de triturar, ${lig(a)}`, b.length && `do jantar, antes do sal, ${lig(b)}`].filter(Boolean).join('; ');
}
// O que o bebé pode tirar do prato da família
function partilha(r, d) {
  const B = bebe(), bf = r.bf || [], ok = a => !!B.sim[a] && B.sim[a] < d && !B.reac.has(a), mix = falta1(r, ok), sabe = mix.length ? [] : [...new Set(bf.map(a => a === 'ovo' && !ok('ovo') ? 'gema' : a))].filter(ok);
  return { mix, sabe, nao: bf.filter(a => !sabe.includes(a) && !B.proibido(A[a])), pro: bf.filter(a => B.proibido(A[a])) };
}

/* ---------- compras ---------- */
const arred = (q, u) => Analise.MEDIDAS.includes(u) ? Math.max(.5, Math.round(q * 2) / 2) : u === 'g' || u === 'ml' ? (q >= 100 ? Math.ceil(q / 50) * 50 : Math.ceil(q / 10) * 10) : Math.ceil(q - .15) || 1;
const qt = (q, u) => !q ? '' : Analise.MEDIDAS.includes(u) ? q.toLocaleString('pt-PT') + ' ' + (q <= 1 && !u.startsWith('c.') ? u.replace(/s$/, '') : u) : u === 'g' && q >= 1000 ? (q / 1000).toLocaleString('pt-PT', { maximumFractionDigits: 2 }) + ' kg' : u === 'ml' && q >= 1000 ? (q / 1000).toLocaleString('pt-PT') + ' l' : q.toLocaleString('pt-PT') + ' ' + (u === 'latas' && q === 1 ? 'lata' : u === 'molho' && q > 1 ? 'molhos' : u);
const semanasL = () => V.duas ? [V.s, mais(V.s, 7)] : [V.s];
const chaveL = () => V.s + (V.duas ? 'x2' : '');
// Uma refeição de hoje que já passou não entra na lista
const passou = (d, m) => d < hoje() || (d === hoje() && new Date().getHours() >= { peq: 11, almoco: 15, jantar: 22, sopa: 22 }[m]);
// Escolhido em "Cozinhar com o que tenho": conta como "Já tenho" nas duas semanas a seguir a gerar a receita
const deCasa = (r, d) => r.casa && r.casaD && dif(r.casaD, d) <= 14 && dif(r.casaD, d) >= -1 ? r.casa : [];
function compras() {
  const L = {}, casa = new Set(), cz = leG(), f = doses() / 4, ks = chaveL(), ss = semanasL(), velha = mais(ss[ss.length - 1], 6) < hoje();
  const poe = (d, n, q, u, c, bb, novo) => { const i = L[semAc(n) + '|' + u] ??= { n, q: 0, u, c: SECCOES[c] ? c : 'ou', em: true }; i.q += q; i.em &&= valeG(cz, d) && !!Analise.tem(n, cz.tenho, c); if (bb) i.bb = 1; else i.fam = 1; if (novo) i.novo = 1; };
  // Compra-se para o dia em que se cozinha, com a quantidade de todas as refeições a que essa panela chega
  ss.flatMap(planeado).forEach(({ d, m, p }) => { const r = p && (velha || !passou(d, m)) && !jaFeito(d, m) && receita(p.r); if (!r) return; const v = panela(d, m).us.length; deCasa(r, d).forEach(x => casa.add(x)); r.ing.forEach(([n, q, u, c]) => { if (/^agua\b/.test(semAc(n))) return; const md = Analise.MEDIDAS.includes(u); poe(d, n, md ? 0 : (+q || 0) * f * v, md ? '' : u, c); }); });
  // O bebé come do prato da família; aqui entra só o que a app manda juntar, a fruta e o lanche
  ss.flatMap(diasSem).filter(d => d >= hoje()).forEach(d => {
    const e = ementa(d); if (!e) return; const pq = pequenoB(d, e), pr = prato(d, 'peq')?.bf || [], al = prato(d, 'almoco')?.bf || [];
    const junta = (a, pao) => { const x = a === 'trigo' && pao ? PAO_BEBE : COMPRA[a]; if (x) poe(d, x[0], x[2], x[1], x[3], 1, e.novos.includes(a)); };
    e.refs.forEach(x => { if (!passou(d, x.k)) aMais(x).forEach(a => junta(a)); }); e.prova.filter(a => !al.includes(a)).forEach(a => junta(a));
    [e.fruta, ...lanB(e, pq)].filter(Boolean).forEach(a => junta(a, 1)); pq?.l.filter(a => a === 'trigo' || !pr.includes(a)).forEach(a => junta(a, 1));
  });
  const its = Object.values(L).map(i => ({ ...i, casa: i.em || [...casa].some(x => Analise.mesmo(x, i.n)), q: i.q ? arred(i.q, i.u) : 0, k: ks + '_' + slug(i.n + '-' + i.u) }));
  Object.entries(S.shop).filter(([, x]) => ss.includes(x.s) && x.man).forEach(([k, x]) => its.push({ n: x.n, c: 'man', q: 0, u: '', k, man: 1 }));
  return its.map(i => { const x = S.shop[i.k]; return { ...i, f: !!x?.f, t: x && 't' in x ? !!x.t : !!i.casa && !x?.f }; }).sort((a, b) => a.n.localeCompare(b.n, 'pt'));
}
const NOMESEC = { man: 'Acrescentado por ti', ...SECCOES };
// Em casa vê-se primeiro a despensa, depois o frigorífico e o congelador; nas compras, a ordem é a da loja
const EMCASA = ['man', 'de', 'me', 'pa', 'fl', 'fr', 'ta', 'pe', 'co', 'ou'];
// Desenhos das secções: Lucide (licença ISC, https://lucide.dev/license), menos peixe e despensa, que são da app
const ICOSEC = {
  man: '<path d="M16 5H3M11 12H3M16 19H3M18 9v6M21 12h-6"/>',
  fl: '<path d="M15 16a1 1 0 0 0-7-7q-4 4-5.987 12.385a.5.5 0 0 0 .602.602Q11 20 15 16l-3-3M15 9q4 4 7 0-3-4-7 0 4-4 0-7-4 3 0 7M8 15l-2.58-2.58"/>',
  ta: '<path d="M16.4 13.7A6.5 6.5 0 1 0 6.28 6.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3"/><path d="m18.5 6 1.754 3.5a6.48 6.48 0 0 1-1.854 8.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5"/><circle cx="12.5" cy="8.5" r="2.5"/>',
  pe: ICONES.peixe,
  fr: '<path d="M8 2h8M9 2v2.789a4 4 0 0 1-.672 2.219l-.656.984A4 4 0 0 0 7 10.212V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9.789a4 4 0 0 0-.672-2.219l-.656-.984A4 4 0 0 1 15 4.788V2M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0"/>',
  me: '<path d="M21 10.5a9 2.5 0 0 1-18 0v8a9 2.5 0 0 0 18 0z"/><path d="M21 10.5A9 2.5 25.32 0 0 4.59 3.47 9 2.5 25.32 0 0 21 10.5M3 10.5a9 2.5 0 0 1 6.527-2.405M9 16.858a31 31 0 0 0 6 0"/>',
  pa: '<path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/>',
  co: '<path d="m10 20-1.25-2.5L6 18M10 4 8.75 6.5 6 6M14 20l1.25-2.5L18 18M14 4l1.25 2.5L18 6M17 21l-3-6h-4M17 3l-3 6 1.5 3M2 12h6.5L10 9M20 10l-1.500 2 1.500 2M22 12h-6.500L14 15M4 10l1.500 2L4 14M7 21l3-6-1.500-3M7 3l3 6h4"/>',
  de: ICONES.outro,
  ou: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.730l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.730zM12 22V12M3.290 7 12 12l8.710-5M7.500 4.270l9 5.150"/>'
};
// Dois passos: em casa marca-se o que já há; nas compras só aparece o que falta. Cada semana começa em casa.
const naLoja = () => V.loja === V.s;
const datas = (a, b) => `${a.slice(0, 7) === b.slice(0, 7) ? de(a).getDate() : curta(a)} a ${curta(b)}`;
const titSec = (c, n, x = '') => `<h2><span class="sic"><svg viewBox="0 0 24 24" aria-hidden="true">${ICOSEC[c]}</svg></span>${n}${x}</h2>`;
const tirar = i => `<button class="b t" data-a="tiraitem" data-k="${esc(i.k)}" aria-label="Tirar ${esc(i.n)}">Tirar</button>`;
function listaCasa(l) {
  const peca = i => { const q = qt(i.q, i.u), sub = `${q ? `<small>${esc(q)}</small>` : ''}${i.f && !i.t ? '<small>no cesto</small>' : ''}${i.bb ? `<em>${i.fam ? 'bebé' : 'só bebé'}</em>` : ''}`;
    return i.man ? `<div class="tem meu"><span><b>${esc(i.n)}</b>${sub ? `<span class="sub">${sub}</span>` : ''}</span>${tirar(i)}</div>`
      : `<button class="tem ${V.agora === i.k ? 'agora' : ''}" id="h-${esc(i.k)}" data-a="tenho" data-k="${esc(i.k)}" aria-pressed="${i.t}" aria-label="Já tenho ${esc(i.n)}${q ? ', ' + esc(q) : ''}"><i class="cx" aria-hidden="true"></i><span><b>${esc(i.n)}</b>${sub ? `<span class="sub">${sub}</span>` : ''}</span></button>`; };
  return `<div class="emcasa">${EMCASA.map(c => { const x = l.filter(i => i.c === c); return x.length ? `<div class="bloco">${titSec(c, NOMESEC[c].replace(/ \(.*/, ''))}<div class="pecas">${x.map(peca).join('')}</div></div>` : ''; }).join('')}</div>`;
}
function listaLoja(l) {
  const linha = i => `<li class="${i.f ? 'f' : ''}"><label><input type="checkbox" class="cx ${V.agora === i.k ? 'agora' : ''}" id="c-${esc(i.k)}" data-c="risca" data-k="${esc(i.k)}" ${i.f ? 'checked' : ''}><span class="nm"><b>${esc(i.n)}</b>${i.bb ? ` <em class="${i.novo ? 'n' : ''}">${i.novo ? 'novo do bebé' : i.fam ? 'também do bebé' : 'só do bebé'}</em>` : ''}</span>${i.q ? `<span class="qt">${esc(qt(i.q, i.u))}</span>` : ''}</label>${i.man ? tirar(i) : ''}</li>`;
  return `<div class="colunas">${Object.entries(NOMESEC).map(([c, n]) => { const x = l.filter(i => i.c === c), r = x.filter(i => !i.f).length; return x.length ? `<div class="bloco ${r ? '' : 'pronta'}">${titSec(c, n, `<small>${r ? `<span class="so-leitor">faltam </span>${r}` : 'tudo no cesto'}</small>`)}<ul>${x.map(linha).join('')}</ul></div>` : ''; }).join('')}</div>`;
}

/* ---------- ecrãs ---------- */
const navSem = () => { const f = mais(V.s, 6), at = seg(hoje()) === V.s; return `<div class="acoes"><button class="b i" id="s-ant" data-a="sem" data-n="-7" aria-label="Semana anterior">‹</button>${at ? '' : '<button class="b" id="s-hoje" data-a="sem" data-n="0">Esta semana</button>'}<button class="b i" id="s-seg" data-a="sem" data-n="7" aria-label="Semana seguinte">›</button></div>`; };
const titSem = () => `${curta(V.s)} a ${curta(mais(V.s, 6))}`;

const chipAF = (v, a, id) => `<button class="chip caf" id="${id}-af" data-a="${a}" data-t="af" aria-pressed="${v === 'af'}">${FRITA}Airfryer</button><button class="chip caf" id="${id}-d2" data-a="${a}" data-t="d2" aria-pressed="${v === 'd2'}">${TACHO}Para dois dias</button>`;
const chipsCat = (v, a, id) => Object.entries({ '': 'Todas', ...CATS, peq: 'Peq.-almoço' }).filter(([k]) => k !== 'outro' || v === k || receitas().some(r => cat(r) === 'outro')).map(([k, n]) => `<button class="chip ${k ? 'e-' + k : ''}" id="${id}-${k}" data-a="${a}" data-t="${k}" aria-pressed="${v === k}">${k ? '<span class="cor"></span>' : ''}${n}</button>`).join('') + chipAF(v, a, id);
// Cartões da primeira página: primeiro os que ainda não estão na semana
function cartoes(q, t) {
  const x = semAc(q), onde = {};
  const mes = V.modo === 'mes'; (mes ? diasMes(V.mes).filter(d => d.slice(0, 7) === V.mes) : diasSem(V.s)).forEach(d => ['peq', 'almoco', 'sopa', 'jantar'].forEach(m => { const p = plano1(d, m); if (p) (onde[p.r] ??= []).push(mes ? de(d).getDate() : DIAS[de(d).getDay()]); }));
  const l = receitas().filter(r => doTipo(r, t) && (!x || txtR(r).includes(x))).map(r => [r, cat(r), conflitos(r)]).sort((a, b) => !!a[2].length - !!b[2].length || (a[1] === 'peq') - (b[1] === 'peq') || antesAF(a[0], b[0], t) || !!onde[a[0].id] - !!onde[b[0].id]);
  return l.map(([r, c, cf]) => `<button class="rc c-${c}" id="rc-${esc(r.id)}" data-a="por" data-id="${esc(r.id)}" data-arr="@${esc(r.id)}"><span class="rt">${icone(c)}${etiq(c)}<span class="pega" data-pega aria-hidden="true"></span></span><b>${esc(r.n)}</b><small>${[r.min && esc(r.min) + ' min', r.minha && 'tua', r.minha && !r.bb && 'por verificar', onde[r.id] && (mes ? 'dia ' : 'já em ') + lig([...new Set(onde[r.id])].map(String))].filter(Boolean).join(' · ')}${notaDe(r.id).m ? ' ' + media(r.id) : ''}</small>${cf.length ? `<small class="mau">Não serve, ${esc(cf.join('; '))}</small>` : ''}</button>`).join('') || '<p>Nenhuma receita com esses termos.</p>';
}
function diaBebe(d) {
  const B = bebe(), e = ementa(d), reg = B.ps.filter(t => t.d === d);
  const gd = guardar(d), gt = gd.length ? `<small>Guarda do jantar para o almoço dele de amanhã, antes do sal: ${esc(lig(gd))}</small>` : '', ga = guardaAm(d), gg = ga ? `<small>Guarda no frigorífico para o prato dele de amanhã: ${esc(ga)}.</small>` : '';
  const pil = x => { const j = reg.find(t => t.a === x); return `<button class="pil ${j ? 'feito' : A[x].al ? 'al' : ''}" id="n-${d}-${x}" data-a="alim" data-id="${x}" data-d="${d}">${j ? `${RES[j.r]}: ${esc(curtoA(x))}` : `${marcaN()} ${esc(mai1(curtoA(x)))}`}</button>`; };
  const bb = !e ? `<span>Só leite.</span>${gt}` : `${e.novos.length + reg.length ? `<div class="novo">${[...new Set([...e.novos, ...reg.map(t => t.a)])].map(pil).join('')}${e.novos.some(x => A[x].al && !reg.some(t => t.a === x)) ? '<small>Alergénio: dar de dia, com atenção</small>' : ''}</div>` : ''}<div>${textoEmenta(e, d).map(([k, t, g]) => `<div><b>${k}</b> ${esc(t)}${g ? pontos(g) : ''}</div>`).join('') || (e.novos.length + reg.length ? '' : 'Sem registos.')}</div>${e.alm.length ? `<button class="b t" id="s-${d}" data-a="servir" data-d="${d}">Como servir</button>` : ''}${gt}${gg}`;
  return bb;
}
// Cara do boneco de um alimento: a sorrir enquanto está por provar; depois, como correu da última vez (triste só se recusou ou teve reação)
const caraDe = a => { const B = bebe(), t = B.ps.find(x => x.a === a); return B.reac.has(a) || (t && t.r === 'recusou') ? 'triste' : t ? (t.r === 'assim' ? 'assim' : 'contente') : 'novo'; };
// Um alergénio pode entrar por mais do que um alimento: conta o mais recente
const caraAl = x => { const t = bebe().ps.find(t => A[t.a].al === x); return t ? caraDe(t.a) : 'novo'; };
const bon = (a, c = caraDe(a)) => Desenhos.boneco(a, c);
// Lista dos ingredientes que o bebé já provou: cresce com cada registo, do mais recente para o mais antigo
function introduzidos() {
  const B = bebe(), l = B.ps.filter((t, i) => B.intro[t.a] && B.ps.findIndex(x => x.a === t.a) === i).map(t => ({ ...t, d1: B.intro[t.a] })).sort((a, b) => a.d1 < b.d1 ? 1 : a.d1 > b.d1 ? -1 : 0), n = l.length, px = B.prox;
  const reac = [...B.reac].map(a => `${curtoA(a)} (${curta(B.ps.find(t => t.a === a && t.r === 'reacao').d)})`), h = `<h2 id="ja-t">Ingredientes já introduzidos${n ? ` <span class="n">${n}</span>` : ''}</h2>`;
  return `<section class="jaS" aria-labelledby="ja-t">${h}${n ? `<p>O mais recente vem primeiro. A cara do boneco mostra como correu da última vez. Além destes, há sempre azeite. Toca num para ver como dar, registar outra vez ou corrigir.</p>
    <ul class="ja ${V.ja ? '' : 'curta'}">${l.map(t => `<li><button id="ja-${t.a}" class="${t.d1 === hoje() ? 'hj' : ''}" data-a="alim" data-id="${t.a}">${bon(t.a)}<b>${esc(mai1(curtoA(t.a)))}</b><small>${t.d1 === hoje() ? 'Hoje' : curta(t.d1)}, ${min1(RES[t.r] || 'provou')}</small>${A[t.a].al ? '<span class="etq e-outro">Alergénio</span>' : ''}</button></li>`).join('')}</ul>${n > 12 ? `<button class="b mais-ja" id="ja-mais" data-a="todosJa" aria-expanded="${!!V.ja}">${V.ja ? 'Ver menos' : `Ver todos (${n})`}</button>` : ''}`
    : `${px ? `<div class="espera">${px[1].map(a => bon(a, 'novo')).join('')}</div>` : ''}<p>Ainda não há nenhum. ${px && px[0] > hoje() ? `${mai1(lig(px[1].map(curtoA)))} ${px[1].length > 1 ? 'são os primeiros' : 'é o primeiro'}, a ${fmt(px[0], { day: 'numeric', month: 'long' })}. ` : ''}Cada ingrediente junta-se a esta lista quando registares como correu.</p>`}${reac.length ? `<p class="nota mau"><span><b>Teve reação, não dar:</b> ${esc(lig(reac))}.</span></p>` : ''}</section>`;
}
// O prato com as quatro partes. Em cada uma, primeiro o que ele já provou, depois o que vem a seguir no plano; um alimento só aparece numa parte
function pratinho() {
  const B = bebe(), usa = new Set(), g = {}, i = a => ALIMENTOS.indexOf(A[a]), val = x => TEM[x].filter(a => a === 'azeite' || (A[a] && !B.proibido(A[a])));
  const peso = a => a === 'azeite' ? '0' : (B.intro[a] ? '1' : '2' + (B.sim[a] || '9')) + String(i(a)).padStart(3, '0');
  ['go', 'en', 'vc', 'fe'].forEach(x => { g[x] = val(x).filter(a => !usa.has(a)).sort((a, b) => peso(a) < peso(b) ? -1 : 1).slice(0, Desenhos.lugares(x)); g[x].forEach(a => usa.add(a)); });
  const nomes = x => TEM[x].filter(a => a === 'azeite' || (A[a] && !B.reac.has(a))).map(a => a === 'azeite' ? '<b>azeite</b>' : B.intro[a] ? `<b>${esc(curtoA(a))}</b>` : esc(curtoA(a))).join(', ');
  return `<section class="pratinho"><h2>Em cada pratinho</h2><p>Um de cada grupo. O ferro é o mais importante nesta idade, e a vitamina C ajuda a aproveitá-lo. Os alimentos a cheio, e os bonecos com um visto, já foram provados.</p>
    <div class="p4">${Desenhos.pratoGrupos(g, a => a === 'azeite' ? 'contente' : caraDe(a))}${Object.entries(PRATO).map(([x, n]) => `<div class="p4-${x}"><h3>${n}</h3><p>${nomes(x)}</p></div>`).join('')}</div></section>`;
}
const semanaBebe = () => `<section><h2>O prato do bebé, dia a dia</h2><div class="cab"><p style="flex:1 1 200px">${titSem()}</p>${navSem()}</div><div class="semana">${diasSem(V.s).map(d => `<div class="dia ${d === hoje() ? 'hoje' : ''}"><div class="data"><span>${DIAS[de(d).getDay()]}</span><b>${de(d).getDate()}</b>${d === hoje() ? '<span>hoje</span>' : ''}</div><div class="bb">${diaBebe(d)}</div></div>`).join('')}</div></section>`;
// Semanas inteiras, de segunda a domingo, que cobrem o mês (m = 'aaaa-mm')
const diasMes = m => { const l = [], a = de(m + '-01'), ult = iso(new Date(a.getFullYear(), a.getMonth() + 1, 0)); for (let d = seg(m + '-01'); d <= ult; d = mais(d, 7)) l.push(...diasSem(d)); return l; };
const refs3 = dias => [...(fam().peq || dias.some(d => plano1(d, 'peq')) ? ['peq'] : []), 'almoco', 'sopa', 'jantar'];
// Um espaço do calendário: d = dia, m = refeição, a = o que faz ao tocar
// Numa panela para mais do que um dia: no primeiro diz para quantos se faz, nos outros que é só aquecer
const marcaD = (d, m) => { if (d < hoje() || m === 'peq') return ''; const t = panela(d, m), n = new Set(t.us.map(u => u.d)).size; return t.us.length < 2 ? '' : t.d !== d || t.m !== m ? ' <small class="dob">Só aquecer</small>' : ` <small class="dob">${TACHO}Para ${n > 1 ? n + ' dias' : '2 refeições'}</small>`; };
const NL = ['peq', 'almoco', 'jantar'], lin = (ms, m) => `--r:${m === 'bebe' ? ms.length + 1 : ms.indexOf(m) + 1}`;
function cel(d, m, a = 'escolhe', ms = NL) {
  const k = d + '_' + m, p = plano1(d, m), r = p && receita(p.r), c = cat(r), cf = r ? conflitos(r) : [], ja = m === 'sopa' && !p && eSopa(prato(d, 'jantar'));
  return `<button class="ref cel s-${m} ${p ? 'c-' + (c || 'outro') : 'vazia'} ${p && !PL()[k] ? 'prev' : ''}" id="r-${k}" data-a="${a}" data-d="${d}" data-m="${m}" style="${lin(ms, m)}" ${p ? `data-arr="${k}" title="${esc(nomeP(p))}"` : ''}><small>${NR[m]}</small>${p ? `<span class="ic">${icone(c || 'outro')}</span>` : ''}${p ? `${r && c !== 'peq' && m !== 'sopa' ? etiq(c) : ''}<b>${esc(nomeP(p))}${marcaD(d, m)}</b>${cf.length ? `<small class="mau">Atenção, ${esc(cf.join('; '))}</small>` : ''}` : ja ? '<span class="jas">O jantar já é sopa</span>' : `<i aria-label="${m === 'almoco' ? 'Almoço' : NR[m]} por escolher">+</i>`}</button>`;
}
// O que se estreia nesse dia vem primeiro, num bloco cheio com a marca "Novo"; o que ele já come fica em etiquetas discretas
const BRILHO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c1.2 6.6 3.9 9.3 10.5 10.5-6.6 1.2-9.3 3.9-10.5 10.5C10.8 15.900 8.1 13.200 1.5 12 8.1 10.8 10.8 8.1 12 1.5z"/></svg>';
const marcaN = (n = 1) => `<span class="mn">${BRILHO}${n > 1 ? 'Novos' : 'Novo'}</span>`;
const etiqsB = (l, novos = []) => `<span class="igs">${novos.length ? `<span class="nv ${novos.some(a => A[a].al) ? 'al' : ''}">${marcaN(novos.length)} <span class="nvn">${novos.map((a, i) => `${esc(i ? curtoA(a) : mai1(curtoA(a)))}${A[a].al ? ' <span class="nva">(alergénio)</span>' : ''}`).join(', ')}</span></span> ` : ''}${[...new Set(l)].filter(a => !novos.includes(a)).map(a => `<span class="ig">${esc(mai1(nPr(a)))}</span>`).join(' ')}</span>`;
const novosB = d => { const e = ementa(d); return e ? e.novos : []; };
// Antes do primeiro dia, ou enquanto não houver um, a linha fica na mesma à vista e diz só leite
function celBebe(d, ms = NL, ic = '') {
  const e = ementa(d), reg = bebe().ps.filter(t => t.d === d).map(t => t.a), n = e?.novos || [], nada = !e || (!n.length && !e.alm.length && !reg.length);
  return `<button class="cel bebeC ${nada ? 'nada' : ''} ${n.length ? 'tn' : ''} ${n.some(a => A[a].al) ? 'al' : ''}" id="b-${d}" style="${lin(ms, 'bebe')}" data-a="servir" data-d="${d}"><small>Bebé</small><span class="ic">${ic || (nada ? '' : n.length ? 'Novo' : icone('outro'))}</span>${nada ? `<span>${e && d < hoje() ? 'Sem registos' : 'Só leite'}</span>` : `${e.refs.some(x => x.l.length) ? resumoB(e).map(x => `<b class="igu">${esc(x)}</b>`).join('') : ''}${etiqsB([...e.alm, ...reg], n)}`}</button>`;
}
const classeD = d => `${d === hoje() ? 'hoje' : ''} ${d < hoje() ? 'foi' : ''}`;
// O dia escolhido nos sete botões; no telemóvel, o que está à vista na lista
const diaV = () => { const l = diasSem(V.s); return l.includes(V.d) ? V.d : l.includes(hoje()) ? hoje() : V.s; };
function calSemana(dias) {
  const ms = refs3(dias), v = diaV();
  return `<div class="cal ${ms.includes('peq') ? '' : 'sem-peq'}" id="cal"><div class="rot" aria-hidden="true"><span></span>${ms.map(m => `<span style="${lin(ms, m)}">${NR[m]}</span>`).join('')}<span class="rb" style="${lin(ms, 'bebe')}">Bebé</span></div>${dias.map(d => `<div class="cd ${classeD(d)} ${d === v ? 'sel' : ''}" role="group" aria-label="${nomeD(d)}, ${curta(d)}"><button class="cdia" id="h-${d}" data-a="vdia" data-d="${d}" aria-label="Ver ${nomeD(d)}, ${curta(d)}"><span>${nomeD(d)}</span><b>${de(d).getDate()}</b></button>${ms.map(m => cel(d, m, 'escolhe', ms)).join('')}${celBebe(d, ms)}</div>`).join('')}</div>`;
}
const linhasDia = d => [...refs3([d]).map(m => cel(d, m)), celBebe(d)].join('').replace(/ (id|data-arr)="[^"]*"/g, '');
// A semana no telemóvel: um cartão por dia, com os nomes. O que está por escolher fica em botões pequenos ao lado do dia.
// Os dias que já passaram encolhem para uma linha; tocar nela abre o dia. Para arrastar usa-se a grelha de calSemana, que só então aparece.
const COLHER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 10c3-3 6-2 7-1-1 5-5 8-10 8M3 12h10a5 5 0 0 1-10 0zM8 17v3"/></svg>';
function diaLista(d) {
  const ms = ['peq', 'almoco', 'sopa', 'jantar'].filter(m => plano1(d, m)), tit = `${nomeD(d)} <span>${curta(d)}</span>`;
  if (d < hoje()) {
    const ps = ms.filter(m => m !== 'peq').map(m => plano1(d, m)), reg = [...new Set(bebe().ps.filter(t => t.d === d).map(t => t.a))], nada = !ps.length && !reg.length, li = (c, t) => `<span class="c-${c}"><i></i>${esc(t)}</span>`;
    return `<button class="dl ido ${nada ? 'nada' : ''}" id="l-${d}" data-a="dia" data-d="${d}"><b>${tit}</b>${nada ? 'Sem pratos guardados' : `<span class="idn">${ps.map(p => li(cat(receita(p.r)) || 'outro', nomeP(p))).join('')}${reg.length ? li('bebe', `Bebé: ${lig(reg.map(curtoA))}`) : ''}</span>`}</button>`;
  }
  const falta = refs3([d]).filter(m => !plano1(d, m) && !(m === 'sopa' && eSopa(prato(d, 'jantar'))));
  return `<div class="dl ${d === hoje() ? 'hoje' : ''}" id="l-${d}" role="group" aria-label="${nomeD(d)}, ${curta(d)}"><div class="dlc"><h2>${tit}${d === hoje() ? ' <em>Hoje</em>' : ''}</h2>${falta.length ? `<div>${falta.map(m => `<button class="mais" id="lm-${d}_${m}" data-a="escolhe" data-d="${d}" data-m="${m}" aria-label="Escolher ${min1(NR[m])}"><span aria-hidden="true">+</span> ${m === 'peq' ? 'Peq.-almoço' : NR[m]}</button>`).join('')}</div>` : ''}</div>${[...ms.map(m => cel(d, m)), celBebe(d, NL, COLHER)].join('').replace(/ id="/g, ' id="l')}${Preparar.noCalendario(d)}</div>`;
}
const listaSem = dias => `<div class="lst">${dias.map(diaLista).join('')}</div>`;
// Nas semanas que já passaram do mês atual fica só o dia e a cor de cada prato
function calMes(dias) {
  const atual = V.mes === hoje().slice(0, 7);
  const enc = atual ? Math.max(0, Math.round(dif(dias[0], seg(hoje())) / 7)) : 0;  // as semanas passadas ficam baixas, o espaço vai para as outras
  return `<div class="cal mes" id="cal" style="grid-template-rows:${'max-content '.repeat(enc + 1).trim()}">${SEMANA.map(n => `<div class="cs"><abbr title="${n}">${n}</abbr></div>`).join('')}${dias.map(d => {
    const cl = `${classeD(d)} ${d.slice(0, 7) === V.mes ? '' : 'fora'}`, n = novosB(d);
    if (atual && mais(seg(d), 6) < hoje()) { const ps = NL.map(m => plano1(d, m)).filter(Boolean); return `<button class="dm enc ${cl}" id="m-${d}" data-a="dia" data-d="${d}" aria-label="Ver ${nomeD(d)}, ${curta(d)}${ps.length ? ', ' + esc(lig(ps.map(nomeP))) : ''}"><b>${de(d).getDate()}</b>${ps.map(p => `<i class="c-${cat(receita(p.r)) || 'outro'}"></i>`).join('')}</button>`; }
    return `<div class="dm ${cl}" role="group" aria-label="${nomeD(d)}, ${curta(d)}"><button class="num" id="m-${d}" data-a="dia" data-d="${d}" aria-label="Ver ${nomeD(d)}, ${curta(d)}"><b>${de(d).getDate()}</b>${n.length ? `<span class="nb ${n.some(a => A[a].al) ? 'al' : ''}">${BRILHO}<span class="so-leitor">Novo: </span>${esc(n.length > 1 ? n.length + ' novos' : curtoA(n[0]))}</span>` : ''}</button>${NL.map(m => cel(d, m, 'dia')).join('')}</div>`; }).join('')}</div>`;
}
// Adiantar trabalho para a semana (preparar.js)
const Preparar = criaPreparar({ semAc, min1, mai1, lig, esc, slug, de, mais, dif, hoje, seg, curta, DIAS, nomeA, curtoA, nPr, S, V, panela, comoD, guardaD, grava, fam, gravaFam, doses, toast, desenha, refeicoes, prato, plano1, nomeP, nomeD, cat, eSopa, NR, temSug, soSopas, guardaSug, guardaDias, ementa, semData, aParte, arred, qt, datas });
const ecra = {
  semana() {
    const mes = V.modo === 'mes', dias = mes ? diasMes(V.mes) : diasSem(V.s), comS = [...new Set(dias.map(seg))].filter(temSug), porG = comS.filter(s => !soSopas(s)), porS = !porG.length && comS.length > 0, sai = saidas(dias).length, conta = {};
    dias.filter(d => !mes || d.slice(0, 7) === V.mes).forEach(d => NL.forEach(m => { const c = cat(prato(d, m)); if (c) conta[c] = (conta[c] || 0) + 1; }));
    const vazio = semPlano(V.s), tb = mes ? 0 : trocasB(V.s).l.length, falta = !mes && !porG.length && planoSem(V.s).some(x => !x.p && x.d >= hoje()), agora = mes ? V.mes === hoje().slice(0, 7) : V.s === seg(hoje()), q = mes ? 'Mês' : 'Semana';
    const legenda = onde => `<div class="legenda ${onde}" aria-label="Pratos ${mes ? 'do mês' : 'da semana'}">${['carne', 'peixe', 'aves', 'veg'].map(c => `<span>${etiq(c)} ${conta[c] || 0}</span>`).join('')}</div>`;
    return `<div class="barra"><div class="per"><button class="b i" id="s-ant" data-a="${mes ? 'mes' : 'sem'}" data-n="${mes ? -1 : -7}" aria-label="${q} anterior">‹</button><h1>${mes ? mai1(fmt(V.mes + '-01', { month: 'long' })) + ' <span>' + V.mes.slice(0, 4) + '</span>' : titSem()}</h1><button class="b i" id="s-seg" data-a="${mes ? 'mes' : 'sem'}" data-n="${mes ? 1 : 7}" aria-label="${q} seguinte">›</button></div>
      ${legenda('so-pc')}<div class="modo" role="group" aria-label="Vista do calendário"><button id="v-sem" data-a="modo" data-v="semana" aria-pressed="${!mes}">Semana</button><button id="v-mes" data-a="modo" data-v="mes" aria-pressed="${mes}">Mês</button></div></div>
    <div class="faixa">${porG.length ? `<p><span class="trac" aria-hidden="true"></span>${sai ? `<b>${sai === 1 ? 'Uma receita guardada saiu' : sai + ' receitas guardadas saíram'} da app.</b> No lugar ${sai === 1 ? 'dela' : 'delas'}, a tracejado, ${sai === 1 ? 'está uma sugestão' : 'estão sugestões'}.` : `<b>A tracejado são sugestões${semData() || mais(dias.at(-1), 0) < inicioB() ? '' : ', a partir do que o bebé come'}.</b> <span class="so-pc">Troca as que quiseres e guarda.</span>`}</p>` : `<p>${porS ? '<span class="trac" aria-hidden="true"></span><b>As sopas a tracejado são sugestões.</b> ' : mes || !vazio ? '' : 'Semana vazia. '}${porS ? '<span class="so-pc">Troca as que quiseres e guarda.</span>' : V.min ? `<span class="${mes ? '' : 'so-pc'}">Toca num dia para escolher o prato.</span>${mes ? '' : '<span class="so-tl">Toca numa refeição para escolher o prato.</span>'}` : 'Arrasta uma receita para um dia, ou toca nela.'}</p>`}<div>${agora ? '' : `<button class="b" id="s-hoje" data-a="${mes ? 'mes' : 'sem'}" data-n="0">Hoje</button>`}${porG.length ? `<button class="b p" id="sug-ok" data-a="aceita">Guardar</button>${mes ? '' : '<button class="b" id="sug-o" data-a="outra">Outras</button>'}<button class="b t" id="zero" data-a="zero">${porG.every(semPlano) ? 'Começar do zero' : 'Tirar sugestões'}</button>` : `${porS ? `<button class="b p" id="sug-ok" data-a="aceita">Guardar</button>${mes ? '' : '<button class="b" id="sug-o" data-a="outra">Outras</button>'}` : ''}${falta ? `<button class="b ${vazio ? 'p' : ''}" id="resto" data-a="resto">${vazio ? 'Preencher com sugestões' : 'Preencher o que falta'}</button>` : ''}${mes || vazio ? '' : '<button class="b t" id="limpa" data-a="limpa">Limpar semana</button>'}${vazio && !mes ? '' : '<a class="b so-pc" href="#compras">Lista de compras</a>'}`}${tb ? `<button class="b c" id="trocas" data-a="trocas">Trocas para o bebé (${tb})</button>` : ''}${mes ? '' : '<a class="b so-pc" href="#tenho">Com o que tenho</a>'}</div></div>
    <div class="calw" id="calw"><div class="tabu">${mes ? calMes(dias) : calSemana(dias)}<p class="alvo" id="alvo" hidden></p></div></div>
    ${mes ? '' : listaSem(dias)}${legenda('so-tel')}
    ${V.min ? `<section class="recs fita fechada ${mes ? '' : 'solta'}" aria-label="Receitas"><button class="abre-r" id="recs-b" data-a="minimiza" aria-expanded="false"><b>Receitas</b><span>Mostrar<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></span></button></section>` : `<section class="recs ${V.todas ? 'aberta' : mes ? 'fita' : 'fita solta'}" aria-labelledby="rec-t"><div class="rcab"><h2 id="rec-t">Receitas</h2><input class="campo" type="search" id="hq" data-i="hq" placeholder="Procurar" aria-label="Procurar receita por prato ou ingrediente" value="${esc(V.hq || '')}"><div class="chips" id="chips-h">${chipsCat(V.hc || '', 'hcat', 'hc')}</div><button class="b" id="todas" data-a="todas" aria-expanded="${!!V.todas}" aria-controls="lista-h">${V.todas ? 'Ver em faixa' : 'Ver todas'}</button><button class="b i" id="recs-b" data-a="minimiza" aria-expanded="true" aria-label="Minimizar as receitas" title="Minimizar as receitas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>
      <div class="fitaw"><button class="b i seta" data-a="fita" data-n="-1" aria-label="Receitas anteriores">‹</button><div class="cartoes" id="lista-h">${cartoes(V.hq || '', V.hc || '')}</div><button class="b i seta" data-a="fita" data-n="1" aria-label="Mais receitas">›</button></div></section>`}`;
  },
  bebe() {
    const B = bebe(), b = fam().bebe, m = mesesEm(hoje()), sem = semData(), antes = !sem && hoje() < B.inicio && !B.ps.length, f = faseEm(antes ? B.inicio : hoje()), px = B.prox, px1 = px ? px[1] : [], a = px && A[px1[0]], varios = px1.length > 1, hj = px && px[0] <= hoje();
    const als = ['trigo', 'ovo', 'peixe', 'marisco', 'leite', 'amendoim', 'nozes', 'soja', 'sesamo'];
    const est = x => { const fs = ALIMENTOS.filter(y => y.al === x); if (B.alr.has(x)) return ['mau', 'Não dar, falar com o médico']; const i = fs.filter(y => B.intro[y.id]);
      if (i.length) { const u = i.map(y => B.ult[y.id]).sort().pop(), n = dif(u, hoje()); return n > 7 ? ['', `Há ${n} dias sem registo: mantém na rotina`] : ['ok', 'Já come']; }
      if (B.travaAl) return ['', 'À espera do médico']; const d = fs.map(y => B.sim[y.id]).filter(Boolean).sort()[0]; return ['', d ? 'Previsto: ' + curta(d) : 'Por provar']; };
    return `<div class="bebetopo"><div>${sem ? `<div class="quem"><h1>Bebé</h1>${Desenhos.bebe()}</div>` : `<div class="quem"><p class="idade">${m ?? '?'}<small>${m === 1 ? 'mês' : 'meses'}</small></p>${Desenhos.bebe()}</div>`}
      ${antes ? `<p style="margin-top:14px"><b>Por agora, só leite.</b> Começa a ${fmt(B.inicio, { day: 'numeric', month: 'long' })}${seisM() === B.inicio ? ', quando faz 6 meses' : ''}. Antes, confirma três sinais: senta-se e segura bem a cabeça, leva a comida à boca com a mão, e engole em vez de empurrar para fora com a língua. Se faltar algum, espera e fala com o pediatra.</p>` : ''}<dl><div><dt>${f.nome}</dt><dd>${f.textura}</dd></div><div><dt>Quanto</dt><dd>${f.quanto} O bebé decide quando chega.</dd></div><div><dt>Sempre</dt><dd>Ferro, vitamina C, energia e gordura em todas as refeições. Alimentos novos todos os dias, mas só um alergénio de cada vez, com 3 dias entre eles. Nada de sal.</dd></div><div><dt>Como a família</dt><dd>Come a mesma sopa e o mesmo prato que vocês, no mesmo dia, tirados antes do sal. ${b.dois ? 'Almoça e janta com a família. Se não houver almoço planeado, almoça o jantar da véspera.' : b.um === 'almoco' ? 'Almoça o vosso almoço ou, se não houver, o jantar da véspera.' : 'Por agora janta convosco. Quando aceitar bem a comida, passa a 2 pratinhos e almoça também.'} As sugestões da semana partem do que ele já come e do que vai estrear. Se escolheres outro prato, a app adapta-lhe esse: troca o que ele ainda não come por outra coisa parecida, da panela da sopa ou do jantar da véspera. Um alergénio novo prova-se de dia, à parte.</dd></div></dl>
      ${b.nasc || sem ? '' : '<p style="margin-top:12px">Idade aproximada. <a href="#familia">Põe a data de nascimento</a>.</p>'}</div>
      <div class="prox">${a ? `<div class="proxc"><div><p>${hj ? (varios ? 'Para provar hoje' : 'Alimento novo de hoje') : (varios ? 'Primeira refeição, ' : 'Próximo alimento novo, ') + fmt(px[0], { weekday: 'long', day: 'numeric', month: 'long' })}</p><h2>${varios ? esc(mai1(lig(px1.map(curtoA)))) + ', com azeite' : esc(a.n)}</h2></div>${varios ? '' : bon(a.id, 'novo')}</div>${px1.map(x => varios ? `<div class="comof">${bon(x, 'novo')}<p><b>${esc(A[x].n)}.</b> ${esc(A[x].como)}</p></div>` : `<p>${esc(A[x].como)}</p>`).join('')}${notaAl(a)}
      ${origem(px[0], a.id) ? `<p><b>Sai do prato da família:</b> ${esc(origem(px[0], a.id))}.</p>` : ''}${antes ? '' : `<div class="quad">${botoesRes(px1.join(), '')}</div>`}${varios ? '' : `<div class="acoes"><button class="b t" id="adia" data-a="adia" data-id="${a.id}">Deixar para mais tarde</button></div>`}<div><b>A seguir</b><ul class="seg">${Object.entries(B.cal).slice(1, 9).map(([d, x]) => `<li><span>${curta(d)}</span>${bon(x[0], 'novo')}<b>${esc(lig(x.map(nomeA)))}${x.some(i => A[i].al) ? ' <em>(alergénio)</em>' : ''}</b></li>`).join('')}</ul></div>` : sem ? '<h2>Ainda sem plano</h2><p>Em <a href="#familia">Família</a>, põe a data de nascimento ou o primeiro dia da introdução alimentar. O plano com os alimentos novos, dia a dia, aparece depois aqui e no calendário. Até lá, o calendário diz só leite.</p>' : '<h2>Tudo provado</h2><p>O bebé já provou todos os alimentos que pode comer nesta idade.</p>'}</div></div>
    ${!b.dois && Object.keys(B.intro).length >= 4 ? `<div class="sug lar"><p><b>Já aceita bem a comida?</b> Então passa a almoçar e a jantar com a família, com o que já provou.</p><button class="b c" id="dois" data-a="dois">Passar a 2 pratinhos</button></div>` : ''}
    ${introduzidos()}
    ${sem ? '' : semanaBebe()}
    ${pratinho()}
    <div class="colb">
    ${B.travaAl ? '<p class="nota mau">Os alergénios estão em pausa até indicares, em Família, que o médico já deu orientação.</p>' : ''}
    <section><h2>Alergénios</h2><p>Entram logo a seguir à primeira refeição, um de cada vez e com 3 dias entre eles. Nos dias do meio entram outros alimentos novos, nunca no mesmo dia. Dá pouco da primeira vez, em casa e de dia. Os que correrem bem ficam na rotina.</p><ul class="aler">${als.map(x => { const [c, t] = est(x); const i = { trigo: 'trigo', ovo: 'ovo', peixe: 'pescada', marisco: 'camarao', leite: 'iogurte', amendoim: 'amendoim', nozes: 'amendoa', soja: 'tofu', sesamo: 'sesamo' }[x], ja = ALIMENTOS.some(y => y.al === x && B.intro[y.id]); return `<li class="${c}">${bon(i, c === 'mau' ? 'triste' : ja ? caraAl(x) : 'novo')}<span>${ALERGENIOS[x]}<small>${t}</small></span></li>`; }).join('')}</ul></section>
    <section><h2>Alimentos</h2><p>${Object.keys(B.intro).length} de ${ALIMENTOS.length} provados, a roxo. Toca num para ver como dar, registar ou passar à frente.</p>${Object.entries(GRUPOS).map(([g, n]) => `<div class="grupo"><h3>${n}</h3><div class="chips">${ALIMENTOS.filter(x => x.g === g).map(x => { const c = B.proibido(x) && !B.travaAl ? 'mau' : B.intro[x.id] ? 'ok' : px1.includes(x.id) ? 'prx' : (x.min || 0) > (m ?? 6) ? 'esp' : ''; return `<button class="chip com ${c}" id="al-${x.id}" data-a="alim" data-id="${x.id}">${bon(x.id, c === 'mau' ? 'triste' : undefined)}${esc(x.n)}${c === 'mau' ? ' · não dar' : c === 'esp' ? ` · ${x.min} meses` : ''}</button>`; }).join('')}</div></div>`).join('')}</section>
    <section class="urg"><h2>Em caso de urgência, 112</h2><div class="dois"><div><h3>Reação alérgica</h3><p>Dificuldade em respirar, lábios, língua ou garganta inchados, ou bebé muito mole: liga já 112.</p><p style="margin-top:8px">Manchas na pele, comichão, vómitos ou diarreia: para o alimento e fala com o médico ou com o SNS 24, <a href="tel:808242424">808 24 24 24</a>.</p></div>
      <div><h3>Engasgamento, menos de 1 ano</h3><p>Fazer caretas, ânsias, ter os olhos a lacrimejar e pôr a língua de fora é normal quando aprende a comer: fica calmo e ao lado dele. </p><p>Se tosse com força, deixa tossir. Se não consegue tossir nem chorar:</p><ol><li>De bruços sobre a tua perna, 5 pancadas nas costas.</li><li>De barriga para cima, 5 compressões no peito.</li><li>Vê a boca. Tira o objeto só se o vires bem, nunca às cegas.</li><li>Repete. Pede a alguém que ligue 112. Se perder os sentidos, começa a reanimação.</li></ol></div></div></section>
    <section><h2>Não dar ao bebé</h2><ul class="lista">${EVITAR.slice(0, 4).map(liEv).join('')}</ul></section>
    <section><h2>Avisos de segurança</h2><p>Das fontes oficiais e do guia, por risco de engasgamento, infeção ou contaminantes.</p><ul class="lista">${EVITAR.slice(4).map(liEv).join('')}</ul></section>
    <section><h2>Cortar sem perigo</h2><p>Sempre sentado direito, com um adulto a ver, do princípio ao fim da refeição.</p><ul class="lista">${CORTAR.map(([q, p]) => `<li><b>${q}</b><span>${p}</span></li>`).join('')}</ul></section>
    <section><h2>Registos</h2>${B.ps.length ? `<ul class="lista hist">${B.ps.slice(0, 60).map(t => `<li><span>${curta(t.d)}</span><span><b>${esc(nomeA(t.a))}</b>, ${min1(RES[t.r] || '')}${t.nota ? '. ' + esc(t.nota) : ''}</span><button class="b t" data-a="apagaprova" data-id="${esc(t.id)}" aria-label="Apagar registo de ${esc(nomeA(t.a))}">Apagar</button></li>`).join('')}</ul>` : '<p>Ainda sem registos. O primeiro aparece quando registares o alimento de cima.</p>'}</section>
    <section><h2>Fontes</h2><p>Consultadas em dezembro de 2026. Não substituem o pediatra: se ele te disse outra coisa, segue o pediatra.</p><ul class="fontes">${FONTES.map(([n, u]) => u ? `<li><a href="${u}">${n}</a></li>` : `<li>${n}</li>`).join('')}</ul></section></div>`;
  },
  compras() {
    const l = compras(), falta = l.filter(i => !i.t), tenho = l.filter(i => i.t), fe = falta.filter(i => i.f).length, r = falta.length - fe, ss = semanasL(), fim = mais(ss[ss.length - 1], 6), porG = ss.filter(temSug), ini = V.s < hoje() && fim >= hoje() ? hoje() : V.s, loja = naLoja();
    const passo = (id, on, t, d) => `<button id="${id}" data-a="passo" data-n="${id}" aria-pressed="${on}"><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>${t}</button>`;
    const h = `<div class="cab cabc"><h1>Lista de compras</h1>${V.s === seg(hoje()) ? '' : '<button class="b" id="s-hoje" data-a="sem" data-n="0">Hoje</button>'}<div class="quando"><div class="per"><button class="b i" id="s-ant" data-a="sem" data-n="-7" aria-label="Semana anterior">‹</button><b>${datas(ini, fim)}</b><button class="b i" id="s-seg" data-a="sem" data-n="7" aria-label="Semana seguinte">›</button></div><div class="modo leve" role="group" aria-label="Quantas semanas"><button id="l-1" data-a="semanas" data-n="1" aria-pressed="${!V.duas}">1 semana</button><button id="l-2" data-a="semanas" data-n="2" aria-pressed="${!!V.duas}">2 semanas</button></div></div></div>
    ${porG.length ? `<div class="sug"><p><b>${porG.every(soSopas) ? 'Esta lista também conta com as sopas sugeridas.' : porG.every(semPlano) && porG.length === ss.length ? 'Esta lista vem dos pratos sugeridos.' : 'Esta lista também conta com pratos sugeridos.'}</b> ${porG.every(soSopas) ? 'Troca alguma no <a href="#semana">Calendário</a>, se quiseres. Depois guarda-as, para a lista não mudar.' : 'Troca algum no <a href="#semana">Calendário</a>, se quiseres. Depois guarda-os, para a lista não mudar.'}</p><button class="b p" id="guarda-l" data-a="guardal">${porG.every(soSopas) ? 'Guardar estas sopas' : 'Guardar estes pratos'}</button></div>` : ''}
    <div class="passos"><div class="modo" role="group" aria-label="Ver a lista">${passo('p-casa', !loja, 'Em casa', '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>')}${passo('p-loja', loja, `Nas compras${r ? ` <span class="n"><span class="so-leitor">, faltam </span>${r}</span>` : ''}`, '<path d="M4 9h16l-2 11H6zM8 9l3-6M16 9l-3-6"/>')}</div>
      <form class="junta" data-f="item"><input class="campo" id="novo-item" placeholder="Acrescentar, por exemplo leite" aria-label="Acrescentar à lista" autocomplete="off"><button class="b">Juntar</button></form></div>`;
    if (!l.length) return h + `<div class="nadaC"><h2>Nada para comprar nestes dias</h2><p>${fim < hoje() ? 'Não ficaram pratos guardados nesta altura.' : 'A lista faz-se sozinha com os pratos do <a href="#semana">Calendário</a>. Escolhe-os lá, ou acrescenta aqui o que precisares.'}</p></div>`;
    if (!loja) return h + `<p class="dica">${l.some(i => i.em && i.t) ? 'O que puseste em <a href="#tenho">O que tenho em casa</a> já vem marcado. Confirma se chega para estes dias.' : 'Toca no que já tens, se chegar para estes dias.'}<span class="so-pc"> O resto fica para comprar.</span></p>${listaCasa(l)}<button class="b p fimC" id="ir-loja" data-a="passo" data-n="p-loja" data-topo="1">${r ? `Ver o que falta comprar (${r})` : 'Ver a lista das compras'}</button>`;
    return h + (falta.length ? `<div class="prog"><p>${r ? `<b>${fe} de ${falta.length}</b> no cesto` : '<b>Está tudo no cesto.</b>'}</p>${r ? '<button class="b" id="copia" data-a="copia">Copiar o que falta</button>' : ''}<progress max="${falta.length}" value="${fe}" aria-label="No cesto"></progress></div>${listaLoja(falta)}` : '<div class="nadaC"><h2>Não falta comprar nada</h2><p>Já tens em casa tudo o que a lista pede.</p></div>')
      + (tenho.length ? `<div class="jatens"><p><b>Já tens em casa:</b> ${esc(lig(tenho.map(i => min1(i.n))))}.</p><button class="b" id="rever" data-a="passo" data-n="p-casa" data-topo="1">Rever</button></div>` : '');
  },
  preparar: () => Preparar.ecra(),
  receitas() {
    return `<div class="cab"><div><h1>Receitas</h1><p>Todas dizem o que é que o bebé pode comer delas.</p></div><div class="acoes dupla"><a class="b p" id="gerar" href="#tenho">Cozinhar com o que tenho</a><button class="b" id="nova" data-a="juntar">Juntar receita</button></div></div>
    ${porVer().length ? `<div class="sug lar"><p><b>${porVer().length === 1 ? 'Uma receita por verificar' : porVer().length + ' receitas por verificar'} para o bebé.</b> ${porVer().length === 1 ? 'Até lá serve para a família, mas a app não lhe dá nada dela.' : 'Até lá servem para a família, mas a app não lhe dá nada delas.'}</p><button class="b c" id="ver-b" data-a="verTodas">Verificar</button></div>` : ''}
    <div class="filtros"><input class="campo" type="search" id="q" data-i="q" placeholder="Procurar prato ou ingrediente" aria-label="Procurar" value="${esc(V.q)}"><div class="chips" id="chips-r">${chipsR()}</div></div><div id="lista-r">${seccoesR()}</div>`;
  },
  // Os ingredientes de um lado, o que dá para cozinhar do outro. No telemóvel vê-se um de cada vez.
  tenho() {
    viva(); V.tp ||= G.tenho.length ? 'rec' : 'ing'; const rec = V.tp === 'rec', q = V.tq || '', p = (id, on, t) => `<button id="${id}" data-a="ladoT" data-n="${id}" aria-pressed="${on}">${t}</button>`;
    return `<div class="cab"><div><h1>O que tenho em casa</h1><p>Escolhe os ingredientes e vê logo o que dá para cozinhar esta semana.</p></div></div>
    <div class="modo troca" role="group" aria-label="Ver">${p('t-ing', !rec, 'Ingredientes <span class="n" id="n-ing"></span>')}${p('t-rec', rec, 'Receitas <span class="n" id="n-rec"></span>')}</div>
    <div class="casa2 ${rec ? 'rec' : ''}"><section class="desp" aria-labelledby="desp-t"><div class="despc"><h2 id="desp-t">Ingredientes</h2><p id="gn">${contaG()}</p>
      <form class="junta" data-f="gjunta"><input class="campo" type="search" id="gq" data-i="gq" placeholder="Por exemplo, frango e arroz" aria-label="Procurar ou acrescentar ingredientes" autocomplete="off" enterkeyhint="done" value="${esc(q)}"><button class="b">Juntar</button></form></div>
      <div id="glista">${listaG(q)}</div></section>
      <div id="tres">${resultT()}</div></div>
    <button class="b p irT" id="ir-t" data-a="ladoT" data-n="t-rec" data-topo="1" ${rec ? 'hidden' : ''}></button>`;
  },
  familia() {
    const f = fam(), b = f.bebe, m = mesesEm(hoje()), sem = semData(), ad = f.pessoas.filter(p => p.t === 'adulto').length, cr = f.pessoas.length - ad, L = linhasB(), ev = listaEv(), fora = foraEv();
    const linha = (k, cl = '') => `<li class="${cl}"><button class="def" id="b-${k}" data-a="mudaB" data-k="${k}"><span><small>${L[k].l}</small><b>${esc(L[k].v)}</b>${L[k].n ? `<span class="${L[k].mau ? 'mau' : ''}">${esc(L[k].n)}</span>` : ''}</span>${LAPIS}<span class="so-leitor">Alterar</span></button></li>`;
    const datas = ['nasc', 'inicio', 'peq'], at = datas.findIndex(k => !L[k].d || L[k].d > hoje()), agora = `<li class="hj"><b>Hoje</b>${m == null ? '' : ` ${m} ${m === 1 ? 'mês' : 'meses'}`}</li>`;
    const refs = (id, n, nota, on, k, qual) => `<${k ? 'label' : 'div'} class="ln"><span><b>${n}</b><small>${nota}</small></span><span class="d7" aria-hidden="true">${SEMANA.map((_, i) => `<i class="${on(i) ? 'on' : ''}"></i>`).join('')}</span>${k ? `<input class="int" type="checkbox" role="switch" id="${id}" data-c="fam" data-k="${k}" aria-label="${qual}" ${f[k] ? 'checked' : ''}>` : '<span class="sempre">Sempre</span>'}</${k ? 'label' : 'div'}>`;
    return `<div class="cab"><div><h1>Família</h1><p>${esc(lig([ad ? `${ad} ${ad === 1 ? 'adulto' : 'adultos'}` : '', cr ? `${cr} ${cr === 1 ? 'criança' : 'crianças'}` : '', m == null ? 'um bebé' : `um bebé de ${m} ${m === 1 ? 'mês' : 'meses'}`].filter(Boolean)))}. Toca no que quiseres alterar.</p></div></div>
    <div class="fa">
    <section class="fa-p" aria-labelledby="fa-p"><h2 id="fa-p">À mesa</h2>
      <ul class="gente">${f.pessoas.map(p => `<li><button class="pes" id="p-${esc(p.id)}" data-a="pessoa" data-id="${esc(p.id)}">${pratoD(+p.dose)}<span><b>${esc(p.n)}</b><small>${esc(idadeP(p))}, ${doseP(p)}</small>${p.al?.length ? `<small class="mau">${p.al.length === 1 ? 'Alergia' : 'Alergias'}: ${esc(lig(p.al.map(a => min1(ALERGENIOS[a] || a))))}</small>` : ''}</span>${LAPIS}<span class="so-leitor">Alterar</span></button></li>`).join('')}
      <li><button class="pes nova" id="mais-p" data-a="pessoa">${pratoD(0)}<b>Juntar pessoa</b></button></li></ul>
      <p class="fa-n">Ao todo, <b>${num(doses())} ${doses() === 1 ? 'dose' : 'doses'}</b>. É o que acerta as quantidades da lista de compras.</p></section>
    <section class="fa-b" aria-labelledby="fa-b"><div class="fa-bt"><h2 id="fa-b">Bebé</h2><a href="#bebe">Ver o plano dele</a></div>
      ${sem ? '<div class="semd"><p>Sem estas datas não há plano de alimentos novos. Basta uma: a de nascimento, ou o primeiro dia da introdução alimentar.</p><button class="b c" id="b-poe" data-a="mudaB" data-k="nasc">Pôr a data de nascimento</button></div>' : ''}
      <ul class="tempo">${datas.map((k, i) => (i === at && !sem ? agora : '') + linha(k, L[k].d && L[k].d <= hoje() ? 'foi' : '')).join('')}${at < 0 && !sem ? agora : ''}</ul>
      <ul class="defs">${['gap', 'dois', 'risco'].map(k => linha(k)).join('')}</ul></section>
    <section class="fa-r" aria-labelledby="fa-r"><h2 id="fa-r">Refeições a planear</h2>
      <div class="plan7"><div class="ln ld" aria-hidden="true"><span></span><span class="d7">${SEMANA.map(n => `<span>${n[0]}</span>`).join('')}</span><span></span></div>
      ${refs('fp', 'Pequeno-almoço', f.peq ? 'todos os dias' : 'não entra no plano', () => f.peq, 'peq', 'Planear os pequenos-almoços')}
      ${refs('fa', 'Almoço', f.almocos ? 'todos os dias' : 'só ao fim de semana', i => i > 4 || f.almocos, 'almocos', 'Planear os almoços de segunda a sexta')}
      ${refs('', 'Jantar', 'todos os dias', () => true)}</div>
      <div class="dobS"><span><b id="dob-t">Fazer a dobrar</b><small>${f.dobrar ? 'Nas sugestões, um prato que se aguenta bem fica também para o jantar do dia seguinte, de segunda a sexta. Nesse dia é só aquecer.' : 'As sugestões trazem um prato diferente em cada jantar.'}</small></span><div class="modo leve" role="group" aria-labelledby="dob-t">${[[0, 'Nunca'], [1, '1 vez'], [2, '2 vezes']].map(([n, t]) => `<button id="dob-${n}" data-a="vezesD" data-n="${n}" aria-pressed="${+f.dobrar === n}">${t}${n ? '<span class="so-leitor"> por semana</span>' : ''}</button>`).join('')}</div></div></section>
    <section class="fa-e" aria-labelledby="ev-t"><h2 id="ev-t">Ingredientes de fora</h2><p>O que a família não quer. As receitas que levam algum deles não são sugeridas.</p>
      ${ev.length ? `<ul class="chips evs">${ev.map((e, i) => `<li><button class="chip" id="ev-${i}" data-a="tiraev" data-n="${i}" aria-label="Tirar ${esc(e)} desta lista">${esc(e)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></li>`).join('')}</ul>` : ''}
      <form class="junta" data-f="evitar"><input class="campo" id="ev-n" aria-labelledby="ev-t" maxlength="60" autocomplete="off" placeholder="${ev.length ? 'Outro ingrediente' : 'Por exemplo, pimento'}"><button class="b">Juntar</button></form>
      ${ev.length ? `<p class="fa-n">${fora ? `${fora === 1 ? 'Uma receita fica' : fora + ' receitas ficam'} de fora das sugestões.` : 'Nenhuma receita leva estes ingredientes.'}</p>` : ''}</section>
    <section class="fa-d" aria-labelledby="fa-d"><div><h2 id="fa-d">Cópia dos dados</h2><p>${online ? 'Para trazeres o que tens no claude.ai, ou para guardares uma cópia da família, do plano, dos registos do bebé e das receitas.' : 'Serve para passar a família, o plano, os registos do bebé e as receitas para outro aparelho.'}${modo === 'local' ? ` <b>Os dados ficam guardados só neste navegador.</b>${FALTA[Nuvem.falta] ? ` ${FALTA[Nuvem.falta]}` : ''}` : ''}</p></div><div class="acoes"><button class="b" id="cp-d" data-a="copiadados">Copiar os dados</button><button class="b" id="cl-d" data-a="coladados">${online ? 'Colar dados' : 'Colar dados de outro aparelho'}</button></div></section>
    ${online ? `<section class="fa-d" aria-labelledby="fa-o"><div><h2 id="fa-o">Dados online</h2><p>O plano é o mesmo em todos os aparelhos onde se escreveu o código da família. Quem mudar alguma coisa vê-a aparecer nos outros em poucos segundos.</p>${porJuntar().length ? '<p>Este aparelho ainda tem dados de antes de haver código.</p>' : ''}</div><div class="acoes">${porJuntar().length ? '<button class="b" id="ja" data-a="juntaAntigos">Juntar o que falta</button>' : ''}<button class="b" id="sair" data-a="sair">Sair deste aparelho</button></div></section>` : ''}</div>`;
  }
};
const liEv = e => `<li><span><b>${e.q}</b><em>${e.ate}</em></span><span>${e.p}</span></li>`;
// De que prato ou sopa da família sai um alimento nesse dia; vazio se não sair de nenhum
const origem = (d, a) => { const x = refsB(d).flatMap(y => [[y.s, y.d], [y.r, y.d]]).find(([r]) => r?.bf.includes(a) && (!A[a].al || !ementa(d)?.prova.includes(a))); return x ? x[0].n + (x[1] < d ? ', na véspera' : '') : prato(d, 'peq')?.bf.includes(a) ? prato(d, 'peq').n : prato(d, 'almoco')?.bf.includes(a) ? prato(d, 'almoco').n : ''; };
// Página Família: ler é o normal; cada coisa altera-se numa folha à parte e só muda ao guardar
const longa = s => fmt(s, { day: 'numeric', month: 'long', year: 'numeric' }), num = n => n.toLocaleString('pt-PT', { maximumFractionDigits: 2 });
const LAPIS = '<svg class="lapis" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4.500L16 4.500l3.500 3.500L9.500 18zM13.500 7l3.500 3.500"/></svg>';
const DOSES = [[.5, 'Meia', 'meia dose'], [.75, 'Três quartos', 'três quartos de dose'], [1, 'Inteira', 'dose inteira'], [1.25, 'Reforçada', 'dose reforçada']];
const doseP = p => DOSES.find(d => d[0] === +p.dose)?.[2] || `${num(+p.dose || 0)} doses`;
// O lugar de cada um à mesa: a dose vê-se na parte do prato que está cheia
const pratoD = n => { const a = Math.min(n, 1) * 2 * Math.PI, r = 11; return `<svg class="pda" viewBox="0 0 58 40" aria-hidden="true"><path class="talher" d="M3 5v7a3.500 3.500 0 0 0 7 0V5M6.500 5v30M52 35V5c4 3 4.500 10 3 16h-3"/><circle class="bordo" cx="30" cy="20" r="17"/>${!n ? '<path d="M30 14v12M24 20h12"/>' : n >= 1 ? `<circle class="comida" cx="30" cy="20" r="${n > 1 ? 15 : r}"/>` : `<path class="comida" d="M30 20V${20 - r}A${r} ${r} 0 ${n > .5 ? 1 : 0} 1 ${(30 + r * Math.sin(a)).toFixed(2)} ${(20 - r * Math.cos(a)).toFixed(2)}z"/>`}</svg>`; };
const FALTA = { base: 'Para os ter em todos os aparelhos, falta ligar a base de dados Neon ao projeto no Vercel.', codigo: 'Para os ter em todos os aparelhos, falta a variável CODIGO_FAMILIA no Vercel.', 'codigo-fraco': 'O código da família no Vercel é fraco: precisa de 8 letras ou números, e não pode ter só números.' };
const idadeP = p => { const i = String(p.i ?? '').trim(), t = /^\d+$/.test(i) ? `${i} ${i === '1' ? 'ano' : 'anos'}` : i; return p.t === 'adulto' ? 'Adulto' + (t ? ', ' + t : '') : t || 'Criança'; };
const listaEv = () => String(fam().evitar || '').split(',').map(x => x.trim()).filter(Boolean);
const foraEv = () => receitas().filter(r => conflitos(r).some(c => c.startsWith('a evitar: '))).length;
// Definições do bebé: [valor guardado, nome, explicação]
const OPB = {
  gap: [['1', 'Todos os dias', 'Nos dias de alergénio, a novidade é só ele.'], ['2', 'De 2 em 2 dias', ''], ['3', 'De 3 em 3 dias', ''], ['4', 'De 4 em 4 dias', '']],
  peq: [['6', 'Assim que puder ter os 4 grupos', 'Ferro, vitamina C, energia e gordura.'], ['7', 'A partir dos 7 meses', ''], ['8', 'A partir dos 8 meses', ''], ['9', 'A partir dos 9 meses', ''], ['99', 'Ainda não', '']],
  dois: [['1', 'Um, ao jantar', 'Janta com a família: a mesma sopa e o mesmo prato.'], ['a', 'Um, ao almoço', 'O vosso almoço ou, se não houver, o jantar da véspera guardado antes do sal.'], ['2', 'Dois, ao almoço e ao jantar', 'Quando já aceita bem a comida.']],
  risco: [['nao', 'Não', ''], ['sim', 'Sim, e ainda não falámos com o médico', 'Os alergénios ficam em pausa até haver orientação.'], ['medico', 'Sim, e o médico já orientou os alergénios', 'Os alergénios entram no plano.']]
};
const valB = k => { const b = fam().bebe; return k === 'gap' ? String(+b.gap) : k === 'peq' ? String(mesPeq()) : k === 'dois' ? (b.dois ? '2' : b.um === 'almoco' ? 'a' : '1') : k === 'risco' ? (!b.risco ? 'nao' : b.medico ? 'medico' : 'sim') : b[k] || ''; };
const poeB = (b, k, v) => { if (k === 'gap' || k === 'peq') b[k] = +v; else if (k === 'dois') { b.dois = v === '2' ? b.dois || hoje() : null; b.um = v === 'a' ? 'almoco' : null; } else if (k === 'risco') { b.risco = v === 'nao' ? null : true; b.medico = v === 'medico' ? true : null; } else b[k] = v || null; };
// Como cada definição se lê na página: l = nome, v = valor, n = nota, d = dia em que acontece
function linhasB() {
  const b = fam().bebe, sem = semData(), ini = sem ? null : inicioB(), n = ini && dif(hoje(), ini), op = k => OPB[k].find(o => o[0] === valB(k))?.[1] || valB(k);
  const quando = !ini ? '' : n > 1 ? `Faltam ${n} dias` : n === 1 ? 'É amanhã' : n === 0 ? 'É hoje' : n === -1 ? 'Começou ontem' : `Começou há ${-n} dias`;
  const dp = b.nasc && mesPeq() < 99 ? [fazM(b.nasc, mesPeq()), ini].sort().pop() : null, com = fam().pessoas.filter(p => p.al?.length).map(p => p.n);
  return {
    nasc: { l: 'Data de nascimento', v: b.nasc ? longa(b.nasc) : 'Por indicar', n: b.nasc || mesesEm(hoje()) == null ? '' : 'A idade é aproximada até pores a data.', d: b.nasc },
    inicio: { l: 'Primeiro dia da introdução alimentar', v: ini ? longa(ini) : 'Por indicar', n: !ini ? '' : b.inicio ? quando + (n > 0 && ini === seisM() ? '. Nesse dia faz 6 meses.' : '') : 'Proposta da app, por confirmar', d: ini },
    peq: { l: 'Pequeno-almoço do bebé', v: op('peq'), n: dp && mesPeq() > 6 ? `${dp <= hoje() ? 'Desde' : dp > fazM(b.nasc, mesPeq()) ? 'A partir de' : `Faz ${mesPeq()} meses a`} ${longa(dp)}` : '', d: dp },
    gap: { l: 'Alimento novo', v: op('gap'), n: 'Entre dois alergénios passam sempre pelo menos 3 dias.' },
    dois: { l: 'Pratinhos por dia', v: op('dois'), n: b.dois ? `Desde ${longa(b.dois)}` : 'Quando aceitar bem a comida, passa a dois.' },
    risco: { l: 'Eczema no bebé, ou alergias, asma ou rinite na família', v: !b.risco ? 'Não' : b.medico ? 'Sim, com orientação do médico' : 'Sim, alergénios em pausa', n: b.risco ? b.medico ? '' : 'A app não propõe alergénios até o médico orientar.' : com.length ? `Há alergias na família (${lig(com)}). Confirma esta resposta.` : '', mau: b.risco ? !b.medico : com.length > 0 }
  };
}
// Faz as contas com uma definição do bebé ainda por guardar e volta a pôr tudo como estava
function comBebe(k, v, f) {
  const era = S.settings.familia, x = structuredClone(fam()); poeB(x.bebe, k, v); S.settings.familia = x; solta();
  try { return f(); } finally { if (era) S.settings.familia = era; else delete S.settings.familia; solta(); }
}
function contasB() {
  if (semData()) return {};
  const B = bebe(), c = Object.entries(B.cal), ja = Object.keys(B.intro).length, al = c.find(([, x]) => x.some(i => A[i].al)), pausa = 'em pausa', ini = B.inicio > hoje() ? B.inicio : hoje();
  const ds = [...new Set(CEDO.map(i => A[i].al))].filter(g => !B.alr.has(g)).map(g => ALIMENTOS.filter(a => a.al === g && B.sim[a.id]).map(a => B.sim[a.id]).sort()[0]), fim = [...ds].sort().pop();
  let pq = mesPeq() === 99 ? 'ainda não' : '';
  for (let i = 0; !pq && i < 200; i++) { const d = mais(ini, i); if (peqB(d) && pequenoB(d, ementa(d))) pq = curta(d); }
  return {
    [ja ? 'Próximo alimento novo' : 'Primeira refeição']: c[0] ? curta(c[0][0]) : 'tudo provado',
    [ps1(B) ? 'Próximo alergénio' : 'Primeiro alergénio']: B.travaAl ? pausa : al ? `${curta(al[0])}, ${curtoA(al[1].find(i => A[i].al))}` : 'todos provados',
    'Todos os alergénios provados': B.travaAl ? pausa : ds.every(Boolean) ? (fim && fim >= hoje() ? 'até ' + curta(fim) : 'já provados') : 'sem data prevista',
    'Alimentos novos em 30 dias': String(c.filter(([d]) => c[0] && dif(c[0][0], d) < 30).reduce((s, [, x]) => s + x.length, 0)),
    'Primeiro pequeno-almoço': pq || 'sem data prevista'
  };
}
const ps1 = B => B.ps.some(t => A[t.a].al);
const SAIB = { nasc: ['Primeira refeição', 'Primeiro pequeno-almoço'], inicio: ['Primeira refeição', 'Primeiro alergénio', 'Todos os alergénios provados'], gap: ['Alimentos novos em 30 dias'], peq: ['Primeiro pequeno-almoço'], risco: ['Primeiro alergénio', 'Próximo alergénio', 'Todos os alergénios provados'], dois: [] };
// O que não deixa guardar uma data
function erroB(k, v) {
  if (!v || !['nasc', 'inicio'].includes(k)) return '';
  const b = fam().bebe, n = k === 'nasc' ? v : b.nasc, i = k === 'inicio' ? v : b.inicio;
  if (k === 'nasc' && v > hoje()) return 'Este dia ainda não chegou. Confirma o ano.';
  if (Math.abs(dif(k === 'inicio' && n ? n : hoje(), v)) > 1096) return 'Confirma o ano.';
  if (n && i && dif(n, i) < 119) return k === 'inicio' ? 'Antes das 17 semanas o bebé só deve beber leite. Escolhe um dia mais tarde.' : `Com esta data, o primeiro dia da introdução alimentar (${longa(i)}) ficava antes das 17 semanas. Muda primeiro esse dia.`;
  return '';
}
const lerB = () => $('#bf') ? $('#bf').value : $('#folha input[name=bo]:checked')?.value ?? valB(F.arg.k);
// Mostra, antes de guardar, o que a escolha faz ao plano
function mostraB() {
  const { k } = F.arg, v = lerB(), er = erroB(k, v), h = $('#bh'), s6 = seisM(), dia = v && !er ? mai1(fmt(v, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + '. ' : '';
  if (h) {
    h.className = er ? 'erro' : '';
    h.textContent = er || (k === 'nasc' ? (v ? comBebe(k, v, () => { const m = mesesEm(hoje()), s = seisM(); return `${dia}Tem ${m} ${m === 1 ? 'mês' : 'meses'} e ${s > hoje() ? 'faz' : 'fez'} 6 meses a ${longa(s)}.`; }) : 'Sem esta data, a app não sabe a idade dele.')
      : !v ? (s6 ? `Sem data, a app conta com ${longa(comBebe(k, '', inicioB))}.` : 'Sem esta data nem a de nascimento, não há plano de alimentos novos.')
      : dia + (!s6 ? '' : v === s6 ? 'É o dia em que faz 6 meses.' : v < s6 ? 'Ainda não tem 6 meses nesse dia: confirma com o pediatra.' : ''));
  }
  const t = $('#bv'); if (!t) return; if (er) { t.innerHTML = ''; return; }
  const a = contasB(), d = comBebe(k, v, contasB), ks = [...new Set([...Object.keys(a), ...Object.keys(d)])], mudou = ks.some(x => a[x] !== d[x]), l = ks.filter(x => a[x] !== d[x] || SAIB[k].includes(x));
  t.innerHTML = !l.length ? (Object.keys(d).length ? '' : '<p>Sem datas não há plano de alimentos novos.</p>') : `<h3>${mudou ? 'O que muda no plano' : 'O plano agora'}</h3><dl>${l.map(x => `<div class="${a[x] !== d[x] ? 'mudou' : ''}"><dt>${x}</dt><dd>${a[x] === d[x] ? d[x] : `${a[x] ? `<s><span class="so-leitor">Era </span>${a[x]}</s> ` : ''}<b>${d[x] ? `<span class="so-leitor">passa a </span>${d[x]}` : 'sem plano'}</b>`}</dd></div>`).join('')}</dl>${mudou ? '<p>Os pratos guardados no calendário e os registos do bebé ficam como estão.</p>' : ''}`;
}
const notaAl = a => a.al ? `<p class="nota"><b>Alergénio: ${min1(ALERGENIOS[a.al])}</b><span>Muito pouco da primeira vez, em casa e de dia. Fica por perto, não estreies mais nada nesse dia e espera 3 dias até ao próximo alergénio. Se o bebé tem eczema grave ou outra alergia, fala antes com o médico.</span></p>` : '';
const botoesRes = (id, d) => Object.entries(RES).map(([k, n]) => `<button class="b ${k === 'gostou' ? 'c' : k === 'reacao' ? 'm' : ''}" data-a="regista" data-id="${id}" data-r="${k}" data-d="${d}">${n}</button>`).join('');
// Página Receitas: uma secção por tipo de prato, pela ordem do dia. As sopas têm a sua, seja qual for o tipo.
const SECR = { peq: 'Pequenos-almoços', sopa: 'Sopas', carne: 'Carne', aves: 'Aves', peixe: 'Peixe', veg: 'Vegetariano', outro: 'Outros' };
const RELOGIO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
const secR = r => cat(r) !== 'peq' && eSopa(r) ? 'sopa' : cat(r);
const chipsR = () => { const ha = new Set(receitas().flatMap(r => [cat(r), secR(r)])); return [['', 'Todas'], ...Object.entries(SECR).filter(([k]) => ha.has(k) || V.t === k)].map(([k, n]) => `<button class="chip ${k ? 'e-' + k : ''}" id="t-${k}" data-a="tipo" data-t="${k}" aria-pressed="${V.t === k}">${k ? '<span class="cor"></span>' : ''}${n}</button>`).join('') + chipAF(V.t, 'tipo', 't'); };
function cartaoR(r, sec) {
  const c = cat(r), cf = conflitos(r);
  return `<li><button class="cr c-${c}" id="cr-${esc(r.id)}" data-a="ver" data-id="${esc(r.id)}">${sec === c ? '' : etiq(c)}<b>${esc(r.n)}</b>${r.minha && !r.bb ? '<span class="pver">Por verificar para o bebé</span>' : ''}${cf.length ? `<span class="mau">Não serve, ${esc(cf.join('; '))}</span>` : ''}<span class="crp">${r.min ? `<span>${RELOGIO}${esc(r.min)} min</span>` : ''}${r.minha ? '<span>Tua</span>' : ''}${temAF(r) && !/airfryer/i.test(r.n) ? `<span class="taf">${FRITA}Também na airfryer</span>` : ''}${dobra(r) ? `<span class="taf">${TACHO}Para dois dias</span>` : ''}${media(r.id)}</span></button></li>`;
}
function seccoesR() {
  const x = semAc(V.q.trim()), l = receitas().filter(r => doTipo(r, V.t) && (!x || txtR(r).includes(x)));
  if (!l.length) return `<div class="sug vazioR" role="status"><p><b>Nenhuma receita${V.t ? V.t === 'af' ? ' para a airfryer' : V.t === 'd2' ? ' que dê para dois dias' : ` em ${SECR[V.t]}` : ''}${x ? ` com "${esc(V.q.trim())}"` : ''}.</b> Procura outro prato ou ingrediente, ou junta uma receita tua.</p><button class="b" id="limpa-r" data-a="limpaR">Ver todas as receitas</button></div>`;
  return Object.entries(SECR).map(([k, n]) => { const g = l.filter(r => secR(r) === k).sort((a, b) => !!conflitos(a).length - !!conflitos(b).length || antesAF(a, b, V.t)); return g.length ? `<section class="secr" aria-labelledby="sr-${k}"><h2 id="sr-${k}"><span class="sic e-${k}">${icone(k)}</span>${n} <small>${g.length}<span class="so-leitor"> ${g.length === 1 ? 'receita' : 'receitas'}</span></small></h2><ul>${g.map(r => cartaoR(r, k)).join('')}</ul></section>` : ''; }).join('');
}
// Que receitas cabem em cada refeição; largar uma sopa no jantar põe-na como sopa desse jantar
const cabeR = (r, m) => m === 'peq' ? r?.t === 'peq' : m === 'sopa' ? r?.t !== 'peq' && eSopa(r) : r?.t !== 'peq';
function listaR(q, t, acao, extra = '') {
  const x = semAc(q), l = receitas().filter(r => (acao !== 'poe' || (cabeR(r, F?.arg.m) && !(F?.arg.m === 'jantar' && r.t === 'sopa'))) && doTipo(r, t) && (!x || txtR(r).includes(x)));
  // Se o bebé come desta refeição, vêm primeiro os pratos que ele já pode comer quase inteiros
  const { d, m } = acao === 'poe' ? F.arg : {}, bb = d && d >= hoje() && !semData() && ((m === 'sopa' || m === 'jantar') ? comeB(d, 'jantar') : m === 'almoco' && comeB(d, m)), E = bb && estadoB(d), hj = bb && devido(E, d);
  const ok = a => !!E.sim[a] || (!!hj.fixo?.includes(a) && !A[a].al), pode = a => !hj.fixo && hj.pode.some(x => x.id === a && !x.al), c = new Map(bb ? l.map(r => [r, r.bf.length ? custoB(r, ok, pode) : 9]) : []);
  const serve = l.map(r => [conflitos(r), r]).sort((a, b) => !!a[0].length - !!b[0].length || (bb ? c.get(a[1]) - c.get(b[1]) : 0));
  return serve.map(([c, r]) => `<button class="cartao" data-a="${acao}" data-id="${esc(r.id)}" ${extra}>${etiq(cat(r))}<b>${esc(r.n)}</b><small>${r.min ? `${esc(r.min)} min` : ''}${r.minha ? ' · tua' : ''}${r.minha && !r.bb ? ' · por verificar para o bebé' : ''}${dobra(r) ? ' · dá para dois dias' : ''} ${media(r.id)}</small>${bb ? (x => x ? `<small class="bbs">Bebé: ${esc(x)}</small>` : '')(comoCome(r, ok, pode)) : acao === 'poe' && m === 'peq' && d >= inicioB() ? (x => x.length ? `<small style="display:block">Bebé: ${esc(lig(x.map(curtoA)))}</small>` : '')(partilha(r, d).sabe) : ''}${c.length ? `<small class="al">Não serve, ${esc(c.join('; '))}</small>` : ''}</button>`).join('') || '<p>Nenhuma receita com esses termos.</p>';
}

/* ---------- fazer a dobrar ---------- */
const DICA2 = () => `Guarda no frigorífico em menos de 2 horas e aquece até fumegar, uma só vez.${semData() ? '' : ' A parte do bebé dos dois dias tira-se antes do sal.'}`;
// Na folha de uma refeição: pôr o prato também no dia seguinte ou, se já lá está, o que isso quer dizer
function doisDias(d, m) {
  const r = prato(d, m), t = panela(d, m), am = mais(d, 1); if (!r || d < hoje() || m === 'peq' || m === 'sopa') return '';
  if (jaFeito(d, m)) return `<div class="adi"><b>É só aquecer</b><p>Cozinha-se ${quandoP(t)}, a dobrar. ${esc(comoD(r))}</p></div>`;
  const x = t.us.slice(1); if (x.length) return `<div class="adi"><b>${TACHO}Faz a dobrar</b><p>Chega também para ${lig(x.map(diaP))}. ${esc(guardaD(r))} ${DICA2()}</p><div class="acoes">${x.map(u => `<button class="b" data-a="escolhe" data-d="${u.d}" data-m="${u.m}">Mudar o prato de ${diaP(u)}</button>`).join('')}</div></div>`;
  if (!dobra(r)) return '';
  return `<div class="adi"><b>${TACHO}Dá para dois dias</b><p>Faz a dobrar e, ${quandoP({ d: am })}, é só aquecer.</p><div class="acoes">${['almoco', 'jantar'].filter(y => refeicoes(am).includes(y)).map(y => { const q = plano1(am, y); return `<span class="ou2"><button class="b c" id="d2-${y}" data-a="dobrar" data-d="${d}" data-m="${m}" data-y="${y}">Pôr também no ${min1(NR[y])} de ${nomeD(am).toLowerCase()}</button>${q ? `<small>No lugar de: ${esc(nomeP(q))}</small>` : ''}</span>`; }).join('')}</div></div>`;
}
// Na receita: diz se dá para dois dias, e deixa mudar isso
const notaD = (r, d) => r.t === 'peq' || eSopa(r) ? '' : dobra(r) ? `<div class="adi"><b>${TACHO}Dá para dois dias</b><p>Faz a dobrar e no dia seguinte é só aquecer. ${esc(guardaD(r))} ${DICA2()} ${esc(comoD(r))}</p><div class="acoes"><button class="b t" id="d2-t" data-a="marcaD" data-id="${esc(r.id)}" data-d="${d || ''}">Cá em casa não dá para dois dias</button></div></div>` : `<div class="acoes"><button class="b t" id="d2-t" data-a="marcaD" data-id="${esc(r.id)}" data-d="${d || ''}">Este prato também dá para dois dias</button></div>`;

/* ---------- folhas (janelas) ---------- */
let F = null;
const folha = {
  escolhe: ({ d, m }) => { const p = plano1(d, m); const r = p && receita(p.r); return [`${m === 'sopa' ? 'Sopa do jantar' : NR[m]}, ${fmt(d, { weekday: 'long', day: 'numeric' })}`, `${m === 'sopa' ? '<p>Todos os jantares têm sopa. Cada panela sugerida dá para dois jantares seguidos.</p>' : ''}${p ? `<div class="acoes"><b style="flex:1 1 100%">Agora: ${esc(nomeP(p))}</b>${r ? `<button class="b" data-a="ver" data-id="${esc(p.r)}" data-d="${d}">Ver receita</button>` : ''}${m !== 'sopa' ? `<button class="b m" data-a="tira" data-d="${d}" data-m="${m}">Tirar</button>` : S.plan[d + '_sopa'] && d >= hoje() ? `<button class="b" data-a="tira" data-d="${d}" data-m="sopa">Voltar à sugestão</button>` : ''}</div>${r && d <= hoje() && S.plan[d + '_' + m] ? estrelas(p.r) + '<h3>Trocar por</h3>' : ''}` : ''}${doisDias(d, m)}
    <div class="acoes">${m === 'sopa' ? '' : '<button class="b" data-a="poe" data-id="@sobras">Sobras</button><button class="b" data-a="poe" data-id="@fora">Fora de casa</button>'}<button class="b" data-a="comTenho" data-d="${d}" data-m="${m}">Cozinhar com o que tenho</button></div>
    <input class="campo" type="search" id="fq" data-i="fq" placeholder="Procurar, ou escrever ${m === 'sopa' ? 'outra sopa' : 'outro prato'}" aria-label="Procurar ${m === 'sopa' ? 'sopa' : 'prato'}" autocomplete="off"><div id="lista-f">${listaR('', '', 'poe')}</div>`]; },
  dia: ({ d }) => [mai1(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })), `<div class="diaf">${linhasDia(d)}</div>${Preparar.noCalendario(d)}${V.modo === 'mes' ? `<div class="acoes"><button class="b" data-a="verSem" data-d="${d}">Ver esta semana</button></div>` : ''}`],
  // O que trocar numa semana guardada para o bebé comer quase o mesmo. Só muda o que a família deixar marcado.
  trocas: ({ s, T }) => {
    const ve = ds => Object.fromEntries(ds.map(d => [d, resumoB(ementa(d)).join('. ')])), ds = T.l.map(p => p.d); if (!T.l.length) return ['Trocas para o bebé', '<p>Nesta semana não há nada a trocar.</p>'];
    const a = ve(ds), b = comoSe(poeT(T.l), { [s]: soR(T.resto) }, () => ve(ds));
    return ['Trocas para o bebé', `<form data-f="trocas" class="fb" style="padding:0"><p>Estes jantares já estavam guardados e levam pouco do que o bebé come nesses dias. Podes trocá-los por outros que ele come quase iguais. O que não trocares fica, e a app adapta-lhe o prato.</p>
    <div>${T.l.map((p, i) => `<label class="esc1"><input type="checkbox" id="tb-${i}" checked><span><small>${nomeD(p.d)}, ${curta(p.d)}</small><b>${esc(nomeP(p))}</b><small>No lugar de: ${esc(nomeP(p.era))}</small><small class="bbs">Bebé: ${esc(min1(b[p.d]))}</small><small>Agora: ${esc(min1(a[p.d]))}</small></span></label>`).join('')}</div>
    <div class="acoes"><button class="b p" id="tb-ok">Trocar os marcados</button><button class="b" type="button" data-a="semTrocas">Deixar como está</button></div></form>`]; },
  por: ({ id, s = V.modo === 'mes' ? seg(V.mes === hoje().slice(0, 7) ? hoje() : V.mes + '-01') : V.s }) => { const r = receita(id); if (!r) return ['Receita apagada', '<p>Esta receita já não existe.</p>']; const ms = r.t === 'peq' ? ['peq'] : r.t === 'sopa' ? ['sopa'] : ['almoco', 'jantar'];
    return [r.n, `<p>${etiq(cat(r))} ${r.min ? esc(r.min) + ' minutos' : ''}</p><div class="acoes"><button class="b" data-a="ver" data-id="${esc(id)}" data-d="${s > hoje() ? s : hoje()}">Ver receita</button></div><div class="cab" style="margin:0;align-items:center"><div style="flex:1 1 180px"><h3>Em que dia?</h3><p style="margin:0">${curta(s)} a ${curta(mais(s, 6))}</p></div><div class="acoes"><button class="b i" data-a="porS" data-id="${esc(id)}" data-s="${mais(s, -7)}" aria-label="Semana anterior">‹</button><button class="b i" data-a="porS" data-id="${esc(id)}" data-s="${mais(s, 7)}" aria-label="Semana seguinte">›</button></div></div><div class="ondep">${diasSem(s).map(d => `<div><b>${nomeD(d)} <span>${de(d).getDate()}</span></b>${ms.map(m => { const p = plano1(d, m), x = p && receita(p.r); return `<button class="cel ${p ? 'c-' + (cat(x) || 'outro') : 'vazia'}" data-a="poeem" data-id="${esc(id)}" data-d="${d}" data-m="${m}"><small>${p ? `${NR[m]}, troca` : NR[m]}</small>${p ? `<span>${esc(nomeP(p))}</span>` : '<span>Pôr aqui</span>'}</button>`; }).join('')}</div>`).join('')}</div>`]; },
  ver: ({ id, d }) => { const r = receita(id); if (!r) return ['Receita apagada', '<p>Esta receita já não existe.</p>']; const onde = d && ['almoco', 'jantar', 'sopa'].find(m => prato(d, m)?.id === id), t = onde && panela(d, onde), nv = t ? t.us.length : 1, k = doses() / 4 * nv, c = conflitos(r), dia = d || hoje(), P = partilha(r, dia), al = r.al.map(a => min1(ALERGENIOS[a] || a));
    return [r.n, `<p>${etiq(cat(r))} ${r.min ? `${esc(r.min)} minutos. ` : ''} ${al.length ? 'Contém ' + esc(lig(al)) + '.' : r.minha ? 'Sem alergénios indicados.' : 'Sem os alergénios principais.'}</p>${c.length ? `<p class="nota mau">Não serve, ${esc(c.join('; '))}</p>` : ''}
    ${r.minha && r.bb !== 'sim' ? `<div class="nota"><b>Para o bebé</b><span>${r.bb === 'nao' ? `Só para a família. ${esc(r.porque || '')}` : 'Ainda não verificaste esta receita para ele. Até lá, a app não lhe dá nada dela.'}</span><div class="acoes"><button class="b ${r.bb ? '' : 'c'}" data-a="verifica" data-id="${esc(id)}">${r.bb ? 'Rever' : 'Verificar para o bebé'}</button></div></div>` : `<div class="nota"><b>Para o bebé</b>${avisosR(r).map(x => `<span>${esc(x)}</span>`).join('')}${P.mix.length ? `<span><b>Ainda não.</b> Leva ${esc(lig(P.mix.map(a => min1(ALERGENIOS[a]))))} misturado, que ele ainda não provou.</span>` : P.sabe.length ? `<span>${r.t === 'peq' ? 'Pode comer, sem açúcar nem mel' : 'Tira antes do sal'}: ${esc(lig(P.sabe.map(curtoA)))}, ${faseEm(dia).curto}.</span>` : '<span>Ainda não há aqui nada que o bebé já tenha provado.</span>'}${P.nao.length ? `<span>Por provar: ${esc(lig(P.nao.map(curtoA)))}.</span>` : ''}${P.pro.length ? `<span><b>Não dar: ${esc(lig(P.pro.map(curtoA)))}.</b></span>` : ''}${r.minha ? `<div class="acoes"><button class="b t" data-a="verifica" data-id="${esc(id)}">Rever para o bebé</button></div>` : ''}</div>`}
    ${nv > 1 ? `<div class="adi"><b>${TACHO}${t.d === d && t.m === onde ? 'Faz para ' + nv + ' refeições' : 'É só aquecer'}</b><p>${t.d === d && t.m === onde ? `Chega também para ${lig(t.us.slice(1).map(diaP))}. As quantidades em baixo já contam com isso. ${onde === 'sopa' ? '' : esc(guardaD(r))} ${DICA2()}` : `Cozinha-se ${quandoP(t)}. ${onde === 'sopa' ? 'Aquece-a até ferver.' : esc(comoD(r))}`}</p></div>` : ''}
    ${r.ing.length ? `<h3>Ingredientes para a família${nv > 1 ? `, para ${nv} refeições` : ''}</h3><ul class="ings">${r.ing.map(([n, q, u]) => `<li>${esc(n)}${q ? ', ' + esc(qt(arred(q * k, u), u)) : ''}</li>`).join('')}</ul>` : ''}${r.passos.length ? `<h3>Preparação</h3><ol>${r.passos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
    ${temAF(r) ? `<div class="adi"><b>${r.af === true || r.minha ? 'Na airfryer' : 'Também dá na airfryer'}</b>${typeof r.af === 'string' ? `<p>${esc(r.af)}</p>` : ''}<p>${esc(DICA_AF)}</p></div>` : ''}
    ${Preparar.naReceita(r)}${nv > 1 ? '' : notaD(r, d)}
    ${r.ideia ? `<p class="ideia">Ideia do blogue <a href="${esc(r.ideia[1])}">${esc(r.ideia[0])}</a>, adaptada à família e ao bebé.</p>` : ''}
    ${estrelas(id)}
    ${r.minha ? `<div class="acoes"><button class="b" data-a="edita" data-id="${esc(id)}">Editar</button><button class="b m" data-a="apagareceita" data-id="${esc(id)}">Apagar</button></div>` : ''}`]; },
  alim: ({ id, d }) => { const a = A[id], B = bebe(), dia = d && d <= hoje() ? d : hoje(), h = B.ps.filter(t => t.a === id), m = mesesEm(hoje()) ?? 6;
    return [a.n, `${(a.min || 0) > m ? `<p class="nota mau">Só a partir dos ${a.min} meses.</p>` : ''}${B.reac.has(id) ? '<p class="nota mau">Teve reação. Não voltes a dar sem falar com o médico.</p>' : ''}<div class="alimf">${bon(id)}<p>${esc(a.como)}</p></div>${notaAl(a)}
    ${B.intro[id] || B.reac.has(id) || (a.min || 0) > m ? '' : `<div class="acoes"><p style="flex:1 1 220px">${B.sim[id] ? 'Previsto para ' + curta(B.sim[id]) + '.' : semData() ? '' : 'Entra quando a família o comer, ou já a seguir, se quiseres.'}</p><button class="b" data-a="frente" data-id="${id}">Dar a seguir</button><button class="b" data-a="adia" data-id="${id}">Mais tarde</button></div>`}
    <h3>Registar</h3><label class="r">Dia<input class="campo" type="date" id="ad" max="${hoje()}" value="${dia}"></label><label class="r">Nota<input class="campo" id="an" placeholder="Comeu duas colheres" autocomplete="off"></label><div class="quad">${botoesRes(id, 'form')}</div>
    ${h.length ? `<h3>Já registado</h3><ul class="lista hist">${h.map(t => `<li><span>${curta(t.d)}</span><span>${RES[t.r] || ''}${t.nota ? '. ' + esc(t.nota) : ''}</span><button class="b t" data-a="apagaprova" data-id="${esc(t.id)}">Apagar</button></li>`).join('')}</ul>` : ''}`]; },
  servir: ({ d }) => { const e = ementa(d), tt = 'Bebé, ' + fmt(d, { weekday: 'long', day: 'numeric' });
    if (semData()) return [tt, '<p><b>Só leite.</b> Ainda não há um primeiro dia para a introdução alimentar. Quando o puseres, aparecem aqui e no calendário os alimentos novos de cada dia.</p><div class="acoes"><button class="b c" data-a="mudaB" data-k="inicio">Pôr o primeiro dia</button></div>'];
    const dia = `<div class="bb folhab">${diaBebe(d).replace(/<button class="b t" id="s-.*?<\/button>/, '')}</div>`; if (!e || !e.alm.length) return [tt, dia]; const f = faseEm(d);
    return [tt, `${dia}<h3>Como servir</h3><p>${f.textura}</p><p class="nota"><b>Sempre sentado direito e com um adulto ao lado.</b><span>Cada alimento separado no prato, sem sal. Prova tu primeiro: se não se esmaga entre a língua e o céu da boca, coze mais.</span>${sopaB(e)}${avisosB(e, d)}</p>${textoEmenta(e, d).map(([k, , , l]) => `<h3>${k}</h3><ul class="lista">${l.map(a => `<li><b>${esc(k !== 'Almoço' && k !== 'Jantar' ? mai1(curtoA(a)) : mai1(nPr(a)))}${e.novos.includes(a) ? ` ${marcaN()}` : ''}</b><span>${esc(A[a].como)}</span></li>`).join('')}</ul>`).join('')}`]; },
  reacao: ({ id }) => ['Reação registada', `<p class="nota mau"><b>Dificuldade em respirar, inchaço dos lábios, língua ou garganta, ou bebé muito mole: liga já 112.</b></p><p>Para já de dar ${esc(lig(id.split(',').map(curtoA)))}.${id.includes(',') ? ' Como foram provados juntos, só o médico pode ajudar a perceber qual deles foi.' : ''} Se forem manchas, comichão, vómitos ou diarreia, fala com o médico ou com o SNS 24: <a href="tel:808242424">808 24 24 24</a>.</p><p>A app tirou ${A[id]?.al ? `todos os alimentos com ${esc(min1(ALERGENIOS[A[id].al]))}` : id.includes(',') ? 'estes alimentos' : 'este alimento'} do plano do bebé e não propõe nada novo durante 3 dias. Anota o que viste e a que horas, para contares ao médico.</p><button class="b p" data-a="fecha">Percebi</button>`],
  pessoa: ({ id }) => { const p = fam().pessoas.find(p => p.id === id), x = p || { n: '', t: 'crianca', dose: .75, al: [] };
    return [p ? 'Alterar ' + p.n : 'Juntar pessoa', `<form data-f="pessoa" class="fb fa-f" style="padding:0"><label class="r">Nome<input class="campo" id="pn" required maxlength="40" autocomplete="off" value="${esc(x.n)}"></label>
    <div class="par"><fieldset><legend>Adulto ou criança</legend><div class="duas">${[['adulto', 'Adulto'], ['crianca', 'Criança']].map(([v, n]) => `<label><input type="radio" name="pt" id="pt-${v}" value="${v}" ${(x.t === 'adulto') === (v === 'adulto') ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
    <label class="r">Idade, em anos<input class="campo" id="pi" inputmode="numeric" maxlength="12" autocomplete="off" value="${esc(x.i ?? '')}" placeholder="Opcional"></label></div>
    <fieldset><legend>Dose</legend><div class="dos">${DOSES.map(([v, n]) => `<label><input type="radio" name="pd" id="pd-${v * 100}" value="${v}" ${+x.dose === v ? 'checked' : ''}><span>${pratoD(v)}${n}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Alergias</legend><p>As receitas com estes ingredientes deixam de ser sugeridas.</p><div class="chips" id="pal">${Object.entries(ALERGENIOS).map(([k, n]) => `<button type="button" class="chip" id="pal-${k}" data-a="alergia" data-k="${k}" aria-pressed="${(x.al || []).includes(k)}">${n}</button>`).join('')}</div></fieldset>
    <div class="fimv"><div class="acoes"><button class="b p" id="pok">${p ? 'Guardar' : 'Juntar à família'}</button><button class="b" type="button" data-a="fecha">Cancelar</button>${p && fam().pessoas.length > 1 ? `<button class="b t m" type="button" id="ptira" data-a="tirapessoa" data-id="${esc(p.id)}">Tirar da família</button>` : ''}</div></div></form>`]; },
  mudaB: ({ k }) => { const L = linhasB()[k], v = valB(k), data = !OPB[k];
    return [L.l, `<form data-f="bebeD" class="fb fa-f" style="padding:0">${data ? `<div><label class="r">Dia<input class="campo" type="date" id="bf" value="${esc(v || (k === 'inicio' && !semData() ? inicioB() : ''))}"></label><p id="bh" role="status"></p>${v ? '<button class="b t" type="button" id="blimpa" data-a="limpaB">Tirar esta data</button>' : ''}</div>`
      : `<div class="opc" role="radiogroup" aria-labelledby="folha-t">${OPB[k].map(([o, n, t]) => `<label><input type="radio" name="bo" id="bo-${o}" value="${o}" ${o === v ? 'checked' : ''}><span><b>${n}</b>${t ? `<small>${t}</small>` : ''}</span></label>`).join('')}</div>${k === 'gap' ? `<p>${L.n}</p>` : ''}`}
    <div id="bv" class="bv" aria-live="polite"></div><div class="fimv"><div class="acoes"><button class="b p" id="bok">Guardar</button><button class="b" type="button" data-a="fecha">Cancelar</button></div></div></form>`]; },
  primeira: () => { const n = antigos().length; return ['Está ligado', `<p>Os dados da família já ficam online, mas ainda não há lá nada. De onde queres começar?</p>
    <div class="opc">${n ? '<button class="b p" data-a="juntaAntigos">Usar o que já tenho neste aparelho</button>' : ''}<button class="b ${n ? '' : 'p'}" data-a="coladados">Colar os dados do claude.ai ou de outro aparelho</button><button class="b" data-a="fecha">Começar do zero</button></div>
    <p>Para trazer os do claude.ai: abre lá a app, vai a Família e toca em "Copiar os dados". O que lá está não muda.</p>`]; },
  sair: () => ['Sair deste aparelho', `<p>Os dados da família continuam online. Este aparelho deixa de os mostrar até voltares a escrever o código.</p>${Nuvem.porEnviar() ? '<p class="mau">Há alterações que ainda não seguiram por falta de ligação. Se saíres agora, perdem-se.</p>' : ''}<div class="acoes"><button class="b p" data-a="sai">Sair</button><button class="b" data-a="fecha">Ficar</button></div>`],
  coladados: () => ['Colar dados', `<form data-f="dados" class="fb" style="padding:0"><p>No outro aparelho, toca em "Copiar os dados". Depois cola aqui o texto. O que tiver o mesmo dia ou o mesmo nome fica com a versão colada.</p><label class="r">Dados copiados<textarea class="campo" id="dd" required></textarea></label><button class="b p">Juntar estes dados</button></form>`],
  copiadados: ({ t }) => ['Copiar os dados', `<p>O navegador não deixou copiar sozinho. Seleciona o texto e copia-o.</p><textarea class="campo" id="dc" readonly>${esc(t)}</textarea>`],
  // Receita da família: escrita à mão, ou lida de um texto (r)
  nova: ({ id, r: lida }) => { const r = id ? receita(id) : lida || null; return [id ? 'Editar receita' : 'Juntar receita', `<form data-f="receita" class="fb" style="padding:0">${lida ? `<p>Confirma o que a app leu e corrige o que faltar.${lida.semDoses ? ' O texto não diz para quantas pessoas é: acerta as quantidades para 4.' : ''}</p>` : ''}<label class="r">Nome<input class="campo" id="rn" required value="${esc(r?.n)}"></label><div class="dois"><label class="r">Tipo<select class="campo" id="rt">${Object.entries(TIPOS).map(([k, n]) => `<option value="${k}" ${(r?.t || 'outro') === k ? 'selected' : ''}>${n}</option>`).join('')}</select><span style="font-weight:400">Ovos e leguminosas contam como vegetariano.</span></label><label class="r">Minutos<input class="campo" id="rm" inputmode="numeric" value="${esc(r?.min || '')}"></label></div>
    <label class="r">Ingredientes para 4 adultos, um por linha<textarea class="campo alto" id="ri" required placeholder="600 g pescada&#10;2 cebolas&#10;azeite&#10;sal">${esc((r?.ing || []).map(Analise.linhaIng).join('\n'))}</textarea></label><label class="r">Preparação, um passo por linha<textarea class="campo alto" id="rp">${esc((r?.passos || []).join('\n'))}</textarea></label>
    <p>A seguir, a app procura o que não serve ao bebé e mostra-te.</p><button class="b p">Guardar e verificar</button></form>`]; },
  juntar: ({ gpt }) => [gpt ? 'Colar a resposta do ChatGPT' : 'Juntar receita', `<form data-f="colar" class="fb" style="padding:0"><label class="r">${gpt ? 'Copia a resposta inteira e cola-a aqui' : 'Cola aqui o texto da receita'}<textarea class="campo alto" id="ct" required placeholder="${gpt ? '=== RECEITA ===' : 'Nome, ingredientes e preparação, de um site ou de uma mensagem'}"></textarea></label>${gpt ? '' : '<p>Cola o texto, não o link: a app não consegue abrir outros sites. Também podes colar aqui a resposta do ChatGPT.</p>'}<div class="acoes"><button class="b p">${gpt ? 'Ver receitas' : 'Ler receita'}</button>${gpt ? '' : '<button type="button" class="b" data-a="nova">Escrever à mão</button>'}</div></form>`],
  escolher: ({ l }) => [l.length === 1 ? 'Uma receita' : `${l.length} receitas`, `<form data-f="escolher" class="fb" style="padding:0"><p>Escolhe as que queres guardar. A seguir, verificas cada uma para o bebé.</p><div>${l.map((r, i) => { const v = Analise.verifica(r), x = Analise.resultado(v.achados, v.bf, v.extra), c = conflitos({ ...r, al: v.als.map(a => a.a) }); return `<label class="esc1"><input type="checkbox" id="x-${i}" ${c.length ? '' : 'checked'}><span>${etiq(cat(r))}<b>${esc(r.n)}</b><small>${[r.min && r.min + ' min', r.comprar ? 'a comprar: ' + esc(lig(r.comprar.map(min1))) : F?.arg.gpt !== 0 && 'nada a comprar'].filter(Boolean).join(' · ')}</small><small class="${x.serve ? '' : 'mau'}">${x.serve ? 'Bebé: ' + esc(lig(v.bf.map(curtoA))) : 'Só para a família. ' + esc(x.porque)}</small>${c.length ? `<small class="mau">Não serve, ${esc(c.join('; '))}</small>` : ''}</span></label>`; }).join('')}</div><button class="b p">Guardar as escolhidas</button></form>`],
  // Verificação para o bebé: a app propõe, quem está a ver confirma
  verifica: ({ id, fila = [], de: tot = 0 }) => { const r = receita(id); if (!r) return ['Receita apagada', '<p>Esta receita já não existe.</p>']; const v = Analise.verifica(r), ja = r.bb && r.ver, B = bebe();
    const linha = (k, nome, q, sai, sim, nao) => `<div class="ach" role="group" aria-label="${esc(nome)}"><div><b>${esc(nome)}</b>${semAc(lig(q)) === semAc(nome) ? '' : `<small>${esc(lig(q))}</small>`}</div><div class="modo"><button data-a="lado" data-k="${k}" data-v="1" aria-pressed="${sai}">${sim}</button><button data-a="lado" data-k="${k}" data-v="0" aria-pressed="${!sai}">${nao}</button></div></div>`;
    const sai = (k, x) => ja && k in r.ver ? !!r.ver[k] : x, bf = ja ? r.bfx : v.bf, tem = v.als.map(x => x.a), mais1 = (r.al || []).filter(a => !tem.includes(a));
    return ['Verificar para o bebé', `<div>${tot > 1 ? `<p>Receita ${tot - fila.length} de ${tot}</p>` : ''}<h3>${esc(r.n)}</h3></div>
    <div><h3>O que não é para ele</h3>${v.achados.length ? `<p>Consegues tirar a parte dele antes de juntar isto?</p>${v.achados.map(a => linha('p-' + a.k, a.nome, a.q, sai('p-' + a.k, a.sai), 'Sai antes', 'Não dá')).join('')}` : '<p>Não encontrei sal, açúcar, mel nem processados. Confirma na lista de ingredientes.</p>'}</div>
    ${tem.length ? `<div><h3>Alergénios</h3><p>Se estiver misturado no prato, ele só come desta receita depois de o provar.</p>${v.als.map(x => { const p = ALIMENTOS.some(y => y.al === x.a && B.intro[y.id]); return linha('a-' + x.a, ALERGENIOS[x.a] + (p ? ', já provou' : ALIMENTOS.some(y => y.al === x.a) ? ', por provar' : ''), x.q, sai('a-' + x.a, x.sai), 'Sai antes', 'Misturado'); }).join('')}</div>` : ''}
    <details ${mais1.length ? 'open' : ''}><summary>${tem.length ? 'Falta algum alergénio?' : 'Não encontrei alergénios. Falta algum?'}</summary><div class="chips" id="val">${Object.entries(ALERGENIOS).filter(([k]) => !tem.includes(k)).map(([k, n]) => `<button class="chip" data-a="lado1" data-k="${k}" aria-pressed="${mais1.includes(k)}">${n}</button>`).join('')}</div></details>
    ${v.cortes.length ? `<div><h3>Para não se engasgar</h3><ul class="ings1">${v.cortes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    <div><h3>O que ele tira deste prato</h3>${v.todos.length || bf.length ? `<p>Desliga o que não for para ele.</p><div class="chips" id="vbf">${[...new Set([...v.todos, ...bf])].map(a => `<button class="chip" data-a="lado1" data-k="${a}" aria-pressed="${bf.includes(a)}">${esc(nomeA(a).replace(/ \(.*\)/, ''))}</button>`).join('')}</div>` : '<p>Não reconheci nenhum alimento do plano dele nos ingredientes.</p>'}</div>
    <label class="r">Notas para a parte dele<textarea class="campo" id="vn" placeholder="Por exemplo, tirar no passo 2 e esmagar com o garfo">${esc(r.nota)}</textarea></label>
    <div class="fimv"><div id="vres"></div><div class="acoes"><button class="b p" id="vok" data-a="confirma">Confirmar</button><button class="b" data-a="depois">Decidir depois</button></div></div>`]; },
  gerar: () => (G ??= leG(), ['Pedir receitas novas', `<p>A app escreve o pedido, com as regras do bebé. O ChatGPT devolve 5 receitas para colares aqui.</p><div><h3>Para que refeição?</h3><div class="chips um">${Object.entries(REFG).map(([k, n]) => `<button class="chip" data-a="gref" data-k="${k}" aria-pressed="${G.ref === k}">${n}</button>`).join('')}</div></div>
    <div><h3>Quanto tempo?</h3><div class="chips um">${[[20, '20 min'], [30, '30 min'], [45, '45 min'], [0, 'Sem limite']].map(([k, n]) => `<button class="chip" data-a="gtempo" data-k="${k}" aria-pressed="${G.tempo === k}">${n}</button>`).join('')}</div></div>
    <div><h3>Com estes ingredientes</h3><p>${esc(lig(G.tenho.map(min1)))}.</p></div>
    <div class="acoes"><button class="b p" data-a="gcria">Criar pedido</button></div>`]),
  pedido: () => (G ??= leG(), ['Pedido para o ChatGPT', `<ol class="pas"><li><b>Copia o pedido.</b><div class="acoes"><button class="b p" data-a="copiaP">Copiar pedido</button></div></li><li><b>Cola-o no ChatGPT</b> e espera pelas 5 receitas.<div class="acoes"><a class="b" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Abrir o ChatGPT</a></div></li><li><b>Traz a resposta para aqui.</b><div class="acoes"><button class="b" data-a="juntarG">Colar a resposta</button></div></li></ol>
    <details><summary>Ver ou mudar o pedido</summary><p style="margin:4px 0 10px">Leva as idades das crianças, os meses do bebé e o que ele já provou. Não leva nomes nem datas de nascimento.</p><textarea class="campo alto" id="pt" aria-label="Pedido">${esc(textoPedido())}</textarea></details><div class="acoes"><button class="b t" data-a="gerar">Mudar a refeição ou o tempo</button></div>`])
};
// Como dar a sopa da família ao bebé, e os avisos das receitas de que ele come nesse dia
const sopaB = e => [...new Map(e.refs.filter(x => x.sopa.length).map(x => [x.s.id, x])).values()].map(x => `<span><b>${esc(x.s.n)}.</b> Tira a dele antes ${x.s.fora?.length ? 'de juntar ' + esc(lig([...x.s.fora, 'sal'])) : 'do sal'}${x.semS.length ? ` e sem ${esc(lig(x.semS.map(nPr)))}, que ainda não provou` : ''}. Tritura-a bem, grossa, e dá-a à colher.</span>`).join('');
// Se a carne, o peixe ou a leguminosa do prato foi trocada, do aviso só fica o que fala de tirar a parte dele
const avisosB = (e, d) => {
  const l = new Map(), pq = pequenoB(d, e) && prato(d, 'peq'); e.refs.forEach(x => { if (x.sopa.length) l.set(x.s, 0); if (x.main.length) l.set(x.r, x.trocas.some(y => y.de.some(a => A[a] && papel(a) === 'prot'))); }); if (pq) l.set(pq, 0);
  return [...l].map(([r, so]) => [r, so && !r.minha ? (r.aviso || '').split(/(?<=\.) /).filter(f => /enquanto|tira-lhe|tira a parte|tira o molho|rótulo|placas/i.test(f)) : avisosR(r)]).filter(x => x[1].length).map(([r, t]) => `<span><b>${esc(r.n)}.</b> ${esc(t.join(' '))}</span>`).join('');
};
const avisosR = r => [r.aviso, r.minha && r.nota].filter(Boolean);

/* ---------- cozinhar com o que há ---------- */
const REFG = { jantar: 'Almoço ou jantar', sopa: 'Sopa', peq: 'Pequeno-almoço' };
let G = null, mudouG = false;
// A última seleção fica em settings/cozinha; d = dia em que os ingredientes mudaram pela última vez; sem = semanas planeadas com eles
const leG = () => { const c = S.settings.cozinha || {}; return { tenho: [...(c.tenho || [])], meus: [...(c.meus || [])], ref: REFG[c.ref] ? c.ref : 'jantar', tempo: [0, 20, 30, 45].includes(c.tempo) ? c.tempo : 30, d: c.d || '', sem: [...(c.sem || [])] }; };
const gravaG = () => { clearTimeout(tmG); if (!G || !mudouG) return; mudouG = false; grava('settings', 'cozinha', { ...G }); };
// Enquanto se mexe, vale o que está no ecrã; gravar toque a toque podia perder alguns pelo caminho
let tG = 0, tmG;
const viva = () => G && (mudouG || Date.now() - tG < 5000) ? G : (G = leG());
const mexeG = () => { G.d = hoje(); mudouG = true; tG = Date.now(); clearTimeout(tmG); tmG = setTimeout(gravaG, 800); pintaT(); };
addEventListener('pagehide', () => gravaG());
// O que há em casa serve para os 7 dias a seguir à última mudança e, até 14 dias depois, para as semanas planeadas com isso
const valeG = (g, d) => { const n = g.d && g.tenho.length ? dif(g.d, d) : -1; return n >= 0 && (n <= 7 || (n <= 14 && g.sem.includes(seg(d)))); };
const usaG = s => { viva(); G.sem = [...new Set([...G.sem.filter(x => x >= seg(hoje())), s])]; mudouG = true; gravaG(); };
const contaG = () => `${G.tenho.length ? `<b>${G.tenho.length} ${G.tenho.length === 1 ? 'escolhido' : 'escolhidos'}.</b> ` : ''}Azeite, alho, cebola, sal e especiarias já contam.${G.tenho.length && G.d && G.d < hoje() ? ` Última mudança a ${curta(G.d)}: tira o que já gastaste.` : ''}`;
// Ingredientes das receitas da família que não estão na lista da app
const doutras = () => { const ha = [...G.meus, ...DISPENSA.flatMap(x => x[2])]; return [...new Map(receitas().filter(r => r.minha).flatMap(r => r.ing).filter(i => !Analise.sempre(i) && !Analise.tem(i[0], ha, i[3])).map(i => [Analise.sing(i[0]), i[0]])).values()].slice(0, 40); };
const ultimo = q => semAc(q.split(/[,;]|\s+e\s+/).pop().trim());
function listaG(q) {
  const x = ultimo(q), g = [['Acrescentados por ti', '', G.meus], ['Das tuas receitas', '', doutras()], ...DISPENSA].map(([n, , l]) => [n, l.filter(i => !x || semAc(i).includes(x))]).filter(([, l]) => l.length);
  return (G.tenho.length && !x ? '<button class="b t limpaT" data-a="glimpa">Tirar todos</button>' : '') + (g.map(([n, l]) => `<div class="grupo"><h3>${n}</h3><div class="chips">${l.map(i => `<button class="chip" id="g-${slug(i)}" data-a="gtem" data-k="${esc(i)}" aria-pressed="${G.tenho.includes(i)}">${esc(i)}</button>`).join('')}</div></div>`).join('') || `<p>Não está na lista. Toca em Juntar para acrescentar "${esc(mai1(x))}".</p>`);
}
// Os pratos da página, por refeição
const REFT = { jantar: ['Pratos', 'prato', 'pratos'], sopa: ['Sopas', 'sopa', 'sopas'], peq: ['Pequenos-almoços', 'pequeno-almoço', 'pequenos-almoços'] }, refT = r => r.t === 'peq' ? 'peq' : eSopa(r) ? 'sopa' : 'jantar';
const nT = (n, k) => `${n} ${REFT[k][n === 1 ? 1 : 2]}`;
// O que falta e o que se troca, em poucas palavras
const faltaT = c => c.falta.length ? `<span class="fl">${c.falta.length > 1 || /^\S*[^ê]s( |$)/.test(c.falta[0]) ? 'Faltam' : 'Falta'} ${esc(lig(c.falta.map(min1)))}</span>` : '<span class="tt">Tens tudo</span>';
const trocaT = c => [...c.trocas.map(([n, x]) => `Com ${min1(x)} em vez de ${min1(n)}`), c.sem.length ? `Sem ${lig(c.sem.map(min1))}, também se faz` : ''].filter(Boolean).map(x => `<small>${esc(x)}</small>`).join('');
const casaT = () => new Map(receitas().filter(r => !conflitos(r).length).map(r => [r.id, Analise.cobre(r, G.tenho)]).filter(([, c]) => c.da));
// A semana feita só com pratos que dão com o que há: pode faltar uma coisa, mas nunca a carne, o peixe ou o que dá nome ao prato
function semanaT(C) {
  bebe(); const o = sugere(V.s, 1 + (V.ct || 0), {}, true, x => { const c = C.get(x.id); return c && !c.chave && c.falta.length < 2 ? c.peso * 1.3 - Math.min(c.tens, 5) * .12 : null; });
  return Object.fromEntries(Object.entries(o).filter(([, p]) => !passou(p.d, p.m)));
}
function menuT(C) {
  const o = V.plT = semanaT(C), ds = diasSem(V.s).filter(d => d >= hoje()), l = Object.values(o), fim = mais(V.s, 6), n = k => l.filter(p => (p.m === 'almoco' ? 'jantar' : p.m) === k).length;
  const cp = [...new Map(l.flatMap(p => C.get(p.r).falta).map(x => [Analise.sing(x), x])).values()], vaz = ds.flatMap(d => refeicoes(d).filter(m => m !== 'peq' && !passou(d, m) && !PL()[d + '_' + m] && !o[d + '_' + m])).length;
  const it = (d, m) => { const k = d + '_' + m, g = PL()[k], p = g || o[k], r = p && receita(p.r); if (passou(d, m) && !g) return ''; if (!p) return m === 'sopa' || m === 'peq' ? '' : `<div class="itt nadaT"><small>${NR[m]}</small><span>${l.length ? 'Por escolher' : 'Nada com o que tens'}</span></div>`;
    return `<button class="itt c-${cat(r) || 'outro'} ${g ? 'ja' : ''}" id="tm-${k}" ${r ? `data-a="ver" data-id="${esc(p.r)}" data-d="${d}"` : 'disabled'}><small>${NR[m]}${g ? ', já no calendário' : ''}</small><b>${esc(nomeP(p))}</b>${g ? '' : faltaT(C.get(p.r))}</button>`; };
  const nomes = ['jantar', 'sopa', 'peq'].map(k => [k, n(k)]).filter(x => x[1]).map(([k, x]) => nT(x, k));
  return `<section class="menuT" aria-labelledby="menu-t"><div class="menuc"><h2 id="menu-t">A tua semana</h2><div class="per"><button class="b i" id="s-ant" data-a="sem" data-n="-7" aria-label="Semana anterior" ${V.s <= seg(hoje()) ? 'disabled' : ''}>‹</button><b>${datas(ds[0] || V.s, fim)}</b><button class="b i" id="s-seg" data-a="sem" data-n="7" aria-label="Semana seguinte">›</button></div></div>
    ${!ds.length ? '<p>Esta semana já passou.</p>' : `<p>${l.length ? `Com o que tens: ${lig(nomes)}. ${cp.length ? `<b>Falta comprar ${esc(lig(cp.map(min1)))}.</b>` : '<b>Não falta comprar nada.</b>'}${vaz ? ` ${vaz === 1 ? 'Uma refeição fica' : vaz + ' refeições ficam'} por escolher.` : ''}` : ds.every(d => refeicoes(d).every(m => PL()[d + '_' + m] || passou(d, m))) ? 'Esta semana já está toda escolhida no calendário.' : 'Ainda não chega para sugerir pratos. Junta mais ingredientes, ou vê em baixo o que falta em cada receita.'}</p>
    ${l.length ? `<div class="acoes"><button class="b p" id="t-ok" data-a="guardaT">Guardar no calendário</button><button class="b" id="t-out" data-a="outrasT">Outras</button></div>` : ''}
    <ol class="diasT">${ds.map(d => { const x = ['peq', 'almoco', 'jantar', 'sopa'].filter(m => m === 'sopa' || refeicoes(d).includes(m)).map(m => it(d, m)).join(''); return x ? `<li><h3>${nomeD(d)} <span>${de(d).getDate()}</span></h3><div>${x}</div></li>` : ''; }).join('')}</ol>`}</section>`;
}
function resultT() {
  const pa = V.para, C = casaT(), l = receitas().filter(r => C.has(r.id)), k = pa ? (pa.m === 'almoco' ? 'jantar' : pa.m) : REFT[V.tm] ? V.tm : 'jantar', onde = {};
  V.nT = l.length;
  const topo = pa ? `<div class="sug paraT"><p>A escolher ${pa.m === 'sopa' ? 'a sopa' : 'o ' + min1(NR[pa.m])} de <b>${min1(nomeD(pa.d))}, ${curta(pa.d)}</b>. Toca numa receita para a pôr aí.</p><button class="b" data-a="semPara">Ver a semana toda</button></div>` : '';
  if (!G.tenho.length) return topo + `<div class="nadaC"><h2>Ainda sem ingredientes</h2><p>Toca no que tens em casa, ou escreve vários de uma vez, separados por vírgulas. As receitas aparecem aqui.</p></div>`;
  if (!pa) diasSem(V.s).forEach(d => ['peq', 'almoco', 'sopa', 'jantar'].forEach(m => { const p = PL()[d + '_' + m]; if (p) (onde[p.r] ??= []).push(DIAS[de(d).getDay()]); }));
  const ord = r => C.get(r.id).peso - Math.min(C.get(r.id).tens, 6) * .05 + pesoNota(r) * .4, g = l.filter(r => refT(r) === k).sort((a, b) => ord(a) - ord(b)), um = g.filter(r => !C.get(r.id).falta.length), ou = g.filter(r => C.get(r.id).falta.length);
  const ct = r => { const c = C.get(r.id); return `<li><button class="cr c-${cat(r)}" id="tr-${esc(r.id)}" data-a="${pa ? 'poePara' : 'porT'}" data-id="${esc(r.id)}">${k === 'jantar' ? etiq(cat(r)) : ''}<b>${esc(r.n)}</b>${c.falta.length ? faltaT(c) : ''}${trocaT(c)}<span class="crp">${r.min ? `<span>${RELOGIO}${esc(r.min)} min</span>` : ''}${onde[r.id] ? `<span>já em ${lig([...new Set(onde[r.id])])}</span>` : ''}${media(r.id)}</span></button></li>`; };
  const gr = (t, x, n = 99) => x.length ? `<h3 class="grT">${t} <small>${x.length}</small></h3><ul>${x.slice(0, n).map(ct).join('')}</ul>${x.length > n ? `<button class="b maisT" id="t-mais" data-a="maisT">Ver mais ${x.length - n}</button>` : ''}` : '';
  return topo + (pa ? '' : menuT(C)) + `<section class="secr tudoT" aria-labelledby="tudo-t"><h2 id="tudo-t">Tudo o que dá para fazer</h2>${pa ? '' : `<div class="chips um" role="group" aria-label="Refeição">${Object.entries(REFT).map(([x, [n]]) => `<button class="chip" id="tm-${x}" data-a="refT" data-k="${x}" aria-pressed="${k === x}">${n} (${l.filter(r => refT(r) === x).length})</button>`).join('')}</div>`}
    ${g.length ? gr('Tens tudo', um) + gr('Falta pouco', ou, V.tv ? 99 : um.length > 5 ? 4 : 8) : `<p>Com o que tens, nenhum${k === 'sopa' ? 'a sopa' : k === 'peq' ? ' pequeno-almoço' : ' prato'} da app fica a dois ingredientes ou menos. Junta mais algum.</p>`}</section>
    <div class="sug gptT"><p><b>Queres ideias novas?</b> A app escreve um pedido para o ChatGPT inventar 5 receitas com o que tens, já com a parte do bebé.</p><button class="b" data-a="gerar" ${pa ? `data-m="${pa.m}"` : `data-m="${k}"`}>Pedir receitas novas</button></div>`;
}
// Depois de cada toque só muda o que depende dele, para a lista não saltar
function pintaT() {
  const t = $('#tres'); if (!t) return; t.innerHTML = resultT(); $('#gn').innerHTML = contaG(); contasT();
  const b = $('.limpaT'); if (!b !== !G.tenho.length) listaT();
}
const listaT = () => { const e = $('#glista'), y = $('.desp').scrollTop; e.innerHTML = listaG($('#gq').value); $('.desp').scrollTop = y; };
function contasT() { const n = V.nT || 0; $('#n-ing').textContent = G.tenho.length || ''; $('#n-rec').textContent = G.tenho.length ? n : ''; const b = $('#ir-t'); b.textContent = n === 1 ? 'Ver 1 receita' : `Ver ${n} receitas`; b.hidden = V.tp === 'rec' || !G.tenho.length; }
function textoPedido() {
  const f = fam(), B = bebe(), ps = f.pessoas, provou = Object.keys(B.intro).filter(a => !B.reac.has(a)), prox = B.prox ? B.prox[1] : [], nota = receitas().map(r => [r.n, notaDe(r.id).m]).filter(x => x[1]);
  const alN = x => min1(ALERGENIOS[x] || x), com = [...new Set(ALIMENTOS.map(a => a.al).filter(Boolean))];
  return Analise.pedido({ tenho: G.tenho, ref: G.ref, tempo: G.tempo, adultos: ps.filter(p => p.t === 'adulto').length, criancas: ps.filter(p => p.t !== 'adulto').map(p => parseInt(p.i) || 0), meses: mesesEm(hoje()) ?? 6,
    alergias: [...new Set(ps.flatMap(p => p.al || []))].map(alN), provou, proximo: prox, comecou: provou.length > 0,
    naoAl: com.filter(x => !B.alr.has(x) && !provou.concat(prox).some(a => A[a].al === x)).map(alN), nunca: [...[...B.alr].map(alN), ...[...B.reac].filter(a => !A[a].al).map(curtoA)],
    gostam: nota.filter(x => x[1] >= 4).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]), naoGostam: nota.filter(x => x[1] <= 2).sort((a, b) => a[1] - b[1]).slice(0, 5).map(x => x[0]), textura: faseEm(hoje()).curto });
}
// Escolhas feitas na verificação
const lados = () => Object.fromEntries([...document.querySelectorAll('#folha [data-a=lado][data-v="1"]')].map(b => [b.dataset.k, b.getAttribute('aria-pressed') === 'true']));
function estadoV() {
  const r = receita(F.arg.id), v = Analise.verifica(r), ld = lados(), bf = [...document.querySelectorAll('#vbf [aria-pressed=true]')].map(b => b.dataset.k), extra = [...document.querySelectorAll('#val [aria-pressed=true]')].map(b => b.dataset.k), al = [...v.als.map(x => x.a), ...extra], mix = al.filter(a => !ld['a-' + a]);
  return { r, v, ld, bf, mix, al, x: Analise.resultado(v.achados.map(a => ({ ...a, sai: ld['p-' + a.k] })), bf, v.extra) };
}
function mostraV() {
  const { r, bf, mix, x } = estadoV(), g = grupos(bf), f = Object.keys(PRATO).filter(k => !g.includes(k)), B = bebe(), esp = mix.filter(a => ALIMENTOS.some(y => y.al === a) && !ALIMENTOS.some(y => y.al === a && B.intro[y.id]));
  $('#vres').innerHTML = x.serve ? `<p class="nota"><b>Serve para o bebé</b><span>${esc(x.aviso)}</span>${esp.length ? `<span>Só depois de provar ${esc(lig(esp.map(a => min1(ALERGENIOS[a]))))}.</span>` : ''}${f.length && r.t !== 'peq' ? `<span>Falta ${esc(lig(f.map(k => min1(PRATO[k]))))}: a app junta ao prato dele.</span>` : ''}</p>` : `<p class="nota mau"><b>Só para a família</b><span>${esc(x.porque)}</span></p>`;
}
const seguinte = () => { const [id, ...fila] = F.arg.fila || []; if (id) return abre('verifica', { id, fila, de: F.arg.de }); fecha(); return true; };
// Guarda uma receita por verificar. Se já estava verificada e o que leva não mudou, fica como estava.
function guardaR(id, r) {
  const a = S.recipes[id], v = Analise.verifica(r), igual = a?.bb && JSON.stringify([a.ing, a.passos, a.t]) === JSON.stringify([r.ing, r.passos, r.t]);
  const n = { ...(a || {}), ...r, al: igual ? a.al || [] : v.als.map(x => x.a), bf: igual ? a.bf || [] : v.bf }; if (r.t === 'peq') n.forma = Analise.formaDe(r);
  ['comprar', 'semDoses'].forEach(k => delete n[k]); if (!igual) ['bb', 'mix', 'aviso', 'soSal', 'porque', 'ver'].forEach(k => delete n[k]);
  return grava('recipes', id, n) && { igual };
}

function abre(k, arg = {}, vals) {
  F = { k, arg }; const f = $('#folha'), [t, h] = folha[k](arg);
  f.innerHTML = `<div class="fc"><h2 id="folha-t" tabindex="-1">${esc(t)}</h2><button class="b i" data-a="fecha" aria-label="Fechar">×</button></div><div class="fb">${h}</div>`;
  if (k === 'verifica' && $('#vres')) mostraV(); if (k === 'mudaB') mostraB(); if (!f.open) f.showModal(); f.scrollTop = 0; $('#folha-t').focus({ preventScroll: true });
  if (vals) for (const [i, v] of Object.entries(vals)) { const e = document.getElementById(i); if (e && f.contains(e)) { if (typeof v === 'boolean') e.checked = v; else e.value = v; if (i === 'fq') filtraF(v); } }
  if (vals && k === 'mudaB') mostraB();
}
const fecha = () => $('#folha').open && $('#folha').close();
$('#folha').addEventListener('close', () => { gravaG(); if (F?.k === 'verifica' || F?.k === 'ver' || F?.k === 'escolhe') setTimeout(() => $('#folha').open || pedeDesenho()); F = null; });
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
  const pos = V.fitaIni ? {} : Object.fromEntries(['chips-h', 'lista-h', 'chips-r'].map(i => [i, document.getElementById(i)?.scrollLeft || 0])), yD = $('.desp')?.scrollTop; V.fitaIni = 0;
  $('#main').innerHTML = ecra[V.v]();
  document.body.dataset.v = V.v; document.body.classList.toggle('sem-r', V.v === 'semana' && V.min); document.body.classList.toggle('em-lista', V.v === 'semana' && V.modo === 'semana');
  // A faixa e os filtros ficam onde estavam, com o filtro escolhido sempre à vista
  for (const [i, x] of Object.entries(pos)) { const e = document.getElementById(i); if (e) e.scrollLeft = x; }
  const ch = $('#chips-h, #chips-r'), at = ch && $('[aria-pressed=true]', ch); if (at) { const a = at.getBoundingClientRect(), c = ch.getBoundingClientRect(); if (a.left < c.left || a.right > c.right) ch.scrollLeft += a.left - c.left - 40; }
  document.querySelectorAll('#nav a').forEach(a => a.dataset.v === (V.v === 'tenho' ? 'receitas' : V.v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (rasc && $('#novo-item')) $('#novo-item').value = rasc;
  if (V.v === 'tenho') { contasT(); if (yD) $('.desp').scrollTop = yD; }
  if (f && !$('#folha').open) document.getElementById(f)?.focus({ preventScroll: true });
  if (cola && naLista()) vaiDia(diaV());
}
// A lista da semana no telemóvel. Abre no dia de hoje e fica nele até alguém mexer, porque os dados podem chegar depois do primeiro desenho
let cola = true, salto = 0;
const naLista = () => tel.matches && V.v === 'semana' && V.modo === 'semana' && !!$('.lst');
const preso = () => (getComputedStyle($('.barra')).position === 'sticky' ? $('.barra').offsetHeight : 0) + $('#calw').offsetHeight;   // o que fica fixo no cimo
function marcaDia(d) { V.d = d; document.querySelectorAll('#cal .cd').forEach(e => { const b = e.firstElementChild, s = b.dataset.d === d; e.classList.toggle('sel', s); s ? b.setAttribute('aria-current', 'date') : b.removeAttribute('aria-current'); }); }
const fimSalto = () => { clearTimeout(salto); salto = setTimeout(() => salto = 0, 180); };
function vaiDia(d, behavior = 'auto') {
  const e = document.getElementById('l-' + d); if (!e) return;
  marcaDia(d); fimSalto(); scrollTo({ top: d === V.s ? 0 : e.getBoundingClientRect().top + scrollY - preso() - 10, behavior });
}
// Ao deslizar, o botão do dia à vista fica marcado. Perto do fim a linha de leitura desce, para os últimos dias também chegarem a ela
function diaAVista() {
  if (!naLista() || arr) return; if (salto) return fimSalto();
  const alto = innerHeight - preso() - 110, max = document.documentElement.scrollHeight - innerHeight, resta = max - scrollY, troco = Math.min(alto, max);
  const y = preso() + 40 + (troco > 0 && resta < troco ? (1 - resta / troco) * (alto - 60) : 0);
  const d = diasSem(V.s).filter((x, i) => !i || document.getElementById('l-' + x).getBoundingClientRect().top <= y).at(-1);
  if (d !== V.d) marcaDia(d);
}
addEventListener('scroll', () => requestAnimationFrame(diaAVista), { passive: true });
['pointerdown', 'wheel', 'keydown'].forEach(t => addEventListener(t, () => { cola = false; }, { passive: true, capture: true }));
document.fonts?.ready.then(() => cola && naLista() && vaiDia(diaV()));
if (tel.matches) history.scrollRestoration = 'manual';
tel.addEventListener('change', () => naLista() && vaiDia(diaV()));   // ao rodar o telemóvel, fica no mesmo dia
document.addEventListener('focusout', () => setTimeout(() => adiado && pedeDesenho()));
// Uma ligação com #inicio=aaaa-mm-dd (e nasc=, se se quiser) põe as datas do bebé neste aparelho. Só preenche o que falta: nunca muda datas já postas
function datasLig() {
  const q = new URLSearchParams(location.hash.slice(1)), l = ['nasc', 'inicio'].map(k => [k, q.get(k)]).filter(([, v]) => v && /^20\d\d-\d\d-\d\d$/.test(v) && !isNaN(de(v)) && iso(de(v)) === v);
  if (!l.length || modo === 'espera') return;
  history.replaceState(null, '', location.pathname + location.search);
  const b = fam().bebe, faz = l.filter(([k]) => !b[k]);
  if (!faz.length) return toast(`Este aparelho já tem as datas do bebé. Começa a ${longa(inicioB())}.`);
  if (gravaFam(f => faz.forEach(([k, v]) => f.bebe[k] = v))) { desenha(); toast(`Introdução alimentar a partir de ${longa(inicioB())}.`, () => { gravaFam(f => faz.forEach(([k]) => delete f.bebe[k])); desenha(); }); }
}
function rota() { const h = location.hash.slice(1), v = ecra[h] ? h : 'semana'; if (v !== V.v) { if (V.v === 'tenho') { gravaG(); G = V.para = null; V.tq = ''; } V.v = v; if (v === 'tenho') V.tp = ''; if (v === 'semana') { cola = true; V.d = ''; } scrollTo(0, 0); } fecha(); desenha(); }
addEventListener('hashchange', () => { rota(); datasLig(); });

/* ---------- ações ---------- */
// Muda as sugestões por guardar de várias semanas: { segunda: sugestões }, ou null quando a semana fica fechada
const gravaSug = g => { const l = Object.entries(g); return !l.length || gravaFam(f => { const x = f.abertas = Object.fromEntries(Object.entries(f.abertas || {}).filter(([s]) => mais(s, 6) >= hoje())); l.forEach(([s, o]) => { if (o) x[s] = Object.fromEntries(Object.entries(o).map(([k, p]) => [k, p.r])); else delete x[s]; }); }); };
const repoeSug = a => gravaFam(f => { f.abertas = a || {}; });
// Põe v no espaço; se veio de outro espaço (deK), trocam de lugar. Só fica guardado o que se pôs: as sugestões à volta continuam sugestões, e as mesmas.
function coloca(d, m, v, deK, junto) {
  if (m === 'jantar' && !deK && v && receita(v.r)?.t === 'sopa') m = 'sopa';
  const k = d + '_' + m, s = seg(d); if (deK === k) return;
  const g = { [s]: { ...sugestao(s) } }, la = plano1(d, m), laG = !!PL()[k], era = fam().abertas, nova = semPlano(s), o = { [k]: v && { ...v, d, m, b: 1 } }, ant = {}; delete g[s][k];
  if (deK) { const [d0, m0] = deK.split('_'), s0 = seg(d0), x = la && { ...la, d: d0, m: m0, b: 1 }; g[s0] ??= { ...sugestao(s0) }; delete g[s0][deK]; o[deK] = laG ? x : null; if (x && !laG) g[s0][deK] = x; }
  // junto = o dia em que se cozinha a dobrar: se era só uma sugestão, fica guardado também, para não mudar sozinho
  if (junto && !PL()[junto]) { const [d1, m1] = junto.split('_'), s1 = seg(d1); g[s1] ??= { ...sugestao(s1) }; o[junto] = { ...plano1(d1, m1), d: d1, m: m1, b: 1 }; delete g[s1][junto]; }
  if (V.modo === 'mes') aVista().filter(temSug).forEach(i => g[i] ??= sugestao(i));   // no mês, as outras semanas à vista também não mudam
  Object.keys(o).forEach(i => ant[i] = S.plan[i] || null);
  // Uma semana que ficou sem nada guarda isso, para as sugestões não voltarem sozinhas
  for (const i of Object.keys(g)) if (!Object.keys(g[i]).length && !era?.[i] && planoSem(i).some(x => { const y = x.d + '_' + x.m; return y in o ? o[y] : x.p; })) delete g[i];
  if (!gravaSug(g) || !Object.entries(o).every(([i, x]) => (!x && !S.plan[i]) || grava('plan', i, x))) return;
  V.d = d; fecha(); desenha();
  if (naLista()) { const q = document.getElementById('l-' + d)?.getBoundingClientRect(); if (q && (q.top < preso() || q.bottom > innerHeight - 110)) vaiDia(d, suave()); }
  toast(junto ? `${nomeP(v)}: faz a dobrar ${quandoP({ d: junto.slice(0, 10) })} e ${quandoP({ d })} é só aquecer.` : v ? `${nomeP(o[k])}: ${min1(nomeD(d))} ${de(d).getDate()}, ${min1(NR[m])}.${deK && la ? ' Trocaram de lugar.' : ''}${nova && temSug(s) ? ' O resto continua a tracejado.' : ''}` : m === 'sopa' ? 'Voltou a sopa sugerida.' : 'Prato tirado.', () => { Object.entries(ant).forEach(([i, x]) => (x || S.plan[i]) && grava('plan', i, x)); repoeSug(era); desenha(); });
}
const aVista = () => V.modo === 'mes' ? [...new Set(diasMes(V.mes).map(seg))] : [V.s];
const antesDe = o => Object.fromEntries(Object.keys(o).map(k => [k, S.plan[k] || null])), repoe = ant => Object.entries(ant).forEach(([k, x]) => (x || S.plan[k]) && grava('plan', k, x));
const poeT = l => Object.fromEntries(l.map(p => [p.k, { d: p.d, m: p.m, r: p.r }])), soR = o => Object.fromEntries(Object.entries(o).map(([k, p]) => [k, p.r]));
// Guarda as trocas escolhidas; o resto da semana fica como estava na folha, as sugestões incluídas. Os outros jantares guardados ficam decididos.
function fazTrocas(s, l, resto) {
  const ficam = diasSem(s).map(d => d + '_jantar').filter(k => PL()[k] && !l.some(p => p.k === k)), o = { ...poeT(l), ...Object.fromEntries(ficam.map(k => [k, PL()[k]])) }, ant = antesDe(o), era = fam().abertas; if (!guardaPlano(o) || (Object.keys(resto).length && !gravaSug({ [s]: resto }))) return;
  fecha(); desenha(); toast(!l.length ? 'Os jantares ficam como estavam.' : l.length === 1 ? 'Um jantar trocado.' : `${l.length} jantares trocados.`, () => { repoe(ant); repoeSug(era); desenha(); });
}
// Guarda as sugestões das semanas l e fecha-as; devolve como anular, ou nada se não deu
function guardaSug(l) { const o = Object.assign({}, ...l.map(sugestao)), era = fam().abertas, ant = antesDe(o); if (!guardaPlano(o) || !gravaSug(Object.fromEntries(l.filter(s => era?.[s]).map(s => [s, null])))) return; return () => { repoe(ant); repoeSug(era); desenha(); }; }
// Guarda só as sugestões destes dias; as dos outros dias dessas semanas continuam sugestões. Devolve quantas guardou.
function guardaDias(dias) {
  const era = fam().abertas, o = {}, g = {};
  [...new Set(dias.map(seg))].filter(temSug).forEach(s => { const r = { ...sugestao(s) }; Object.keys(r).filter(k => dias.includes(k.split('_')[0])).forEach(k => { o[k] = r[k]; delete r[k]; }); if (Object.keys(r).length) g[s] = r; else if (era?.[s]) g[s] = null; });
  return Object.keys(o).length && guardaPlano(o) && gravaSug(g) ? Object.keys(o).length : 0;
}
const guardaPlano = o => Object.entries(o).every(([k, v]) => grava('plan', k, { ...v, b: 1 }));
function regista(id, r, d, nota) {
  const ids = id.split(','), ks = ids.map(() => uid()); if (!ids.every((a, i) => grava('tries', ks[i], { a, r, d, nota: nota || '', ts: Date.now() }))) return;
  const b = fam().bebe; if (!b.inicio || b.inicio > d) gravaFam(f => f.bebe.inicio = d);
  desenha(); if (r === 'reacao') return abre('reacao', { id });
  fecha(); toast(`${mai1(lig(ids.map(curtoA)))}: ${min1(RES[r])}.${r === 'recusou' ? ' Volta a oferecer noutro dia.' : ''}`, () => { ks.forEach(k => grava('tries', k, null)); desenha(); });
}
const suave = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
const so = b => b.parentElement.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x === b));
const acoes = {
  ...Preparar.acoes,
  copiadados: async () => { const t = JSON.stringify({ app: LS, ...S }); try { await navigator.clipboard.writeText(t); toast('Dados copiados. Cola-os no outro aparelho.'); } catch { abre('copiadados', { t }); } },
  coladados: () => abre('coladados'),
  verCod: (x, b) => { const c = $('#cod'), v = c.type === 'password'; c.type = v ? 'text' : 'password'; b.textContent = v ? 'Esconder' : 'Mostrar'; b.setAttribute('aria-pressed', v); c.focus(); },
  trocas: () => abre('trocas', { s: V.s, T: trocasB(V.s) }),
  semTrocas: () => fazTrocas(F.arg.s, [], {}),
  outraVez: () => location.reload(), sair: () => abre('sair'),
  sai: async () => { if (await Nuvem.sai()) location.reload(); else { fecha(); toast('Não deu para sair sem ligação. Tenta daqui a pouco.'); } },
  // Só junta o que falta: nada do que a família já tem online muda
  juntaAntigos: () => {
    const l = porJuntar(), muda = (de, para) => { try { localStorage.setItem(para, localStorage.getItem(de)); localStorage.removeItem(de); } catch { /* sem armazenamento */ } };
    if (!l.every(([c, k, v]) => grava(c, k, v))) return; muda(LS, LS + '-antes'); fecha(); desenha();
    toast('Dados deste aparelho juntos aos da família.', () => { muda(LS + '-antes', LS); l.forEach(([c, k]) => grava(c, k, null)); desenha(); });
  },
  modo: x => { if (x.v === V.modo) return; if (x.v === 'mes') V.mes = (V.s === seg(hoje()) ? hoje() : V.s).slice(0, 7); else { const p = diasMes(V.mes); if (!p.includes(V.s)) V.s = seg(V.mes + '-01'); if (V.mes === hoje().slice(0, 7)) V.s = seg(hoje()); } V.modo = x.v; if (tel.matches) { cola = true; V.d = ''; scrollTo(0, 0); } desenha(); },
  mes: x => { const a = de((x.n === '0' ? hoje().slice(0, 7) : V.mes) + '-01'); a.setMonth(a.getMonth() + +x.n); V.mes = iso(a).slice(0, 7); desenha(); },
  dia: x => abre('dia', { d: x.d }), verSem: x => { V.modo = 'semana'; V.s = seg(x.d); V.d = x.d; cola = true; fecha(); scrollTo(0, 0); desenha(); }, porS: x => abre('por', { id: x.id, s: x.s }),
  zero: () => { const era = fam().abertas, l = aVista().filter(temSug), so = l.every(semPlano), o = Object.fromEntries(saidas(l.flatMap(diasSem)).map(k => [k, S.plan[k]])); if (gravaSug(Object.fromEntries(l.map(s => [s, {}]))) && Object.keys(o).every(k => grava('plan', k, null))) { desenha(); toast(so ? 'Calendário vazio. Arrasta as tuas receitas.' : 'Sugestões tiradas. Ficou o que escolheste.', () => { repoe(o); repoeSug(era); desenha(); }); } },
  todosJa: () => { V.ja = !V.ja; desenha(); },
  fecha, sem: x => { V.s = x.n === '0' ? seg(hoje()) : mais(V.s, +x.n); if (naLista()) { cola = true; V.d = ''; } desenha(); },
  outra: () => { const s = V.s, g = fam().abertas?.[s] && sugestao(s), era = JSON.stringify(g); if (!g) { V.sem[s] = semDe(s) + 1; return desenha(); }
    for (let i = 0, n = g; i < 5; i++) { V.sem[s] = semDe(s) + 1; n = { ...g, ...Object.fromEntries(Object.entries(sugere(s, V.sem[s])).filter(([k]) => g[k])) }; if (JSON.stringify(n) !== era) { gravaSug({ [s]: n }); break; } } desenha(); },
  aceita: () => { const l = aVista().filter(temSug), so = l.every(soSopas), v = guardaSug(l); if (v) { desenha(); toast(so ? 'Sopas guardadas.' : V.modo === 'mes' ? 'Sugestões guardadas.' : 'Semana guardada.', v); } },
  resto: () => { const s = V.s, era = fam().abertas, o = sugere(s, (V.sem[s] = semDe(s) + 1)), ant = antesDe(o); if (guardaPlano(o) && gravaSug(era?.[s] ? { [s]: null } : {})) { desenha(); toast('Preenchi o que faltava.', () => { repoe(ant); repoeSug(era); desenha(); }); } },
  limpa: () => { const s = V.s, o = {}, era = fam().abertas; diasSem(s).forEach(d => [...NL, 'sopa'].forEach(m => { const k = d + '_' + m; if (S.plan[k]) o[k] = S.plan[k]; }));
    if (gravaSug({ [s]: {} }) && Object.keys(o).every(k => grava('plan', k, null))) { desenha(); toast('Semana vazia. Arrasta as tuas receitas.', () => { repoeSug(era); repoe(o); desenha(); }); } },
  dois: () => { if (gravaFam(f => f.bebe.dois = hoje())) { desenha(); toast('A partir de hoje, almoço e jantar.', () => { gravaFam(f => f.bebe.dois = null); desenha(); }); } },
  // No telemóvel, tocar num dia mostra os pratos dele por baixo; aí é que se escolhe
  vdia: x => naLista() ? vaiDia(x.d, suave()) : abre('dia', { d: x.d }),
  // Receitas recolhidas numa barra, para o calendário crescer; a escolha fica neste navegador
  minimiza: () => { V.min = !V.min; V.todas = false; try { if (!tel.matches) localStorage.setItem(LS + '-receitas', V.min ? 'min' : ''); } catch { /* sem armazenamento */ } desenha(); },
  todas: () => { V.todas = !V.todas; if (!V.todas && tel.matches) V.hq = ''; V.fitaIni = 1; desenha(); if (V.todas) { const y = $('.recs').getBoundingClientRect().top - $('.topo').offsetHeight - 8; if (y > innerHeight * .4) scrollBy({ top: y, behavior: suave() }); } },
  fita: x => { const l = $('#lista-h'); l.scrollBy({ left: x.n * l.clientWidth * .8, behavior: suave() }); },
  escolhe: x => abre('escolhe', { d: x.d, m: x.m }), ver: x => abre('ver', { id: x.id, d: x.d }),
  poe: x => { const { d, m } = F.arg, v = { r: x.id }; if (x.id === '@livre') v.txt = $('#fq').value.trim().slice(0, 120); coloca(d, m, v); },
  por: x => abre('por', { id: x.id }), poeem: x => coloca(x.d, x.m, { r: x.id }), hcat: x => { V.hc = x.t; desenha(); $('#lista-h').scrollLeft = 0; },
  tira: x => coloca(x.d, x.m, null),
  dobrar: x => coloca(mais(x.d, 1), x.y, { r: plano1(x.d, x.m).r }, null, x.d + '_' + x.m),
  marcaD: x => { const r = receita(x.id), v = !dobra(r), era = fam().dobro; if (!gravaFam(f => { f.dobro = { ...(f.dobro || {}), [r.id]: v }; if (v === deOrigem(r)) delete f.dobro[r.id]; })) return; solta(); const y = $('#folha').scrollTop; abre('ver', { id: x.id, d: x.d || undefined }); $('#folha').scrollTop = y; $('#d2-t').focus({ preventScroll: true }); toast(v ? 'Passa a dar para dois dias.' : 'Conta só para um dia.', () => { gravaFam(f => { f.dobro = era || {}; }); fecha(); desenha(); }); },
  vezesD: x => { const era = fam().dobrar; if (+x.n === +era || !gravaFam(f => { f.dobrar = +x.n; })) return; desenha(); toast(`${+x.n ? 'As próximas sugestões contam com isso.' : 'As sugestões deixam de repetir pratos.'} O que já guardaste fica como está.`, () => { gravaFam(f => { f.dobrar = era; }); desenha(); }); },
  servir: x => abre('servir', { d: x.d }),
  alim: x => abre('alim', { id: x.id, d: x.d }),
  regista: x => { const f = x.d === 'form', d = f ? $('#ad').value || hoje() : hoje(); if (d > hoje()) return toast('Só podes registar dias que já passaram, ou hoje.'); regista(x.id, x.r, d, f ? $('#an').value.trim().slice(0, 300) : ''); },
  adia: x => { if (gravaFam(f => { f.bebe.frente = (f.bebe.frente || []).filter(i => i !== x.id); f.bebe.tras = [...(f.bebe.tras || []).filter(i => i !== x.id), x.id]; })) { fecha(); desenha(); toast(`${nomeA(x.id)} fica para o fim.`); } },
  frente: x => { if (gravaFam(f => { f.bebe.tras = (f.bebe.tras || []).filter(i => i !== x.id); f.bebe.frente = [x.id, ...(f.bebe.frente || []).filter(i => i !== x.id)]; })) { fecha(); desenha(); toast(`${nomeA(x.id)} é o próximo.`); } },
  apagaprova: x => { const a = S.tries[x.id]; if (a && grava('tries', x.id, null)) { fecha(); desenha(); toast('Registo apagado.', () => { grava('tries', x.id, a); desenha(); }); } },
  nota: x => { const k = x.id + '_' + x.p, v = nota1(x.id, x.p) === +x.n ? null : { r: x.id, p: x.p, n: +x.n, d: hoje() }; if (!grava('notas', k, v)) return; const f = document.activeElement?.id; $('#estr').outerHTML = estrelas(x.id); document.getElementById(f)?.focus({ preventScroll: true }); },
  juntar: () => abre('juntar'), juntarG: () => abre('juntar', { gpt: 1 }),
  gerar: x => { if (modo === 'espera') return toast('Ainda a ligar aos dados. Tenta daqui a um instante.'); viva(); if (x.m) { const k = x.m === 'almoco' ? 'jantar' : x.m; if (G.ref !== k) { G.ref = k; mudouG = true; } } abre('gerar'); },
  gref: (x, b) => { G.ref = x.k; mudouG = true; so(b); }, gtempo: (x, b) => { G.tempo = +x.k; mudouG = true; so(b); },
  gtem: (x, b) => { viva(); const v = !G.tenho.includes(x.k); G.tenho = v ? [...G.tenho, x.k] : G.tenho.filter(i => i !== x.k); b.setAttribute('aria-pressed', v); mexeG(); },
  glimpa: () => { viva(); const a = G.tenho; G.tenho = []; mexeG(); listaT(); $('#gq').focus({ preventScroll: true }); toast('Lista vazia.', () => { viva(); G.tenho = a; mexeG(); listaT(); }); },
  gcria: () => { mudouG = true; gravaG(); abre('pedido'); },
  // A página "O que tenho em casa"
  comTenho: x => { V.para = { d: x.d, m: x.m }; V.s = seg(x.d); location.hash = 'tenho'; }, semPara: () => { V.para = null; desenha(); },
  ladoT: x => { V.tp = x.n === 't-rec' ? 'rec' : 'ing'; desenha(); if (x.topo) { scrollTo(0, 0); $('#t-rec').focus({ preventScroll: true }); } },
  maisT: () => { const n = document.querySelectorAll('.tudoT li').length; V.tv = true; $('#tres').innerHTML = resultT(); document.querySelectorAll('.tudoT li button')[n]?.focus({ preventScroll: true }); },
  refT: x => { V.tm = x.k; V.tv = false; $('#tres').innerHTML = resultT(); $('#tm-' + x.k).focus({ preventScroll: true }); }, outrasT: () => { const era = JSON.stringify(V.plT), C = casaT(); let i = 0; do V.ct = (V.ct || 0) + 1; while (JSON.stringify(semanaT(C)) === era && ++i < 12); $('#tres').innerHTML = resultT(); $('#t-out').focus({ preventScroll: true }); if (i === 12) toast('Com o que tens, não há outra combinação para esta semana.'); },
  porT: x => abre('por', { id: x.id, s: V.s }), poePara: x => { const { d, m } = V.para; usaG(seg(d)); coloca(d, m, { r: x.id }); location.hash = 'semana'; },
  guardaT: () => { const s = V.s, o = V.plT, ks = Object.keys(o), ant = antesDe(o), era = fam().abertas, g = era?.[s] && Object.fromEntries(Object.entries(sugestao(s)).filter(([k]) => !o[k])); if (!ks.length) return; usaG(s);
    if (!guardaPlano(o) || !gravaSug(g ? { [s]: Object.keys(g).length ? g : null } : {})) return; V.modo = 'semana'; V.duas = false; location.hash = 'semana';   // a lista de compras fica só com a semana planeada
    toast(`Pratos guardados.${planoSem(s).some(x => !x.p && x.d >= hoje()) && !g ? ' "Preencher o que falta" sugere o resto.' : ''}`, () => { repoe(ant); repoeSug(era); desenha(); }); },
  copiaP: async (x, b) => { const t = $('#pt'); try { await navigator.clipboard.writeText(t.value); b.textContent = 'Copiado'; setTimeout(() => b.textContent = 'Copiar pedido', 4000); } catch { t.closest('details').open = true; t.focus(); t.select(); b.textContent = 'Copia o texto em baixo'; } },
  verifica: x => abre('verifica', { id: x.id }), verTodas: () => { const [id, ...fila] = porVer().map(r => r.id); if (id) abre('verifica', { id, fila, de: fila.length + 1 }); },
  lado: (x, b) => { so(b); mostraV(); }, lado1: (x, b) => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); mostraV(); },
  confirma: () => { const { r, ld, bf, mix, al, x } = estadoV(), a = S.recipes[r.id], n = { ...a, bb: x.serve ? 'sim' : 'nao', bf, mix, ver: ld, al, nota: $('#vn').value.trim().slice(0, 600), aviso: x.aviso || '', soSal: !!x.soSal, porque: x.porque || '' }; if (!grava('recipes', r.id, n)) return; if (seguinte()) desenha(); toast(`${r.n}: ${x.serve ? 'serve para o bebé.' : 'só para a família.'}`); },
  depois: () => { if (seguinte()) desenha(); },
  tipo: x => { V.t = x.t; desenha(); }, limpaR: () => { V.q = V.t = ''; desenha(); $('#q').focus(); }, nova: () => abre('nova'), edita: x => abre('nova', { id: x.id }),
  apagareceita: x => { const a = S.recipes[x.id], n = Object.entries(S.notas).filter(([, y]) => y.r === x.id); if (grava('recipes', x.id, null)) { n.forEach(([k]) => grava('notas', k, null)); fecha(); desenha(); toast('Receita apagada.', () => { grava('recipes', x.id, a); n.forEach(([k, y]) => grava('notas', k, y)); desenha(); }); } },
  pessoa: x => abre('pessoa', { id: x.id }), mudaB: x => abre('mudaB', { k: x.k }), limpaB: (x, b) => { $('#bf').value = ''; b.hidden = true; mostraB(); $('#bf').focus(); },
  alergia: (x, b) => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'),
  tirapessoa: x => { const a = fam().pessoas, p = a.find(p => p.id === x.id); if (!p || a.length < 2) return; if (gravaFam(f => f.pessoas = f.pessoas.filter(p => p.id !== x.id))) { fecha(); desenha(); toast(`${p.n} saiu da família.`, () => { gravaFam(f => f.pessoas = a); desenha(); }); } },
  tiraev: x => { const a = fam().evitar, l = listaEv(), [n] = l.splice(+x.n, 1); if (n && gravaFam(f => f.evitar = l.join(', '))) { desenha(); $('#ev-n').focus({ preventScroll: true }); toast(`${mai1(n)} volta às sugestões.`, () => { gravaFam(f => f.evitar = a); desenha(); }); } },
  tenho: x => { const i = compras().find(i => i.k === x.k), v = !i?.t; if (grava('shop', x.k, v ? { s: chaveL(), t: true } : i?.casa ? { s: chaveL(), t: false } : null)) { V.agora = v && x.k; desenha(); V.agora = 0; } },
  passo: x => { V.loja = x.n === 'p-loja' ? V.s : ''; try { localStorage.setItem(LS + '-compras', V.loja); } catch { /* sem armazenamento */ } desenha(); if (x.topo) { scrollTo(0, 0); $('#' + x.n).focus({ preventScroll: true }); } },
  semanas: x => { V.duas = x.n === '2'; desenha(); },
  guardal: () => { const l = semanasL().filter(temSug), so = l.every(soSopas), v = guardaSug(l); if (v) { desenha(); toast(so ? 'Sopas guardadas.' : 'Pratos guardados.', v); } },
  tiraitem: x => { const a = S.shop[x.k]; if (grava('shop', x.k, null)) { desenha(); toast('Tirado da lista.', () => { grava('shop', x.k, a); desenha(); }); } },
  copia: async () => { const l = compras().filter(i => !i.f && !i.t), t = Object.entries(NOMESEC).map(([c, n]) => { const x = l.filter(i => i.c === c); return x.length ? n + '\n' + x.map(i => '- ' + i.n + (i.q ? ', ' + qt(i.q, i.u) : '')).join('\n') : ''; }).filter(Boolean).join('\n\n'); try { await navigator.clipboard.writeText(t); toast('Lista copiada. Cola-a numa mensagem.'); } catch { toast('O navegador não deixou copiar.'); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.closest('label')) e.preventDefault(); acoes[b.dataset.a]?.({ ...b.dataset }, b); });
document.addEventListener('input', e => { const t = e.target; if (F?.k === 'mudaB') mostraB(); if (t.name === 'pt' && !F.arg.id && !F.arg.dose) $(t.value === 'adulto' ? '#pd-100' : '#pd-75').checked = true; if (t.name === 'pd') F.arg.dose = 1; if (t.dataset.i === 'q') { V.q = t.value; $('#lista-r').innerHTML = seccoesR(); } if (t.dataset.i === 'fq') filtraF(t.value); if (t.dataset.i === 'gq') { V.tq = t.value; $('#glista').innerHTML = listaG(t.value); } if (t.dataset.i === 'hq') { V.hq = t.value; $('#lista-h').innerHTML = cartoes(V.hq, V.hc || ''); $('#lista-h').scrollLeft = 0; } });
document.addEventListener('change', e => {
  const t = e.target, x = t.dataset, v = t.type === 'checkbox' ? t.checked : t.value;
  if (x.c === 'risca') { const a = S.shop[x.k]; grava('shop', x.k, a?.man ? { ...a, f: v } : a && 't' in a ? { ...a, f: v } : v ? { s: chaveL(), f: true } : null); V.agora = v && x.k; desenha(); V.agora = 0; }
  Preparar.muda(t);
  if (x.c === 'fam') { gravaFam(f => f[x.k] = v); pedeDesenho(); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target.dataset.f;
  if (f === 'codigo') {
    const c = $('#cod'), b = $('#cod-b'), er = $('#cod-e'); if (b.disabled || !c.value.trim()) return; b.disabled = true; b.textContent = 'A entrar…'; er.textContent = '';
    Nuvem.entra(c.value).then(async r => {
      if (r.ok) { c.type = 'password'; return entrou(await Nuvem.abre()); }
      b.disabled = false; b.textContent = 'Entrar';
      er.textContent = r.erro === 'codigo-errado' ? 'Não é este o código. Confirma-o e tenta outra vez.' : r.erro === 'espera' ? `Foram muitas tentativas. Tenta daqui a ${espera(r.segundos)}.` : r.erro === 'rede' ? 'Sem ligação à internet. Tenta outra vez.' : 'O servidor não respondeu bem. Tenta daqui a pouco.';
      if (r.erro === 'codigo-errado') c.select(); c.focus();
    });
  }
  if (f === 'dados') {
    let x; try { x = JSON.parse($('#dd').value); } catch { x = null; }
    const obj = v => v && typeof v === 'object' && !Array.isArray(v), l = obj(x) && x.app === LS ? COLS.flatMap(c => obj(x[c]) ? Object.entries(x[c]).filter(([k, v]) => /^[\w-]{1,120}$/.test(k) && obj(v)).map(([k, v]) => [c, k, v]) : []) : [];
    if (l.some(([c, k, v]) => c === 'settings' && k !== 'cozinha' && (k !== 'familia' || !Array.isArray(v.pessoas) || !v.pessoas.length))) l.length = 0;
    if (!l.length) return toast('Este texto não é uma cópia dos dados desta app.');
    const era = l.map(([c, k]) => [c, k, S[c][k] || null]);
    if (l.every(([c, k, v]) => grava(c, k, v))) { fecha(); desenha(); toast('Dados juntos.', () => { era.forEach(([c, k, v]) => grava(c, k, v)); desenha(); }); }
  }
  if (f === 'pessoa') {
    const { id } = F.arg, a = fam().pessoas, p = a.find(p => p.id === id), n = $('#pn').value.trim(), i = $('#pi').value.trim(), al = [...document.querySelectorAll('#pal [aria-pressed=true]')].map(b => b.dataset.k), do1 = $('[name=pd]:checked');
    if (!n) return erroF('Falta o nome.'); if (id && !p) return fecha();
    const x = { ...(p || { id: uid() }), n, t: $('[name=pt]:checked').value, dose: do1 ? +do1.value : p.dose, al }; if (i || p?.i != null) x.i = i;
    if (p && JSON.stringify({ ...x, al: [...al].sort() }) === JSON.stringify({ ...p, al: [...(p.al || [])].sort() })) return fecha();
    if (!gravaFam(f => { if (p) f.pessoas = f.pessoas.map(y => y.id === id ? x : y); else f.pessoas.push(x); })) return;
    fecha(); desenha(); toast(p ? `${n}: alterações guardadas.` : `${n} já conta para as compras.`, () => { gravaFam(f => f.pessoas = a); desenha(); });
  }
  if (f === 'bebeD') {
    const { k } = F.arg, v = lerB(), b = fam().bebe, era = Object.fromEntries((k === 'risco' ? ['risco', 'medico'] : k === 'dois' ? ['dois', 'um'] : [k]).map(i => [i, b[i]]));
    if (erroB(k, v)) return $('#bf').focus(); if (v === valB(k)) return fecha(); if (!gravaFam(f => poeB(f.bebe, k, v))) return;
    fecha(); desenha(); const L = linhasB()[k]; toast(`${L.l}: ${min1(L.v)}.`, () => { gravaFam(f => Object.entries(era).forEach(([i, x]) => x === undefined ? delete f.bebe[i] : f.bebe[i] = x)); desenha(); });
  }
  if (f === 'evitar') {
    const a = fam().evitar, l = listaEv(), n = $('#ev-n').value.split(',').map(x => x.trim().replace(/\s+/g, ' ')).filter(x => x && !l.some(y => semAc(y) === semAc(x)));
    if (n.some(x => x.length < 3)) return toast('Escreve o ingrediente com pelo menos 3 letras.'); if (!n.length) { $('#ev-n').value = ''; return; }
    if (gravaFam(f => f.evitar = [...l, ...n].join(', '))) { $('#ev-n').value = ''; desenha(); $('#ev-n').focus({ preventScroll: true }); toast(`${mai1(lig(n))}: fora das sugestões.`, () => { gravaFam(f => f.evitar = a); desenha(); }); }
  }
  if (f === 'item') { const i = $('#novo-item'), n = i.value.trim().slice(0, 80); if (n && grava('shop', V.s + '_m-' + uid(), { s: V.s, n, man: true, f: false })) { i.value = ''; desenha(); $('#novo-item').focus(); } }
  if (f === 'receita') {
    const id = F.arg.id || 'm-' + uid(), ing = $('#ri').value.split('\n').map(Analise.leIngrediente).filter(Boolean).slice(0, 60);
    const r = { n: $('#rn').value.trim().slice(0, 100), t: $('#rt').value, min: parseInt($('#rm').value) || 0, ing, passos: $('#rp').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 40) };
    if (!F.arg.id && F.arg.r?.nota) r.nota = F.arg.r.nota;
    const g = r.n && ing.length && guardaR(id, r); if (!g) return; desenha();
    if (g.igual) { fecha(); toast('Receita guardada.'); } else abre('verifica', { id });
  }
  if (f === 'colar') {
    const l = Analise.leVarias($('#ct').value), gpt = !!F.arg.gpt || l.some(r => r.deBebe || r.comprar);
    if (!l.length || !l.some(r => r.ing.length)) return erroF('Não encontrei ingredientes neste texto. Cola o nome, os ingredientes e a preparação, cada um na sua linha.');
    if (l.length > 1 || gpt) abre('escolher', { l, gpt: gpt ? 1 : 0 }); else abre('nova', { r: l[0] });
  }
  if (f === 'trocas') {
    const { s, T } = F.arg, l = T.l.filter((p, i) => $('#tb-' + i).checked); if (!l.length) return erroF('Marca pelo menos um jantar, ou deixa como está.');
    return fazTrocas(s, l, T.resto);
  }
  if (f === 'escolher') {
    const l = F.arg.l.filter((r, i) => $('#x-' + i).checked); if (!l.length) return erroF('Escolhe pelo menos uma receita.');
    const casa = F.arg.gpt ? leG().tenho : [], ids = []; for (const r of l) { const id = 'm-' + uid(); if (!guardaR(id, casa.length ? { ...r, casa, casaD: hoje() } : r)) return; ids.push(id); }
    desenha(); abre('verifica', { id: ids[0], fila: ids.slice(1), de: ids.length });
  }
  if (f === 'gjunta') {
    const i = $('#gq'); viva(); const ha = [...G.meus, ...doutras(), ...DISPENSA.flatMap(x => x[2])], novos = [];
    // Cada nome passa ao da lista, se só houver um parecido; "frango" fica como está, porque há vários
    Analise.separa(i.value).slice(0, 30).forEach(n => { n = n.slice(0, 60); const s = Analise.sing(n), p = ha.filter(x => s.length > 2 && Analise.sing(x).split(' ').some(y => y.startsWith(s))), k = ha.find(x => Analise.sing(x) === s) || (p.length === 1 ? p[0] : n); if (!ha.includes(k)) { G.meus = [...G.meus, k].slice(-40); ha.push(k); } if (!G.tenho.includes(k)) G.tenho.push(k); novos.push(k); });
    if (!novos.length) return i.focus(); i.value = V.tq = ''; mexeG(); listaT(); i.focus();
    const sem = novos.filter(n => !receitas().some(r => r.ing.some(x => Analise.tem(x[0], [n], x[3]))));
    toast(`Juntei ${lig(novos.map(min1))}.${sem.length ? ` Nenhuma receita da app leva ${lig(sem.map(min1))}.` : ''}`);
  }
});
const erroF = t => { const f = $('#folha form'); let e = $('.erro', f); if (!e) { e = document.createElement('p'); e.className = 'erro'; e.setAttribute('role', 'alert'); f.append(e); } e.textContent = t; };

/* ---------- arrastar e largar ---------- */
// data-arr: "@receita" num cartão, ou "data_refeicao" num prato já no calendário. Rato: mexer. Dedo: pega, ou manter premido.
let prep = null, engole = false;
const cabe = (o, m) => { if (!o.k) return cabeR(receita(o.id), m); const x = o.k.split('_')[1]; return ['peq', 'sopa'].includes(x) || ['peq', 'sopa'].includes(m) ? x === m : true; };
function comeca(x, y) {
  const { el, k, id } = prep, p = k && plano1(...k.split('_')), n = k ? nomeP(p) : receita(id)?.n, c = cat(receita(k ? p?.r : id)) || 'outro'; clearTimeout(prep.t);
  if (!$('#cal') || !n) { prep = null; return; }
  const g = document.createElement('div'); g.className = 'fantasma c-' + c; g.innerHTML = `${c === 'outro' ? '' : etiq(c)}<b>${esc(n)}</b>`; document.body.append(g);
  arr = { g, k, id, el, p, alvo: null }; el.classList.add('leva'); fecha();
  const w = $('#calw'), q = w.getBoundingClientRect(), topo = $('.topo').offsetHeight;
  const fundo = tel.matches ? $('#nav').getBoundingClientRect().top : innerHeight, fita = $('.recs.fita'), nl = naLista();
  if (fita && (nl || fita.getBoundingClientRect().top < q.bottom)) document.body.classList.add('sai');   // as receitas saem da frente do calendário
  // Na lista, a grelha dos sete dias aparece só agora, para largar
  if (nl || q.top < topo || q.bottom > fundo) { w.style.height = q.height + 'px'; w.classList.add('flutua'); w.style.setProperty('--topo', topo + 'px'); }
  document.body.classList.add('arrasta'); document.body.classList.toggle('arr-peq', !cabe(arr, 'jantar')); $('#alvo').hidden = false;
  document.querySelectorAll('#cal .ref').forEach(e => e.classList.toggle('naoda', !cabe(arr, e.dataset.m)));
  if (k && !k.endsWith('_sopa')) { const t = document.createElement('div'); t.className = 'tirar'; t.id = 'tirar'; t.textContent = 'Larga aqui para tirar da semana'; document.body.append(t); }
  navigator.vibrate?.(15); move(x, y);
}
function move(x, y) {
  arr.g.style.transform = `translate(${Math.min(Math.max(x - 85, 4), innerWidth - 178)}px,${y - arr.g.offsetHeight - 14}px)`;
  const e = document.elementFromPoint(x, y), t = e?.closest('#cal .ref:not(.naoda)') || e?.closest('#tirar') || null;
  if (t !== arr.alvo) { arr.alvo?.classList.remove('sobre'); t?.classList.add('sobre'); arr.alvo = t; }
  const mm = t?.dataset.m === 'jantar' && !arr.k && receita(arr.id)?.t === 'sopa' ? 'sopa' : t?.dataset.m, o = t?.dataset.d && plano1(t.dataset.d, mm);
  $('#alvo').textContent = !t ? 'Leva até ao dia e à refeição' : t.id === 'tirar' ? 'Tirar da semana' : `${nomeD(t.dataset.d)} ${de(t.dataset.d).getDate()}, ${min1(NR[mm])}${o && t.dataset.arr !== arr.k ? `: ${arr.k ? 'troca com' : 'substitui'} ${min1(nomeP(o))}` : ''}`;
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

/* ---------- tema claro ou escuro ---------- */
// Segue o aparelho (ou o claude.ai) até se tocar no botão; a partir daí fica a escolha, só neste navegador
const raiz = document.documentElement, noite = matchMedia('(prefers-color-scheme:dark)');
const escuro = () => raiz.dataset.tema ? raiz.dataset.tema === 'escuro' : raiz.dataset.theme ? raiz.dataset.theme === 'dark' : noite.matches;
const SOL = '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>', LUA = '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>';
function botaoTema() { const b = $('#tema'), t = `Mudar para o tema ${escuro() ? 'claro' : 'escuro'}`; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${escuro() ? SOL : LUA}</svg>`; b.title = t; b.setAttribute('aria-label', t); }
$('#tema').addEventListener('click', () => { const t = raiz.dataset.tema = escuro() ? 'claro' : 'escuro'; try { localStorage.setItem(LS + '-tema', t); } catch { /* sem armazenamento */ } botaoTema(); });
noite.addEventListener('change', botaoTema);
new MutationObserver(botaoTema).observe(raiz, { attributeFilter: ['data-theme'] });
botaoTema();

/* ---------- arranque ---------- */
$('.partilha').hidden = !window.claude; // fora do claude.ai não há botão de partilha
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ V, F, vals: F ? Object.fromEntries([...document.querySelectorAll('#folha input,#folha textarea,#folha select')].filter(e => e.id).map(e => [e.id, /checkbox|radio/.test(e.type) ? e.checked : e.value])) : null, item: $('#novo-item')?.value }));
const arranca = d => { if (d?.V) { const { min } = V; Object.assign(V, d.V); V.min = d.V.min ?? min; } if (ecra[location.hash.slice(1)]) V.v = location.hash.slice(1);
  liga().then(() => { const i = setInterval(() => { if (modo === 'espera') return; clearInterval(i); datasLig(); if (d?.item && $('#novo-item')) $('#novo-item').value = d.item; if (d?.F && folha[d.F.k]) abre(d.F.k, d.F.arg, d.vals); }, 100); }); };
hot?.ready ? hot.ready(arranca) : arranca(hot?.data);
}

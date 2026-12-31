// Ler receitas em texto, ver o que não serve ao bebé e escrever o pedido para o ChatGPT.
// Não mexe no ecrã nem nos dados guardados: recebe texto ou uma receita e devolve o que encontrou.

const Analise = (() => {
const semAc = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const mai1 = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const lig = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
const unicos = l => [...new Set(l)];

/* ---------- ingredientes ---------- */
// Singular simples, para "cebolas" e "cebola" serem o mesmo ingrediente
const _sing = new Map();
const sing = s => { let v = _sing.get(s); if (v === undefined) _sing.set(s, v = sing1(s)); return v; };
const sing1 = s => semAc(s).split(/[\s-]+/).filter(p => p && !['de', 'do', 'da', 'dos', 'das', 'em', 'com', 'e'].includes(p)).map(p => p.replace(/oes$/, 'ao').replace(/aes$/, 'ao').replace(/ns$/, 'm').replace(/(r|z)es$/, '$1').replace(/s$/, '')).join(' ');
// O mesmo ingrediente, ou um caso dele: "peito de frango" e "frango", mas não "leite" e "leite de coco"
const OUTRO = [/^leite (?!meio|magro|gordo)/, /^alho (?:france|porro)/, /figado/, /^batata (doce|palha|frita)/, /^feijao verde/, /^couve flor/, /^(massa|farinha|manteiga|pasta) /, /^cebolinh/];
function mesmo(a, b) {
  a = sing(a); b = sing(b); if (a === b) return true; if (!a || !b) return false;
  const [g, p] = a.length > b.length ? [a, b] : [b, a]; if (['azeite', 'oleo', 'sal', 'agua'].includes(p) || OUTRO.some(r => r.test(g) && !r.test(p))) return false;
  const pg = g.split(' '); return p.split(' ').every(x => pg.includes(x));
}
/* ---------- o que há em casa ---------- */
// Fazem o mesmo papel num prato: quem tem esparguete também faz a massa com penne. A troca é sempre dita.
const NAO_TROCA = /\b(figado|caldo|salsicha|hamburguer|pasta|creme)\b/;
const TROCAS = [/^(?:massa(?: (?!folhada|quebrada|tomate|pimentao|alho)\w+)*|esparguete|macarrao|penne|tagliatelle|cotovelo|espiral)$/, /^feijao(?! verde)/, /^lentilha/, /^grao/, /^farinha(?: trigo)?(?: \w+)?$/, /^(?:couve (?!flor|bruxela)|repolho)/, /^(?:curgete|courgette|courgete|abobrinha)/, /^brocol/, /^alho (?:france|porro)/, /^pao(?! ralado)/, /^iogurte/, /^(?:queijo (?:ralado|flamengo|mozzarella|mozarela|parmesao|mistura)|mozzarella|mozarela|parmesao)/, /^(?:pasta|manteiga|creme) amendoim/, /^(?:atum|cavala)\b/, /\b(?:pescada|perca|maruca|solha|linguado)\b/, /\b(?:camarao|gamba)\b/, /\b(?:sardinha|carapau)\b/,
  ...['frango', 'peru', 'salmao', 'bacalhau', 'dourada', 'borrego', 'coelho'].map(w => new RegExp(`^(?!.*${NAO_TROCA.source}).*\\b${w}\\b`))];
const troca = (a, b, c) => { a = sing(a); b = sing(b); return TROCAS.some(r => r.test(a) && r.test(b)) || (c === 'pe' && b === 'peixe' && temPeixe.test(a)); };
// O que se tem que serve para o ingrediente n: [nome, é uma troca?], ou nada
const tem = (n, tenho, c) => { const x = tenho.find(t => sing(t) === sing(n)) || tenho.find(t => mesmo(t, n)); if (x) return [x, false]; const y = tenho.find(t => troca(n, t, c)); return y ? [y, true] : null; };
// Contam sempre: azeite, alho, cebola, sal e especiarias. Ervas, limão e alface não impedem de fazer o prato, a não ser que lhe deem o nome.
const BASE = /^(?:agua|azeite|oleo|vinagre|sal|pimenta|cebola|alho)\b(?! (?:france|porro))/, DISPENSAVEL = /^(?:salsa|coentro|hortela|manjericao|cebolinho|limao|alface)\b/;
let _lista = null; const naLista = n => (_lista ??= new Set(DISPENSA.flatMap(x => x[2]).map(sing))).has(sing(n));
const sempre = ([n, , , c]) => BASE.test(sing(n)) || (c === 'de' && !naLista(n));
// Quanto de uma receita se faz com o que se tem: o que falta, o que se troca e o que se dispensa. peso = quanto pesa o que falta; chave = falta a carne, o peixe ou o que dá nome ao prato
function cobre(r, tenho) {
  const o = { falta: [], sem: [], trocas: [], tens: 0, peso: 0, chave: false }, nome = sing(r.n).split(' ');
  r.ing.filter(i => !sempre(i)).forEach(([n, , , c]) => {
    const x = tem(n, tenho, c), noNome = sing(n).split(' ').some(p => p.length > 3 && nome.includes(p)); if (x) { o.tens++; if (x[1]) o.trocas.push([n, x[0]]); return; }
    if (DISPENSAVEL.test(sing(n)) && !noNome) return o.sem.push(n); const forte = ['ta', 'pe'].includes(c);
    o.falta.push(n); o.peso += forte ? 2 : noNome ? 1.5 : 1; if (forte || noNome) o.chave = true;
  });
  // Dá para fazer se faltarem no máximo dois ingredientes e a maior parte já estiver em casa
  o.da = o.tens > 0 && o.falta.length <= 2 && o.tens >= o.falta.length; return o;
}
// Uma frase como "2 frangos, arroz e cenoura" passa a ingredientes
const separa = t => unicos(String(t).split(/[,;\n]+|\s+e\s+/).map(l => leIngrediente(l)?.[0]).filter(Boolean));

// Quantidades de colher, chávena e afins servem para cozinhar, não para a lista de compras
const MEDIDAS = ['c. sopa', 'c. sobremesa', 'c. chá', 'c. café', 'chávenas', 'dentes', 'pitadas', 'fios', 'folhas', 'fatias', 'pacotes'];
const UNIDADES = [
  [/^(?:kg|quilos?|kilos?)\b\.?/i, 'g', 1000], [/^(?:gr|g|gramas?)\b\.?/i, 'g', 1], [/^(?:ml|mililitros?)\b\.?/i, 'ml', 1], [/^cl\b\.?/i, 'ml', 10], [/^dl\b\.?/i, 'ml', 100], [/^(?:l|litros?)\b\.?/i, 'ml', 1000],
  [/^(?:colher(?:es)?|c\.?|col\.?)\s*(?:\(?\s*(?:de|das?)\s+)?\(?sopa\)?/i, 'c. sopa', 1], [/^(?:colher(?:es)?|c\.?|col\.?)\s*(?:\(?\s*(?:de|das?)\s+)?\(?sobremesa\)?/i, 'c. sobremesa', 1],
  [/^(?:colher(?:es)?|c\.?|col\.?)\s*(?:\(?\s*(?:de|das?)\s+)?\(?ch[áa]\)?/i, 'c. chá', 1], [/^(?:colher(?:es)?|c\.?|col\.?)\s*(?:\(?\s*(?:de|das?)\s+)?\(?caf[ée]\)?/i, 'c. café', 1],
  [/^(?:ch[áa]venas?|x[íi]caras?|copos?)(?:\s+de\s+ch[áa])?(?=\s|$)/i, 'chávenas', 1], [/^latas?\b/i, 'latas', 1], [/^(?:molhos?|ramos?|maços?|raminhos?)(?=\s|$)/i, 'molho', 1],
  [/^dentes?\b/i, 'dentes', 1], [/^pitadas?\b/i, 'pitadas', 1], [/^fios?\b/i, 'fios', 1], [/^folhas?\b/i, 'folhas', 1], [/^fatias?\b/i, 'fatias', 1], [/^(?:pacotes?|embalage(?:m|ns)|frascos?)\b/i, 'pacotes', 1],
  [/^(?:unidades?|unid|uni|un)\b\.?/i, 'un', 1]
];
const FRAC = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8 };
// Lê um número no início do texto: "1 1/2", "½", "2 a 3" (fica o maior), "1.000", "meia"
function numero(s) {
  let r = s.trimStart(), n = null;
  const um = () => {
    let m = r.match(/^(\d+)\s*\/\s*(\d+)/); if (m && +m[2]) { r = r.slice(m[0].length); return m[1] / m[2]; }
    m = r.match(/^(\d{1,3}\.\d{3})(?!\d)/); if (m) { r = r.slice(m[0].length); return +m[1].replace('.', ''); }
    m = r.match(/^\d+(?:[.,]\d+)?/); let v = null; if (m) { v = parseFloat(m[0].replace(',', '.')); r = r.slice(m[0].length); }
    m = r.match(/^\s*(?:e\s+)?([½¼¾⅓⅔⅛])/); if (m) { r = r.slice(m[0].length); return (v || 0) + FRAC[m[1]]; }
    m = v != null && r.match(/^\s+(?:e\s+)?(\d)\s*\/\s*(\d)/); if (m && +m[2]) { r = r.slice(m[0].length); return v + m[1] / m[2]; }
    m = v != null && r.match(/^\s+e\s+mei[ao]\b/i); if (m) { r = r.slice(m[0].length); return v + .5; }
    return v;
  };
  const p = r.match(/^(mei[ao]|uma?|dois|duas|três|tres|quatro)\s+/i);
  if (p) { n = { meio: .5, meia: .5, um: 1, uma: 1, dois: 2, duas: 2, três: 3, tres: 3, quatro: 4 }[p[1].toLowerCase()]; r = r.slice(p[0].length); }
  else { n = um(); const f = n != null && r.match(/^\s*(?:a|-|–|ou)\s*(?=[\d½¼¾⅓⅔])/); if (f) { r = r.slice(f[0].length); n = Math.max(n, um() || 0); } }
  return n == null ? null : [n, r];
}
const unidade = s => { const t = s.trimStart(); for (const [re, u, f] of UNIDADES) { const m = t.match(re); if (m) return [u, f, t.slice(m[0].length)]; } return null; };
const LIMPA = /\s+(?:bem\s+)?(?:picad|ralad|cortad|descascad|lavad|laminad|fatiad|esmagad|triturad|ripad|desfiad|partid)[oa]s?\b.*$|\s+(?:em|às|aos|a)\s+(?:cubos?|cubinhos|rodelas|tiras|pedaços|quartos|gosto|juliana|meias?[- ]luas?|gomos|quadrados)\b.*$|\s+(?:médi[oa]|grande|pequen[oa]|madur[oa])s?\b/gi;
const nomeIng = (s, corta = true) => mai1(s.replace(/\([^)]*\)?/g, ' ').replace(/\bq\.?\s?b\.?(?!\w)/gi, ' ').replace(/^\s*(?:de|do|da|dos|das)\s+/i, '').replace(/,.*$/, '').replace(/\s+[-–:]\s*$/, '').replace(corta ? LIMPA : /$^/, '').replace(/^(?:um|uma)?\s*(?:fio|pitada)s?\s+de\s+/i, '').replace(/[\s.;:]+$/, '').replace(/\s+/g, ' ').trim());
// Nomes que a app já usa, para juntar na lista de compras o que é o mesmo
let _conh = null; const conhecidos = () => _conh ??= new Map(RECEITAS.flatMap(r => r.ing).map(([n, , , c]) => [sing(n), [n, c]]).concat(DISPENSA.flatMap(([, c, l]) => l.map(n => [sing(n), [n, c]])).filter(([k]) => !RECEITAS.some(r => r.ing.some(i => sing(i[0]) === k)))));
function seccao(n) {
  const c = conhecidos().get(sing(n)); if (c) return c[1]; const t = semAc(n);
  for (const [re, s] of [[/\b(peito|perna|coxa|bife|carne|lombo|costeleta|entrecosto|frango|peru|pato|porco|vaca|vitela|novilho|borrego|coelho|chourico|bacon|presunto|salsicha|fiambre)/, 'ta'], [/\b(peixe|pescada|salmao|bacalhau|atum fresco|camarao|gamba|lula|polvo|dourada|robalo|sardinha|carapau|mexilh|ameijoa)/, 'pe'], [/\b(leite de coco|molho|conserva|lata|farinha|massa|arroz|acucar|bolacha|cereais|feijao(?! verde)|grao|lentilha)/, 'me'], [/\b(leite|iogurte|queijo|natas|manteiga|requeijao|ovos?)\b/, 'fr'], [/\bpao\b/, 'pa'], [/\b(sal|pimenta|oregaos|louro|tomilho|alecrim|colorau|paprika|curcuma|noz moscada|vinagre|oleo|azeite|fermento|baunilha|especiaria)/, 'de']]) if (re.test(t)) return s;
  for (const [k, [, s]] of conhecidos()) if (k.length > 3 && sing(n).startsWith(k + ' ')) return s;
  return 'ou';
}
// Uma linha de texto passa a [nome, quantidade, unidade, secção]
function leIngrediente(l) {
  l = l.replace(/^[\s\-–•*·▢□☐✓]+/, '').replace(/\s*\|\s*/g, ' | ').trim(); if (!l) return null;
  let q = 0, u = '', n = l; const sq = /\bq\.?\s?b\.?(?!\w)/i.test(l);
  const ini = numero(l);
  if (ini && ini[1].trim()) { const x = unidade(ini[1]); if (x && /[a-zà-ú]/i.test(x[2])) { q = ini[0] * x[1]; u = x[0]; n = x[2]; } else { q = ini[0]; u = 'un'; n = ini[1]; } n = n.replace(/^\s*\|\s*/, ''); }
  else {   // "Arroz: 300 g", "Arroz | 300 g", "Arroz (300 g)"
    const m = l.match(/^(.+?)\s*(?:[:|–(]|\s-\s|,\s(?=\d))\s*(.+?)\)?$/), v = m && numero(m[2]), x = v && unidade(v[1]);
    if (v && (x || !v[1].trim())) { n = m[1]; q = v[0] * (x ? x[1] : 1); u = x ? x[0] : 'un'; } else n = l.replace(/^\s*\|\s*/, '');
  }
  const todo = nomeIng(n.replace(/\|/g, ' '), false); n = conhecidos().has(sing(todo)) ? todo : nomeIng(n.replace(/\|/g, ' ')); if (!n || !/[a-zà-ú]/i.test(n)) return null;
  if (sq) { q = 0; u = ''; }
  const c = conhecidos().get(sing(n)); if (c) n = c[0];
  return [n.slice(0, 80), Math.round(q * 100) / 100, q ? u : '', seccao(n)];
}
const linhaIng = ([n, q, u]) => q ? `${String(q).replace('.', ',')} ${u === 'un' ? '' : u + ' '}${n}` : n;

/* ---------- receitas em texto ---------- */
const limpaL = l => l.replace(/\u00a0/g, ' ').replace(/^\s*(?:#{1,6}|>)\s*/, '').replace(/\*\*|__|`{1,3}\w*/g, '').trim();
const CAB = [
  ['ing', /^(?:lista de )?ingredientes?\b/], ['passos', /^(?:modo de (?:preparacao|preparo|confecao|fazer)|preparacao|preparo|confecao|elaboracao|instrucoes|passos|passo a passo|como fazer|metodo)\b/],
  ['bebe', /^(?:parte do bebe|para o bebe|versao do bebe|bebe)\b/], ['tirar', /^quando tirar\b/], ['servir', /^como (?:servir|dar)\b/], ['comprar', /^a comprar\b/],
  ['nome', /^(?:nome|titulo|receita)\b/], ['tipo', /^(?:tipo|categoria)\b/], ['tempo', /^(?:tempo(?: total| de preparacao| de preparo)?|duracao)\b/], ['doses', /^(?:doses|porcoes|rendimento|serve|pessoas)\b/],
  ['fim', /^(?:notas?|dicas?|sugest(?:ao|oes)|informacao nutricional|valores? nutriciona(?:l|is)|comentarios|conservacao)\b/]
];
function cabecalho(l) {
  const t = semAc(l).replace(/^[^a-z0-9]+/, ''); for (const [k, re] of CAB) { const m = t.match(re); if (!m) continue;
    const i = l.indexOf(':'), curto = t.replace(/[^a-z ]/g, '').trim().split(' ').length <= 7;
    if (i > 0 && i < 45) return [k, l.slice(i + 1).trim()]; if (['ing', 'passos', 'bebe', 'comprar', 'servir', 'fim'].includes(k) && curto && !/[.!?]$/.test(l) && !/^\d/.test(l)) return [k, '']; }
  return null;
}
const minutos = s => { const t = semAc(s); let n = 0, m; if (m = t.match(/(\d+(?:[.,]\d+)?)\s*h(?:oras?|\b)?\s*(?:e\s*)?(\d{1,2})?/)) n = parseFloat(m[1].replace(',', '.')) * 60 + (+m[2] || 0); else if (m = t.match(/(\d+)\s*(?:a|-)\s*(\d+)\s*m/)) n = +m[2]; else if (m = t.match(/(\d+)/)) n = +m[1]; return Math.min(Math.round(n), 1440); };
const pessoas = s => { const m = semAc(s).match(/(\d+)(?:\s*(?:a|-)\s*(\d+))?/); const n = m ? +(m[2] || m[1]) : 0; return n > 0 && n <= 40 ? n : 0; };
function tipoDe(s, r) {
  const t = semAc(s);
  if (/pequeno|matinal|breakfast/.test(t)) return 'peq'; if (/\bsopas?\b/.test(t) || /^(sopa|caldo|canja|creme de (?!(?:leite|avela|chocolate|cacau)))\b/.test(semAc(r.n))) return 'sopa'; if (/peixe|marisco/.test(t)) return 'peixe'; if (/ave|frango|peru|pato/.test(t)) return 'aves'; if (/carne|porco|vaca|borrego/.test(t)) return 'carne'; if (/ovo/.test(t)) return 'ovo'; if (/legumin/.test(t)) return 'leg'; if (/veget|vegan/.test(t)) return adivinha(r, 'veg');
  return adivinha(r, 'veg');
}
function adivinha(r, base) {
  const n = semAc(r.n), i = semAc(r.ing.map(x => x[0]).join(' ; '));
  if (/\b(panquecas?|papas? de|porridge|granola|crepes?|waffles?|torradas?|tostas?)\b/.test(n) || /^iogurte/.test(n)) return 'peq';
  for (const t of [n, i]) {
    if (/\b(frango|peru|pato|galinha|codorniz)\b/.test(t)) return 'aves'; if (temPeixe.test(t) || temMarisco.test(t)) return 'peixe';
    if (/\b(vaca|vitela|novilho|porco|borrego|cordeiro|cabrito|coelho|carne|bifes?|almondegas|entrecosto|chourico|bacon|presunto|figado)\b/.test(t)) return 'carne';
  }
  if (/\b(omelete|tortilha|ovos)\b/.test(n)) return 'ovo'; if (/\b(lentilhas?|feijao|feijoes|grao|ervilhas|tofu|favas)\b(?! verde)/.test(i)) return 'leg'; if (/\bovos\b/.test(i)) return 'ovo'; return base;
}
const formaDe = r => { const n = semAc(r.n); return /papa|porridge|overnight/.test(n) ? 'papa' : /panqueca|crepe|waffle/.test(n) ? 'panqueca' : /queque|muffin/.test(n) ? 'queque' : /torrada|tosta|pao/.test(n) ? 'torrada' : /ovo|omelete/.test(n) ? 'ovos' : /iogurte/.test(n) ? 'iogurte' : 'papa'; };
// Lê o texto de uma receita. As quantidades passam para 4 doses de adulto, como nas receitas da app.
function leReceita(txt) {
  const L = String(txt).slice(0, 20000).split(/\r?\n/).map(limpaL).filter(l => l && !/^[-=_*~\s]+$/.test(l));
  const s = { ing: [], passos: [], bebe: [], tirar: [], servir: [], comprar: [] }, r = { n: '', t: '', min: 0, ing: [], passos: [] }; let sec = '', doses = 0, tipo = '', solto = [];
  L.forEach(l => {
    const c = cabecalho(l);
    if (c) { const [k, v] = c;
      if (k === 'nome') { if (v) { r.n = v; sec = ''; } return; } if (k === 'tipo') { tipo = v; return; } if (k === 'tempo') { r.min = minutos(v); return; } if (k === 'doses') { doses = pessoas(v) || pessoas(l); return; }
      if (k === 'ing' && !doses) doses = pessoas(l.match(/\(?\s*(?:para|serve)\s+\d[^)]*/i)?.[0] || ''); if (k === 'fim') { sec = 'fim'; return; }
      sec = k; if (v && s[k] && !(k === 'ing' && /^para \d/i.test(v))) s[k].push(v); return; }
    const t = semAc(l), d = !doses && t.length < 60 && t.match(/(?:para|serve|rende)?\s*(\d+)(?:\s*(?:a|-)\s*\d+)?\s*(?:pessoas|doses|porcoes)/); if (d) { doses = pessoas(d[0]); if (!r.min && /\d\s*(?:min|h\b|hora)/.test(t)) r.min = minutos(t.replace(d[0], ' ')); if (sec !== 'ing' && sec !== 'passos') return; if (sec === 'ing') return; }
    if (!r.min && sec !== 'passos' && sec !== 'ing' && t.length < 40 && /^(?:pront[oa] em|demora|cerca de)?\W*\d+\s*(?:min\w*|h|horas?)(?:\W*\d+\s*min\w*)?\W*$/.test(t)) { r.min = minutos(t); return; }
    if (sec && sec !== 'fim') s[sec].push(l); else if (!sec) solto.push(l);
  });
  if (!r.n) r.n = solto.shift() || '';
  // Sem títulos: as linhas curtas com quantidade são ingredientes, o resto é a preparação
  if (!s.ing.length) solto.forEach(l => { const li = l.replace(/^[\s\-–•*·]+/, ''); (/^(?:[\d½¼¾⅓⅔]|mei[ao]\s|q\.?b)/i.test(li) && !/^\d+\s*[.)ºª]\s/.test(li) && li.length < 70 ? s.ing : s.passos).push(l); });
  r.n = r.n.replace(/^\s*(?:\d+\s*[.)]|receita\s*\d*\s*[:.-])\s*/i, '').replace(/[\s:.]+$/, '').slice(0, 100);
  const f = doses ? 4 / doses : 1, junta = l => l.map(x => x.replace(/^[\s\-–•*·]+/, '')).filter(Boolean);
  r.ing = s.ing.flatMap(l => l.length > 90 && (l.match(/[;,]/g) || []).length > 3 ? l.split(/[;,]\s*/) : [l]).filter(l => !/^(?:para|do|da) [^:]{2,40}:$/i.test(l)).map(leIngrediente).filter(Boolean).slice(0, 60).map(([n, q, u, c]) => { q *= f; return [n, u === 'g' || u === 'ml' ? Math.round(q) : Math.round(q * 4) / 4 || (q ? .25 : 0), u, c]; });
  const ps = s.passos.length === 1 && s.passos[0].length > 200 ? s.passos[0].split(/(?<=[.!])\s+(?=[A-ZÀ-Ú])/) : s.passos;
  r.passos = ps.map(p => p.replace(/^\s*(?:passo\s*)?\d+\s*[.):ºª-]+\s*/i, '').replace(/^[\s\-–•*·]+/, '').trim().slice(0, 600)).filter(Boolean).slice(0, 40);
  r.t = tipoDe(tipo, r); const nada = /^(?:nada|nenhum|-|n\/a)/i;
  const bb = junta(s.bebe).join(', '), tirar = junta(s.tirar).join(' '), servir = junta(s.servir).join(' ');
  if (bb && !nada.test(bb)) r.deBebe = bb.slice(0, 500);
  const nota = [tirar, servir].filter(x => x && !nada.test(x)).map(x => mai1(x.replace(/[\s.]*$/, '.'))).join(' '); if (nota) r.nota = nota.slice(0, 600);
  const cp = junta(s.comprar).flatMap(l => l.split(/[,;]\s*/)).map(l => leIngrediente(l)?.[0]).filter(n => n && !nada.test(n)); if (cp.length) r.comprar = cp.slice(0, 10);
  if (!doses) r.semDoses = true;
  return r;
}
// Uma resposta com várias receitas: cada uma começa por "=== RECEITA" ou por "Nome:"
function leVarias(txt) {
  const L = String(txt).slice(0, 120000).split(/\r?\n/), marca = l => /^[^a-z0-9]*receita\s*\d*[^a-z0-9]*$/.test(semAc(limpaL(l))), nome = l => /^[^a-z0-9]*(?:\d+[.)]\s*)?nome\s*:/.test(semAc(limpaL(l)));
  const corte = L.some(marca) ? marca : L.filter(nome).length > 1 ? nome : null, serve = r => r.n && r.ing.length;
  if (!corte) { const r = leReceita(txt); return r.n || r.ing.length ? [r] : []; }
  const g = []; let fora = false; L.forEach(l => { if (corte(l)) { g.push(corte === nome ? [l] : []); fora = false; } else if (/^[^a-z0-9]*fim[^a-z0-9]*$/.test(semAc(l)) || /^\s*```\s*$/.test(l)) fora = true; else if (g.length && !fora) g[g.length - 1].push(l); });
  return g.map(x => leReceita(x.join('\n'))).filter(serve).slice(0, 20);
}

/* ---------- verificação para o bebé ---------- */
const temPeixe = /\b(peixes?|pescad(?:a|as|inha|inhas)|salmao|bacalhau|atum|douradas?|robalos?|sardinhas?|carapaus?|cavalas?|anchovas?|perca|solha|linguado|maruca|truta|garoupa|tamboril|corvina|raia|peixe-espada|biqueirao)\b/;
const temMarisco = /\b(mariscos?|camar(?:ao|oes)|gambas?|lagost\w*|caranguejos?|sapateira|santola|ameijoas?|mexilh(?:ao|oes)|berbig\w*|ostras?|vieiras?|lulas?|polvos?|chocos?|potas?|surimi|delicias do mar)\b/;
const VEGETAL = /\b(?:leite|bebida|creme|natas|iogurte|queijo|manteiga|farinha|oleo|massa|esparguete|noodles)s? (?:vegeta\w+ )?(?:de|d') ?(coco|aveia|arroz|amendoas?|soja|amendoim|milho|grao|lentilhas?|cacau|avela|caju|mandioca)\b/g;
const ALERG = {
  leite: /\b(leite|iogurtes?|queijos?|natas|manteiga|requeijao|mascarpone|mozzarella|mozarela|parmesao|feta|ricota|bechamel|kefir|chantilly|gelado)\b/, ovo: /\b(ovos?|gemas?|claras?|maionese|merengue)\b/,
  trigo: /\b(trigo|farinhas?|pao|paes|massas?|esparguete|macarrao|penne|lasanha|noodles|cotovelos|espirais|tagliatelle|cuscuz|couscous|bulgur|semola|seitan|cevada|centeio|aveia|bolachas?|tostas?|tortilhas? de trigo|cerveja|bechamel|molho de soja|espelta|wraps?|croutons?)\b/,
  peixe: temPeixe, marisco: temMarisco, amendoim: /\bamendoi(?:m|ns)\b/, nozes: /\b(noz|nozes|amendoas?|avelas?|cajus?|pistaci\w*|pecas?|macadamia|frutos (?:secos|de casca rija|oleaginosos))\b/,
  soja: /\b(soja|tofu|edamame|miso|tempeh)\b/, sesamo: /\b(sesamo|tahini|gergelim|hummus|humus)\b/, aipo: /\baipo\b/, mostarda: /\bmostarda\b/, tremoco: /\btremocos?\b/, sulfitos: /\b(vinhos?|espumante|sulfitos)\b/
};
const COMO = {   // como reconhecer nos ingredientes os alimentos do bebé
  lentilhas: /\blentilhas?\b/, batata: /\bbatatas?\b(?![ -]?(?:doce|palha|frita))/, brocolos: /\bbrocolos?\b/, ervilhas: /\bervilhas?\b/, abobora: /\baboboras?\b/, kiwi: /\bkiwis?\b/, frango: /\b(frango|galinha)\b/, cenoura: /\bcenouras?\b/, cebola: /\bcebolas?\b/, feijao: /\bfeij(?:ao|oes)\b(?![ -]?verde)/,
  'batata-doce': /\bbatatas?[ -]doces?\b/, laranja: /\blaranjas?\b/, borrego: /\b(borrego|cordeiro)\b/, pera: /\bperas?\b/, vaca: /\b(vaca|novilho|vitela|bovin\w+|carne picada(?! de (?:porco|peru|frango|aves)))\b/, couve: /\b(couves?(?![ -]?(?:flor|de bruxelas))|repolho|lombarda|kale)\b/, 'couve-flor': /\bcouves?[ -]flor\b/, curgete: /\b(curgetes?|courgettes?|abobrinhas?)\b/,
  tomate: /\btomates?\b/, banana: /\bbananas?\b/, gema: /\bgemas?\b/, pescada: /\b(pescad(?:a|as|inha|inhas)|maruca|linguado|perca|solha)\b/, trigo: /\b(massas?(?! (?:folhada|quebrada|de pimentao|de tomate|de alho))|esparguete|macarrao|penne|lasanha|cotovelos|espirais|tagliatelle|noodles|pao(?! (?:ralado|de leite|doce))|farinha(?! de (?:arroz|milho|grao|aveia|amendoa|coco|mandioca|maizena))|cuscuz|couscous|bulgur|semola)\b/, amendoim: /\bamendoi(?:m|ns)\b/, iogurte: /\biogurtes?\b/,
  'alho-frances': /\balhos?[ -](?:frances(?:es)?|porro)\b/, aveia: /\baveia\b/, arroz: /\barroz\b/, peru: /\bperu\b/, 'feijao-verde': /\b(feij(?:ao|oes)[ -]?verdes?|vagens)\b/, ovo: /\b(ovos?|claras?)\b/, abacate: /\babacates?\b/, amendoa: /\bamendoas?\b/, sesamo: /\b(sesamo|tahini|gergelim)\b/, grao: /\bgrao\b/, tofu: /\btofu\b/, maca: /\bmacas?\b/, coelho: /\bcoelho\b/, camarao: /\b(camar(?:ao|oes)|gambas?)\b/,
  manga: /\bmangas?\b/, morango: /\bmorangos?\b/, pessego: /\bpessegos?\b/, quinoa: /\bquinoa\b/, figado: /\b(figado|iscas)\b/, salmao: /\bsalmao\b/, sardinha: /\b(sardinhas?|carapaus?)\b/, espinafres: /\bespinafres?\b/
};
// [chave, nome, o que procurar, o que dizer]
const PROIB = [
  ['mel', 'Mel', /\b(mel|melaco|geleia real|granola|hidromel)\b/g],
  ['acucar', 'Açúcar', /\b(acucar(?:es)?|xaropes?|geleias?|compotas?|marmelada|doce de \w+|leite condensado|chocolates?|cacau em po|nutella|creme de avela|adocantes?|stevia|agave|caramelo|gelatina|gelados?|refrigerantes?|sumos?(?! de (?:limao|lima))|leite de coco adocado|natas acucaradas)\b/g],
  ['proc', 'Processados', /\b(fiambre|salsichas?|bacon|chouricos?|linguica|presunto|salame|salpicao|mortadela|farinheira|alheiras?|morcela|paio|pepperoni|toucinho fumado|nuggets|douradinhos|batatas? (?:palha|fritas?|congeladas? fritas)|ketchup|maionese|mostarda|molho ingles|molho barbecue|margarina|delicias do mar|surimi|massa folhada|massa quebrada|bolachas?|cereais de pequeno[ -]almoco|sopa instantanea|caldos? (?:knorr|em cubos?|concentrado)|cubos? de caldo|knorr|maggi|queijo (?:fundido|para barrar)|natas vegetais)\b/g],
  ['alcool', 'Álcool', /\b(vinhos?(?! de (?:arroz sem))|cervejas?|aguardente|vinho do porto|brandy|conhaque|licor(?:es)?|rum|whisky|vodka)\b/g],
  ['picante', 'Picante', /\b(piri[ -]?piri|malaguetas?|jalapenos?|tabasco|chili|picantes?|pimenta caiena|harissa)\b/g],
  ['sal', 'Sal', /\b(sal|flor de sal|caldos? (?:knorr|em cubos?|concentrado|de (?:carne|galinha|peixe|legumes))|cubos? de caldo|knorr|maggi|molho de soja|molho de peixe|azeitonas?|alcaparras?|picles|anchovas?|bacalhau|atum(?: em \w+| de conserva| enlatado)?|queijos?|feta|parmesao|mozzarella|mozarela|fiambre|bacon|chouricos?|presunto|temper[ao]s?)\b/g]
];
const FALSO = /\b(?:sem|nao leva|antes de juntar o|antes de por o|antes do|antes de|nunca|nem) (?:adicao de )?(?:sal|acucar|mel|acucares|sal nem \w+|acucar nem \w+)(?: (?:nem|ou|e) (?:sal|acucar|mel))*(?: adicionad[oa]s?)?\b/g;
const MASSA = /\b(massa|panquecas?|bolo|crepes?|waffles?|bolachas?|mistura[rm]?|mistura tudo|bate[rm]?|tritura[rm]?|amassa[rm]?|marinad[ao]|marina[rm]?|papas?|envolve[rm]?)\b/;
const NOFIM = /\b(serve[rm]?|por cima|rega[rm]?|polvilha[rm]?|cobre|cobrir|no fim|no final|a parte|ao resto|no prato|a gosto|decora[rm]?|acompanha[rm]?|retifica[rm]?|barra[rm]?)\b/;
const CORTES = [
  [/\b(uvas?|mirtilos?|framboesas?|cerejas?)\b/, 'Uvas, mirtilos e frutos redondos: em quartos, sem grainhas nem caroços.'], [/\btomates? (?:cherry|cereja)\b/, 'Tomate cherry: em quartos.'],
  [/\b(noz|nozes|amendoas?(?! (?:moida|ralada))|avelas?|cajus?|pistaci\w*|pinh(?:ao|oes)|frutos secos|amendoins)\b(?! moid)/, 'Frutos secos: só moídos ou em pasta, nunca inteiros.'], [/\b(pasta|manteiga|creme) de (?:amendoim|amendoa|avela)\b/, 'Pasta de frutos secos: bem misturada, nunca à colher.'],
  [/\b(passas|tamaras?|alperces? secos?|ameixas? secas?|arandos?|figos? secos?)\b/, 'Fruta seca: nunca inteira no primeiro ano.'], [/\bmilho\b|\bpipocas?\b/, 'Milho: os grãos inteiros engasgam. Tira-os do prato dele.'], [/\bsalsichas?\b/, 'Salsicha: não dar.'], [/\bazeitonas?\b/, 'Azeitonas: tira-as do prato dele.'],
  [/\b(grao|ervilhas?|feij(?:ao|oes)(?! ?verde))\b/, 'Grão, ervilhas e feijão: esmagados, nunca inteiros.'], [/\b(macas?|cenouras?)\b/, 'Maçã e cenoura: cozidas até ficarem moles, nunca cruas em pedaços.'], [/\b(alface|rucula|salada)\b/, 'Folhas cruas: não dar.'], [/\bqueijos?\b/, 'Queijo: nunca em cubos.']
];
const tapa = m => ' '.repeat(m.length);
const base = t => semAc(t).replace(/-/g, ' ');
// Procura re em cada texto e devolve as palavras como estão escritas; os textos simplificados têm o mesmo comprimento
const guarda = (re, l) => { const v = l.flatMap(([o, t]) => [...t.matchAll(re)].map(m => (o.length === t.length ? o.slice(m.index, m.index + m[0].length) : m[0]).trim().toLowerCase())), u = [...new Map(v.map(x => [semAc(x), x])).values()]; return u.filter(x => !u.some(y => y !== x && semAc(y).includes(semAc(x)))); };
const TRACOS = /\b(?:farinha|massa|esparguete|noodles|pao|bolachas?)s? (?:de|d') ?(?:arroz|milho|grao|lentilhas?|coco|amendoas?|mandioca|soja|pimentao|tomate|alho)\b|\b(?:massas?|pao|farinha) sem gluten\b/g;
const BEBIDAS = /\b(?:leite|bebida|oleo|vinagre|farinha|iogurte) (?:de|d') ?(?:arroz|aveia|amendoas?|soja|coco|grao|amendoim|lentilhas?)\b/g;
function verifica(r) {
  const nfc = x => String(x ?? '').normalize('NFC'), ings = r.ing.map(i => [nfc(i[0]), base(i[0])]), passos = r.passos.map(p => [nfc(p), base(p).replace(FALSO, tapa)]), tudo = [...ings.map(([o, t]) => [o, t.replace(FALSO, tapa)]), [nfc(r.n), base(r.n).replace(FALSO, tapa)], ...passos];
  // Nas linhas da preparação onde aparece: junta-se no fim, ou vai misturado?
  const linhas = re => passos.map(p => p[1]).filter(t => t.search(re) >= 0), noFim = l => l.length > 0 && l.every(t => NOFIM.test(t));
  const achados = PROIB.map(([k, nome, re]) => {
    let q = guarda(re, tudo); if (k === 'sal') { const x = q.filter(w => !/^temper/i.test(w)); q = x.length || !q.length ? x : ['temperos']; } if (!q.length) return null;
    const l = linhas(re), naMassa = l.some(t => MASSA.test(t) && !NOFIM.test(t)), salg = q.filter(x => !/^(?:flor de )?sal$|^temperos$/i.test(x)).map(base);
    // O sal junta-se no fim; o que já vem salgado (caldo, soja, bacalhau) só sai se entrar no fim
    return { k, nome, q: q.slice(0, 6), sai: k === 'sal' ? !(r.t === 'peq' && naMassa) && (!salg.length || noFim(passos.map(x => x[1]).filter(t => salg.some(x => t.includes(x))))) : noFim(l) };
  }).filter(Boolean);
  const outros = achados.filter(a => a.k !== 'sal').flatMap(a => a.q), sal = achados.find(a => a.k === 'sal'); if (sal) { const q = sal.q.filter(x => !outros.includes(x)); if (q.length) sal.q = q; else achados.splice(achados.indexOf(sal), 1); }
  const paraAl = (a, t) => a === 'soja' ? t : a === 'trigo' ? t.replace(TRACOS, ' ') : t.replace(VEGETAL, ' $1 ').replace(/\bnoz moscada\b/g, ' ');
  const als = Object.keys(ALERG).map(a => { const q = ings.filter(([, t]) => ALERG[a].test(paraAl(a, t))).map(x => x[0].toLowerCase()); return q.length ? { a, q: unicos(q).slice(0, 6), sai: noFim(linhas(ALERG[a])) } : null; }).filter(Boolean);
  const juntos = ings.map(x => x[1]).join(' ; '), semBeb = juntos.replace(BEBIDAS, ' ');
  let bf = Object.keys(COMO).filter(a => COMO[a].test(semBeb));
  if (bf.includes('ovo')) bf = bf.filter(a => a !== 'gema');
  const todos = bf;
  if (r.deBebe) { const d = base(r.deBebe).replace(FALSO, tapa), l = Object.keys(COMO).filter(a => COMO[a].test(d)), x = l.filter(a => bf.includes(a) || (a === 'gema' && bf.includes('ovo'))).map(a => a === 'gema' ? 'ovo' : a); if (x.length) bf = unicos(x); }
  if (/\blata|\benlatad|\bconserva|em azeite/.test(juntos)) bf = bf.filter(a => a !== 'sardinha');
  const extra = r.t === 'peq' && bf.includes('aveia') && als.some(x => x.a === 'leite') && formaDe(r) === 'papa' ? 'Coze a aveia do bebé à parte, com água ou o leite dele. Leite de vaca só depois dos 12 meses.' : '';
  return { achados, als, bf, todos, extra, cortes: CORTES.filter(([re]) => re.test(juntos)).map(x => x[1]) };
}
// O resultado de uma verificação, com as escolhas de quem confirma
function resultado(achados, bf, extra = '') {
  const n = achados.filter(a => !a.sai), s = achados.filter(a => a.sai);
  if (n.length) return { serve: false, porque: `Não dá para separar: ${lig(n.flatMap(a => a.q))}.` };
  if (!bf.length) return { serve: false, porque: 'Não tem nenhum alimento que o bebé possa tirar.' };
  return { serve: true, aviso: [extra, s.length ? `Tira a parte do bebé antes de juntar: ${lig(s.flatMap(a => a.q))}.` : ''].filter(Boolean).join(' '), soSal: !extra && s.every(a => a.k === 'sal') };
}

/* ---------- pedido para o ChatGPT ---------- */
const NOMET = { peq: 'pequeno-almoço', jantar: 'almoço ou jantar', sopa: 'sopa para o almoço ou o jantar' };
function pedido({ tenho, ref, tempo, adultos, criancas, meses, alergias, provou, proximo, naoAl, nunca, gostam, naoGostam, textura, comecou }) {
  const nA = a => ALIMENTOS.find(x => x.id === a)?.n.replace(/ \(.*\)/, '').toLowerCase() || a, pode = unicos([...provou, ...proximo]), grupo = g => TEM[g].filter(a => a === 'azeite' || pode.includes(a)).map(a => a === 'azeite' ? 'azeite' : nA(a)), semNada = 'ainda nada nesta lista';
  const l = [
    `És um cozinheiro com experiência em alimentação de bebés. Escreve em português de Portugal. Quero 5 receitas diferentes para: ${NOMET[ref]}${tempo ? `, cada uma pronta em ${tempo} minutos no máximo` : ''}.`, '',
    'INGREDIENTES QUE TENHO', ...tenho.map(n => '- ' + n), 'Tenho sempre: azeite, alho, cebola e especiarias.', 'Usa sobretudo estes ingredientes. Cada receita pode pedir no máximo 2 que não estejam aqui, e tens de os pôr em "A comprar".', '',
    'QUEM COME', `- ${adultos} ${adultos === 1 ? 'adulto' : 'adultos'}${criancas.length ? ` e ${criancas.length} ${criancas.length === 1 ? 'criança' : 'crianças'}${criancas.every(Boolean) ? ` (${lig(criancas.map(String))} anos)` : ''}` : ''}, mais 1 bebé de ${meses} ${meses === 1 ? 'mês' : 'meses'}${comecou ? '' : ', que vai começar agora a comer sólidos'}.`,
    alergias.length ? `- Alergias na família: ${lig(alergias)}. Não uses nada que os contenha.` : '- Ninguém tem alergias conhecidas.', '- As crianças comem o mesmo que os adultos: sabores simples e nada picante.',
    ...(gostam.length ? [`- Pratos de que gostamos muito: ${gostam.join('; ')}. Serve de inspiração, mas não os repitas.`] : []), ...(naoGostam.length ? [`- Pratos de que não gostamos: ${naoGostam.join('; ')}.`] : []), '',
    'O BEBÉ (o mais importante)', 'O bebé come do mesmo prato da família. Todas as receitas têm de ter uma parte para ele, com estas regras:',
    '- Sem sal, açúcar, mel nem alimentos processados (charcutaria, caldos em cubo, conservas com sal, molhos prontos). A parte dele sai antes de juntares qualquer um deles.',
    '- Se um destes ingredientes não se puder separar, como o mel numa massa, não o uses na receita.', '- Leite de vaca não é bebida para ele. Mel nunca, nem cozinhado.',
    provou.length ? `- Já provou: ${lig(provou.map(nA))}.` : '- Ainda não provou nenhum alimento.',
    ...(proximo.length ? [`- ${proximo.length > 1 ? 'Os próximos alimentos novos, os únicos novos que podem entrar na parte dele' : 'O próximo alimento novo, o único novo que pode entrar na parte dele'}: ${lig(proximo.map(nA))}.`] : []),
    '- A parte do bebé só pode ter alimentos destas duas listas, e azeite. O resto da família pode comer outras coisas no mesmo prato.', ...(naoAl.length ? [`- Alergénios que ainda não provou e não podem tocar na parte dele: ${naoAl.join('; ')}.`] : []), ...(nunca.length ? [`- Nunca dar ao bebé, por reação ou indicação médica: ${lig(nunca)}.`] : []),
    '- A parte dele tem de juntar sempre ferro, vitamina C, energia e gordura:', ...[['fe', 'Ferro'], ['vc', 'Vitamina C'], ['en', 'Energia'], ['go', 'Gordura']].map(([g, n]) => `  ${n}: ${lig(grupo(g)) || semNada}`),
    '- Se faltar algum destes grupos nos ingredientes que tenho, junta um alimento da lista dele e põe-no em "A comprar".', `- Textura: ${textura}. Tudo tem de se esmagar entre dois dedos.`,
    '- Sem risco de engasgamento: nada redondo e inteiro, duro ou cru em pedaços, sem ossos, espinhas nem peles. Ovos, carne e peixe sempre bem cozinhados.', '',
    'COMO RESPONDER', 'Responde só com as 5 receitas dentro de um único bloco de código, exatamente neste formato, para eu as colar na minha app:', '',
    '=== RECEITA ===', `Nome: ${ref === 'sopa' ? '(começa por Sopa, Creme, Canja ou Caldo)' : '(nome curto)'}`, `Tipo: ${ref === 'peq' ? 'pequeno-almoço' : ref === 'sopa' ? 'sopa' : '(carne, aves, peixe, ovos, leguminosas ou vegetariano)'}`, 'Tempo: (minutos no total) min', 'Doses: 4', 'Ingredientes:', '- (quantidade) (g, ml, un ou c. sopa) (nome)', '- (se levar sal, põe-no também aqui)', 'A comprar: (os que não tenho, ou "nada")', 'Preparação:', '1. (passo curto; diz em que passo sai a parte do bebé)', 'Parte do bebé: (só os alimentos dele, separados por vírgulas)', 'Quando tirar: (em que momento, antes do sal e dos temperos)', 'Como servir: (como cortar ou esmagar cada alimento, e o fio de azeite)', '=== FIM ==='
  ];
  return l.join('\n');
}
return { semAc, sing, mesmo, tem, cobre, sempre, separa, MEDIDAS, leIngrediente, linhaIng, leReceita, leVarias, verifica, resultado, pedido, formaDe, seccao };
})();

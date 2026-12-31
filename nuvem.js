/* Dados online com o código da família. Só entra em ação onde houver o servidor (api/familia): no claude.ai e no GitHub Pages fica parada.
   Este aparelho guarda sempre uma cópia do que veio do servidor (N) e do que ainda lhe falta enviar (E), para a app abrir logo e funcionar sem rede. */
const Nuvem = (() => {
  const SIT = 'api/familia', CH = 'cozinha-em-dia-nuvem', CHE = CH + '-enviar';
  const ler = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const escreve = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* sem armazenamento */ } };
  const obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  let N = { v: 0, d: {} };   // d[chave] = [versão, dados]
  let E = {};                // E[chave] = { d: dados novos, v: versão de onde partiram, b: dados de onde partiram }
  let cb = {}, ativa = false, aCorrer = false, puxar = false, falhas = 0, tRe, tEnv, tVe, visto = 0, lido = 0, sujoN = false, sujoE = new Set(), problema = '', mudou = false;

  /* ---------- juntar versões ---------- */
  const igual = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => igual(x, b[i])) : obj(a) && obj(b) && (() => { const k = Object.keys(a).filter(i => a[i] !== undefined), l = Object.keys(b).filter(i => b[i] !== undefined); return k.length === l.length && k.every(i => igual(a[i], b[i])); })());
  const comId = l => Array.isArray(l) && l.every(x => obj(x) && x.id != null);
  // Dois aparelhos mudaram o mesmo documento: fica o que cada um mudou; se mudaram a mesma coisa, ganha o que chega agora (m)
  function funde(b, m, t) {
    if (igual(m, t) || igual(m, b)) return t; if (igual(t, b)) return m;
    if (obj(m) && obj(t)) {
      const o = {}, bb = obj(b) ? b : {};
      for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) { const x = funde(bb[k], m[k], t[k]); if (x !== undefined) o[k] = x; }
      return o;
    }
    if (comId(m) && comId(t) && m.length + t.length) {
      const p = l => Object.fromEntries((comId(l) ? l : []).map(x => [x.id, x])), B = p(b), M = p(m), T = p(t);
      return [...new Set([...t, ...m].map(x => x.id))].map(i => funde(B[i], M[i], T[i])).filter(x => x !== undefined);
    }
    return m;
  }

  /* ---------- cópia neste aparelho ---------- */
  function guarda() {
    if (!sujoN && !sujoE.size) return;
    if (sujoN) escreve(CH, N);
    // Outra janela da app pode ter coisas por enviar: só se mexe no que é desta
    if (sujoE.size) { const x = ler(CHE) || {}; sujoE.forEach(k => { if (E[k]) x[k] = E[k]; else delete x[k]; }); escreve(CHE, Object.keys(x).length ? x : null); }
    sujoN = false; sujoE.clear();
  }
  let marcado = false;
  const guardaJa = () => { if (!marcado) { marcado = true; queueMicrotask(() => { marcado = false; guarda(); }); } };
  const mostra = k => { mudou = true; const i = k.indexOf('/'), d = k in E ? E[k].d : N.d[k]?.[1] ?? null; cb.muda(k.slice(0, i), k.slice(i + 1), d); };
  // Chegou do servidor a versão v da chave k
  function chega(k, v, d) {
    N.d[k] = [v, d]; sujoN = true;
    if (E[k]) { const x = funde(E[k].b ?? undefined, E[k].d ?? undefined, d ?? undefined) ?? null; if (igual(x, d)) delete E[k]; else E[k] = { d: x, v, b: d }; sujoE.add(k); }
    mostra(k);
  }

  /* ---------- pedidos ---------- */
  async function pede(metodo, corpo, desde) {
    const t = corpo && JSON.stringify(corpo), r = await fetch(SIT + (desde ? '?desde=' + desde : ''), { method: metodo, cache: 'no-store', credentials: 'same-origin', headers: t ? { 'Content-Type': 'application/json' } : {}, body: t, keepalive: !!t && t.length < 2e4, signal: AbortSignal.timeout?.(25000) });
    const j = /^application\/json/i.test(r.headers.get('content-type') || '') ? await r.json().catch(() => null) : null;
    return { s: r.status, j };
  }
  const erro = (c, r) => Object.assign(new Error(c), { c, r });
  function ve(r) { if (r.s === 200 && r.j) return r.j; throw erro(r.s === 401 ? 'codigo' : 'servidor', r); }
  async function puxa() {
    const r = ve(await pede('GET', null, N.v)), ant = N.d;
    if (r.tudo) { N.d = {}; sujoN = true; }
    r.docs.forEach(([k, v, d]) => { if (r.tudo || v > (N.d[k]?.[0] ?? -1)) { if (igual(ant[k]?.[1] ?? null, d) && !E[k]) N.d[k] = [v, d]; else chega(k, v, d); } });
    if (r.tudo) Object.keys(ant).forEach(k => { if (!N.d[k]) { if (E[k]) { E[k].v = 0; E[k].b = null; sujoE.add(k); } mostra(k); } });
    if (r.docs.length || N.v !== r.v) { N.v = r.v; sujoN = true; }
    lido = Date.now(); return r.docs.length;
  }
  async function empurra() {
    const lote = []; let t = 0;
    for (const [k, e] of Object.entries(E)) { const n = JSON.stringify(e.d).length; if (lote.length && (t + n > 1e6 || lote.length >= 300)) break; t += n; lote.push([k, e]); }
    const r = ve(await pede('POST', { docs: lote.map(([k, e]) => ({ k, d: e.d, b: e.v })) }));
    for (const [k, e] of lote) {
      const v = r.ok[k], f = r.conf.find(x => x[0] === k);
      if (v) { N.d[k] = [v, e.d]; sujoN = true; if (E[k] === e) delete E[k]; else { E[k].v = v; E[k].b = e.d; } sujoE.add(k); }
      else if (f) chega(k, f[1], f[2]);
      else { if (E[k] === e) delete E[k]; sujoE.add(k); mostra(k); cb.recusado?.(); }   // o servidor não aceitou
    }
  }
  const desenha = () => { if (mudou) { mudou = false; cb.desenha(); } };
  // Uma volta de cada vez: primeiro envia o que falta, depois vai buscar o que mudou
  async function roda(quer) {
    if (quer) puxar = true; if (!ativa || aCorrer) return; aCorrer = true; clearTimeout(tRe); clearTimeout(tEnv);
    try {
      for (let i = 0; puxar || Object.keys(E).length; i++) {
        if (i > 40) throw erro('servidor');
        if (Object.keys(E).length) await empurra(); else { puxar = false; await puxa(); }
        guarda(); desenha();
      }
      falhas = 0; poe('');
    } catch (e) {
      guarda(); desenha();
      if (e.c === 'codigo') { ativa = false; cb.codigo(); }
      else { puxar = true; poe(e.c === 'servidor' ? 'servidor' : 'rede'); tRe = setTimeout(roda, Math.min(60, 5 * 2 ** falhas++) * 1000); }
    } finally { aCorrer = false; }
  }
  function poe(p) { const porEnviar = Object.keys(E).length; if (p === problema && !p) return; problema = p; cb.estado(p, porEnviar); }

  /* ---------- ritmo ---------- */
  // Vê o que há de novo de 10 em 10 segundos enquanto alguém usa a app; ao fim de 5 minutos sem ninguém lhe tocar para, para a base de dados poder adormecer
  const mexeu = () => { visto = Date.now(); if (ativa && !document.hidden && Date.now() - lido > 8000) roda(true); };
  function ouve() {
    if (tVe) return;
    ['click', 'keyup', 'touchend'].forEach(e => document.addEventListener(e, mexeu, { passive: true, capture: true }));   // no fim do toque, para a página não se redesenhar a meio dele
    ['focus', 'online', 'pageshow'].forEach(e => addEventListener(e, mexeu));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { guarda(); if (Object.keys(E).length) roda(); } else mexeu(); });
    tVe = setInterval(() => { if (ativa && !document.hidden && Date.now() - visto < 3e5 && Date.now() - lido > 9000 && !falhas) roda(true); }, 10000);
  }
  function comeca() { ativa = true; falhas = 0; visto = Date.now(); ouve(); }

  return {
    // 'local': aqui não há servidor; 'nuvem': pronta; 'codigo': falta entrar; 'rede': não se conseguiu saber
    async liga(c) {
      cb = c; if (location.protocol === 'file:' || /\.github\.io$/.test(location.hostname)) return 'local';
      const n = ler(CH), e = ler(CHE);
      if (n?.d) {   // já entrou neste aparelho: abre logo com a cópia e atualiza a seguir
        N = n; E = e || {}; new Set([...Object.keys(N.d), ...Object.keys(E)]).forEach(mostra); comeca(); roda(true); return 'nuvem';
      }
      let r; try { r = await pede('GET'); } catch { return 'rede'; }
      if (r.j?.erro === 'por-configurar') { Nuvem.falta = r.j.falta; return 'local'; }
      if (r.s === 401 && r.j?.erro === 'codigo') return 'codigo';
      if (r.s === 404 || r.s === 405 || (r.s === 200 && !r.j?.docs)) return 'local';
      if (r.s !== 200) return 'rede';
      return this.abre();
    },
    // Com sessão aberta: traz tudo pela primeira vez, ou retoma o que ficou parado
    async abre() {
      try { await puxa(); } catch (e) { return e.c === 'codigo' ? 'codigo' : 'rede'; }
      sujoN = true; guarda(); comeca(); problema = 'x'; poe(''); roda(); return 'nuvem';
    },
    async entra(codigo) {
      let r; try { r = await pede('POST', { codigo }); } catch { return { erro: 'rede' }; }
      return r.s === 200 ? { ok: true } : { erro: r.j?.erro || 'servidor', segundos: r.j?.segundos };
    },
    async sai() {
      try { ve(await pede('DELETE')); } catch { return false; }
      ativa = false; clearTimeout(tRe); clearTimeout(tEnv); escreve(CH, null); escreve(CHE, null); return true;
    },
    grava(k, d) {
      if (E[k]) E[k] = { ...E[k], d }; else { const [v, b] = N.d[k] || [0, null]; if (igual(b, d)) return; E[k] = { d, v, b }; }
      if (igual(E[k].d, E[k].b)) { if (!aCorrer) delete E[k]; }
      sujoE.add(k); guardaJa(); clearTimeout(tEnv); if (!aCorrer && !falhas) tEnv = setTimeout(roda, 250); else if (falhas) poe(problema);
    },
    porEnviar: () => Object.keys(E).length,
    vazia: () => !Object.values(N.d).some(x => x[1]) && !Object.values(E).some(x => x.d),
    falta: '', funde
  };
})();

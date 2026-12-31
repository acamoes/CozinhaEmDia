// Desenhos da app: um boneco por alimento, o prato com as quatro partes (ferro, vitamina C, energia, gordura) e o bebé.
// Um alimento novo em ALIMENTOS (dados.js) precisa aqui do seu BONECO; sem ele aparece só o nome.
const Desenhos = (() => {
  const K = '#2a1240', G = `stroke="${K}" stroke-linejoin="round" stroke-linecap="round"`;
  const svg = (vb, corpo, cl = '', sw = 2) => `<svg class="des ${cl}" viewBox="${vb}" aria-hidden="true" focusable="false"><g fill="none" ${G} stroke-width="${sw}">${corpo}</g></svg>`;
  const P = (d, f = 'none', x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
  const E = (cx, cy, rx, ry, f, x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${x}/>`;
  const C = (cx, cy, r, f, x = '') => E(cx, cy, r, r, f, x);
  const L = (d, c, w = 2) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;   // traço de cor, sem contorno
  const ponto = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="none"/>`;
  const roda = (g, x, y, c) => `<g transform="rotate(${g} ${x} ${y})">${c}</g>`;

  /* ---- caras: novo (por provar, a sorrir), contente (gostou, a rir), assim (assim-assim), triste (só recusou ou teve reação) ---- */
  function cara(x, y, tipo = 'novo', s = 1, cor = K) {
    const o = 4.2 * s, r = 1.6 * s, w = `stroke="${cor}" stroke-width="${1.6 * s}"`, bo = `<g stroke="none" fill="#ff7d8a" opacity=".6"><ellipse cx="${x - 7.4 * s}" cy="${y + 2.8 * s}" rx="${1.9 * s}" ry="${1.2 * s}"/><ellipse cx="${x + 7.4 * s}" cy="${y + 2.8 * s}" rx="${1.9 * s}" ry="${1.2 * s}"/></g>`;
    const olhos = tipo === 'contente' ? `<path ${w} d="M${x - o - 1.9 * s} ${y + .8 * s}q${1.9 * s} ${-3 * s} ${3.8 * s} 0M${x + o - 1.9 * s} ${y + .8 * s}q${1.9 * s} ${-3 * s} ${3.8 * s} 0"/>` : ponto(x - o, y, r, cor) + ponto(x + o, y, r, cor);
    const boca = { novo: `<path ${w} d="M${x - 3.2 * s} ${y + 2.2 * s}q${3.2 * s} ${4.6 * s} ${6.4 * s} 0"/>`, contente: `<path stroke="${cor}" stroke-width="${1.3 * s}" fill="#d8404f" d="M${x - 3.4 * s} ${y + 2.4 * s}h${6.8 * s}q${-.6 * s} ${5 * s} ${-3.4 * s} ${5 * s}t${-3.4 * s} ${-5 * s}z"/>`, assim: `<path ${w} d="M${x - 2 * s} ${y + 3.8 * s}h${4 * s}"/>`, triste: `<path ${w} d="M${x - 2.2 * s} ${y + 4.8 * s}q${2.2 * s} ${-2.6 * s} ${4.4 * s} 0"/>` }[tipo];
    return bo + olhos + boca;
  }

  /* ---- bonecos, em 48 x 48: [desenho, x da cara, y da cara, tamanho da cara] ---- */
  const folha = (x, y, g = 0, f = '#6bbf59', s = 1) => `<g transform="translate(${x} ${y}) rotate(${g}) scale(${s})">${P('M0 0C2-6 8-8 13-6 12 0 6 3 0 0z', f)}</g>`;
  const taca = (f, cheio) => cheio + P('M5 24h38c0 11-7 18-19 18S5 35 5 24z', f);
  const perna = (f, o = '#fff6e6') => P('M31 31l6 6c-1 4 3 6 5 3 3-1 2-5-2-5l-6-7z', o) + P('M34 30C28 38 14 38 9 29 4 19 12 7 23 8c11 1 17 13 11 22z', f);
  const peixe = (f, b, x = '') => P('M36 24l8-9c1 6 1 12 0 18z', f) + P('M3 25C9 12 28 10 38 24 28 38 9 37 3 25z', f) + P('M6 28c8 7 20 6 28-1-8 9-21 12-28 1z', b, 'stroke="none"') + x;
  const BONECO = {
    lentilhas: [E(15, 18, 10, 7, '#f3a45a') + E(33, 18, 10, 7, '#e88a3c') + E(24, 31, 16, 11, '#f6b26b'), 24, 29],
    batata: [P('M9 27C6 15 16 7 26 8c12 1 17 12 14 21-3 10-12 13-20 11C14 39 10 34 9 27z', '#e2b46a') + ponto(17, 15, 1.3, '#a8762f') + ponto(33, 14, 1.3, '#a8762f') + ponto(32, 36, 1.3, '#a8762f') + ponto(18, 35, 1, '#a8762f'), 25, 23],
    brocolos: [P('M18 24h12l-1 15c0 4-9 4-10 0z', '#a9d977') + P('M10 26c-6-1-7-9-1-11 0-6 7-9 11-6 3-5 11-4 13 1 6-1 9 6 6 10 3 4-1 9-6 7-3 4-8 3-10 0-3 4-10 4-13-1z', '#5fb856') + L('M11 18q1.5-2 3.5-1M29 10q2-1 3.5 1', '#2f7d35', 1.8), 23.5, 18, .95],
    ervilhas: [P('M4 20c9 17 31 17 40 0 1 15-8 23-20 23S3 35 4 20z', '#5aa845') + C(12.5, 24, 6.5, '#a7dc6c') + C(35.5, 24, 6.5, '#a7dc6c') + C(24, 26, 9, '#b8e77e') + P('M4 20c9 17 31 17 40 0', 'none', 'opacity="0"'), 24, 25, .8],
    abobora: [P('M22 12c-1-5 2-7 5-7', 'none', 'stroke="#4c8a3a" stroke-width="4"') + E(12, 27, 8, 13, '#ef8a2b') + E(36, 27, 8, 13, '#ef8a2b') + E(24, 27, 12, 15, '#f9a03f') + L('M24 13v4', '#d2701a', 1.6), 24, 26],
    kiwi: [C(24, 25, 18, '#9a6b3f') + C(24, 25, 14.5, '#a5d64c', 'stroke="none"') + E(24, 25, 9.5, 7.5, '#f3f8d5', 'stroke="none"') + [0, 40, 80, 120, 160, 200, 240, 280, 320].map(g => roda(g, 24, 25, E(24, 13.5, .9, 1.7, K, 'stroke="none"'))).join(''), 24, 24, .8],
    frango: [perna('#e9a052') + L('M13 17q3-5 8-5', '#ffd49a', 2.4), 20, 22],
    cenoura: [folha(25, 12, -80, '#5fb04e', .8) + folha(23, 12, -130, '#6bbf59', .8) + folha(27, 13, -35, '#6bbf59', .8) + P('M12 18c1-8 23-8 24 0 1 10-7 25-12 26-5-1-13-16-12-26z', '#ff8f33') + L('M15 28h3.5M29 31h3M20 36h2.5', '#d96a14', 1.8), 24, 20],
    cebola: [P('M24 4c-1 6-2 8-6 11C9 19 5 24 6 30c2 9 11 12 18 12s16-3 18-12c1-6-3-11-12-15-4-3-5-5-6-11z', '#eec27a') + L('M16 18q-5 8-2 20M32 18q5 8 2 20', '#c8913f', 1.6) + P('M20 42l-1 3M24 42v3M28 42l1 3'), 24, 28],
    feijao: [P('M8 18C10 7 25 5 34 12c10 8 9 25-1 29-7 2-9-3-10-8-2-6-17-3-15-15z', '#cf6b50') + L('M14 13q4-4 10-3', '#f0a78f', 2.2), 27, 21],
    'batata-doce': [P('M4 33C7 20 20 8 36 9c5 0 9 4 7 9-4 13-18 23-31 23-6 0-9-3-8-8z', '#c3617a') + L('M12 27q1-2 3-2M31 14q2-1 3 0M22 36q2-1 4-1', '#8e3c55', 1.8), 25, 24],
    laranja: [C(24, 27, 17, '#ff9d2e') + folha(24, 10, -15) + ponto(12, 30, .9, '#d97712') + ponto(36, 32, .9, '#d97712') + ponto(30, 39, .9, '#d97712') + ponto(17, 38, .9, '#d97712') + L('M13 21q2-5 6-6', '#ffd08a', 2.2), 24, 25],
    borrego: [P('M27 17L39 5c3-3 7 1 4 4L31 21z', '#fff6e6') + P('M31 14c8 7 6 24-6 28C13 45 4 37 6 27 8 15 22 7 31 14z', '#b5604a') + P('M27 19c5 5 4 15-4 18-7 2-12-2-11-8 1-8 10-14 15-10z', '#d98a72', 'stroke="none"'), 20, 26],
    pera: [L('M25 11q0-5 3-7', '#7a4b22', 2.6) + folha(26, 9, 5, '#6bbf59', .8) + P('M24 10c7 0 7 7 9 12 3 5 7 9 6 14-1 6-8 8-15 8S10 42 9 36c-1-5 3-9 6-14 2-5 2-12 9-12z', '#c6d94f') + L('M16 26q-2 3-3 6', '#eaf3a0', 2.4), 24, 30],
    vaca: [P('M6 20C8 9 22 5 33 9c11 4 13 17 6 24-6 6-13 3-19 6-7 4-16-7-14-19z', '#fbe3d3') + P('M10 21c1-8 13-11 22-8 8 3 9 13 4 17-5 5-12 2-18 5-5 3-9-7-8-14z', '#c5483f', 'stroke="none"') + C(33, 17, 3, '#fbe3d3'), 22, 23],
    couve: [C(24, 25, 18, '#7cc257') + P('M24 43C12 41 8 28 14 17c4 3 8 9 10 26zM24 43c12-2 16-15 10-26-4 3-8 9-10 26z', '#a5da78') + L('M24 10v6M10 19l5 5M38 19l-5 5', '#4f9438', 1.6) + C(24, 28, 11, '#bfe894'), 24, 27, .85],
    'couve-flor': [P('M6 26c-3 10 6 17 18 17s21-7 18-17l-9 8H15z', '#7cc257') + P('M11 30c-7-1-8-10-1-12-1-7 7-10 12-6 4-6 12-3 13 2 7 0 9 9 4 12 0 6-7 8-11 5-4 4-13 4-17-1z', '#fdf4dc') + L('M15 18q2-2 4 0M28 15q2-2 4 0', '#d6c08a', 1.8), 24, 25, .9],
    curgete: [roda(35, 24, 24, P('M17 8h14l-2-5h-10z', '#a9d977') + P('M14 14c0-8 20-8 20 0l1 23c0 9-22 9-22 0z', '#4f9b45') + L('M18 12v28M30 12v28', '#86c46f', 1.8)), 23, 26],
    tomate: [P('M24 12c12-6 20 3 19 14-1 11-10 17-19 17S6 37 5 26C4 15 12 6 24 12z', '#ef4b3e') + P('M24 13c-4 3-8 3-11 0 4 0 6-2 8-4l1-5h4l1 5c2 2 4 4 8 4-3 3-7 3-11 0z', '#5aa845') + L('M10 23q1-4 3-6', '#ff9c8f', 2.2), 24, 26],
    banana: [P('M9 7c2-3 5-3 6 0 1 14 11 23 25 24 5 1 4 6 1 8C24 46 6 32 9 7z', '#ffd84a') + P('M9 7c2-3 5-3 6 0l-1 4-5 0z', '#8a5a2b') + L('M13 18c3 10 12 18 23 19', '#e0aa1c', 1.6), 19, 27, .8],
    gema: [P('M24 5c10 0 17 13 17 23 0 9-7 15-17 15S7 37 7 28C7 18 14 5 24 5z', '#fffdf5') + C(24, 28, 11.5, '#ffbe2e') + L('M16.5 24q2-3 5-4', '#ffe08a', 2), 24, 28, .85],
    pescada: [peixe('#cfc7dc', '#f3effa', P('M16 14c4-5 10-4 13 0', '#b3a8c6') + L('M24 21q3 3 0 7M29 21q3 3 0 6', '#9c90b2', 1.6)), 13, 23, .8],
    trigo: [P('M9 20C3 17 5 7 14 7h20c9 0 11 10 5 13v18c0 3-2 4-4 4H13c-2 0-4-1-4-4z', '#d99a4e') + P('M13 19c-5-2-4-8 2-8h18c6 0 7 6 2 8v16c0 2-1 3-3 3H16c-2 0-3-1-3-3z', '#fbe3b4', 'stroke="none"'), 24, 25],
    amendoim: [P('M24 4c8 0 12 6 10 12-1 3-1 5 1 9 5 9-2 19-11 19S8 34 13 25c2-4 2-6 1-9C12 10 16 4 24 4z', '#e0b06a') + L('M18 10v4M24 8v4M30 10v4M16 35v4M24 38v3M32 35v4M20 17v2M28 17v2', '#b17f38', 1.6), 24, 28],
    iogurte: [P('M9 13h30l-4 26c0 3-2 4-4 4H17c-2 0-4-1-4-4z', '#fff') + P('M12.5 32h23l-1 7c0 3-2 4-4 4H17c-2 0-3-1-3.5-4z', '#c9a8ec', 'stroke="none"') + P('M9 13h30l-4 26c0 3-2 4-4 4H17c-2 0-4-1-4-4z') + P('M7 13c0-9 11-3 13-8 3 0 5 3 9 2 7-1 12 1 12 6z', '#fffaf0'), 24, 22],
    'alho-frances': [P('M18 21C10 18 7 11 8 5c6 3 9 8 11 12zM30 21c8-3 11-10 10-16-6 3-9 8-11 12z', '#4f9b45') + P('M17 22C15 14 19 7 24 3c5 4 9 11 7 19z', '#6bbf59') + P('M17 20h14v18c0 6-14 6-14 0z', '#f4f8dd') + L('M21 34v6M27 34v6', '#cdd9a0', 1.6) + P('M20 43l-1 3M24 43v3M28 43l1 3'), 24, 27, .8],
    aveia: [taca('#ffd95a', E(24, 24, 19, 8, '#f2dcb4') + E(17, 22, 3, 1.8, '#d1a868', 'stroke-width="1.2"') + E(27, 20.5, 3, 1.8, '#d1a868', 'stroke-width="1.2"') + E(33, 23, 3, 1.8, '#d1a868', 'stroke-width="1.2"')), 24, 32],
    arroz: [taca('#8a56c4', P('M8 24c0-14 32-14 32 0z', '#fffdf7') + L('M15 19l2-1M22 15l2 1M29 17l2-1M21 21l2-1M33 21l1-1', '#cbbfa4', 1.8)), 24, 32, 1, '#fff'],
    peru: [P('M35 25l7-5c0-4 5-3 4 0 2 3-1 5-3 4l-6 6z', '#fff6e6') + P('M13 25l-7-5c0-4-5-3-4 0-2 3 1 5 3 4l6 6z', '#fff6e6') + P('M7 32c0-14 7-22 17-22s17 8 17 22c0 7-34 7-34 0z', '#c9803f') + L('M15 18q3-4 7-4', '#f0b67a', 2.4) + P('M4 38h40', 'none', 'stroke-width="3"'), 24, 25],
    'feijao-verde': [P('M7 8c9 1 15 9 16 19 1 7 1 11 0 16C13 40 7 26 7 8z', '#4f9b45') + P('M41 5C29 6 19 16 18 28c0 8 3 13 7 15C36 37 42 22 41 5z', '#7cc257'), 28, 25, .85],
    ovo: [P('M24 4c10 0 17 14 17 24 0 9-7 15-17 15S7 37 7 28C7 18 14 4 24 4z', '#f6d7b4') + L('M15 17q2-5 5-7', '#fff1de', 2.4), 24, 27],
    abacate: [P('M24 4c8 0 9 9 12 16 5 13-1 23-12 23S7 33 12 20C15 13 16 4 24 4z', '#4a7a35') + P('M24 9c5 0 6 6 9 13 4 10-1 17-9 17s-13-7-9-17c3-7 4-13 9-13z', '#dcea8a', 'stroke="none"') + C(24, 29, 8.5, '#c98a55'), 24, 28, .7],
    amendoa: [P('M24 4c11 8 16 19 13 29-2 7-7 11-13 11s-11-4-13-11C8 23 13 12 24 4z', '#c98a4b') + L('M24 9v7M18 14l-2 7M30 14l2 7M17 36l2 4M31 36l-2 4', '#935c27', 1.6), 24, 27],
    sesamo: [P('M12 13h24c4 3 5 6 5 10v14c0 4-2 6-6 6H13c-4 0-6-2-6-6V23c0-4 1-7 5-10z', '#e8cfa0') + P('M11 5h26v8H11z', '#8a56c4') + [[13, 37], [20, 39], [28, 39], [35, 37], [12, 20], [36, 20]].map(([x, y]) => ponto(x, y, 1.2, '#fffaf0')).join(''), 24, 27],
    grao: [C(14, 17, 9, '#e3bf78') + C(35, 18, 8.5, '#d9b066') + P('M24 17c-2-4 0-6 3-6 0 2 0 4 2 5 6 2 10 7 9 14-1 8-7 12-14 12S11 37 11 30c0-7 6-12 13-13z', '#f1d08d'), 24, 29],
    tofu: [P('M6 17l10-9h27l-8 9z', '#fff') + P('M35 17l8-9v22l-8 11z', '#e3d8c2') + P('M6 17h29v24H6z', '#fffaec'), 20.5, 27],
    maca: [L('M24 13q0-6 4-8', '#7a4b22', 2.6) + folha(26, 9, 5, '#6bbf59', .8) + P('M24 14c6-5 18-3 18 9 0 12-8 21-13 21-2 0-3-1-5-1s-3 1-5 1C14 44 6 35 6 23c0-12 12-14 18-9z', '#e8483f') + L('M12 22q0-4 4-5', '#ff9c8f', 2.4), 24, 26],
    coelho: [perna('#d9a27e') + L('M13 17q3-5 8-5', '#f7d3bb', 2.4) + L('M12 30q4 3 9 3', '#b57850', 1.8), 20, 22],
    camarao: [P('M37 10C22 3 6 12 6 26c0 11 10 18 21 16l1-7c-7 1-12-3-12-9 0-7 9-10 20-6 4-1 5-7 1-10z', '#ff9a86') + L('M12 17l6 4M7 27h9M13 38l5-6M24 8l1 9', '#d9604c', 1.7) + P('M27 42c4 4 9 3 11 0-3 0-4-2-5-4 3-1 4-3 3-6-4-1-7 0-8 3z', '#ff7d66') + L('M37 11q5-1 7-6M38 14q5 1 7-1', K, 1.7), 30, 13, .75],
    manga: [folha(34, 9, -20, '#6bbf59', .8) + P('M35 9C47 18 43 37 28 42 15 46 4 38 5 27 7 14 24 1 35 9z', '#ffb52e') + P('M35 9C47 18 43 37 28 42c10-10 12-22 7-33z', '#ef6b4a', 'stroke="none" opacity=".75"') + P('M35 9C47 18 43 37 28 42 15 46 4 38 5 27 7 14 24 1 35 9z'), 21, 26],
    morango: [P('M24 13c10-6 19 0 18 9-1 10-10 20-18 22C16 42 7 32 6 22 5 13 14 7 24 13z', '#f0404a') + P('M24 14c-5 4-9 3-13 0 5-1 8-3 10-7 0-2 6-2 6 0 2 4 5 6 10 7-4 3-8 4-13 0z', '#5aa845') + [[13, 21], [35, 21], [15, 31], [33, 31], [24, 38]].map(([x, y]) => ponto(x, y, 1.1, '#ffe08a')).join(''), 24, 25],
    pessego: [folha(25, 11, -20) + P('M24 13c10-6 20 2 19 14-1 10-9 17-19 17S6 37 5 27C4 15 14 7 24 13z', '#ffb27a') + P('M24 13c10-6 20 2 19 14-1 10-9 17-19 17 10-6 12-22 0-31z', '#ff8b6b', 'stroke="none" opacity=".7"') + P('M24 13c10-6 20 2 19 14-1 10-9 17-19 17S6 37 5 27C4 15 14 7 24 13z'), 22, 28],
    quinoa: [taca('#c98a4b', P('M7 24c2-12 32-12 34 0z', '#f0dcae') + [[14, 20], [20, 17], [26, 19], [32, 18], [36, 21], [23, 22], [17, 23], [30, 22]].map(([x, y]) => C(x, y, 1.9, '#fff3d0', 'stroke-width="1"')).join('')), 24, 32],
    figado: [P('M5 24C6 12 20 8 32 10c9 1 13 7 11 13-2 5-8 3-12 7-5 5-10 11-17 9-6-1-10-8-9-15z', '#b9605a') + L('M12 20q4-5 11-5', '#e09a92', 2.2) + L('M31 12q1 7-2 11', '#8a3a36', 1.6), 18, 25],
    salmao: [P('M5 32C5 18 13 7 26 7c10 0 17 7 17 16 0 6-4 7-8 6-3-1-6 1-8 5-3 6-9 8-14 8-5 0-8-4-8-10z', '#ff9a76') + L('M12 21q8 1 11 10M18 13q9 2 12 11M28 10q6 4 7 10', '#ffd9c7', 2), 17, 28, .8],
    sardinha: [P('M37 24l8-7v14z', '#8f86a3') + P('M2 25c8-11 26-12 37-1-11 11-29 11-37 1z', '#d9d3e4') + P('M2 25c8-11 26-12 37-1-12-4-26-4-37 1z', '#7a6f92') + [[20, 25], [25, 25], [30, 24.5]].map(([x, y]) => ponto(x, y, 1.1, K)).join(''), 11, 26, .6],
    espinafres: [P('M20 44C8 38 2 26 7 14c9 2 15 12 13 30z', '#3f8f42') + P('M28 44c12-6 18-18 13-30-9 2-15 12-13 30z', '#3f8f42') + P('M24 45C12 34 12 14 24 4c12 10 12 30 0 41z', '#5fb04e') + L('M24 34v10', '#2f7d35', 1.8), 24, 23],
    azeite: [P('M20 5h8v7c0 4 8 6 8 14v13c0 3-2 5-5 5H17c-3 0-5-2-5-5V26c0-8 8-10 8-14z', '#c9c23c') + P('M19 3h10v6H19z', '#8a56c4') + P('M13 30h22v9H13z', '#fdf8df'), 24, 22, .8]
  };
  const boneco = (id, tipo = 'novo', cl = '') => { const b = BONECO[id]; if (!b) return ''; return svg('0 0 48 48', b[0] + cara(b[1], b[2], tipo, b[3] || 1, b[4]), `bon cara-${tipo} ${cl}`); };

  /* ---- o prato das quatro partes, em forma de urso: g = { fe: [ids], vc: [ids], en: [ids], go: [ids] }, por ordem de escolha ---- */
  const CX = 180, CY = 188, RD = 146, VX = 10, VY = 8, FOLGA = 10;
  const PARTES = {
    fe: { n: 'Ferro', cor: '#ffd3c7', x: -1, y: -1, t: [-7, -10], l: [[-28, -102], [-80, -78], [-30, -52], [-102, -28]] },
    vc: { n: 'Vitamina C', cor: '#dcf0bd', x: 1, y: -1, t: [25, -10], l: [[48, -104], [96, -60], [46, -52]] },
    en: { n: 'Energia', cor: '#ffe9a3', x: -1, y: 1, t: [-7, 38], l: [[-101, 48], [-73, 98], [-23, 88]] },
    go: { n: 'Gordura', cor: '#e6d5fa', x: 1, y: 1, t: [25, 38], l: [[46, 92], [94, 72]] }
  };
  const forma = ({ x, y }) => { const x1 = VX + x * FOLGA, y1 = VY + y * FOLGA, r = RD - 8, a = [x1, y * Math.sqrt(r * r - x1 * x1)], b = [x * Math.sqrt(r * r - y1 * y1), y1], f = n => n.toFixed(1); return `M${f(CX + x1)} ${f(CY + y1)}L${f(CX + a[0])} ${f(CY + a[1])}A${r} ${r} 0 0 ${x * y < 0 ? 1 : 0} ${f(CX + b[0])} ${f(CY + b[1])}z`; };
  const noPrato = (id, x, y, tipo) => { const b = BONECO[id]; return !b ? '' : `<ellipse cx="${CX + x}" cy="${CY + y + 21}" rx="20" ry="4.5" fill="${K}" stroke="none" opacity=".13"/><g transform="translate(${CX + x - 28.5} ${CY + y - 32}) scale(1.19)">${b[0]}${cara(b[1], b[2], tipo, b[3] || 1, b[4])}</g>`; };
  const visto = (x, y) => `<circle cx="${CX + x + 19}" cy="${CY + y - 19}" r="8" fill="#5e2a91" stroke="#fff" stroke-width="2"/><path d="M${CX + x + 15.4} ${CY + y - 18.8}l2.7 2.8 4.7-5.4" stroke="#ffd95a" stroke-width="2.4"/>`;
  // tipo(a) = a cara de cada alimento; os já provados levam um visto
  const pratoGrupos = (g, tipo) => svg('0 0 360 354', [[64, 56], [296, 56]].map(([x, y]) => C(x, y, 38, '#c9a8ec', 'stroke-width="4"') + C(x, y, 19, '#a57bd6', 'stroke="none"')).join('') + C(CX, CY, 163, '#c9a8ec', 'stroke-width="4"') + C(CX, CY, 153, '#dcc6f5', 'stroke="none"')
    + Object.entries(PARTES).map(([k, p]) => { const d = forma(p); return `<path d="${d}" stroke-width="19"/><path d="${d}" stroke="${p.cor}" stroke-width="14.5" fill="${p.cor}"/><text x="${CX + p.t[0]}" y="${CY + p.t[1]}" ${p.x < 0 ? 'text-anchor="end"' : ''} fill="${K}" stroke="none">${p.n}</text>${(g[k] || []).slice(0, p.l.length).map((a, i) => noPrato(a, ...p.l[i], tipo(a)) + (tipo(a) === 'novo' ? '' : visto(...p.l[i]))).join('')}`; }).join(''), 'pr4');
  const lugares = k => PARTES[k].l.length;

  // O bebé à mesa, de babete e colher na mão
  const bebe = (cl = '') => svg('0 0 150 132', P('M27 128C25 96 43 82 75 82s50 14 48 46z', '#cfaef8') + P('M53 84c4 26 40 26 44 0-12-6-32-6-44 0z', '#ffd95a') + L('M66 94q9 6 18 0', '#d9a010', 2)
    + C(29, 52, 9, '#ffd2ae') + C(121, 52, 9, '#ffd2ae') + P('M29 51c0-27 19-43 46-43s46 16 46 43-19 41-46 41-46-14-46-41z', '#ffdfc2') + P('M75 8c-9 7-10 15-2 19 6 2 9-3 6-6', 'none', 'stroke="#7a4b22" stroke-width="3.6"') + P('M66 10c-6 3-9 7-9 12', 'none', 'stroke="#7a4b22" stroke-width="3.6"')
    + E(47, 63, 8, 5.5, '#ff9a94', 'stroke="none" opacity=".6"') + E(103, 63, 8, 5.5, '#ff9a94', 'stroke="none" opacity=".6"') + C(57, 50, 4.2, K, 'stroke="none"') + C(93, 50, 4.2, K, 'stroke="none"') + ponto(58.6, 48.4, 1.4, '#fff') + ponto(94.6, 48.4, 1.4, '#fff') + P('M66 62c1 13 17 13 18 0z', '#c23b4a') + P('M69 68c3-3 9-3 12 0-3 5-9 5-12 0z', '#ff8b98', 'stroke="none"')
    + P('M0 116h150', 'none', 'stroke-width="0"') + P('M131 106l6-40', 'none', 'stroke-width="7"') + L('M131 106l6-40', '#8a56c4', 3.4) + E(138, 58, 8, 11, '#8a56c4', 'transform="rotate(9 138 58)"') + P('M112 108c2-11 21-14 26-3 3 9-6 15-14 13-6-1-13-4-12-10z', '#ffdfc2') + P('M39 109c-3-11-21-12-25-1-3 9 6 14 14 12 6-1 12-5 11-11z', '#ffdfc2')
    + `<rect x="6" y="119" width="138" height="11" rx="5.5" fill="#fffdf9"/>`, 'beb ' + cl, 2.6);

  return { boneco, bebe, pratoGrupos, lugares };
})();

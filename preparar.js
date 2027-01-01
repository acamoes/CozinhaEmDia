// Adiantar trabalho num dia para as refeições dos 7 dias a seguir: o que se corta, o que se cozinha já, o que se congela e o que fica para o próprio dia.
// O app.js chama isto uma vez, com as funções dele de que aqui se precisa.
const criaPreparar = ({ semAc, min1, mai1, lig, esc, slug, de, mais, dif, hoje, seg, curta, DIAS, nomeA, curtoA, nPr, S, V, panela, comoD, guardaD, grava, fam, gravaFam, doses, toast, desenha, refeicoes, prato, plano1, nomeP, nomeD, cat, eSopa, NR, temSug, soSopas, guardaSug, guardaDias, ementa, semData, aParte, arred, qt, datas }) => {
  /* ---------- regras de conservação ----------
     Família: comida feita fica no frigorífico até 3 dias (CUF e USDA aceitam 3 a 4); depois disso, congela-se no próprio dia da preparação.
     Bebé: a parte dele vai logo para o congelador (AESAN: legumes cozinhados no frigorífico só se forem comidos no mesmo dia; NHS: 2 dias no máximo, e 24 horas depois de descongelar).
     Um prato que só se acaba no dia, e de que o bebé come, fica no frigorífico no máximo 2 dias (NHS).
     Carne e peixe crus: 1 a 2 dias no frigorífico (CUF, USDA). Arroz e massa cozem-se no dia (arroz: 24 horas no máximo).
     Sopa: nunca se congela nem se faz antes, a pedido da família. Só se deixam os legumes cortados: 3 dias no máximo no frigorífico (Virginia Tech aceita 2 a 4) e, para depois, crus no congelador.
     A DECO manda escaldar quase todos para durarem até 12 meses; aqui são poucos dias e é para sopa. A batata não se congela: só de véspera e dentro de água.
     A mesma sopa em jantares seguidos é uma panela só, feita no primeiro dia: chega até 2 dias depois, também para o bebé (NHS). */
  const FRIO = 3, FRIOB = 2, CRU = 2;
  const FONTES = [
    ['NHS, guardar e reaquecer a comida do bebé', 'https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/storing-and-reheating-food/'],
    ['AESAN, conservar legumes cozinhados', 'https://www.dsca.gob.es/es/consumo/informacion-persona-consumidora/recomendaciones-alimentarias/recomendaciones-consumo-presencia-nitratos-hortalizas'],
    ['CUF, prazos no frigorífico', 'https://www.cuf.pt/mais-saude/os-alimentos-ainda-estao-bons-identifique-os-sinais'],
    ['USDA e FoodSafety.gov, tabela de conservação', 'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts'],
    ['DECO PROteste, congelar em casa', 'https://www.deco.proteste.pt/alimentacao/seguranca-alimentar/dicas/congelacao-alimentos-como-conservar-alimentos-congelador'],
    ['Virginia Tech, legumes crus já cortados', 'https://accomack.ext.vt.edu/content/dam/pubs_ext_vt_edu/FST/FST-234/FST-234-PDF.pdf'],
    ['Idaho Potato Commission, batata descascada em água', 'https://idahopotato.com/dr-potato/print/how-long-can-peeled-idaho-potatoes-sit-in-water'],
    ['Governo britânico, arroz e reaquecer', 'https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker']
  ];

  /* ---------- o que se adianta em cada receita ----------
     p = o que se cozinha já: n nome, min minutos, faz como, c o que se corta para isso, cru = gasta a carne ou o peixe da receita,
         bb = dá para tirar já a parte do bebé, ng = não se congela, nc = o que fica de fora se for para congelar (com diac e mc), k = o mesmo em várias receitas, q = ingrediente que diz a quantidade
     c = o que se corta e se guarda cru; dia = o que falta no próprio dia, em m minutos */
  const OVOS = { k: 'ovos', n: 'Ovos cozidos', q: 'Ovos', min: 12, ng: 1, faz: 'Coze 10 minutos e guarda com casca.' };
  const PURE = { k: 'pure', n: 'Puré de batata', q: 'Batata', min: 30, bb: 1, c: { Batata: 'em cubos' }, faz: 'Coze as batatas em água sem sal, 20 minutos. Tira a parte do bebé e desfaz o resto com leite e manteiga.' };
  const PANQ = { p: [{ min: 20, faz: 'Faz as panquecas e deixa arrefecer. Guarda-as separadas por papel vegetal.' }], dia: 'Aquece as panquecas na torradeira e junta a fruta.', m: 5 };
  const LASANHA = { bb: 1, c: { Cebola: 'picada', Cenoura: 'ralada' }, n: 'Lasanha, pronta a ir ao forno', min: 50, faz: 'Faz o molho e o bechamel e monta em camadas, com o queijo por cima.' };
  const ADIANTA = {
    'pa-panq-banana': PANQ, 'pa-panq-abobora': PANQ, 'pa-panq-batata': PANQ,
    'pa-torr-abacate': { p: [OVOS], dia: 'Torra o pão, esmaga o abacate e junta os ovos.', m: 5 },
    'estufado-lentilhas': { p: [{ n: 'Estufado de lentilhas, ainda sem brócolos', min: 35, bb: 1, c: { Batata: 'em cubos' }, faz: 'Coze as lentilhas com alho e louro em água sem sal, 15 minutos. Junta a batata, mais 12 minutos.' }], c: { 'Brócolos': 'em raminhos' }, dia: 'Aquece o estufado com os brócolos por cima, 10 minutos, e tempera.', m: 15 },
    'empadao-lentilhas': { p: [{ n: 'Empadão de lentilhas, pronto a ir ao forno', min: 45, bb: 1, c: { Batata: 'em cubos', Cebola: 'picada', Cenoura: 'ralada' }, faz: 'Faz o puré com azeite. Refoga a cebola e a cenoura, junta as lentilhas e a água e coze 15 minutos. Monta em camadas.' }], dia: 'Leva ao forno a 200 °C, 25 minutos, até aquecer bem no meio.', m: 30 },
    'massa-feijao': { c: { Cenoura: 'em cubos' }, dia: 'Coze a cenoura, a massa e o feijão na mesma panela.', m: 25 },
    'massa-frango-brocolos': { c: { 'Brócolos': 'em raminhos' }, dia: 'Coze a massa com os brócolos e aloura o frango.', m: 25 },
    'pescada-forno-brocolos': { c: { 'Brócolos': 'em raminhos' }, dia: 'Leva a pescada ao forno e coze as batatas e os brócolos.', m: 35 },
    'pescada-cozida': { c: { Cenoura: 'em rodelas', 'Brócolos': 'em raminhos' }, dia: 'Descasca as batatas e coze tudo na mesma panela.', m: 30 },
    'bolonhesa-lentilhas': { p: [{ n: 'Molho de lentilhas e tomate', min: 30, bb: 1, c: { Cebola: 'picada', Cenoura: 'ralada' }, faz: 'Refoga a cebola e a cenoura. Junta as lentilhas, o tomate e a água e coze 20 minutos em lume brando.' }], dia: 'Coze o esparguete e aquece o molho.', m: 15 },
    'arroz-frango': { p: [{ n: 'Frango cozido e desfiado, com o caldo', min: 25, cru: 1, bb: 1, c: { Cenoura: 'em cubos' }, faz: 'Coze o frango com a cenoura em água sem sal, 20 minutos. Desfia-o e guarda também o caldo.' }], c: { Cebola: 'picada', 'Brócolos': 'em raminhos' }, dia: 'Refoga a cebola, coze o arroz no caldo e junta os brócolos e o frango.', m: 25 },
    'frango-assado': { c: { 'Batata-doce': 'em palitos', Cenoura: 'em palitos' }, dia: 'Tempera o frango e leva tudo ao forno, com o tabuleiro do bebé à parte.', m: 70 },
    'salmao-forno': { c: { 'Feijão-verde': 'sem fio' }, dia: 'Coze o arroz e o feijão-verde e leva o salmão ao forno.', m: 25 },
    'bacalhau-grao': { p: [OVOS], c: { Cebola: 'picada' }, dia: 'Coze as batatas e o bacalhau. Junta o grão, os ovos e a cebola.', m: 30 },
    'massada-peixe': { p: [{ n: 'Base de tomate e pimento', min: 20, c: { Cebola: 'picada', Pimento: 'em tiras' }, faz: 'Refoga a cebola e o pimento em azeite. Junta o tomate e deixa apurar 10 minutos.' }], dia: 'Junta a água à base, coze a massa e, no fim, o peixe.', m: 25 },
    'peru-abobora': { p: [{ n: 'Peru estufado com abóbora', min: 35, cru: 1, bb: 1, c: { Cebola: 'picada', 'Abóbora': 'em cubos' }, faz: 'Aloura o peru com a cebola e alho. Junta a abóbora e um copo de água e estufa 20 minutos, com tampa.' }], dia: 'Coze o arroz e aquece o estufado.', m: 20 },
    almondegas: { p: [{ n: 'Almôndegas no molho de tomate', min: 45, cru: 1, bb: 1, faz: 'Molda e leva ao forno a 200 °C, 15 minutos. Termina 10 minutos no molho de tomate.' }], dia: 'Coze o esparguete, aquece as almôndegas no molho e faz a salada.', m: 15 },
    jardineira: { p: [{ n: 'Jardineira', min: 75, cru: 1, bb: 1, c: { Cebola: 'picada', Batata: 'em cubos', Cenoura: 'em rodelas', 'Feijão-verde': 'em pedaços' }, nc: ['Batata'], faz: 'Aloura a carne com a cebola, cobre com água e estufa 45 minutos. Junta os legumes, mais 20 minutos, e as ervilhas nos últimos 5.', gn: 'Vai para o congelador sem a batata, que se coze no dia.' }], dia: 'Aquece bem e tempera.', m: 10, diac: 'Coze as batatas e aquece a jardineira.', mc: 25 },
    'feijoada-legumes': { p: [{ n: 'Feijoada de legumes', min: 40, bb: 1, c: { Cebola: 'picada', Cenoura: 'em cubos', 'Abóbora': 'em cubos', 'Couve lombarda': 'em tiras finas' }, faz: 'Refoga a cebola com louro. Junta a cenoura, a abóbora, a couve e um copo de água e coze 15 minutos. Junta o feijão, mais 10.' }], dia: 'Coze o arroz e aquece a feijoada.', m: 20 },
    omelete: { c: { Curgete: 'em cubos', Cebola: 'picada' }, dia: 'Salteia os legumes, junta os ovos e faz a salada.', m: 15 },
    'sopa-ovo': { c: { Batata: 'em cubos', Cenoura: 'em cubos', Curgete: 'em cubos', 'Alho-francês': 'às rodelas' }, dia: 'Coze os legumes em água sem sal, 20 minutos, e tritura. Escalfa os ovos na sopa e torra o pão.', m: 30 },
    'grao-espinafres': { p: [OVOS], c: { Cebola: 'picada' }, dia: 'Salteia a cebola, o grão e os espinafres. Junta os ovos.', m: 15 },
    'hamburguer-feijao': { p: [{ n: 'Hambúrgueres de feijão', min: 40, bb: 1, c: { Cenoura: 'ralada' }, faz: 'Esmaga o feijão com a cenoura, o ovo, o pão ralado e cominhos. Molda e leva ao forno a 200 °C, 20 minutos, virando a meio.' }], c: { 'Batata-doce': 'em palitos' }, dia: 'Assa a batata-doce, aquece os hambúrgueres no mesmo forno e faz a salada.', m: 30 },
    'frango-pure': { p: [PURE], c: { 'Brócolos': 'em raminhos' }, dia: 'Grelha os bifes, coze os brócolos e aquece o puré com um pouco de leite.', m: 20 },
    'filetes-arroz': { p: [{ n: 'Base de tomate para o arroz', min: 15, c: { Cebola: 'picada', Tomate: 'em cubos' }, faz: 'Refoga a cebola e o tomate em azeite, 10 minutos.' }], dia: 'Leva os filetes ao forno e coze o arroz na base de tomate.', m: 25 },
    dourada: { c: { Cebola: 'às rodelas' }, dia: 'Assa as batatas com a cebola e junta as douradas.', m: 50 },
    empadao: { p: [{ n: 'Empadão, pronto a ir ao forno', min: 50, cru: 1, bb: 1, c: { Batata: 'em cubos', Cebola: 'picada', Cenoura: 'ralada' }, faz: 'Coze as batatas sem sal. Refoga a carne com a cebola e a cenoura. Faz o puré e monta em camadas.' }], dia: 'Leva ao forno 30 minutos e faz a salada.', m: 35 },
    tortilha: { p: [{ n: 'Batata cozida e curgete salteada', min: 20, ng: 1, bb: 1, c: { Batata: 'em cubos', Curgete: 'em cubos', Cebola: 'picada' }, faz: 'Coze a batata em cubos, 8 minutos. Salteia a curgete e a cebola.' }], dia: 'Envolve nos ovos batidos, faz a tortilha e a salada de tomate.', m: 20 },
    'caril-grao': { p: [{ n: 'Caril de grão e batata-doce', min: 35, bb: 1, c: { Cebola: 'picada', 'Batata-doce': 'em cubos' }, faz: 'Coze a batata-doce e o grão 10 minutos em água sem sal. Tira a parte do bebé. Refoga a cebola com o caril, junta o leite de coco e o resto e apura 10 minutos.' }], dia: 'Coze o arroz e aquece o caril.', m: 20 },
    'porco-maca': { p: [{ n: 'Puré de batata e cenoura', min: 30, bb: 1, c: { Batata: 'em cubos', Cenoura: 'em cubos' }, faz: 'Coze em água sem sal, 20 minutos. Tira a parte do bebé e desfaz o resto em puré.' }], dia: 'Leva o lombinho ao forno com a maçã e aquece o puré.', m: 35 },
    'bras-legumes': { c: { 'Alho-francês': 'às rodelas', Cenoura: 'em tiras finas', Curgete: 'em tiras finas' }, dia: 'Salteia os legumes, junta a batata palha e envolve os ovos.', m: 20 },
    'arroz-curgete': { p: [OVOS], c: { Cebola: 'picada', Curgete: 'em cubos' }, dia: 'Refoga a cebola e a curgete, coze o arroz e junta os ovos.', m: 25 },
    strogonoff: { p: [{ n: 'Strogonoff, ainda sem natas nem mostarda', min: 25, cru: 1, bb: 1, c: { Cebola: 'picada', Cogumelos: 'laminados' }, faz: 'Aloura a carne em tiras com a cebola e alho. Junta os cogumelos e o tomate e deixa apurar 10 minutos.' }], dia: 'Coze o arroz, aquece a carne e junta a mostarda e as natas.', m: 20 },
    'bochechas-porco': { p: [{ n: 'Bochechas estufadas', min: 140, cru: 1, bb: 1, c: { Cebola: 'picada', Cenoura: 'em rodelas' }, faz: 'Aloura as bochechas com a cebola, alho e louro. Junta a cenoura e o tomate, cobre com água e estufa 2 horas em lume brando. Na panela de pressão, 45 minutos.' }, PURE], dia: 'Aquece as bochechas e o puré.', m: 15 },
    lasanha: { p: [{ ...LASANHA, cru: 1 }], dia: 'Leva ao forno a 190 °C, 35 a 40 minutos, e faz a salada.', m: 45 },
    'lasanha-lentilhas': { p: [LASANHA], dia: 'Leva ao forno a 190 °C, 35 a 40 minutos, e faz a salada.', m: 45 },
    'bolonhesa-soja': { p: [{ n: 'Bolonhesa de soja', min: 35, bb: 1, c: { Cebola: 'picada', Cenoura: 'ralada' }, faz: 'Refoga a cebola e a cenoura, junta o tomate e deixa apurar 15 minutos. Tira o molho do bebé e junta a soja demolhada, mais 10 minutos.' }], dia: 'Coze o esparguete e aquece o molho.', m: 15 },
    bolonhesa: { p: [{ n: 'Molho à bolonhesa', min: 40, cru: 1, bb: 1, c: { Cebola: 'picada', Cenoura: 'ralada' }, faz: 'Refoga a cebola e a cenoura com alho e louro. Junta a carne e desfá-la com a colher. Quando perder a cor, junta o tomate e coze 20 minutos em lume brando.' }], dia: 'Coze o esparguete e aquece o molho.', m: 15 },
    carbonara: { c: { 'Brócolos': 'em raminhos' }, dia: 'Coze o esparguete com os brócolos, aloura o bacon e faz o molho de ovo e queijo.', m: 20 },
    'esparguete-camarao': { c: { Curgete: 'em tiras finas' }, dia: 'Coze o esparguete, salteia a curgete com o alho e junta o camarão.', m: 20 },
    'noodles-frango': { c: { Cebola: 'às meias-luas', Cenoura: 'em tiras finas', Pimento: 'em tiras', 'Brócolos': 'em raminhos' }, dia: 'Salteia o frango com os legumes, coze os noodles e junta o molho de soja.', m: 20 },
    'wrap-atum': { c: { Cenoura: 'ralada' }, dia: 'Mistura o atum com o iogurte, corta os outros legumes e aquece as tortilhas.', m: 15 },
    'massa-camarao': { p: [{ n: 'Molho de tomate e alho', min: 15, faz: 'Aloura o alho em azeite, junta o tomate e deixa apurar 10 minutos.' }], c: { 'Brócolos': 'em raminhos' }, dia: 'Coze a massa com os brócolos. Aquece o molho e coze nele o camarão.', m: 20 },
    'arroz-tofu': { c: { Cebola: 'picada', Cenoura: 'ralada', Curgete: 'em cubos pequenos' }, dia: 'Doura o tofu com a cebola, junta o arroz e a cenoura e, no fim, a curgete.', m: 30 },
    'pa-queques-banana': { p: [{ n: 'Queques de banana e aveia', min: 35, faz: 'Tritura tudo, enche as formas e leva à airfryer a 160 °C, 15 minutos, seis de cada vez.' }], dia: 'Aquece os queques 2 minutos na airfryer e corta a fruta.', m: 5 },
    'coxas-frango-af': { c: { 'Brócolos': 'em raminhos' }, dia: 'Leva o frango à airfryer e coze as batatas e os brócolos. No fim, doura as batatas a murro.', m: 40 },
    'frango-panado-af': { c: { 'Batata-doce': 'em palitos' }, dia: 'Assa a batata-doce, pana o frango e leva-o à airfryer. Faz a salada.', m: 40 },
    'espetadas-peru-af': { c: { Curgete: 'em rodelas grossas', Pimento: 'em quadrados', Cebola: 'em gomos' }, dia: 'Monta as espetadas, leva-as à airfryer e coze o arroz.', m: 30 },
    'douradinhos-af': { c: { Cebola: 'picada', Cenoura: 'ralada' }, dia: 'Faz o arroz com a cebola e a cenoura. Pana o peixe e leva-o à airfryer.', m: 30 },
    'carapaus-af': { c: { 'Feijão-verde': 'sem fio' }, dia: 'Coze as batatas e o feijão-verde e leva os carapaus à airfryer.', m: 35 },
    'hamburguer-vaca-af': { c: { Cenoura: 'ralada' }, dia: 'Coze os palitos de batata e doura-os na airfryer. Molda os hambúrgueres, assa-os a seguir e faz a salada.', m: 40 },
    'falafel-af': { p: [{ n: 'Falafel de grão e batata-doce', min: 45, bb: 1, c: { 'Batata-doce': 'em cubos', Cebola: 'picada' }, faz: 'Coze a batata-doce, 10 minutos. Tritura com o grão, a aveia, a cebola, alho, salsa e cominhos. Molda e leva à airfryer a 200 °C, 12 a 15 minutos, virando a meio.' }], dia: 'Coze o arroz, aquece os falafel na airfryer e faz o molho de iogurte e a salada.', m: 20 },
    'batata-doce-feijao-af': { p: [{ n: 'Feijão com tomate', min: 20, bb: 1, c: { Cebola: 'picada' }, faz: 'Refoga a cebola e alho, junta o tomate e cominhos e deixa apurar 10 minutos. Junta o feijão, mais 5.' }], dia: 'Assa as batatas-doces na airfryer, aquece o feijão e corta o abacate.', m: 40 },
    'queques-ovo-af': { p: [{ n: 'Queques de ovo e brócolos', min: 35, bb: 1, c: { 'Brócolos': 'em raminhos pequenos', Cenoura: 'ralada' }, faz: 'Coze os brócolos 8 minutos e pica-os. Mistura com a cenoura e os ovos batidos, enche as formas e leva à airfryer a 160 °C, 12 a 15 minutos.' }], dia: 'Coze as batatas, aquece os queques na airfryer e faz a salada.', m: 25 },
    'pa-panq-maca': PANQ,
    'almondegas-peru': { p: [{ n: 'Almôndegas de peru e legumes', min: 40, cru: 1, bb: 1, c: { Cenoura: 'ralada', Curgete: 'ralada', Cebola: 'ralada' }, faz: 'Espreme os legumes ralados e mistura-os com o peru picado e alho. Molda primeiro as do bebé e leva ao forno a 180 °C, 20 minutos.' }], dia: 'Coze as batatas e aquece as almôndegas.', m: 25 },
    'hamburguer-frango-curgete': { p: [{ n: 'Hambúrgueres de frango e curgete', min: 30, cru: 1, bb: 1, c: { Curgete: 'ralada' }, faz: 'Espreme a curgete e mistura-a com o frango picado e alho. Molda primeiro o do bebé e cozinha-os 7 minutos de cada lado.' }], c: { 'Batata-doce': 'em palitos' }, dia: 'Assa a batata-doce, aquece os hambúrgueres no mesmo forno e faz a salada.', m: 35 },
    'caril-lentilhas': { p: [{ n: 'Caril de lentilhas (sem os brócolos e a couve-flor)', min: 35, bb: 1, c: { Cebola: 'picada', Cenoura: 'em cubos pequenos' }, faz: 'Refoga a cebola, junta a cenoura, as lentilhas e a água e coze 15 minutos. Tira a parte do bebé. Junta o tomate, o caril e o leite de coco e apura 10 minutos.' }], c: { 'Brócolos': 'em raminhos', 'Couve-flor': 'em raminhos' }, dia: 'Coze o arroz, os brócolos e a couve-flor e aquece o caril.', m: 20 },
    'moussaka-grao': { p: [{ n: 'Moussaka de grão, pronta a ir ao forno', min: 60, bb: 1, c: { 'Batata-doce': 'às rodelas', Curgete: 'às rodelas', Beringela: 'às rodelas', Cebola: 'picada' }, faz: 'Assa os legumes. Faz o molho de tomate com o grão e tira a parte do bebé. Faz o bechamel e monta em camadas, com o queijo por cima.' }], dia: 'Leva ao forno a 180 °C, 35 a 40 minutos, até aquecer bem no meio.', m: 45 },
    'empadao-borrego': { p: [{ n: 'Empadão de borrego, pronto a ir ao forno', min: 90, cru: 1, bb: 1, c: { Batata: 'em cubos', 'Abóbora': 'em cubos', 'Couve-flor': 'em raminhos', Cebola: 'picada' }, faz: 'Estufa o borrego com a cebola, alho e louro, 1 hora, e desfia-o. Faz o puré de legumes com azeite. Tira a parte do bebé e monta em camadas.' }], dia: 'Leva ao forno a 200 °C, 30 minutos, até aquecer bem no meio.', m: 35 },
    'lentilhas-ovo': { p: [{ n: 'Lentilhas estufadas (sem os ovos)', min: 35, bb: 1, c: { Cebola: 'picada', Cenoura: 'em cubos', Curgete: 'em cubos' }, faz: 'Refoga a cebola com alho e louro. Junta a cenoura, as lentilhas e a água e coze 20 minutos. Junta a curgete, mais 10.' }], dia: 'Coze o arroz, aquece as lentilhas e coze nelas os ovos, 8 minutos.', m: 20 },
    'feijoada-peru': { p: [{ n: 'Feijoada de peru', min: 40, cru: 1, bb: 1, c: { Cebola: 'picada', Cenoura: 'às rodelas', 'Couve lombarda': 'em tiras finas' }, faz: 'Aloura o peru com a cebola, alho e louro. Junta a cenoura e a água e estufa 15 minutos. Junta a couve, mais 10, e o feijão, mais 5.' }], dia: 'Coze o arroz e aquece a feijoada.', m: 20 },
    'pescada-curgete': { c: { Curgete: 'em cubos', Cebola: 'picada' }, dia: 'Coze as batatas e leva a curgete e depois a pescada ao forno.', m: 35 },
    'coelho-tacho': { p: [{ n: 'Coelho no tacho', min: 70, cru: 1, bb: 1, c: { Cebola: 'picada', Batata: 'em pedaços' }, nc: ['Batata'], faz: 'Aloura o coelho com a cebola, alho e louro. Junta o tomate e a água e estufa 35 minutos. Junta as batatas, mais 25.', gn: 'Vai para o congelador sem a batata, que se coze no dia.' }], c: { 'Feijão-verde': 'sem fio' }, dia: 'Coze o feijão-verde e aquece o coelho.', m: 15, diac: 'Coze as batatas e o feijão-verde e aquece o coelho.', mc: 25 },
    'massa-legumes-ovo': { p: [OVOS], c: { Cebola: 'picada', Cenoura: 'em cubos pequenos', Curgete: 'em cubos' }, dia: 'Refoga a cebola, coze os legumes e a massa na mesma panela e junta os ovos.', m: 25 },
    'pa-papa-forno': { p: [{ n: 'Papas de aveia no forno', min: 35, faz: 'Esmaga as bananas, mistura com a aveia, o leite e a canela e leva ao forno a 180 °C, 25 minutos.' }], dia: 'Aquece as papas e corta o kiwi.', m: 5 },
    'pa-waffles-banana': { p: [{ min: 45, faz: 'Faz os waffles e deixa-os arrefecer numa grelha. Guarda-os separados por papel vegetal.' }], dia: 'Aquece os waffles na torradeira e corta o kiwi.', m: 5 },
    'arroz-feijao-brocolos': { c: { Cebola: 'picada', 'Brócolos': 'em raminhos pequenos' }, dia: 'Refoga a cebola, coze o arroz com o tomate e junta o feijão e os brócolos.', m: 30 },
    'carne-lentilhas': { p: [{ n: 'Carne picada com lentilhas', min: 40, cru: 1, bb: 1, c: { Cebola: 'picada', Cenoura: 'ralada' }, faz: 'Refoga a cebola e a cenoura com alho. Junta a carne e desfá-la com a colher. Junta as lentilhas, o tomate e a água e coze 20 minutos.' }], dia: 'Coze o arroz e aquece a carne com lentilhas.', m: 20 },
    'frango-limao': { c: { Cenoura: 'em pedaços', 'Brócolos': 'em raminhos', 'Couve-flor': 'em raminhos' }, dia: 'Leva o frango ao forno com as batatas e a cenoura e junta os outros legumes no fim.', m: 65 },
    'croquetes-frango-grao': { p: [{ n: 'Croquetes de frango, grão e quinoa', min: 45, cru: 1, bb: 1, faz: 'Coze a quinoa. Tritura o frango com o grão, a cebola e a salsa e junta-a. Molda primeiro os do bebé, sem pão ralado, e leva ao forno a 200 °C, 20 minutos.' }], c: { 'Brócolos': 'em raminhos' }, dia: 'Coze os brócolos e aquece os croquetes no forno.', m: 15 },
    'bolinhos-pescada': { c: { 'Feijão-verde': 'sem fio' }, dia: 'Coze as batatas com a maçã e a pescada à parte. Molda os bolinhos e leva-os ao forno.', m: 40 },
    'pataniscas-curgete': { c: { Cebola: 'picada', Tomate: 'em cubos' }, dia: 'Faz o arroz de tomate, rala a curgete e frita as pataniscas.', m: 35 }
  };
  // Como se corta cada legume numa sopa ou num estufado
  const CORTE = { Cebola: 'picada', Cenoura: 'em cubos', 'Abóbora': 'em cubos', Batata: 'em cubos', 'Batata-doce': 'em cubos', Curgete: 'em cubos', 'Brócolos': 'em raminhos', 'Couve-flor': 'em raminhos', 'Couve lombarda': 'em tiras finas', 'Alho-francês': 'às rodelas', 'Feijão-verde': 'em pedaços', Pimento: 'em tiras', Nabo: 'em cubos', Cogumelos: 'laminados' };
  // Crus e cortados, estes vão ao congelador sem escaldar e servem para cozinhar; os outros só se guardam no frigorífico
  const CONGELA = ['Cebola', 'Cenoura', 'Abóbora', 'Alho-francês', 'Pimento', 'Feijão-verde', 'Couve lombarda'];
  // Do que se junta ao prato do bebé, isto não se adianta: coze-se no dia, ou já vem congelado
  const NODIA = ['arroz', 'trigo', 'batata', 'ovo', 'gema', 'ervilhas', 'pescada', 'camarao', 'salmao', 'sardinha', 'tofu', 'tomate', 'cebola'];
  const COZEDURA = [['arroz', /^arroz/, 'o arroz'], ['massa', /^(massa|esparguete|macarrao|tagliatelle|cuscuz)/, 'a massa']];
  const INTEIRO = /estufad|guisad|feijoada|bolonhesa|caril|chili|jardineira|ragu|ensopad|goulash|strogonof|empadao|almondega/;

  const cortes = r => Object.fromEntries(r.ing.filter(i => CORTE[i[0]]).map(i => [i[0], CORTE[i[0]]]));
  // As sopas da app e as receitas da família não têm entrada própria: vê-se pelo tipo de prato e pelos ingredientes
  function plano(r) {
    if (ADIANTA[r.id]) return ADIANTA[r.id];
    if (r.t === 'peq') return null;
    const c = cortes(r), dia = COZEDURA.filter(([, re]) => r.ing.some(i => re.test(semAc(i[0])))).map(x => x[2]), fica = dia.length ? ` Deixa ${lig(dia)} para o dia.` : '', bb = !r.minha || r.bb === 'sim' ? 1 : 0;
    if (eSopa(r)) return Object.keys(c).length ? { c, dia: 'Faz a sopa com os legumes já cortados.', m: Math.max(15, (r.min || 35) - 5) } : null;
    if (r.t !== 'peixe' && INTEIRO.test(semAc(r.n))) return { p: [{ n: r.n, min: r.min || 45, bb, cru: 1, c, faz: 'Segue a receita, sem sal.' + fica }], dia: dia.length ? `Coze ${lig(dia)} e aquece o resto.` : 'Aquece bem e tempera.', m: dia.length ? 20 : 12 };
    const guarda = Object.fromEntries(Object.entries(c).filter(([n]) => n !== 'Batata' && n !== 'Cogumelos'));
    return Object.keys(guarda).length ? { c: guarda, dia: 'Segue a receita, com os legumes já cortados.', m: Math.max(5, (r.min || 30) - 5) } : null;
  }

  /* ---------- a sessão ---------- */
  const DIAP = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], TEMPOS = [[60, '1 h'], [120, '2 h'], [180, '3 h'], [0, 'Tudo']];
  // familia.prep = { dia: dia da semana (0 = domingo), min: tempo que há }
  const gosto = () => { const p = fam().prep || {}; return { dia: p.dia >= 0 && p.dia < 7 ? +p.dia : 0, min: TEMPOS.some(t => t[0] === p.min) ? p.min : 120 }; };
  const feitas = D => Object.values(S.prep).filter(x => x.s === D && x.f).length;
  const feita = (D, k) => !!S.prep[D + '_' + k]?.f;
  // O último dia de preparar, hoje incluído, e o que mostrar ao abrir: a semana em que se está, se se adiantou alguma coisa, ou a próxima preparação
  const ultimo = d => mais(d, -((de(d).getDay() - gosto().dia + 7) % 7));
  const sessaoDe = d => ultimo(mais(d, -1));   // a preparação que serve para o dia d
  const atual = () => { const u = ultimo(hoje()); return u === hoje() || feitas(u) ? u : mais(u, 7); };
  const diasDe = D => [...Array(7)].map((_, i) => mais(D, i + 1));
  const qual = () => V.prep && de(V.prep).getDay() === gosto().dia ? V.prep : atual();

  // Refeições do bebé nos dias da sessão: de que pratos e sopas tira a parte dele, e o que a app lhe junta à parte
  function doBebe(dias) {
    const tira = {}, junta = {};
    [...dias, mais(dias[6], 1)].forEach(d => (ementa(d)?.refs || []).forEach(x => {
      const poe = (m, l, sem) => { const c = l.filter(a => !NODIA.includes(a) || a === 'batata' || a === 'tomate'); if (l.length) (tira[x.d + '_' + m] ??= []).push({ d, tem: c.length > 0, sem: sem.filter(a => !['arroz', 'trigo', 'ovo'].includes(a)) }); };
      poe('sopa', x.sopa, x.semS); poe(x.m, x.main, x.semP);
      if (dias.includes(d)) aParte(x).filter(a => !NODIA.includes(a)).forEach(a => (junta[a] ??= new Set()).add(d));
    }));
    return { tira, junta };
  }

  const sopaR = r => r.t !== 'peq' && eSopa(r);
  // O que se deixa cortado para uma refeição, e onde se guarda. Para sopa todos se congelam crus, menos a batata
  function cortaDe(u) {
    const sopa = sopaR(u.r); if (u.i < 1) return [];
    return Object.entries(u.a?.c || {}).map(([n, c]) => sopa && n === 'Batata' ? [n, c + ', dentro de água', u.i <= 1 ? 'f' : ''] : [n, c, u.i <= FRIO ? 'f' : sopa || CONGELA.includes(n) ? 'c' : '']).filter(x => x[2]);
  }

  function sessao(D) {
    const dias = diasDe(D), f = doses() / 4, B = doBebe(dias), pots = {}, usos = [];
    dias.forEach(d => ['peq', 'almoco', 'sopa', 'jantar'].forEach(m => {
      if (m !== 'sopa' && !refeicoes(d).includes(m)) return;
      const r = prato(d, m), a = r && plano(r), t = panela(d, m), fz = t.d; if (r) usos.push({ d, fz, ja: fz !== d || t.m !== m, us: t.us, m, r, a, i: dif(D, fz), bb: B.tira[d + '_' + m] || [] });
    }));
    // O que se cozinha já: a mesma sopa, ou o mesmo preparado, para vários dias é uma tarefa só
    usos.forEach(u => u.a?.p?.forEach((p, n) => {
      if (u.i < 1) return; const lim = u.bb.length && !p.bb ? FRIOB : FRIO, onde = dif(D, u.d) <= lim ? 'f' : 'c'; if (onde === 'c' && p.ng) return;
      const k = slug(p.k || u.r.id + (n ? '-' + n : '')), t = pots[k] ??= { k, p, n: p.n || u.r.n, r: u.r, usos: [] };
      t.usos.push({ ...u, onde });
    }));
    const l = Object.values(pots).map(t => {
      const cortar = Object.keys(t.p.c || {}).length, min = t.p.min + (t.usos.length > 2 ? 10 : 0);
      // Quanto poupa nos dias, a contar mais nos dias úteis e nos primeiros
      const poupa = t.usos.reduce((s, u) => s + Math.max(5, u.ja ? 0 : (u.r.min || 30) - u.a.m) * ([0, 6].includes(de(u.d).getDay()) ? .5 : 1), 0);
      return { ...t, min, cortar, valor: poupa / (min / 2 + cortar * 2) };
    });
    // Escolhe pelo que poupa mais, até encher o tempo que há
    const max = gosto().min || Infinity, porValor = [...l].sort((a, b) => b.valor - a.valor), dentro = [];
    porValor.forEach(t => { if (!dentro.length || tempo([...dentro, t], usos) <= max + 5) dentro.push(t); });
    l.forEach(t => { t.dentro = dentro.includes(t) || feita(D, 'p-' + t.k); });
    const ativas = l.filter(t => hoje() > D ? feita(D, 'p-' + t.k) : t.dentro), tem = (t, u) => t.usos.some(x => x.d === u.d && x.m === u.m);
    const faz = l.filter(t => t.dentro).sort((a, b) => b.min - a.min), resto = l.filter(t => !t.dentro).sort((a, b) => b.valor - a.valor);
    // Crus a guardar: o que não entra em nada do que se cozinha já
    const crus = {}, corta = {};
    usos.forEach(u => u.r.ing.forEach(([n, q, un, s]) => {
      if (!['ta', 'pe'].includes(s) || /^chourico|^presunto|^bacon|^fiambre/.test(semAc(n)) || faz.some(t => t.p.cru && tem(t, u))) return;
      if (u.i < 1) return;
      const c = crus[slug(n)] ??= { k: slug(n), n, u: un, usos: [] }; c.usos.push({ ...u, d: u.fz, q: (+q || 0) * f, onde: u.i <= CRU ? 'f' : 'c' });
    }));
    // A bancada: tudo o que se corta, por ingrediente, para as panelas e para guardar
    const poe = (n, c, r, uso) => { const i = r.ing.find(x => x[0] === n); if (!i) return; const x = corta[slug(n)] ??= { k: slug(n), n, u: i[2], q: 0, l: {} }, q = (+i[1] || 0) * f, j = x.l[c + '|' + uso.para] ??= { c, ...uso, dias: [], q: 0 }; x.q += q; j.q += q; j.dias.push(uso.d); };
    faz.forEach(t => t.usos.forEach(u => Object.entries(t.p.c || {}).forEach(([n, c]) => { if (u.onde === 'c' && t.p.nc?.includes(n)) return; poe(n, c, u.r, { para: t.k, nome: t.n, d: u.d }); })));
    usos.forEach(u => cortaDe(u).forEach(([n, c, onde]) => poe(n, c, u.r, { para: 'g-' + u.r.id + onde, nome: u.r.n, d: u.fz, onde })));
    const bebe1 = Object.entries(B.junta).map(([a, s]) => ({ a, dias: [...s].sort() }));
    const cruas = Object.values(crus), bancada = Object.values(corta).sort((a, b) => Object.keys(b.l).length - Object.keys(a.l).length || b.q - a.q);
    return { D, dias, usos, faz, resto, ativas, tem, crus: cruas, bancada, bebe: bebe1, tempo: tempo(faz, usos) + (bebe1.length ? 10 : 0) };
  }
  // Estimativa: dois bicos ao mesmo tempo, 3 minutos por legume cortado e 15 para arrefecer, etiquetar e arrumar
  function tempo(l, usos) {
    const legumes = new Set([...l.flatMap(t => Object.keys(t.p.c || {})), ...usos.flatMap(u => cortaDe(u).map(x => x[0]))]);
    return Math.max(0, ...l.map(t => t.min), l.reduce((s, t) => s + t.min, 0) / 2) + legumes.size * 3 + 15;
  }
  const horas = n => { n = Math.max(15, Math.round(n / 15) * 15); const h = Math.floor(n / 60), m = n % 60; return h ? `${h} h${m ? ' ' + m : ''}` : `${m} minutos`; };

  /* ---------- o que falta em cada dia ---------- */
  const curtoD = d => DIAS[de(d).getDay()], listaD = l => lig([...new Set(l)].sort().map(curtoD));
  const noD = d => ([0, 6].includes(de(d).getDay()) ? 'no ' : 'na ') + nomeD(d).toLowerCase();
  function noDia(s, d) {
    return s.usos.filter(u => u.d === d).map(u => {
      const p = u.a?.p || [], ts = s.ativas.filter(t => s.tem(t, u)), pronto = p.length > 0 && ts.length === p.length, c = cortaDe(u), cortado = !p.length && c.length > 0 && (hoje() <= s.D || c.every(([n]) => feita(s.D, 'c-' + slug(n)))), gel = ts.some(t => t.usos.find(x => x.d === d && x.m === u.m).onde === 'c');
      const ok = pronto || cortado; if (u.m === 'peq' && !pronto) return null;
      if (sopaR(u.r)) return { ...u, pronto: ok && u.fz === d, ...sopaNoDia(s, u, c, ok) };
      // O segundo dia de um prato feito a dobrar: só se aquece, a não ser que a parte desse dia esteja no congelador
      if (u.ja && !gel) return { ...u, pronto: false, t: `Aquece bem o que fizeste ${u.fz === d ? 'ao almoço' : noD(u.fz)}. ${comoD(u.r)}`, min: DOBRO[u.r.id]?.m || 10 };
      const x = u.ja ? [] : u.us.slice(1).filter(y => !ts.some(t => t.usos.find(z => z.d === y.d && z.m === y.m)?.onde === 'c'));
      const dois = x.length ? ` Faz a dobrar: chega também para ${lig([...new Set(x.map(y => y.d === d ? 'o jantar' : nomeD(y.d).toLowerCase()))])}. ${guardaD(u.r)}`.trimEnd() : '';
      return { ...u, pronto: ok, t: (!ok ? 'Segue a receita.' : gel && u.a.diac ? u.a.diac : u.a.dia) + dois, min: !ok ? u.r.min || 0 : gel && u.a.mc ? u.a.mc : u.a.m };
    }).filter(Boolean);
  }
  // A sopa faz-se no primeiro jantar da panela e, nos seguintes, só se aquece
  function sopaNoDia(s, u, c, ok) {
    if (u.fz !== u.d) return { t: `Aquece até ferver a que fizeste ${noD(u.fz)}.`, min: 8 };
    const l = s.usos.filter(x => x === u || (x.m === 'sopa' && u.m === 'sopa' && x.fz === u.fz)), batata = u.a?.c?.Batata && !c.some(x => x[0] === 'Batata');
    const t = !ok ? 'Segue a receita.' : batata ? ('Corta a batata. ' + u.a.dia).replace('. Faz a sopa com os legumes já', ' e faz a sopa com os outros legumes, já') : u.a.dia, gelo = ok && c.some(x => x[2] === 'c') ? ' Vão do congelador direto para a panela.' : '';
    return { t: t + gelo + (l.length > 1 ? ` Chega também para ${lig(l.slice(1).map(x => nomeD(x.d).toLowerCase()))}.` : '') + (l.some(x => x.bb.length) ? ` Tira a parte do bebé antes ${u.r.fora?.length ? 'de juntar ' + lig([...u.r.fora, 'sal']) : 'do sal'}.` : ''), min: ok ? u.a.m : u.r.min || 35 };
  }
  // O jantar conta com a sopa e o prato ao mesmo tempo ao lume
  const minJ = l => Math.max(0, ...l.filter(u => u.m === 'jantar' || u.m === 'sopa').map(u => u.min));
  // O que passar do congelador para o frigorífico para o dia d: o da família e as doses do bebé
  function descongela(s, d) {
    const f = [], b = [], ja = k => hoje() <= s.D || feita(s.D, k);
    s.ativas.forEach(t => t.usos.forEach(u => {
      if (u.d === d && u.onde === 'c') f.push(min1(t.n));
      if (t.p.bb) u.bb.filter(x => x.d === d && x.tem).forEach(() => b.push(min1(t.n)));
    }));
    s.crus.forEach(c => c.usos.forEach(u => { if (u.d === d && u.onde === 'c' && ja('r-' + c.k)) f.push(min1(c.n)); }));
    s.bebe.forEach(x => { if (x.dias.includes(d) && ja('b-' + x.a)) b.push(curtoA(x.a)); });
    return { f: [...new Set(f)], b: [...new Set(b)] };
  }
  const txtDesc = x => [x.f.length && lig(x.f), x.b.length && `${x.b.length === 1 ? 'a dose' : 'as doses'} do bebé (${lig(x.b)})`].filter(Boolean).join(', e ');
  const FLOCO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/></svg>';
  // As linhas de um dia, para esta página e para a folha do dia no calendário
  function linhasD(s, d) {
    const l = noDia(s, d), am = mais(d, 1), x = s.dias.includes(am) ? descongela(s, am) : { f: [], b: [] }, hj = d === s.dias[0] ? descongela(s, d) : { f: [], b: [] };
    return { l, manha: txtDesc(hj), noite: txtDesc(x), am };
  }
  // No calendário só aparece depois de se ter marcado alguma coisa como feita
  function noCalendario(d) {
    const D = sessaoDe(d); if (d < hoje() || hoje() < D || !feitas(D)) return '';
    const s = sessao(D), { l, manha, noite, am } = linhasD(s, d), p = l.filter(u => u.pronto); if (!p.length && !manha && !noite) return '';
    return `<div class="adi"><b>Já adiantado</b>${p.map(u => `<p>${NR[u.m]}: ${esc(min1(u.t))}${u.min ? ` ${u.min} min.` : ''}</p>`).join('')}${manha ? `<p>${FLOCO}De manhã, põe a descongelar no frigorífico: ${esc(manha)}.</p>` : ''}${noite ? `<p>${FLOCO}À noite, põe a descongelar no frigorífico, para ${esc(nomeD(am).toLowerCase())}: ${esc(noite)}.</p>` : ''}</div>`;
  }
  // Na receita: o que se pode adiantar
  function naReceita(r) {
    const a = plano(r); if (!a || (!a.p?.length && !Object.keys(a.c || {}).length)) return '';
    const g = a.p?.length ? a.p.every(p => p.ng) ? ' Aguenta 3 dias no frigorífico. Não congeles.' : ' Aguenta 3 dias no frigorífico, ou congela.' : '';
    const c = Object.entries(a.c || {}).map(([n, x]) => `${min1(n)} ${x}`);
    const h = a.p?.length ? '' : sopaR(r) ? ` Aguentam 3 dias no frigorífico. Para depois, congela-os crus.${a.c.Batata ? ' A batata não se congela: corta-a no dia, ou na véspera e dentro de água.' : ''}` : ' Aguentam 3 dias no frigorífico.';
    return `<div class="adi"><b>Para adiantar</b><p>${esc([...(a.p || []).map(p => `${mai1(min1(p.n || r.n))}, ${p.min} min.`), c.length ? mai1(lig(c)) + '.' : ''].filter(Boolean).join(' '))}${g}${h}</p><p>No dia: ${esc(min1(a.dia))} ${a.m} min.</p></div>`;
  }

  /* ---------- ecrã ---------- */
  const cx = (D, k, nome) => `<input type="checkbox" class="cx ${V.agora === k ? 'agora' : ''}" id="pr-${esc(k)}" data-c="prep" data-k="${esc(k)}" data-d="${D}" ${feita(D, k) ? 'checked' : ''} aria-label="${esc(nome)}, feito">`;
  const onde = l => { const f = l.filter(u => u.onde === 'f').map(u => u.d), c = l.filter(u => u.onde === 'c').map(u => u.d); return `<span class="onde">${f.length ? `<span class="o-f">Frigorífico: ${listaD(f)}</span>` : ''}${c.length ? `<span class="o-c">${FLOCO}Congelador: ${listaD(c)}</span>` : ''}</span>`; };
  const linkR = (r, d, t = min1(r.n)) => `<button class="lk" data-a="ver" data-id="${esc(r.id)}" data-d="${d}">${esc(t)}</button>`;
  const NUM = n => `<span class="np" aria-hidden="true">${n}</span>`;

  function cartao(s, t) {
    const rs = [...new Map(t.usos.map(u => [u.r.id, u])).values()], bb = t.p.bb ? t.usos.flatMap(u => u.bb.filter(x => x.tem)) : [], sem = [...new Set(bb.flatMap(x => x.sem))], av = bb.length && t.r.aviso, q = t.p.q && t.usos.reduce((n, u) => n + (+u.r.ing.find(i => i[0] === t.p.q)?.[1] || 0) * doses() / 4, 0), un = t.p.q && t.r.ing.find(i => i[0] === t.p.q)?.[2];
    const nota = t.p.gn && t.usos.some(u => u.onde === 'c') ? ` ${t.p.gn}` : '', mesmo = rs.length === 1 && semAc(rs[0].r.n) === semAc(t.n);
    return `<li class="pc c-${rs.length > 1 ? 'outro' : cat(t.r)} ${feita(s.D, 'p-' + t.k) ? 'f' : ''}"><label>${cx(s.D, 'p-' + t.k, t.n)}<b>${esc(t.n)}</b><span class="mi">${t.min} min</span></label>
      <div class="pcd">${q ? `<p><b>${esc(qt(arred(q, un), un))}</b></p>` : ''}<p>${esc(t.p.faz)}${esc(nota)}</p>
      <p class="pa">${mesmo ? linkR(t.r, t.usos[0].d, 'Ver a receita') : 'Para ' + lig(rs.map(u => linkR(u.r, u.d)))}${t.usos.length > 1 && rs.length === 1 ? `, para ${t.usos.length} refeições` : ''}</p>${onde(t.usos)}
      ${bb.length ? `<p class="bbp"><b>Bebé: ${bb.length} ${bb.length === 1 ? 'dose' : 'doses'}, ${listaD(bb.map(x => x.d))}.</b> Tira antes do sal${sem.length ? ` e sem ${esc(lig(sem.map(nPr)))}, que ainda não provou` : ''}, direto para o congelador.${av ? ' ' + esc(av) : ''}</p>` : ''}</div></li>`;
  }
  function linhaC(s, x) {
    const l = Object.values(x.l), por = {}; l.forEach(j => (por[j.c] ??= []).push(j));
    const usa = j => j.onde ? `${esc(min1(j.nome))} <span class="gu">(${j.onde === 'c' ? 'congelador' : 'frigorífico'}, ${listaD(j.dias)})</span>` : esc(min1(j.nome));
    return `<li class="${feita(s.D, 'c-' + x.k) ? 'f' : ''}"><label>${cx(s.D, 'c-' + x.k, x.n)}<span class="nm"><b>${esc(x.n)}</b>${Object.entries(por).map(([c, js]) => { const q = js.reduce((n, j) => n + j.q, 0); return `<small><b>${esc(mai1(c))}${Object.keys(por).length > 1 && q ? `, ${esc(qt(x.u === 'un' ? Math.max(.5, Math.round(q * 2) / 2) : arred(q, x.u), x.u))}` : ''}:</b> ${lig(js.map(usa))}</small>`; }).join('')}</span>${x.q ? `<span class="qt">${esc(qt(arred(x.q, x.u), x.u))}</span>` : ''}</label></li>`;
  }
  const linhaR = (s, c) => { const q = c.usos.reduce((n, u) => n + u.q, 0); return `<li class="${feita(s.D, 'r-' + c.k) ? 'f' : ''}"><label>${cx(s.D, 'r-' + c.k, c.n)}<span class="nm"><b>${esc(c.n)}</b><small>${esc(lig([...new Set(c.usos.map(u => min1(u.r.n)))]))}</small>${onde(c.usos)}</span>${q ? `<span class="qt">${esc(qt(arred(q, c.u), c.u))}</span>` : ''}</label></li>`; };
  const linhaB = (s, x) => { const c = COMPRA[x.a], n = x.dias.length; return `<li class="${feita(s.D, 'b-' + x.a) ? 'f' : ''}"><label>${cx(s.D, 'b-' + x.a, nomeA(x.a))}<span class="nm"><b>${esc(mai1(curtoA(x.a)))}</b><small>${n} ${n === 1 ? 'dose' : 'doses'}: ${listaD(x.dias)}</small></span>${c ? `<span class="qt">${esc(qt(arred(c[2] * n, c[1]), c[1]))}</span>` : ''}</label></li>`; };

  function semana(s) {
    const passada = hoje() > s.D;
    return `<section class="dps" aria-labelledby="dps"><h2 id="dps">Durante a semana</h2><p>${passada ? 'Conta com o que marcaste como feito.' : 'O que fica para cada dia, se fizeres tudo o que está na lista.'}</p><ol>${s.dias.filter(d => d >= hoje() || !passada || s.dias[6] < hoje()).map(d => {
      const { l, manha, noite, am } = linhasD(s, d), t = minJ(l), fora = !l.some(u => u.m === 'jantar') && plano1(d, 'jantar');
      return `<li class="${d === hoje() ? 'hj' : ''}"><h3>${nomeD(d)}, ${de(d).getDate()}${t ? `<span class="mi">jantar em ${t} min</span>` : ''}</h3>${manha ? `<p class="gel">${FLOCO}<span><b>De manhã, põe a descongelar no frigorífico:</b> ${esc(manha)}.</span></p>` : ''}${l.map(u => `<p><b>${esc(u.m === 'jantar' || u.m === 'sopa' ? u.r.n : NR[u.m] + ', ' + min1(u.r.n))}.</b> ${esc(u.t)}</p>`).join('')}${fora ? `<p>${esc(nomeP(fora))}.</p>` : ''}${!l.length && !fora ? '<p>Nada planeado.</p>' : ''}${noite ? `<p class="gel">${FLOCO}<span><b>À noite, põe a descongelar no frigorífico, para ${nomeD(am).toLowerCase()}:</b> ${esc(noite)}.</span></p>` : ''}</li>`; }).join('')}</ol></section>`;
  }
  function regras(D) {
    const ate = nomeD(mais(D, FRIO)).toLowerCase(), sab = !semData();
    return `<section class="gdr" aria-labelledby="gdr"><h2 id="gdr">Guardar sem riscos</h2><ul><li><b>Sem sal.</b> Nada do que adiantas leva sal. Tempera no dia, no prato da família.</li><li><b>Arrefecer depressa.</b> Divide por caixas baixas e põe no frio em menos de 2 horas.</li><li><b>Frigorífico até ${ate}.</b> O que é para depois congela-se logo, com o nome e o dia escritos na caixa.</li><li><b>Sopa no próprio dia.</b> Ficam só os legumes cortados: no frigorífico até ${ate}, no congelador para depois. Congelam-se crus, sem escaldar, porque é por poucos dias, e vão direto para a panela. A batata não se congela: corta-se no dia, ou na véspera e dentro de água. Se a sopa der para dois jantares, a do segundo fica no frigorífico.</li><li><b>Arroz e massa no próprio dia.</b> O arroz cozido só aguenta 24 horas no frigorífico. Se o prato for feito a dobrar, o do dia seguinte arrefece em menos de 1 hora e aquece-se até fumegar.</li><li><b>Carne e peixe crus</b> ficam no frigorífico até 2 dias depois de comprados.</li><li><b>Descongelar no frigorífico,</b> de um dia para o outro, nunca na bancada. Aquece até ferver, e só uma vez.</li></ul>
      ${sab ? '<div class="nota"><b>A parte do bebé</b><span>Menos a sopa, vai toda para o congelador, em doses pequenas, mesmo a do dia seguinte.</span><span>Depois de descongelada, dá-a nas 24 horas seguintes. Aquece até ferver, deixa arrefecer e prova antes de lhe dar.</span><span>A sopa dele tira-se da panela antes do sal. A do jantar seguinte fica no frigorífico: o NHS aceita até 2 dias; a AESAN, mais cautelosa, só no próprio dia.</span><span>O que sobrar no prato dele deita-se fora.</span></div>' : ''}
      <details><summary>Fontes</summary><ul class="fontes">${FONTES.map(([n, u]) => `<li><a href="${u}">${n}</a></li>`).join('')}</ul></details></section>`;
  }
  function ecra() {
    const g = gosto(), D = qual(), s = sessao(D), fim = s.dias[6], passada = hoje() > D;
    // Depois do dia, fica só o que se fez: o resto já não é para adiantar
    if (passada) { const so = (l, x, k = 'k') => l.filter(i => feita(D, x + i[k])); s.bancada = so(s.bancada, 'c-'); s.faz = so(s.faz, 'p-'); s.crus = so(s.crus, 'r-'); s.bebe = so(s.bebe, 'b-', 'a'); s.resto = []; }
    const ks = [...s.bancada.map(x => 'c-' + x.k), ...s.faz.map(t => 'p-' + t.k), ...s.bebe.map(x => 'b-' + x.a), ...s.crus.map(c => 'r-' + c.k)], ok = ks.filter(k => feita(D, k)).length, sem = [...new Set(s.dias.map(seg))].filter(temSug), agora = D === atual();
    const js = s.usos.filter(u => u.m === 'jantar' && ![0, 6].includes(de(u.d).getDay())).map(u => minJ(noDia(s, u.d))).filter(Boolean), a = Math.min(...js), b = Math.max(...js);
    const h = `<div class="cab cabc cabp"><h1>Preparar a semana</h1>${agora ? '' : '<button class="b" id="pr-hoje" data-a="prepS" data-n="0">Voltar</button>'}<div class="quando"><div class="per"><button class="b i" id="pr-ant" data-a="prepS" data-n="-7" aria-label="Preparação anterior">‹</button><b>${nomeD(D)}, ${curta(D)}</b><button class="b i" id="pr-seg" data-a="prepS" data-n="7" aria-label="Preparação seguinte">›</button></div></div></div>
    <div class="opp"><label><span>Dia de preparar</span><select class="campo" id="pr-dia" data-c="prepD">${[6, 0, 1, 2, 3, 4, 5].map(i => `<option value="${i}" ${g.dia === i ? 'selected' : ''}>${DIAP[i]}</option>`).join('')}</select></label><div><span id="pr-tl">Tempo que tens</span><div class="modo leve" role="group" aria-labelledby="pr-tl">${TEMPOS.map(([n, t]) => `<button id="pr-t${n}" data-a="prepT" data-n="${n}" aria-pressed="${g.min === n}">${t}</button>`).join('')}</div></div></div>`;
    if (!s.usos.length) return h + `<div class="nadaC"><h2>Ainda não há refeições nestes dias</h2><p>Escolhe os pratos de ${datas(s.dias[0], fim)} no <a href="#semana">Calendário</a>. A lista do que podes adiantar faz-se sozinha.</p></div>`;
    const passos = []; let n = 0; const bloco = (t, d, l, cl) => l && passos.push(`<section class="ps ${cl}"><h2>${NUM(++n)}${t}</h2>${d ? `<p>${d}</p>` : ''}${l}</section>`);
    bloco('Cortar', 'Lava, seca bem e corta cada legume de uma vez só, para todos os pratos que o levam. Junta os legumes de cada sopa numa caixa, ou num saco se forem para o congelador. A sopa faz-se no próprio dia.', s.bancada.length && `<ul class="lc">${s.bancada.map(x => linhaC(s, x)).join('')}</ul>`, 'p-c');
    bloco('Cozinhar', 'O que demora mais vai primeiro ao lume. Tudo sem sal.', s.faz.length && `<ul class="pcs">${s.faz.map(t => cartao(s, t)).join('')}</ul>`, 'p-p');
    bloco('Só para o bebé', 'Coze sem sal até se esmagar entre dois dedos, e congela em doses.', s.bebe.length && `<ul class="lc">${s.bebe.map(x => linhaB(s, x)).join('')}</ul>`, 'p-b');
    bloco('Carne e peixe crus', 'O que só se cozinha no dia. Congela já o que não é para os dois primeiros dias.', s.crus.length && `<ul class="lc">${s.crus.map(c => linhaR(s, c)).join('')}</ul>`, 'p-r');
    return h + `${sem.length && !passada ? `<div class="sug"><p><b>${sem.every(soSopas) ? 'Conta com sopas sugeridas.</b> Guarda-as' : 'Conta com pratos sugeridos.</b> Guarda-os'} antes de ires às compras, para isto não mudar.</p><button class="b p" id="pr-g" data-a="prepG">${sem.every(soSopas) ? 'Guardar estas sopas' : 'Guardar estes pratos'}</button></div>` : ''}
    <p class="res">${passada ? '' : `Para as refeições de <b>${datas(s.dias[0], fim)}</b>. Cerca de <b>${horas(s.tempo)}</b>, com dois bicos do fogão ao mesmo tempo.${js.length ? ` Depois, os jantares de segunda a sexta fazem-se em <b>${a === b ? a : `${a} a ${b}`} minutos</b>.` : ''} Precisas das <button class="lk" data-a="prepC" data-s="${seg(s.dias[0])}">compras</button> feitas.`}</p>
    <div class="prepg ${passada ? 'passada' : ''}"><div class="ses">${passada ? `<div class="prog"><p>${ok ? `<b>O que ficou feito:</b> ${ok} ${ok === 1 ? 'tarefa' : 'tarefas'}` : '<b>Não ficou nada marcado neste dia.</b> Se preparaste noutro dia, muda em cima o dia de preparar.'}</p></div>` : ok ? `<div class="prog"><p><b>${ok} de ${ks.length}</b> ${ok === ks.length ? 'feitas. Está tudo adiantado.' : 'feitas'}</p><progress max="${ks.length}" value="${ok}" aria-label="Tarefas feitas"></progress></div>` : ''}${passos.join('')}
      ${s.resto.length ? `<section class="ps p-x"><h2>Se ainda houver tempo</h2><p>Não cabe em ${horas(g.min || 60)}. Marca o que fizeres, que passa a contar.</p><ul class="pcs">${s.resto.map(t => cartao(s, t)).join('')}</ul></section>` : ''}</div>
    <div class="lad">${semana(s)}${regras(D)}</div></div>`;
  }

  const acoes = {
    prepS: x => { V.prep = x.n === '0' ? '' : mais(qual(), +x.n); desenha(); },
    prepT: x => { if (gravaFam(f => f.prep = { ...gosto(), min: +x.n })) desenha(); },
    prepC: x => { V.s = x.s; V.duas = false; location.hash = 'compras'; },
    prepG: () => { const v = guardaSug([...new Set(sessao(qual()).dias.map(seg))].filter(temSug)); if (v) { desenha(); toast('Guardado no calendário.', v); } }
  };
  function muda(t) {
    if (t.dataset.c === 'prepD') { V.prep = ''; if (gravaFam(f => f.prep = { ...gosto(), dia: +t.value })) desenha(); }
    if (t.dataset.c === 'prep') {
      const { k, d } = t.dataset, velho = mais(hoje(), -35);
      // O que se cozinhou já não pode mudar: ao marcar a primeira tarefa, as sugestões destes dias ficam guardadas no calendário
      if (t.checked && d >= mais(hoje(), -7) && guardaDias(diasDe(d))) toast('Guardei no calendário as refeições sugeridas destes dias, para não mudarem.');
      Object.entries(S.prep).filter(([, x]) => x.s < velho).forEach(([i]) => grava('prep', i, null));
      grava('prep', d + '_' + k, t.checked ? { s: d, f: true } : null); V.agora = t.checked && k; desenha(); V.agora = 0;
    }
  }
  return { ecra, acoes, muda, noCalendario, naReceita };
};

// Dados da app: alimentos do bebé, regras de segurança e receitas da família.

const ALERGENIOS = {
  leite: 'Leite', ovo: 'Ovo', trigo: 'Trigo e glúten', peixe: 'Peixe', amendoim: 'Amendoim',
  nozes: 'Frutos de casca rija', soja: 'Soja', sesamo: 'Sésamo', marisco: 'Marisco e moluscos',
  aipo: 'Aipo', mostarda: 'Mostarda', tremoco: 'Tremoço', sulfitos: 'Sulfitos'
};

const GRUPOS = { leg: 'Legumes', prot: 'Carne, peixe e ovo', lgm: 'Leguminosas', fru: 'Fruta', cer: 'Cereais e tubérculos', out: 'Lacticínios, sementes e outros' };

// Pela ordem em que a app os propõe. min = idade mínima em meses; al = alergénio; req = [alimento, dias depois]; apos = dias depois do início
const ALIMENTOS = [
  { id: 'lentilhas', n: 'Lentilhas', g: 'lgm', como: 'Vermelhas e descascadas, cozidas até se desfazerem. Esmaga com o garfo e dá à colher, ou barra na batata para o bebé agarrar.' },
  { id: 'batata', n: 'Batata', g: 'cer', como: 'Cozida ou assada até ficar bem mole, em palitos grossos do tamanho de um dedo, ou esmagada com o garfo. Com um fio de azeite. Dá energia e vitamina C.' },
  { id: 'brocolos', n: 'Brócolos', g: 'leg', como: 'Raminhos cozidos até ficarem moles, com o pé a servir de pega. A vitamina C ajuda a aproveitar o ferro das lentilhas e da carne.' },
  { id: 'ervilhas', n: 'Ervilhas', g: 'lgm', como: 'Bem cozidas e esmagadas, nunca inteiras.' },
  { id: 'abobora', n: 'Abóbora', g: 'leg', como: 'Assada ou cozida, em palitos moles. Alterna com a cenoura, porque ambas são doces.' },
  { id: 'kiwi', n: 'Kiwi', g: 'fru', como: 'Bem maduro, sem casca, em tiras moles ou esmagado. Muita vitamina C.' },
  { id: 'frango', n: 'Frango', g: 'prot', como: 'Da perna, bem cozinhado, sem pele nem ossos, desfiado muito fino e húmido. Tem menos ferro do que a vaca: junta lentilhas ou ervilhas.' },
  { id: 'cenoura', n: 'Cenoura', g: 'leg', como: 'Cozida ou assada até se esmagar entre dois dedos, em palitos. Nunca crua em pedaços.' },
  { id: 'cebola', n: 'Cebola', g: 'leg', como: 'Picada fina e cozinhada no prato da família até ficar mole.' },
  { id: 'feijao', n: 'Feijão', g: 'lgm', como: 'Demolhado, bem cozido, sem casca e esmagado com o garfo.' },
  { id: 'batata-doce', n: 'Batata-doce', g: 'cer', como: 'Assada ou cozida, em palitos grossos e moles.' },
  { id: 'laranja', n: 'Laranja', g: 'fru', como: 'Gomos sem pele, fios nem caroços, em pedaços pequenos. A fruta, nunca o sumo.' },
  { id: 'borrego', n: 'Borrego', g: 'prot', como: 'Parte magra, estufada até se desfazer e desfiada muito fina, com o molho sem sal. Boa fonte de ferro.' },
  { id: 'pera', n: 'Pera', g: 'fru', como: 'Bem madura, sem casca nem caroço, em gomos moles. Se estiver rija, coze.' },
  { id: 'vaca', n: 'Vaca', g: 'prot', apos: 14, como: 'Peça de estufar, cozinhada até se desfiar. Desfia muito fina e serve húmida, com o molho sem sal. Também serve picada, em rolinhos moles.' },
  { id: 'couve', n: 'Couve', g: 'leg', como: 'Lombarda ou portuguesa, sem o talo, bem cozida e picada fina.' },
  { id: 'couve-flor', n: 'Couve-flor', g: 'leg', como: 'Raminhos cozidos até ficarem moles, com o pé a servir de pega.' },
  { id: 'curgete', n: 'Curgete', g: 'leg', como: 'Cozida ou assada, em palitos moles.' },
  { id: 'tomate', n: 'Tomate', g: 'leg', como: 'Cozinhado, sem pele nem sementes, em molho ou esmagado. Cherry sempre cortado em quartos.' },
  { id: 'banana', n: 'Banana', g: 'fru', como: 'Madura, em tiras ao comprido, ou esmagada com o garfo.' },
  { id: 'gema', n: 'Gema de ovo', g: 'prot', al: 'ovo', como: 'De ovo bem cozido, esfarelada e húmida com azeite, ou barrada na batata. Meia gema na 1.ª semana, uma gema na 2.ª.' },
  { id: 'pescada', n: 'Pescada', g: 'prot', al: 'peixe', como: 'Bem cozinhada, em lascas moles. Desfaz com os dedos para tirar todas as espinhas.' },
  { id: 'trigo', n: 'Trigo (massa ou pão)', g: 'cer', al: 'trigo', como: 'Massa grande, como espirais, muito cozida. Ou pão sem sal, ligeiramente tostado, em tiras finas. O miolo mole faz uma bola na boca.' },
  { id: 'amendoim', n: 'Pasta de amendoim', g: 'out', al: 'amendoim', como: '100% amendoim, sem sal nem açúcar. Uma pontinha de colher, bem misturada em iogurte, papa ou fruta esmagada. Nunca à colher sozinha.' },
  { id: 'iogurte', n: 'Iogurte natural', g: 'out', al: 'leite', como: 'Natural, sem açúcar nem adoçantes, ao lanche. É assim que entra o leite de vaca: a beber, só depois dos 12 meses.' },
  { id: 'alho-frances', n: 'Alho-francês', g: 'leg', como: 'Bem lavado, picado fino e cozinhado até ficar mole.' },
  { id: 'aveia', n: 'Aveia', g: 'cer', como: 'Flocos finos cozidos em papa. Pode ter vestígios de glúten: dá depois do trigo.' },
  { id: 'arroz', n: 'Arroz', g: 'cer', como: 'Muito cozido e húmido, à colher ou em bolinhas apertadas na mão e achatadas. Com menos frequência do que os outros cereais, por causa do arsénio.' },
  { id: 'peru', n: 'Peru', g: 'prot', como: 'Bem cozinhado, desfiado muito fino e húmido, com o molho sem sal.' },
  { id: 'feijao-verde', n: 'Feijão-verde', g: 'leg', como: 'Sem fio, cozido até ficar bem mole, aberto ao comprido.' },
  { id: 'ovo', n: 'Ovo inteiro', g: 'prot', al: 'ovo', req: ['gema', 14], como: 'Sempre bem cozinhado, clara e gema firmes: em tiras de omelete ou em gomos. Só depois das duas semanas de gema.' },
  { id: 'abacate', n: 'Abacate', g: 'fru', como: 'Maduro, em tiras moles ou esmagado.' },
  { id: 'amendoa', n: 'Amêndoa moída', g: 'out', al: 'nozes', como: 'Em farinha fina ou pasta 100%, misturada em papa ou iogurte. Nunca inteira.' },
  { id: 'sesamo', n: 'Tahini (sésamo)', g: 'out', al: 'sesamo', como: 'Pasta 100% sésamo, uma pontinha de colher misturada em iogurte ou nos legumes.' },
  { id: 'grao', n: 'Grão', g: 'lgm', como: 'Bem cozido, sem pele e esmagado com o garfo. Nunca inteiro.' },
  { id: 'tofu', n: 'Tofu (soja)', g: 'lgm', al: 'soja', como: 'Natural, cozinhado, em tiras moles. Não uses soja texturizada.' },
  { id: 'maca', n: 'Maçã', g: 'fru', como: 'Cozida ou assada, em gomos moles. Crua só ralada muito fina.' },
  { id: 'coelho', n: 'Coelho', g: 'prot', como: 'Estufado e desfiado muito fino. Verifica bem os ossinhos.' },
  { id: 'camarao', n: 'Camarão', g: 'prot', al: 'marisco', como: 'Muito bem cozido, descascado e picado muito fino, misturado noutro alimento. Nunca cru nem mal passado.' },
  { id: 'manga', n: 'Manga', g: 'fru', como: 'Madura, sem fios, em tiras.' },
  { id: 'morango', n: 'Morango', g: 'fru', como: 'Maduro, esmagado ou cortado em quartos.' },
  { id: 'pessego', n: 'Pêssego', g: 'fru', como: 'Maduro, sem pele nem caroço, em gomos moles. Fora da época, troca por outra fruta.' },
  { id: 'quinoa', n: 'Quinoa', g: 'cer', como: 'Bem lavada e muito cozida, húmida, à colher ou misturada nos legumes.' },
  { id: 'figado', n: 'Fígado', g: 'prot', como: 'Muito bem cozinhado e esmagado. Cerca de 1 colher de chá por refeição, no máximo 1 a 2 vezes por semana, por ter muita vitamina A.' },
  { id: 'salmao', n: 'Salmão', g: 'prot', al: 'peixe', min: 10, como: 'Bem cozinhado, em lascas, sem espinhas.' },
  { id: 'sardinha', n: 'Sardinha ou carapau', g: 'prot', al: 'peixe', min: 10, como: 'Fresca, bem cozinhada e desfiada com muito cuidado com as espinhas. Não de conserva com sal.' },
  { id: 'espinafres', n: 'Espinafres', g: 'leg', min: 12, como: 'Por precaução com os nitratos, a agência espanhola AESAN aconselha a esperar pelo primeiro aniversário.' },
];

// Grupos de cada refeição, segundo as listas do guia da Dra. Nádia Sepúlveda (feitas com a tabela do INSA)
const PRATO = { fe: 'Ferro', vc: 'Vitamina C', en: 'Energia', go: 'Gordura' };
const TEM = {
  fe: ['vaca', 'borrego', 'figado', 'gema', 'ovo', 'lentilhas', 'feijao', 'grao', 'ervilhas', 'tofu', 'sardinha', 'camarao', 'aveia', 'quinoa', 'amendoim', 'amendoa', 'sesamo', 'espinafres'],
  vc: ['brocolos', 'couve', 'couve-flor', 'abobora', 'batata', 'batata-doce', 'ervilhas', 'kiwi', 'laranja', 'manga', 'morango', 'espinafres'],
  en: ['batata', 'batata-doce', 'arroz', 'trigo', 'aveia', 'quinoa'],
  go: ['azeite', 'abacate', 'amendoim', 'amendoa', 'sesamo']
};

const FASES = [
  { ate: 9, nome: 'O mesmo prato, bem mole', textura: 'Alimentos separados no prato, tão moles que se esmagam entre dois dedos. Em tiras do tamanho de um dedo de adulto, para o bebé agarrar, ou esmagados com o garfo, para dar à colher.', quanto: 'Carne ou peixe: 30 g por dia no total.', curto: 'em tiras moles ou esmagado com o garfo' },
  { ate: 12, nome: 'Pedaços mais pequenos', textura: 'Quando já apanha a comida com dois dedos, corta em pedaços pequenos e moles.', quanto: 'Carne ou peixe: 30 g por dia no total.', curto: 'em pedaços pequenos e moles' },
  { ate: 99, nome: 'À mesa com a família', textura: 'Próxima da comida da família, em pedaços seguros.', quanto: 'Carne ou peixe: 50 g por dia.', curto: 'em pedaços pequenos' }
];

// Os quatro primeiros são a lista principal; os outros são avisos das fontes oficiais
const EVITAR = [
  { q: 'Mel', ate: 'Até aos 12 meses', p: 'Pode ter a bactéria que causa botulismo infantil. Conta também o mel cozinhado em bolos e papas.' },
  { q: 'Sal', ate: 'Até aos 12 meses', p: 'Nada de sal, caldos em cubo ou enlatados com sal. Tira a parte do bebé antes de temperar.' },
  { q: 'Açúcar', ate: 'Até aos 24 meses', p: 'Nem em papas nem em iogurtes. Vê o rótulo: papas com mais de 5 g de açúcar por 100 g não são recomendadas.' },
  { q: 'Processados', ate: 'Evitar sempre', p: 'Charcutaria, salsichas, bolachas, fritos e refeições prontas.' },
  { q: 'Leite de vaca a beber', ate: 'Até aos 12 meses', p: 'Leite materno ou de fórmula é o principal. Iogurte e leite na comida são outra coisa.' },
  { q: 'Pão com sal', ate: 'Até aos 12 meses', p: 'Escolhe pão sem sal ou com 0,3 g de sal por 100 g, no máximo. Pão de leite e pão doce não.' },
  { q: 'Sumos e outras bebidas', ate: 'Até aos 12 meses', p: 'Além do leite, só água, em copo. Chá, café e refrigerantes nunca.' },
  { q: 'Bebidas de arroz', ate: 'Até aos 5 anos', p: 'Podem ter demasiado arsénio.' },
  { q: 'Frutos secos inteiros e pipocas', ate: 'Até aos 5 anos', p: 'Risco de engasgamento. Moídos ou em pasta podem entrar já.' },
  { q: 'Espinafres e acelgas', ate: 'Até aos 12 meses', p: 'Por precaução com os nitratos (AESAN).' },
  { q: 'Bacalhau salgado', ate: 'Até aos 12 meses', p: 'Mesmo demolhado, fica com sal.' },
  { q: 'Amêijoa e mexilhão', ate: 'Poucas vezes, sobretudo até aos 12 meses', p: 'Podem ter cádmio, um metal pesado. Sempre bem cozinhados.' },
  { q: 'Tubarão, espadarte e marlim', ate: 'Não dar', p: 'Muito mercúrio.' },
  { q: 'Crus e não pasteurizados', ate: 'Não dar', p: 'Marisco cru, leite cru, patês e queijos moles de bolor.' }
];

const CORTAR = [
  ['Uvas, mirtilos, morangos e tomate cherry', 'Sempre em quartos, sem grainhas nem caroços.'],
  ['Maçã, cenoura e outros duros', 'Cozidos até ficarem moles, ou ralados finos.'],
  ['Carne e peixe', 'Sem ossos, espinhas nem pele. Muito bem cozinhados, desfiados ou em tiras muito finas.'],
  ['Pão', 'Em tiras finas, ligeiramente tostado. O miolo mole forma uma bola.'],
  ['Queijo', 'Ralado ou em tiras finas e curtas.'],
  ['Pasta de amendoim', 'Sempre misturada. Sozinha cola à garganta.'],
  ['Passas e fruta seca', 'Nunca inteiras no primeiro ano.']
];

const FONTES = [
  ['Academia Americana de Pediatria, alergénios comuns', 'https://www.healthychildren.org/English/healthy-living/nutrition/Pages/When-to-Introduce-Egg-Peanut-Butter-and-Other-Common-Food-Allergens-to-Your-Baby-Food-Allergy-Prevention-Tips.aspx'],
  ['Nádia Sepúlveda, médica de família, guia Diniz Come Feliz, páginas 19 e 23 a 25: composição do prato, fontes de ferro e de vitamina C'],
  ['Associação Portuguesa de Nutrição, diversificação alimentar', 'https://www.apn.org.pt/documentos/marcadores_e_folhetos/LIVRETO_DIVERSIFICACAO_ALIMENTAR.pdf'],
  ['DGS, Orientações para a alimentação em creches (2026)', 'https://www.dgs.pt/em-destaque/dgs-publica-primeiras-orientacoes-para-a-alimentacao-nas-creches-pdf.aspx'],
  ['ESPGHAN, resumo das orientações', 'https://www.espghan.org/dam/jcr%3Aea5c9b57-9315-44b7-b9a0-149511b96654/ESPGHAN%20Infant%20Feeding%20Campaign%20-%20Guidance%20Summary.pdf'],
  ['OMS, alimentação de lactentes e crianças pequenas', 'https://www.who.int/News-Room/Fact-Sheets/Detail/Infant-and-Young-Child-Feeding'],
  ['NHS, primeiros alimentos sólidos', 'https://www.nhs.uk/conditions/baby/weaning-and-feeding/babys-first-solid-foods/'],
  ['NHS, alimentos a evitar', 'https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/food-and-drinks-to-avoid/'],
  ['NHS, alergias', 'https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/food-allergies/'],
  ['NHS, preparar sem risco de engasgamento', 'https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/preparing-food-safely/'],
  ['AESAN, nitratos nos legumes', 'https://www.dsca.gob.es/es/consumo/informacion-persona-consumidora/recomendaciones-alimentarias/recomendaciones-consumo-presencia-nitratos-hortalizas'],
  ['Hospital Fernando Fonseca, suporte básico de vida para pais', 'https://hff.min-saude.pt/wp-content/uploads/SBV-para-pais_SQS_FRF-1.pdf']
];

const TIPOS = { peq: 'Pequenos-almoços', peixe: 'Peixe', aves: 'Aves', carne: 'Carne', ovo: 'Ovos', leg: 'Leguminosas', veg: 'Outro prato vegetariano', outro: 'Outros' };
// Etiquetas do calendário: a cor diz logo se é carne, peixe, aves ou vegetariano
const CATS = { carne: 'Carne', peixe: 'Peixe', aves: 'Aves', veg: 'Vegetariano', peq: 'Pequeno-almoço', outro: 'Outro' };
const ICONES = {
  carne: '<path d="M4 9c2-5 12-6 16-1 3 4-1 9-6 8-3-1-4 4-7 3-4-1-5-6-3-10z"/><circle cx="14.5" cy="10.5" r="2.2"/>',
  peixe: '<path d="M2.5 12c4-6.5 11-6.5 15 0-4 6.5-11 6.5-15 0zM17.5 12l4-4v8zM7 11v.01M11 9.5c1.2 1.5 1.2 3.5 0 5"/>',
  aves: '<path d="M20 8.500C20 5 17 3 14 4c-4 1-6 5-5 9 4 1.5 11 1 11-4.500zM9.2 13l-3.4 3.400M5.8 16.400a1.9 1.9 0 1 0-1.9 2 1.9 1.9 0 1 0 2.9 1.5 1.9 1.9 0 0 0 .6-2.3"/>',
  veg: '<path d="M5 19C3.5 9.5 9.5 4 20 4c.5 10.5-5 16.5-15 15zM4 21c2-5 5-8 10-11"/>',
  peq: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.500h2a2 2 0 0 1 0 5h-2.300M8 6V3.500M12 6V3.5"/>',
  sopa: '<path d="M3 11h18a9 9 0 0 1-5.5 8.3h-7A9 9 0 0 1 3 11zM9 7.5c-1.2-1.5 1.2-2.5 0-4M14 7.5c-1.2-1.5 1.2-2.5 0-4"/>',
  outro: '<path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h20M9 6V3M15 6V3"/>'
};
const SECCOES = { fl: 'Frutas e legumes', ta: 'Talho', pe: 'Peixaria', fr: 'Frescos', me: 'Mercearia', pa: 'Padaria', co: 'Congelados', de: 'Despensa (confirma se tens)', ou: 'Outros' };

// O que comprar para o bebé quando o alimento não vem no prato da família: [nome igual ao das receitas, unidade, quantidade por refeição, secção]
const COMPRA = {
  batata: ['Batata', 'g', 60, 'fl'], lentilhas: ['Lentilhas vermelhas', 'g', 20, 'me'], brocolos: ['Brócolos', 'g', 50, 'fl'], ervilhas: ['Ervilhas', 'g', 40, 'co'], abobora: ['Abóbora', 'g', 60, 'fl'], kiwi: ['Kiwi', 'un', .5, 'fl'],
  frango: ['Peito ou perna de frango', 'g', 40, 'ta'], cenoura: ['Cenoura', 'g', 50, 'fl'], cebola: ['Cebola', 'un', .15, 'fl'], feijao: ['Feijão encarnado cozido', 'g', 40, 'me'], 'batata-doce': ['Batata-doce', 'g', 60, 'fl'], laranja: ['Laranja', 'un', .5, 'fl'],
  borrego: ['Borrego para estufar', 'g', 30, 'ta'], pera: ['Pera', 'un', .5, 'fl'], vaca: ['Vaca para estufar', 'g', 30, 'ta'], couve: ['Couve lombarda', 'g', 50, 'fl'], 'couve-flor': ['Couve-flor', 'g', 50, 'fl'], curgete: ['Curgete', 'g', 50, 'fl'], tomate: ['Tomate', 'g', 50, 'fl'],
  banana: ['Banana', 'un', .5, 'fl'], gema: ['Ovos', 'un', 1, 'fr'], ovo: ['Ovos', 'un', 1, 'fr'], pescada: ['Pescada em postas', 'g', 40, 'pe'], trigo: ['Massa espirais', 'g', 20, 'me'], amendoim: ['Pasta de amendoim 100%', 'g', 5, 'me'], iogurte: ['Iogurte natural', 'un', .5, 'fr'],
  'alho-frances': ['Alho-francês', 'un', .2, 'fl'], aveia: ['Flocos de aveia', 'g', 15, 'me'], arroz: ['Arroz', 'g', 20, 'me'], peru: ['Peito de peru em cubos', 'g', 30, 'ta'], 'feijao-verde': ['Feijão-verde', 'g', 40, 'fl'], abacate: ['Abacate', 'un', .5, 'fl'], amendoa: ['Amêndoa moída', 'g', 5, 'me'],
  sesamo: ['Tahini 100% sésamo', 'g', 5, 'me'], grao: ['Grão cozido', 'g', 40, 'me'], tofu: ['Tofu natural', 'g', 40, 'fr'], maca: ['Maçã', 'un', .5, 'fl'], coelho: ['Coelho', 'g', 60, 'ta'], camarao: ['Camarão', 'g', 30, 'pe'], manga: ['Manga', 'un', .35, 'fl'], morango: ['Morangos', 'g', 50, 'fl'],
  pessego: ['Pêssego', 'un', .5, 'fl'], quinoa: ['Quinoa', 'g', 20, 'me'], figado: ['Fígado de vitela ou frango', 'g', 20, 'ta'], salmao: ['Lombos de salmão', 'g', 40, 'pe'], sardinha: ['Sardinha ou carapau', 'g', 60, 'pe'], espinafres: ['Espinafres', 'g', 40, 'fl']
};
const PAO_BEBE = ['Pão sem sal', 'un', .15, 'pa'];

// Ingredientes: [nome, quantidade para 4 doses de adulto, unidade, secção]. bf = alimentos do bebé que saem desta receita.
const RECEITAS = [
  // Pequenos-almoços. forma = como o bebé o come; sem açúcar nem mel na base, quem quiser junta no prato dos crescidos
  { id: 'pa-papa-pera', n: 'Papas de aveia com pera e canela', t: 'peq', forma: 'papa', min: 10, al: ['leite', 'trigo'], bf: ['aveia', 'pera'], aviso: 'Coze a aveia do bebé à parte, com água ou o leite dele. Leite de vaca só depois dos 12 meses.',
    ing: [['Flocos de aveia', 200, 'g', 'me'], ['Leite', 800, 'ml', 'fr'], ['Pera', 3, 'un', 'fl'], ['Canela', 0, '', 'de']],
    passos: ['Coze a aveia no leite 5 minutos, a mexer.', 'Junta a pera ralada ou em cubos.', 'Polvilha com canela. A pera madura já adoça.'] },
  { id: 'pa-papa-kiwi', n: 'Papas de aveia com kiwi e amêndoa', t: 'peq', forma: 'papa', min: 10, al: ['leite', 'trigo', 'nozes'], bf: ['aveia', 'kiwi', 'amendoa'], aviso: 'Coze a aveia do bebé à parte, com água ou o leite dele. Leite de vaca só depois dos 12 meses.',
    ing: [['Flocos de aveia', 200, 'g', 'me'], ['Leite', 800, 'ml', 'fr'], ['Kiwi', 4, 'un', 'fl'], ['Amêndoa moída', 40, 'g', 'me']],
    passos: ['Coze a aveia no leite 5 minutos, a mexer.', 'Envolve a amêndoa moída.', 'Serve com o kiwi esmagado ou em cubos.'] },
  { id: 'pa-papa-maca', n: 'Papas de aveia com maçã e pasta de amendoim', t: 'peq', forma: 'papa', min: 12, al: ['leite', 'trigo', 'amendoim'], bf: ['aveia', 'maca', 'amendoim'], aviso: 'Coze a aveia do bebé à parte, com água ou o leite dele. Leite de vaca só depois dos 12 meses.',
    ing: [['Flocos de aveia', 200, 'g', 'me'], ['Leite', 800, 'ml', 'fr'], ['Maçã', 2, 'un', 'fl'], ['Pasta de amendoim 100%', 40, 'g', 'me']],
    passos: ['Coze a maçã ralada com a aveia e o leite, 7 minutos.', 'Junta a pasta de amendoim fora do lume e mexe bem.'] },
  { id: 'pa-panq-banana', n: 'Panquecas de banana e aveia', t: 'peq', forma: 'panqueca', min: 20, al: ['ovo', 'trigo'], bf: ['banana', 'aveia', 'ovo'],
    ing: [['Banana', 3, 'un', 'fl'], ['Ovos', 4, 'un', 'fr'], ['Flocos de aveia', 160, 'g', 'me'], ['Morangos', 200, 'g', 'fl']],
    passos: ['Tritura a banana, os ovos e a aveia.', 'Faz panquecas pequenas em lume brando, 2 minutos de cada lado, até ficarem bem cozidas por dentro.', 'Serve com fruta.'] },
  { id: 'pa-panq-abobora', n: 'Panquecas de abóbora', t: 'peq', forma: 'panqueca', min: 20, al: ['ovo', 'trigo'], bf: ['abobora', 'ovo', 'trigo'],
    ing: [['Abóbora', 300, 'g', 'fl'], ['Ovos', 4, 'un', 'fr'], ['Farinha de trigo integral', 160, 'g', 'me'], ['Laranja', 3, 'un', 'fl'], ['Canela', 0, '', 'de']],
    passos: ['Coze a abóbora e desfaz em puré. Podes usar a que sobrou do jantar.', 'Mistura com os ovos, a farinha e a canela.', 'Faz panquecas pequenas, bem cozidas por dentro. Serve com laranja.'] },
  { id: 'pa-panq-batata', n: 'Panquecas de batata-doce', t: 'peq', forma: 'panqueca', min: 20, al: ['ovo', 'trigo'], bf: ['batata-doce', 'ovo', 'aveia'],
    ing: [['Batata-doce', 350, 'g', 'fl'], ['Ovos', 4, 'un', 'fr'], ['Flocos de aveia', 120, 'g', 'me'], ['Kiwi', 4, 'un', 'fl']],
    passos: ['Esmaga a batata-doce já cozida.', 'Mistura com os ovos e a aveia triturada.', 'Faz panquecas pequenas, bem cozidas por dentro. Serve com kiwi.'] },
  { id: 'pa-torr-abacate', n: 'Torradas com abacate e ovo', t: 'peq', forma: 'torrada', min: 12, al: ['trigo', 'ovo'], bf: ['trigo', 'abacate', 'ovo'],
    ing: [['Pão de mistura', 1, 'un', 'pa'], ['Abacate', 2, 'un', 'fl'], ['Ovos', 5, 'un', 'fr'], ['Limão', 1, 'un', 'fl']],
    passos: ['Coze os ovos 10 minutos.', 'Esmaga o abacate com limão e barra as torradas.', 'Põe o ovo às rodelas por cima.'] },
  { id: 'pa-torr-amendoim', n: 'Torradas com pasta de amendoim e banana', t: 'peq', forma: 'torrada', min: 8, al: ['trigo', 'amendoim'], bf: ['trigo', 'amendoim', 'banana'],
    ing: [['Pão de mistura', 1, 'un', 'pa'], ['Pasta de amendoim 100%', 80, 'g', 'me'], ['Banana', 3, 'un', 'fl']],
    passos: ['Torra o pão.', 'Barra uma camada fina de pasta de amendoim.', 'Cobre com banana às rodelas.'] },
  { id: 'pa-torr-queijo', n: 'Torradas com queijo fresco e tomate', t: 'peq', forma: 'torrada', min: 8, al: ['trigo', 'leite'], bf: ['trigo', 'tomate'], aviso: 'O queijo fresco costuma ter sal: não o ponhas no prato do bebé.',
    ing: [['Pão de mistura', 1, 'un', 'pa'], ['Queijo fresco', 2, 'un', 'fr'], ['Tomate', 300, 'g', 'fl'], ['Orégãos', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Torra o pão.', 'Cobre com queijo fresco e tomate às rodelas.', 'Termina com orégãos e azeite.'] },
  { id: 'pa-iog-kiwi', n: 'Iogurte com kiwi e aveia', t: 'peq', forma: 'iogurte', min: 5, al: ['leite', 'trigo'], bf: ['iogurte', 'kiwi', 'aveia'], aviso: 'Dá ao bebé a aveia cozida ou em papa, nunca em flocos crus.',
    ing: [['Iogurte natural', 5, 'un', 'fr'], ['Kiwi', 4, 'un', 'fl'], ['Flocos de aveia', 100, 'g', 'me']],
    passos: ['Divide o iogurte pelas taças.', 'Junta o kiwi em cubos e a aveia.'] },
  { id: 'pa-iog-laranja', n: 'Iogurte com laranja e amêndoa', t: 'peq', forma: 'iogurte', min: 5, al: ['leite', 'nozes'], bf: ['iogurte', 'laranja', 'amendoa'],
    ing: [['Iogurte natural', 5, 'un', 'fr'], ['Laranja', 4, 'un', 'fl'], ['Amêndoa moída', 60, 'g', 'me']],
    passos: ['Divide o iogurte pelas taças.', 'Junta a laranja em pedaços e a amêndoa moída.'] },
  { id: 'pa-ovos', n: 'Ovos mexidos com torrada e laranja', t: 'peq', forma: 'ovos', min: 10, al: ['ovo', 'trigo'], bf: ['ovo', 'trigo', 'laranja'],
    ing: [['Ovos', 7, 'un', 'fr'], ['Pão de mistura', 1, 'un', 'pa'], ['Laranja', 4, 'un', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Mexe os ovos em azeite até ficarem bem cozinhados.', 'Tira a parte do bebé e só depois tempera.', 'Serve com torradas e laranja.'] },
  { id: 'pescada-cozida', n: 'Pescada cozida com legumes', t: 'peixe', min: 35, al: ['peixe'], bf: ['pescada', 'batata', 'cenoura', 'brocolos'],
    ing: [['Pescada em postas', 700, 'g', 'pe'], ['Batata', 800, 'g', 'fl'], ['Cenoura', 300, 'g', 'fl'], ['Brócolos', 400, 'g', 'fl'], ['Azeite', 0, '', 'de'], ['Alho', 0, '', 'de']],
    passos: ['Coze as batatas e as cenouras 15 minutos em água sem sal.', 'Junta os brócolos e a pescada e coze mais 8 a 10 minutos.', 'Tira a parte do bebé. Tempera o resto com sal, azeite e alho picado.'] },
  { id: 'bolonhesa-lentilhas', n: 'Esparguete com bolonhesa de lentilhas', t: 'leg', min: 35, al: ['trigo'], bf: ['lentilhas', 'cenoura', 'cebola', 'trigo', 'tomate'],
    ing: [['Esparguete', 400, 'g', 'me'], ['Lentilhas vermelhas', 250, 'g', 'me'], ['Tomate pelado', 800, 'g', 'me'], ['Cenoura', 200, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Azeite', 0, '', 'de'], ['Orégãos', 0, '', 'de']],
    passos: ['Refoga a cebola e a cenoura raladas em azeite.', 'Junta as lentilhas, o tomate e 300 ml de água. Coze 20 minutos em lume brando.', 'Tira a parte do bebé. Tempera o molho e serve com o esparguete.'] },
  { id: 'arroz-frango', n: 'Arroz de frango com ervilhas', t: 'aves', min: 40, al: [], bf: ['frango', 'cenoura', 'ervilhas', 'cebola', 'arroz'],
    ing: [['Peito ou perna de frango', 600, 'g', 'ta'], ['Arroz', 320, 'g', 'me'], ['Ervilhas', 200, 'g', 'co'], ['Cenoura', 200, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Coze o frango com a cenoura em água sem sal, 20 minutos. Guarda o caldo.', 'Refoga a cebola, junta o arroz e o dobro do volume em caldo.', 'A meio, junta as ervilhas e o frango desfiado. Tira a parte do bebé e tempera.'] },
  { id: 'frango-assado', n: 'Frango assado com batata-doce', t: 'aves', min: 75, al: [], bf: ['frango', 'batata-doce', 'cenoura'],
    ing: [['Frango inteiro', 1400, 'g', 'ta'], ['Batata-doce', 900, 'g', 'fl'], ['Cenoura', 300, 'g', 'fl'], ['Limão', 1, 'un', 'fl'], ['Alface', 1, 'un', 'fl'], ['Alho', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Aquece o forno a 200 °C. Esfrega o frango com alho, limão e azeite.', 'Põe os legumes à volta, com um tabuleiro à parte sem sal para o bebé.', 'Assa 1 hora, até o suco sair transparente. Serve com salada.'] },
  { id: 'salmao-forno', n: 'Salmão no forno com feijão-verde', t: 'peixe', min: 30, al: ['peixe'], bf: ['salmao', 'feijao-verde', 'arroz'],
    ing: [['Lombos de salmão', 600, 'g', 'pe'], ['Feijão-verde', 400, 'g', 'fl'], ['Arroz', 280, 'g', 'me'], ['Limão', 1, 'un', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Coze o arroz e, à parte, o feijão-verde, em água sem sal.', 'Leva o salmão ao forno a 200 °C, 12 a 15 minutos, com limão.', 'Tira a parte do bebé e tempera o resto no prato.'] },
  { id: 'bacalhau-grao', n: 'Bacalhau com grão', t: 'peixe', min: 35, al: ['peixe', 'ovo'], bf: ['grao', 'batata'], aviso: 'O bacalhau salgado fica para depois dos 12 meses. Coze o grão e a batata do bebé numa panela à parte.',
    ing: [['Bacalhau demolhado', 600, 'g', 'pe'], ['Grão cozido', 500, 'g', 'me'], ['Batata', 500, 'g', 'fl'], ['Ovos', 4, 'un', 'fr'], ['Cebola', 1, 'un', 'fl'], ['Salsa', 1, 'molho', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Coze as batatas e os ovos. À parte, coze o bacalhau 8 minutos.', 'Aquece o grão e escorre.', 'Junta tudo em lascas com cebola, salsa e azeite.'] },
  { id: 'massada-peixe', n: 'Massada de peixe', t: 'peixe', min: 40, al: ['peixe', 'trigo'], bf: ['pescada', 'trigo', 'cebola', 'tomate'],
    ing: [['Pescada ou perca', 600, 'g', 'pe'], ['Massa cotovelos', 320, 'g', 'me'], ['Tomate pelado', 400, 'g', 'me'], ['Pimento', 1, 'un', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Coentros', 1, 'molho', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Refoga a cebola e o pimento em azeite e junta o tomate.', 'Junta 1 litro de água, deixa ferver e põe a massa.', 'A 6 minutos do fim, junta o peixe em cubos sem espinhas. Tira a parte do bebé e tempera.'] },
  { id: 'peru-abobora', n: 'Peru estufado com abóbora', t: 'aves', min: 40, al: [], bf: ['peru', 'abobora', 'cebola', 'arroz'],
    ing: [['Peito de peru em cubos', 600, 'g', 'ta'], ['Abóbora', 600, 'g', 'fl'], ['Arroz', 280, 'g', 'me'], ['Cebola', 1, 'un', 'fl'], ['Alho', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Aloura o peru com cebola e alho.', 'Junta a abóbora em cubos e um copo de água. Estufa 20 minutos com tampa.', 'Tira a parte do bebé, tempera e serve com arroz.'] },
  { id: 'almondegas', n: 'Almôndegas no forno com esparguete', t: 'carne', min: 45, al: ['trigo', 'ovo'], bf: ['vaca', 'trigo', 'tomate'], aviso: 'Antes de moldar com ovo e temperos, separa um pouco de carne simples e coze-a para o bebé.',
    ing: [['Carne picada de vaca', 500, 'g', 'ta'], ['Esparguete', 360, 'g', 'me'], ['Tomate pelado', 600, 'g', 'me'], ['Pão ralado', 60, 'g', 'me'], ['Ovos', 1, 'un', 'fr'], ['Alface', 1, 'un', 'fl'], ['Orégãos', 0, '', 'de']],
    passos: ['Mistura a carne com o ovo, o pão ralado e orégãos. Faz bolas pequenas.', 'Leva ao forno a 200 °C, 15 minutos.', 'Termina 10 minutos no molho de tomate e serve com esparguete e salada.'] },
  { id: 'jardineira', n: 'Jardineira de vaca', t: 'carne', min: 80, al: [], bf: ['vaca', 'batata', 'cenoura', 'ervilhas', 'feijao-verde'],
    ing: [['Vaca para estufar', 600, 'g', 'ta'], ['Batata', 600, 'g', 'fl'], ['Cenoura', 300, 'g', 'fl'], ['Ervilhas', 200, 'g', 'co'], ['Feijão-verde', 200, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Aloura a carne com a cebola. Cobre com água e estufa 45 minutos.', 'Junta as batatas, a cenoura e o feijão-verde. Mais 20 minutos.', 'Junta as ervilhas nos últimos 5. Tira a parte do bebé e só depois tempera.'] },
  { id: 'feijoada-legumes', n: 'Feijoada de legumes', t: 'leg', min: 40, al: [], bf: ['feijao', 'cenoura', 'abobora', 'couve', 'arroz'],
    ing: [['Feijão encarnado cozido', 700, 'g', 'me'], ['Couve lombarda', 400, 'g', 'fl'], ['Abóbora', 300, 'g', 'fl'], ['Cenoura', 200, 'g', 'fl'], ['Arroz', 280, 'g', 'me'], ['Cebola', 1, 'un', 'fl'], ['Louro', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Refoga a cebola com louro. Junta a cenoura e a abóbora em cubos.', 'Junta a couve e um copo de água. Coze 15 minutos.', 'Junta o feijão, coze mais 10. Tira a parte do bebé, tempera e serve com arroz.'] },
  { id: 'omelete', n: 'Omelete de legumes com salada', t: 'ovo', min: 20, al: ['ovo', 'trigo'], bf: ['ovo', 'curgete', 'cebola'],
    ing: [['Ovos', 8, 'un', 'fr'], ['Curgete', 300, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Tomate', 300, 'g', 'fl'], ['Alface', 1, 'un', 'fl'], ['Pão de mistura', 1, 'un', 'pa'], ['Azeite', 0, '', 'de']],
    passos: ['Salteia a curgete e a cebola em azeite, até ficarem moles.', 'Junta os ovos batidos e deixa cozer bem dos dois lados.', 'Serve com salada e pão.'] },
  { id: 'sopa-ovo', n: 'Sopa de legumes com ovo escalfado', t: 'ovo', min: 35, al: ['ovo', 'trigo'], bf: ['batata', 'cenoura', 'curgete', 'alho-frances', 'ovo'],
    ing: [['Batata', 400, 'g', 'fl'], ['Cenoura', 300, 'g', 'fl'], ['Curgete', 300, 'g', 'fl'], ['Alho-francês', 1, 'un', 'fl'], ['Ovos', 5, 'un', 'fr'], ['Pão de mistura', 1, 'un', 'pa'], ['Azeite', 0, '', 'de']],
    passos: ['Coze os legumes 20 minutos em água sem sal e tritura.', 'Tira a sopa do bebé. Tempera o resto.', 'Escalfa os ovos na sopa a ferver e serve com pão torrado.'] },
  { id: 'grao-espinafres', n: 'Grão salteado com espinafres e ovo', t: 'leg', min: 25, al: ['ovo'], bf: ['grao', 'cebola', 'ovo'], aviso: 'Tira o grão do bebé antes de juntar os espinafres.',
    ing: [['Grão cozido', 700, 'g', 'me'], ['Espinafres', 400, 'g', 'fl'], ['Ovos', 5, 'un', 'fr'], ['Cebola', 1, 'un', 'fl'], ['Alho', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Coze os ovos 10 minutos.', 'Salteia a cebola e o alho, junta o grão e deixa ganhar cor.', 'Junta os espinafres até murcharem. Serve com o ovo cortado.'] },
  { id: 'hamburguer-feijao', n: 'Hambúrgueres de feijão no forno', t: 'leg', min: 40, al: ['trigo', 'ovo'], bf: ['feijao', 'cenoura', 'batata-doce'],
    ing: [['Feijão preto cozido', 600, 'g', 'me'], ['Cenoura', 200, 'g', 'fl'], ['Pão ralado', 80, 'g', 'me'], ['Ovos', 1, 'un', 'fr'], ['Batata-doce', 800, 'g', 'fl'], ['Alface', 1, 'un', 'fl'], ['Cominhos', 0, '', 'de']],
    passos: ['Põe a batata-doce em palitos no forno a 200 °C.', 'Esmaga o feijão com a cenoura ralada, o ovo, o pão ralado e cominhos. Molda.', 'Leva os hambúrgueres ao forno 20 minutos, virando a meio.'] },
  { id: 'frango-pure', n: 'Frango grelhado com puré e brócolos', t: 'aves', min: 40, al: ['leite'], bf: ['frango', 'batata', 'brocolos'],
    ing: [['Bifes de frango', 600, 'g', 'ta'], ['Batata', 900, 'g', 'fl'], ['Brócolos', 500, 'g', 'fl'], ['Leite', 200, 'ml', 'fr'], ['Manteiga', 0, '', 'de'], ['Limão', 1, 'un', 'fl']],
    passos: ['Coze as batatas em água sem sal, 20 minutos. Coze os brócolos nos últimos 6.', 'Tira a parte do bebé e desfaz o resto com leite e manteiga.', 'Grelha os bifes com limão até ficarem bem passados.'] },
  { id: 'massa-atum', n: 'Massa com atum e tomate', t: 'peixe', min: 20, al: ['peixe', 'trigo'], bf: ['trigo', 'cebola', 'tomate'], aviso: 'O atum de conserva tem sal: não é para o bebé.',
    ing: [['Massa penne', 400, 'g', 'me'], ['Atum em azeite', 3, 'latas', 'me'], ['Tomate pelado', 400, 'g', 'me'], ['Cebola', 1, 'un', 'fl'], ['Milho', 1, 'latas', 'me'], ['Orégãos', 0, '', 'de']],
    passos: ['Coze a massa.', 'Refoga a cebola, junta o tomate e deixa apurar 10 minutos.', 'Tira um pouco de massa e molho para o bebé. Junta o atum e o milho ao resto.'] },
  { id: 'filetes-arroz', n: 'Filetes de pescada no forno com arroz de tomate', t: 'peixe', min: 40, al: ['peixe', 'trigo'], bf: ['pescada', 'arroz', 'tomate'], aviso: 'Assa um filete simples, sem pão ralado nem sal, para o bebé.',
    ing: [['Filetes de pescada', 700, 'g', 'pe'], ['Pão ralado', 80, 'g', 'me'], ['Arroz', 300, 'g', 'me'], ['Tomate', 400, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Limão', 1, 'un', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Pincela os filetes com azeite e limão e passa por pão ralado.', 'Forno a 200 °C, 15 minutos.', 'Refoga a cebola e o tomate, junta o arroz e água, e coze até ficar malandrinho.'] },
  { id: 'dourada', n: 'Dourada no forno com batatas', t: 'peixe', min: 55, al: ['peixe'], bf: ['batata', 'cebola'],
    ing: [['Douradas', 3, 'un', 'pe'], ['Batata', 900, 'g', 'fl'], ['Cebola', 2, 'un', 'fl'], ['Tomate', 300, 'g', 'fl'], ['Limão', 1, 'un', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Corta batatas e cebola às rodelas e assa 25 minutos a 200 °C.', 'Põe as douradas por cima, com tomate e limão.', 'Mais 25 minutos. Retira as espinhas com cuidado no prato das crianças.'] },
  { id: 'empadao', n: 'Empadão de carne', t: 'carne', min: 60, al: ['leite'], bf: ['vaca', 'batata', 'cenoura', 'cebola'],
    ing: [['Carne picada de vaca', 500, 'g', 'ta'], ['Batata', 1000, 'g', 'fl'], ['Cenoura', 200, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Leite', 150, 'ml', 'fr'], ['Manteiga', 0, '', 'de'], ['Alface', 1, 'un', 'fl']],
    passos: ['Coze as batatas sem sal. Refoga a carne com cebola e cenoura ralada.', 'Tira a parte do bebé. Tempera a carne e faz o puré com leite e manteiga.', 'Monta em camadas e leva ao forno 20 minutos.'] },
  { id: 'tortilha', n: 'Tortilha de batata e curgete', t: 'ovo', min: 40, al: ['ovo'], bf: ['ovo', 'batata', 'curgete'],
    ing: [['Ovos', 8, 'un', 'fr'], ['Batata', 600, 'g', 'fl'], ['Curgete', 300, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Tomate', 300, 'g', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Coze a batata em cubos 8 minutos. Salteia a curgete e a cebola.', 'Tira os legumes do bebé. Junta o resto aos ovos batidos e tempera.', 'Coze em lume brando 10 minutos, vira e deixa mais 5. Serve com salada de tomate.'] },
  { id: 'caril-grao', n: 'Caril suave de grão e batata-doce', t: 'leg', min: 35, al: [], bf: ['grao', 'batata-doce', 'arroz', 'cebola'],
    ing: [['Grão cozido', 600, 'g', 'me'], ['Batata-doce', 500, 'g', 'fl'], ['Leite de coco', 400, 'ml', 'me'], ['Arroz', 300, 'g', 'me'], ['Cebola', 1, 'un', 'fl'], ['Caril em pó', 0, '', 'de']],
    passos: ['Coze a batata-doce e o grão 10 minutos em água sem sal e tira a parte do bebé.', 'Refoga a cebola com o caril, junta o leite de coco.', 'Junta o grão e a batata-doce, apura 10 minutos e serve com arroz.'] },
  { id: 'porco-maca', n: 'Lombinho de porco com maçã', t: 'carne', min: 45, al: [], bf: ['maca', 'cenoura', 'batata'],
    ing: [['Lombinho de porco', 600, 'g', 'ta'], ['Maçã', 3, 'un', 'fl'], ['Batata', 600, 'g', 'fl'], ['Cenoura', 300, 'g', 'fl'], ['Alho', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Aloura o lombinho em azeite e alho.', 'Leva ao forno a 190 °C com a maçã em gomos, 25 minutos.', 'Coze a batata e a cenoura sem sal, tira a parte do bebé e desfaz o resto em puré.'] },
  { id: 'bras-legumes', n: 'Legumes à Brás', t: 'ovo', min: 30, al: ['ovo'], bf: ['cenoura', 'curgete', 'alho-frances'], aviso: 'A batata palha é um processado com sal. Para o bebé, só os legumes salteados, sem ela.',
    ing: [['Ovos', 7, 'un', 'fr'], ['Alho-francês', 2, 'un', 'fl'], ['Cenoura', 300, 'g', 'fl'], ['Curgete', 300, 'g', 'fl'], ['Batata palha', 200, 'g', 'me'], ['Salsa', 1, 'molho', 'fl'], ['Azeite', 0, '', 'de']],
    passos: ['Salteia o alho-francês, a cenoura e a curgete em tiras finas até ficarem moles.', 'Tira os legumes do bebé. Junta a batata palha ao resto.', 'Envolve os ovos batidos em lume brando até cozinharem. Polvilha com salsa.'] },
  { id: 'arroz-lentilhas', n: 'Arroz de lentilhas com iogurte', t: 'leg', min: 35, al: ['leite'], bf: ['lentilhas', 'cenoura', 'cebola', 'iogurte', 'arroz'],
    ing: [['Lentilhas', 300, 'g', 'me'], ['Arroz', 240, 'g', 'me'], ['Cenoura', 300, 'g', 'fl'], ['Cebola', 2, 'un', 'fl'], ['Iogurte natural', 2, 'un', 'fr'], ['Cominhos', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Coze as lentilhas 10 minutos. Junta o arroz e a cenoura ralada e coze mais 15.', 'Tira a parte do bebé e tempera o resto com cominhos.', 'Cobre com cebola bem dourada e serve com iogurte.'] },
  { id: 'arroz-curgete', n: 'Arroz de curgete com ovo', t: 'ovo', min: 35, al: ['ovo'], bf: ['ovo', 'curgete', 'arroz', 'cebola'],
    ing: [['Arroz', 320, 'g', 'me'], ['Curgete', 600, 'g', 'fl'], ['Ovos', 5, 'un', 'fr'], ['Cebola', 1, 'un', 'fl'], ['Alho', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Coze os ovos 10 minutos.', 'Refoga a cebola e o alho em azeite. Junta a curgete em cubos e deixa amolecer 5 minutos.', 'Junta o arroz e o triplo do volume em água a ferver. Coze 15 minutos, até ficar malandrinho.', 'Tira a parte do bebé e tempera o resto. Serve com os ovos cortados.'] },
  { id: 'strogonoff', n: 'Strogonoff de vaca', t: 'carne', min: 35, al: ['leite', 'mostarda'], bf: ['vaca', 'cebola', 'arroz'], aviso: 'Tira a carne do bebé antes da mostarda e das natas. Em tiras é rija para ele: coze-a mais tempo em água e pica-a muito fina.',
    ing: [['Bifes de vaca', 600, 'g', 'ta'], ['Cogumelos', 300, 'g', 'fl'], ['Natas', 200, 'ml', 'fr'], ['Tomate pelado', 200, 'g', 'me'], ['Arroz', 280, 'g', 'me'], ['Cebola', 1, 'un', 'fl'], ['Mostarda', 0, '', 'de'], ['Alho', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Coze o arroz em água sem sal. Aloura a carne em tiras finas com a cebola e o alho.', 'Tira a parte do bebé. Junta ao resto os cogumelos e o tomate e deixa apurar 10 minutos.', 'Junta uma colher de mostarda e as natas, tempera e deixa engrossar em lume brando.'] },
  { id: 'bochechas-porco', n: 'Bochechas de porco com puré', t: 'carne', min: 150, al: ['leite'], bf: ['batata', 'cenoura', 'cebola', 'tomate'],
    ing: [['Bochechas de porco', 800, 'g', 'ta'], ['Batata', 900, 'g', 'fl'], ['Cenoura', 300, 'g', 'fl'], ['Cebola', 2, 'un', 'fl'], ['Tomate pelado', 200, 'g', 'me'], ['Leite', 200, 'ml', 'fr'], ['Manteiga', 0, '', 'de'], ['Alho', 0, '', 'de'], ['Louro', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Aloura as bochechas em azeite com a cebola, o alho e o louro.', 'Junta a cenoura e o tomate, cobre com água e estufa 2 horas em lume brando, com tampa. Na panela de pressão bastam 45 minutos.', 'Coze as batatas em água sem sal. Tira a parte do bebé, tempera o estufado e desfaz o resto das batatas com leite e manteiga.'] },
  { id: 'lasanha', n: 'Lasanha de carne', t: 'carne', min: 75, al: ['trigo', 'leite'], bf: ['vaca', 'trigo', 'tomate', 'cenoura', 'cebola'], aviso: 'Tira o molho do bebé antes do sal e do queijo e coze-lhe uma placa à parte, até ficar bem mole. Se as placas levarem ovo, só depois de ele o ter provado.',
    ing: [['Placas de lasanha', 250, 'g', 'me'], ['Carne picada de vaca', 500, 'g', 'ta'], ['Tomate pelado', 600, 'g', 'me'], ['Cenoura', 200, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Leite', 750, 'ml', 'fr'], ['Farinha de trigo', 60, 'g', 'me'], ['Queijo ralado', 100, 'g', 'fr'], ['Alface', 1, 'un', 'fl'], ['Manteiga', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Refoga a cebola e a cenoura raladas em azeite. Junta a carne e o tomate e deixa apurar 20 minutos. Tira a parte do bebé e tempera o resto.', 'Faz o bechamel: derrete 60 g de manteiga, junta a farinha e depois o leite, aos poucos, sempre a mexer até engrossar.', 'Monta em camadas de molho, placas e bechamel. Cobre com queijo e leva ao forno a 190 °C, 35 minutos. Serve com salada.'] },
  { id: 'lasanha-lentilhas', n: 'Lasanha de lentilhas', t: 'leg', min: 75, al: ['trigo', 'leite'], bf: ['lentilhas', 'trigo', 'tomate', 'cenoura', 'cebola'], aviso: 'Tira o molho do bebé antes do sal e do queijo e coze-lhe uma placa à parte, até ficar bem mole. Se as placas levarem ovo, só depois de ele o ter provado.',
    ing: [['Placas de lasanha', 250, 'g', 'me'], ['Lentilhas vermelhas', 250, 'g', 'me'], ['Tomate pelado', 800, 'g', 'me'], ['Cenoura', 200, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Leite', 750, 'ml', 'fr'], ['Farinha de trigo', 60, 'g', 'me'], ['Queijo ralado', 100, 'g', 'fr'], ['Alface', 1, 'un', 'fl'], ['Manteiga', 0, '', 'de'], ['Orégãos', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Refoga a cebola e a cenoura raladas em azeite. Junta as lentilhas, o tomate e 300 ml de água e coze 20 minutos. Tira a parte do bebé e tempera o resto.', 'Faz o bechamel: derrete 60 g de manteiga, junta a farinha e depois o leite, aos poucos, sempre a mexer até engrossar.', 'Monta em camadas de molho, placas e bechamel. Cobre com queijo e leva ao forno a 190 °C, 35 minutos. Serve com salada.'] },
  { id: 'bolonhesa-soja', n: 'Esparguete com bolonhesa de soja', t: 'leg', min: 40, al: ['trigo', 'soja'], bf: ['trigo', 'tomate', 'cenoura', 'cebola'], aviso: 'A soja texturizada não é para o bebé: tira o molho dele antes de a juntares.',
    ing: [['Esparguete', 400, 'g', 'me'], ['Soja texturizada', 150, 'g', 'me'], ['Tomate pelado', 800, 'g', 'me'], ['Cenoura', 200, 'g', 'fl'], ['Cebola', 1, 'un', 'fl'], ['Alho', 0, '', 'de'], ['Orégãos', 0, '', 'de'], ['Azeite', 0, '', 'de']],
    passos: ['Demolha a soja 10 minutos em água quente e espreme-a bem.', 'Refoga a cebola e a cenoura raladas em azeite, junta o tomate e deixa apurar 15 minutos. Tira o molho do bebé.', 'Junta a soja ao resto, tempera e deixa apurar mais 10 minutos. Serve com o esparguete.'] },
  { id: 'wrap-atum', n: 'Wrap de atum ou cavala', t: 'peixe', min: 20, al: ['peixe', 'trigo', 'leite'], bf: ['abacate', 'cenoura'], aviso: 'O peixe de conserva e as tortilhas têm sal: não são para o bebé. Dá-lhe o abacate e coze-lhe a cenoura à parte, até ficar mole.',
    ing: [['Tortilhas de trigo', 8, 'un', 'pa'], ['Atum ou cavala em azeite', 3, 'latas', 'me'], ['Cenoura', 200, 'g', 'fl'], ['Abacate', 2, 'un', 'fl'], ['Tomate', 300, 'g', 'fl'], ['Alface', 1, 'un', 'fl'], ['Iogurte natural', 1, 'un', 'fr'], ['Limão', 1, 'un', 'fl']],
    passos: ['Escorre o atum ou a cavala e mistura com o iogurte e umas gotas de limão.', 'Coze a cenoura do bebé. Rala o resto e corta o abacate, o tomate e a alface em tiras.', 'Aquece as tortilhas numa frigideira, recheia e enrola.'] }
];

// Ingredientes para escolher em "Cozinhar com o que tenho": [grupo, secção da lista de compras, nomes iguais aos das receitas sempre que existem]
const DISPENSA = [
  ['Legumes', 'fl', ['Abóbora', 'Alface', 'Alho-francês', 'Batata', 'Batata-doce', 'Beringela', 'Beterraba', 'Brócolos', 'Cenoura', 'Cogumelos', 'Couve lombarda', 'Couve-flor', 'Curgete', 'Espinafres', 'Feijão-verde', 'Nabo', 'Pepino', 'Pimento', 'Tomate']],
  ['Fruta', 'fl', ['Abacate', 'Banana', 'Kiwi', 'Laranja', 'Limão', 'Maçã', 'Manga', 'Morangos', 'Pera', 'Pêssego']],
  ['Carne', 'ta', ['Frango inteiro', 'Peito ou perna de frango', 'Bifes de frango', 'Peito de peru em cubos', 'Carne picada de vaca', 'Vaca para estufar', 'Lombinho de porco', 'Borrego para estufar', 'Coelho', 'Fígado de vitela ou frango']],
  ['Peixe e marisco', 'pe', ['Pescada em postas', 'Filetes de pescada', 'Lombos de salmão', 'Bacalhau demolhado', 'Douradas', 'Sardinha ou carapau', 'Camarão', 'Lulas']],
  ['Ovos, leite e queijo', 'fr', ['Ovos', 'Leite', 'Iogurte natural', 'Queijo fresco', 'Queijo ralado', 'Natas', 'Manteiga', 'Tofu natural']],
  ['Leguminosas', 'me', ['Lentilhas', 'Lentilhas vermelhas', 'Grão cozido', 'Feijão encarnado cozido', 'Feijão preto cozido', 'Feijão branco cozido']],
  ['Congelados', 'co', ['Ervilhas', 'Legumes congelados', 'Favas']],
  ['Arroz, massa e pão', 'me', ['Arroz', 'Esparguete', 'Massa espirais', 'Massa cotovelos', 'Cuscuz', 'Quinoa', 'Flocos de aveia', 'Farinha de trigo integral', 'Pão de mistura', 'Pão ralado']],
  ['Mercearia', 'me', ['Tomate pelado', 'Atum em azeite', 'Leite de coco', 'Milho', 'Pasta de amendoim 100%', 'Amêndoa moída', 'Tahini 100% sésamo']]
];

<img src="img/icone-512.png" alt="Logótipo da Cozinha em Dia: chapéu de cozinheiro sobre um calendário" width="140">

# Cozinha em Dia

App em português para planear as refeições da semana e, ao lado de cada dia, a introdução alimentar de um bebé.

- Calendário de segunda a domingo: arrasta receitas para os dias, com o rato ou com o dedo.
- As sugestões aparecem a tracejado e só ficam guardadas quando as aceitas. Largar uma receita guarda só essa.
- No telemóvel, a semana é uma lista com os nomes dos pratos, um cartão por dia, a abrir no dia de hoje. Os sete botões do topo saltam para cada dia.
- As receitas podem minimizar-se para uma barra fina, para o calendário ficar maior.
- Etiquetas por tipo de prato: carne a laranja, peixe a azul, aves a amarelo, vegetariano a verde e sopa a roxo.
- Todos os jantares têm sopa, além do prato. Cada panela sugerida dá para dois jantares seguidos e entra na lista de compras.
- Fazer a dobrar: as sugestões põem até dois pratos por semana, dos que se aguentam bem, também no jantar do dia seguinte. O calendário diz "Para 2 dias" e, no outro, "Só aquecer"; a lista de compras e as quantidades da receita já contam com isso, e a parte do bebé dos dois dias tira-se antes do sal. Em qualquer refeição, "Pôr também no jantar de…" faz o mesmo à mão. Em Família escolhe-se quantas vezes por semana, e em cada receita se dá ou não para dois dias (a lista está em `DOBRO`, no `dados.js`).
- O bebé come a mesma sopa e o mesmo prato da família, no mesmo dia. O que ele ainda não come troca-se por outra coisa do mesmo papel (lentilhas em vez de frango, batata em vez de arroz), tirada da panela da sopa ou do jantar da véspera. A linha dele diz "Igual ao jantar" ou o que muda.
- As sugestões da semana partem do que o bebé já come e do que vai estrear nesse dia. Numa semana já guardada, "Trocas para o bebé" mostra que jantares lhe servem pouco e o que pôr no lugar; só muda o que se marcar. Os alergénios entram um de cada vez, de dia e à parte.
- Antes do primeiro dia, a linha do bebé diz só leite. Depois, o que é novo em cada dia aparece num bloco cheio, a vermelho se for alergénio, e o que ele já come em etiquetas discretas.
- Lista dos ingredientes que o bebé já provou, com a data e como correu. Cresce com cada registo.
- Receitas próprias, escritas à mão ou coladas em texto. A app procura sal, açúcar, mel, processados, alergénios e risco de engasgamento, e só as usa para o bebé depois de confirmadas.
- Receitas para a airfryer, com filtro próprio em Receitas e no calendário. As de forno que também dão na airfryer dizem a temperatura e o tempo.
- Algumas receitas partem de ideias dos blogues [Na Cadeira da Papa](https://www.nacadeiradapapa.com/), [As Minhas Receitas](https://paracozinhar.blogspot.com/) e [Criar Comer Crescer](https://criarcomercrescer.com/), escritas de novo e adaptadas ao bebé. Cada uma tem a ligação à página original.
- Notas de 1 a 5 estrelas por pessoa, que mudam as sugestões da semana.
- "O que tenho em casa" (em Receitas, "Cozinhar com o que tenho"): escolhe ou escreve os ingredientes e a app propõe logo a semana só com pratos que dão com eles, diz o que falta em cada um e guarda-os no calendário. Esses ingredientes já vêm marcados na lista de compras.
- Para ideias novas com os mesmos ingredientes, a app escreve um pedido para o ChatGPT e lê a resposta.
- Lista de compras em dois passos: em casa marca-se o que já há, nas compras só aparece o que falta, com quantidades e por secção.
- "Preparar": escolhe-se o dia (domingo, por omissão) e o tempo que há, e a app junta o que se pode adiantar para os 7 dias seguintes: o que cortar, o que cozinhar já, o que vai para o frigorífico ou para o congelador, as doses do bebé à parte e o que fica para cada dia. As sopas fazem-se no próprio dia: só se deixam os legumes cortados, no frigorífico ou, crus, no congelador.
- Tema claro ou escuro: segue o aparelho até tocares no botão do sol ou da lua, no cabeçalho.

## Usar

São oito ficheiros e a pasta `img` com o logótipo, sem compilação: `index.html`, `estilo.css`, `dados.js` (alimentos, regras e receitas), `analise.js` (ler receitas, verificá-las e escrever o pedido), `desenhos.js` (os bonecos dos alimentos e o prato do bebé), `preparar.js` (o que se adianta em cada receita e os prazos de conservação), `nuvem.js` (os dados online, onde houver servidor) e `app.js`. Abre `index.html` num navegador ou serve a pasta com o GitHub Pages.

No claude.ai e no Vercel (ver em baixo) os dados são os mesmos em todos os aparelhos. Nos outros sítios, como o GitHub Pages, ficam guardados só no navegador de cada um. Em Família, "Copiar os dados" e "Colar dados de outro aparelho" passam-nos de um para outro. Para pôr só as datas do bebé, abre a app uma vez com `#inicio=aaaa-mm-dd` no fim do endereço (e `&nasc=aaaa-mm-dd`, se quiseres): preenche o que falta e nunca muda datas já postas.

## Dados online, com o código da família

No Vercel, `api/familia.mjs` guarda os dados numa base de dados Postgres (Neon) e só os mostra a quem escrever o código da família, uma vez em cada aparelho.

1. No projeto do Vercel, em Storage, liga uma base de dados Neon. Ela põe sozinha a variável `DATABASE_URL`.
2. Em Environment Variables, cria `CODIGO_FAMILIA` com o código que escolheres: pelo menos 8 letras ou números, e não só números. Três ou quatro palavras soltas servem bem. Maiúsculas, acentos e espaços não contam.
3. Faz Redeploy. As tabelas criam-se sozinhas.

Enquanto faltar alguma destas coisas, a app guarda os dados só no navegador, e em Família diz o que falta.

- O código confirma-se no servidor e nunca está no repositório. Ao fim de 8 tentativas falhadas na mesma ligação, é preciso esperar 15 minutos.
- Mudar `CODIGO_FAMILIA` e fazer Redeploy fecha a app em todos os aparelhos, que voltam a pedir o código. Os dados ficam.
- Sem internet, a app abre com a última cópia, e o que se mudar segue quando a ligação voltar. Se dois aparelhos mudarem coisas diferentes ao mesmo tempo, ficam as duas.
- Para experimentar no computador: `npm install` e `DATABASE_URL=… CODIGO_FAMILIA=… npm run servidor`. Testes do servidor, com um Postgres só para isso: `TESTE_PG=… npm run teste`.

## Aviso

As fontes estão listadas no ecrã Bebé. A app não substitui o pediatra.

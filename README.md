<img src="img/icone-512.png" alt="Logótipo da Cozinha em Dia: chapéu de cozinheiro sobre um calendário" width="140">

# Cozinha em Dia

App em português para planear as refeições da semana e, ao lado de cada dia, a introdução alimentar de um bebé.

- Calendário de segunda a domingo: arrasta receitas para os dias, com o rato ou com o dedo.
- As sugestões aparecem a tracejado e só ficam guardadas quando as aceitas. Largar uma receita guarda só essa.
- As receitas podem minimizar-se para uma barra fina, para o calendário ficar maior.
- Etiquetas por tipo de prato: carne a laranja, peixe a azul, aves a amarelo, vegetariano a verde e sopa a roxo.
- Todos os jantares têm sopa, além do prato. Cada panela sugerida dá para dois jantares seguidos e entra na lista de compras.
- O bebé come a mesma sopa e o mesmo prato da família, no mesmo dia, sem o que ainda não provou nem o que não pode comer. A linha dele diz "Igual ao jantar" ou o que fica de fora.
- As sugestões da semana preferem pratos que o bebé possa comer quase inteiros. Os alergénios entram um de cada vez, de dia e à parte.
- Antes do primeiro dia, a linha do bebé diz só leite. Depois, o que é novo em cada dia aparece num bloco cheio, a vermelho se for alergénio, e o que ele já come em etiquetas discretas.
- Lista dos ingredientes que o bebé já provou, com a data e como correu. Cresce com cada registo.
- Receitas próprias, escritas à mão ou coladas em texto. A app procura sal, açúcar, mel, processados, alergénios e risco de engasgamento, e só as usa para o bebé depois de confirmadas.
- Receitas para a airfryer, com filtro próprio em Receitas e no calendário. As de forno que também dão na airfryer dizem a temperatura e o tempo.
- Notas de 1 a 5 estrelas por pessoa, que mudam as sugestões da semana.
- "O que tenho em casa" (em Receitas, "Cozinhar com o que tenho"): escolhe ou escreve os ingredientes e a app propõe logo a semana só com pratos que dão com eles, diz o que falta em cada um e guarda-os no calendário. Esses ingredientes já vêm marcados na lista de compras.
- Para ideias novas com os mesmos ingredientes, a app escreve um pedido para o ChatGPT e lê a resposta.
- Lista de compras em dois passos: em casa marca-se o que já há, nas compras só aparece o que falta, com quantidades e por secção.
- "Preparar": escolhe-se o dia (domingo, por omissão) e o tempo que há, e a app junta o que se pode adiantar para os 7 dias seguintes: o que cortar, o que cozinhar já, o que vai para o frigorífico ou para o congelador, as doses do bebé à parte e o que fica para cada dia. As sopas fazem-se no próprio dia: só se deixam os legumes cortados, no frigorífico ou, crus, no congelador.
- Tema claro ou escuro: segue o aparelho até tocares no botão do sol ou da lua, no cabeçalho.

## Usar

São sete ficheiros e a pasta `img` com o logótipo, sem compilação: `index.html`, `estilo.css`, `dados.js` (alimentos, regras e receitas), `analise.js` (ler receitas, verificá-las e escrever o pedido), `desenhos.js` (os bonecos dos alimentos e o prato do bebé), `preparar.js` (o que se adianta em cada receita e os prazos de conservação) e `app.js`. Abre `index.html` num navegador ou serve a pasta com o GitHub Pages.

Fora do claude.ai, os dados ficam guardados só no navegador de cada aparelho. Em Família, "Copiar os dados" e "Colar dados de outro aparelho" passam-nos de um para outro. Para pôr só as datas do bebé, abre a app uma vez com `#inicio=aaaa-mm-dd` no fim do endereço (e `&nasc=aaaa-mm-dd`, se quiseres): preenche o que falta e nunca muda datas já postas.

## Aviso

As fontes estão listadas no ecrã Bebé. A app não substitui o pediatra.

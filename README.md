# PokeDeck

Criação e organização de decks de Pokémon TCG. Front-end puro (HTML, CSS e JavaScript, sem build) que consome a API pública [TCGdex](https://tcgdex.dev/) em português.

## Como rodar

1. Baixe o projeto: `git clone https://github.com/ruaspedro/pokedeck.git` (ou "Code" → "Download ZIP" e extraia).
2. Abra o arquivo **`index.html`** no navegador (dois cliques, ou arraste para uma aba).

Não precisa instalar nada nem subir servidor: o site funciona direto pelo arquivo (`file://`).

### Opcional: servidor local

Se preferir abrir por `http://localhost`, o **`setup.bat`** (Windows) procura o Python 3 (e instala pelo `winget` se faltar), escolhe uma porta livre (5500 ou a próxima) e abre o site. Para parar, feche a janela "PokeDeck - servidor".

No Linux/macOS, com Python 3, na pasta do projeto: `python3 -m http.server 5500` e acesse http://localhost:5500.

### Requisitos

- Navegador atual (Firefox, Chrome, Edge ou Safari).
- Internet: cartas, preços, imagens e fontes vêm de APIs públicas ([TCGdex](https://tcgdex.dev/), [PokéAPI](https://pokeapi.co/), [Frankfurter](https://frankfurter.dev/)) e do Google Fonts.

### Conta de teste

| Usuário | Senha |
|---|---|
| `teste` | `123` |

A conta é criada automaticamente na primeira vez que o site abre. Também dá para criar uma conta nova na tela de login.

### Onde ficam os dados

Contas, perfil, decks, coleção, listas e layout ficam no banco local (IndexedDB) do navegador, separados por usuário. Esses dados valem só para aquele navegador e aquele endereço: abrir pelo `index.html` e por `http://localhost` são endereços diferentes, assim como outra porta, outra pasta ou outra máquina — cada um começa com o banco vazio (só com a conta de teste). No Firefox, abrindo por arquivo, mover ou renomear a pasta do projeto também muda o endereço.

## Funcionalidades

Todo o layout segue o estilo pixel art (inclusive as fontes), com animações nas trocas de tela e janelas. Todos os textos da interface estão em português.

- **Entrada e login**: pokébola em pixel art que abre com o card de login (usuário ou e-mail, criar conta, recuperar senha) e leva ao perfil num feixe de luz. Com sessão salva, o site abre direto.
- **Card do topo**: cenário (floresta, praia, campo ou imagem enviada) com até 6 Pokémon andando (962 disponíveis, gerações 1 a 9, quase todos com versão brilhante), inspirado no [vscode-pokemon](https://github.com/jakobhoeg/vscode-pokemon). Busca à esquerda; perfil, Layout e Suporte à direita.
- **Busca global**: resultados em blocos (Cartas, Decks, Listas e Usuários) com filtro lateral; a página TCG funciona como busca avançada.
- **Abas flutuantes** (recolhíveis): perfil, Minha coleção, Meus decks, Pokédex e TCG.
- **Perfil**: capa com avatar, nome com pronomes, números (cartas, decks, listas, amigos) e data de entrada. Abas Perfil, Coleção, Decks, Listas, Amigos e Estatísticas. Na aba Perfil, cartas em destaque, Pokémon favoritos e o "Sobre mim", que usa BBCode como no MyAnimeList (imagens, cores, tabelas, spoilers, vídeos, `[card]`, `[pokemon]`, `[showcase]`, `[favorites]` e `[stats]`).
- **Editar perfil**: abas Informações, Imagens, Layout, Destaques e Blocos. Alterações só valem ao Salvar; sair com mudanças pendentes pergunta "Sair sem salvar?".
- **Layout por perfil**: cenário, papel de parede (pronto, cor/degradê ou imagem enviada, com escurecimento), cores e opacidade de botões, cards e janelas, e Pokémon do topo. Quem visita um perfil vê o site com o layout do dono (dá para desligar em "Esconder layout dos perfis"). Campos, listas e gráficos acompanham as cores escolhidas, com texto legível em cores claras.
- **Outros treinadores**: adicionar amigo, bloquear e reportar perfil.
- **Minha coleção**: cartas que o usuário tem, por idioma, com quantidade e valor estimado.
- **Meus decks e listas**: criar, editar, duplicar, exportar/importar lista em texto, capa, visibilidade (público/privado) e excluir com "Desfazer". Toda conta tem uma "Lista de compras"; curtir uma carta a coloca em "Curtidas".
- **Editor de deck/lista**: busca com filtros (categoria, tipo, coleção, ilustrador) e ordenação; contador X/60 com divisão por categoria e cartas que faltam na coleção.
- **TCG**: catálogo da TCGdex em 12 idiomas, com filtros e paginação numerada.
- **Pokédex**: todos os Pokémon (PokéAPI) em sprites pixel art, com filtros de tipo/geração, versão brilhante, cartas de cada um e favoritos para o perfil.
- **Detalhe da carta**: dados, ataques, fraqueza, recuo, links para coleção/ilustrador/raridade, botões Coleção/Deck/Lista/Curtir/Comprar e gráfico de preço (7 dias, 30 dias, tudo).
- **Preços**: valor de mercado (Cardmarket em EUR e TCGplayer em USD, via TCGdex) convertido para reais pela cotação do dia ([Frankfurter](https://frankfurter.dev/)), com histórico diário guardado no navegador.
- **Estatísticas**: valor da coleção ao longo do tempo, cartas únicas, distribuição por idioma, raridade e coleção, e as mais valiosas.
- **Suporte**: regras e ajuda, "Fale conosco" (formulário com anexos), créditos dos dados e explicação de onde os dados ficam.
- **Acessibilidade**: navegação por teclado (Tab), foco visível, ARIA nas janelas e avisos, energias com letra do tipo além da cor.

## Regras aplicadas

| Regra | Como o sistema aplica |
|---|---|
| Deck com 60 cartas | Botão `+` bloqueado ao chegar em 60; aviso "Faltam N cartas" |
| Máx. 4 cópias com o mesmo nome | Botão `+` fica cinza e explica o motivo ao clicar |
| Energia Básica sem limite | Detectada pelo campo `energyType: "Normal"` da API |
| Pelo menos 1 Pokémon Básico | Aviso no painel do deck |
| Salvar deck incompleto | Pede confirmação e salva como "Rascunho" |

## Princípios de Design de Interação no sistema

- **Visibilidade**: contador 60, barra de progresso, selo "×N" nas cartas já no deck, estado "Alterações não salvas / Tudo salvo".
- **Feedback**: avisos (toasts) com barrinha de tempo, destaque da carta alterada, pokébola girando enquanto carrega.
- **Restrições**: limite de 60 e de 4 cópias; filtro "Tipo" desativado para Treinadores; nome do deck obrigatório.
- **Consistência**: mesmos botões `+`/`−`, cores e ícones em todas as telas; cores fixas para cada tipo.
- **Mapeamento**: `+`/`−` ao lado da quantidade; cartas agrupadas por categoria igual à contagem do topo.
- **Affordance**: cartas com cursor de zoom, botões 3D que afundam ao clicar, nome do deck com ícone de lápis.
- **Prevenção e recuperação de erros**: confirmação ao excluir, "Desfazer" ao remover, aviso ao sair sem salvar (com "Salvar e sair").

## Estrutura

```
index.html          página única (abre direto pelo arquivo)
setup.bat           opcional: servidor local no Windows
PRODUCT.md          documento de produto do grupo
css/styles.css      base
css/gate.css        tela de entrada
css/pixel.css       tema pixel art do site todo (e modo papel de parede)
css/layout.css      topo, abas, perfil, coleção, Pokédex, editor, busca, cores do layout
assets/
  login-bg.gif      fundo da tela de login
  scenes/           cenários do card do topo (vscode-pokemon)
  pets/             sprites dos Pokémon que andam no topo (vscode-pokemon e PMD SpriteCollab)
js/
  db.js             banco local (IndexedDB): contas, sessão, decks, coleção, listas, preferências
  auth.js           login, cadastro, sessão, perfil, amigos, bloqueio e denúncia (senha com hash SHA-256 + salt)
  storage.js        decks do usuário
  collection.js     coleção de cartas do usuário
  lists.js          listas de cartas do usuário
  likes.js          curtidas de cartas
  settings.js       layout do perfil (cenário, papel de parede, cores, Pokémon do topo)
  look.js           cores e opacidade de botões, cards e janelas (e o contraste do texto)
  api.js            cliente TCGdex com idiomas (cache em memória)
  prices.js         preços das cartas e conversão para reais
  price-history.js  histórico de preços (médias do Cardmarket + registros diários)
  card-filters.js   filtros de cartas compartilhados (TCG, coleção, editor)
  rules.js          regras de montagem e validação
  bbcode.js         BBCode do "Sobre mim" (seguro: só tags conhecidas, só links http(s))
  carousel.js       carrosséis do "Sobre mim"
  stats-ui.js       blocos de estatísticas
  images.js         upload e redução de imagens (avatar, capa, papel de parede)
  scene.js          card do topo e Pokémon andando
  pets-data.js      lista dos Pokémon com sprite para o topo
  gate.js           tela de entrada: pokébola, card de login e feixe de luz
  loader.js         pokébola de carregamento
  pixel-icons.js    ícones em pixel art
  ui.js, icons.js   avisos, janelas, confirmações, foco/teclado, ícones
  components/       detalhe da carta, busca de cartas, editar perfil, layout, seletor de cor,
                    listas de opções, gráfico, paginação, denúncia
  views/            perfil, coleção, Pokédex, TCG, busca, decks, editor, listas, regras, contato
  app.js            roteador por hash
```

Sprites e cenários do topo: gerações 1 a 5 do projeto [vscode-pokemon](https://github.com/jakobhoeg/vscode-pokemon); gerações 6 a 9 do [PMD SpriteCollab](https://sprites.pmdcollab.org/) (licença CC BY-NC 4.0, créditos dos artistas no repositório deles). Altura e tipos dos Pokémon: [PokéAPI](https://pokeapi.co/). Pokémon é © The Pokémon Company / Nintendo / Game Freak; uso só em projeto acadêmico sem fins comerciais.

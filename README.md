# Pokedeckt

Criação e organização de decks de Pokémon TCG. Front-end puro (HTML, CSS e JavaScript, sem build) que consome a API pública [TCGdex](https://tcgdex.dev/) em português.

## Como rodar

### Windows (recomendado)

1. Baixe o projeto: `git clone https://github.com/ruaspedro/pokedeckt.git` (ou "Code" → "Download ZIP" e extraia).
2. Dê dois cliques em **`setup.bat`**.

O `setup.bat` instala o que falta e abre o site:

- procura o Python 3 e, se não houver, instala pelo `winget` (sem precisar de administrador);
- confere o acesso à internet e à API da TCGdex;
- escolhe uma porta livre (5500, ou a próxima disponível);
- sobe o servidor local e abre o site em http://localhost:5500 no navegador.

Para parar o site, feche a janela "Pokedeckt - servidor". Para abrir de novo, rode o `setup.bat` outra vez.

### Linux / macOS

Com o Python 3 instalado, na pasta do projeto:

```bash
python3 -m http.server 5500
```

e acesse http://localhost:5500

### Requisitos

- Navegador atual (Chrome, Edge, Firefox ou Safari).
- Internet: cartas, preços, imagens e fontes vêm de APIs públicas ([TCGdex](https://tcgdex.dev/), [PokéAPI](https://pokeapi.co/), [Frankfurter](https://frankfurter.dev/)) e do Google Fonts.
- Não há `npm install` nem build: o único programa necessário é o servidor local do Python.

### Conta de teste

| Usuário | Senha |
|---|---|
| `teste` | `123` |

A conta é criada automaticamente na primeira vez que o site abre. Também dá para criar uma conta nova na tela de login.

Contas, perfil, decks, coleção, listas e configurações ficam no banco local (IndexedDB) do navegador, separados por usuário. Esses dados ficam só naquele navegador e naquele endereço (porta): outra máquina ou outra porta começa com o banco vazio (com a conta de teste).

## Funcionalidades

Todo o layout segue o estilo pixel art, em tema escuro (ou com papel de parede, nas configurações).

- **Entrada e login**: pokébola em pixel art girando no carregamento; ela abre com o card de login (entrar com usuário ou e-mail, ou criar conta), fecha e gira de novo ao entrar, e abre num feixe de luz que leva ao perfil. Conta de teste: `teste` / `123`.
- **Card do topo**: cenário (floresta, praia, campo ou uma imagem enviada pelo usuário) com até 6 Pokémon (962 disponíveis, gerações 1 a 9, quase todos com versão shiny) andando pelo chão, inspirado no [vscode-pokemon](https://github.com/jakobhoeg/vscode-pokemon). Busca de cartas à esquerda; perfil, configurações e suporte à direita, decorados conforme o cenário e sempre na frente dos Pokémon.
- **Abas flutuantes** (recolhíveis): My Collection, My Decks, Pokédex e TCG.
- **Configurações**: cenário do topo, papel de parede (pronto ou enviado, com controle de escurecimento) e Pokémon do topo (escolhidos, populares e busca). Os botões do site usam a cor de destaque do perfil.
- **Perfil**: capa com avatar saindo pela metade, nome com pronomes, dados e "Editar perfil" no canto superior direito, data de nascimento e de entrada. Abas Profile, Collection, Decks, Lists, Friends e Stats. Na aba Profile, cartas em destaque e Pokémon favoritos ficam empilhados de um lado e o "Sobre mim" do outro; dá para reordenar e esconder cada bloco (só o "Sobre mim" ocupa o perfil inteiro). O "Sobre mim" usa BBCode como no MyAnimeList (imagens, cores, tabelas, spoilers, vídeos, `[card]`, `[pokemon]`, `[showcase]` e `[favorites]`).
- **Listas**: listas de cartas ("Quero ter", "Para trocar"…); cartas entram pelo rodapé do detalhe de qualquer carta.
- **My Collection**: cartas que o usuário tem, por idioma, com quantidade e valor estimado.
- **TCG**: catálogo da TCGdex em 12 idiomas, com filtro de idioma; o `+` adiciona à coleção.
- **Pokédex**: todos os Pokémon (PokéAPI) com sprites em pixel art, cartas do TCG de cada um e favoritos para o perfil.
- **Stats**: valor da coleção e dos decks, cartas únicas, idiomas, distribuição por idioma, raridade e coleção, e as cartas mais valiosas.
- **Meus decks**: criar, editar, duplicar, copiar lista em texto e excluir (com confirmação e "Desfazer").
- **Editor de deck**: busca por nome com filtros de categoria, tipo, coleção e ordenação; adicionar com `+`; ajustar quantidades; contador X/60 com barra de progresso e divisão por categoria.
- **Preços**: valor de mercado de cada carta (Cardmarket em EUR e TCGplayer em USD, vindos da TCGdex), convertido para reais pela cotação do dia ([Frankfurter](https://frankfurter.dev/)). Aparece no detalhe da carta, em cada linha do deck, no valor estimado total do deck e na lista copiada.
- **Regras e ajuda** (pelo botão Suporte): explica as regras de montagem e o uso do site.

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
- **Feedback**: avisos (toasts), destaque da linha alterada, esqueletos de carregamento, spinner ao adicionar.
- **Restrições**: limite de 60 e de 4 cópias; filtro "Tipo" desativado para Treinadores; nome do deck obrigatório.
- **Consistência**: mesmos botões `+`/`−`, cores e ícones em todas as telas; cores fixas para cada tipo.
- **Mapeamento**: `+`/`−` ao lado da quantidade; cartas agrupadas por categoria igual à contagem do topo.
- **Affordance**: cartas com cursor de zoom, botões arredondados, nome do deck com ícone de lápis.
- **Prevenção e recuperação de erros**: confirmação ao excluir, "Desfazer" ao remover, aviso ao sair sem salvar (com "Salvar e sair").

## Estrutura

```
index.html
setup.bat           instala as dependências e abre o site (Windows)
css/styles.css      base
css/gate.css        tela de entrada
css/pixel.css       tema pixel art do site todo (e modo papel de parede)
css/layout.css      card do topo, abas flutuantes, perfil, coleção, Pokédex, configurações
assets/
  login-bg.gif      fundo da tela de login
  scenes/           cenários do card do topo (vscode-pokemon)
  pets/             sprites dos Pokémon que andam no topo (vscode-pokemon e PMD SpriteCollab)
js/
  db.js             banco local (IndexedDB): contas, sessão, decks, coleção, preferências
  auth.js           login, cadastro, sessão, perfil e amigos (senha com hash SHA-256 + salt)
  storage.js        decks do usuário
  collection.js     coleção de cartas do usuário
  lists.js          listas de cartas do usuário
  pets-data.js      lista dos Pokémon com sprite para o topo
  settings.js       preferências (papel de parede, cenário, Pokémon, abas)
  api.js            cliente TCGdex com idiomas (cache em memória)
  prices.js         preços das cartas e conversão para reais
  bbcode.js         BBCode do "Sobre mim" (seguro: só tags conhecidas, só links http(s))
  images.js         upload e redução de imagens (avatar, capa, papel de parede)
  scene.js          card do topo e Pokémon andando
  pixel-icons.js    ícones em pixel art
  gate.js           tela de entrada: pokébola, card de login e feixe de luz
  rules.js          regras de montagem e validação
  ui.js, icons.js   toasts, modais, confirmações, ícones de traço
  components/       busca de cartas, detalhe da carta, editar perfil, configurações
  views/            perfil, coleção, Pokédex, TCG, decks, editor, regras
  app.js            roteador por hash
```

Sprites e cenários do topo: gerações 1 a 5 do projeto [vscode-pokemon](https://github.com/jakobhoeg/vscode-pokemon); gerações 6 a 9 do [PMD SpriteCollab](https://sprites.pmdcollab.org/) (licença CC BY-NC 4.0, créditos dos artistas no repositório deles). Altura e tipos dos Pokémon: [PokéAPI](https://pokeapi.co/). Pokémon é © The Pokémon Company / Nintendo / Game Freak; uso só em projeto acadêmico sem fins comerciais.

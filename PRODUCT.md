# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pessoas que jogam e/ou colecionam cartas físicas de Pokémon TCG (Trading Card Game), organizadas em três perfis principais identificados por diálogos informais com a comunidade e experiência da própria equipe:

- **Jogadores casuais e iniciantes:** jogam com amigos e familiares, têm poucas cartas e pouca experiência com regras e construção de decks. Buscam uma interface simples que explique e oriente sem exigir conhecimento prévio, permitindo aprender a montar o primeiro deck, consultar detalhes de cartas sem tê-las em mãos e guardar a coleção sem depender de anotações soltas.
- **Jogadores competitivos e veteranos:** frequentam lojas, ligas e torneios, conhecem regras e formatos e possuem muitas cartas e vários decks. Buscam rapidez para buscar, filtrar por atributos, testar combinações, conferir estatísticas de equilíbrio e manter múltiplos decks confiáveis antes de jogar.
- **Colecionadores:** conhecem raridades, expansões e o mercado de cartas e possuem coleções grandes. Buscam catalogar estoque e quantidades, organizar por expansão e raridade, evitar compras duplicadas e acompanhar o valor estimado individual e total da coleção.

## Product Purpose

O **PokeDeck** (projeto acadêmico da disciplina de Introdução à Interação Humano-Computador — autores: Gabriel Fanha, João Vitor Bernardi, Letícia Pegorini, Mateus Lima Weigert, Nicolas Vieira e Pedro Henrique Ruas) existe para resolver a ausência de uma ferramenta simples que reúna, no mesmo lugar, a organização da coleção pessoal, a montagem de decks de Pokémon TCG e a consulta transparente de valores de cartas.

Antes do artefato, usuários dependem de planilhas manuais, bloco de notas no celular, consultas dispersas a lojas/sites de venda e cartas físicas espalhadas sobre a mesa — abordagens frágeis quando a coleção cresce.

Sucesso significa:
- Reduzir a frustração com a desorganização da coleção e tornar a preparação de decks prazerosa (alinhado ao **ODS 3 – Saúde e bem-estar**).
- Dar visibilidade exata do estoque próprio e do que falta em cada deck para evitar compras repetidas e apoiar trocas e aquisições conscientes (alinhado ao **ODS 12 – Consumo e produção responsáveis**).
- Inserir-se na prática sociocultural do jogo físico sem substituí-la, respeitando diferentes formas de apropriação (catálogo, testes de decks ou acompanhamento de patrimônio).

## Positioning

Diferente de ferramentas exclusivamente competitivas que impõem regras rígidas ou planilhas genéricas sem integração de mercado, o PokeDeck combina em uma única experiência web acessível (desktop e celular):

- **Metáfora natural de fichário e pilha física:** coleção em grade como fichário, filtros como separadores (tipo, expansão, raridade) e deck como pilha acompanhada de resumo e cruzamento com o que o usuário já possui (RF19).
- **Orientação sem bloqueio para o jogo casual (RF17):** valida as regras oficiais do Pokémon TCG (60 cartas, até 4 cópias por nome, exceção de energias básicas, pelo menos 1 Pokémon Básico) por meio de avisos claros, sem impedir jogadores casuais de salvar ou experimentar combinações livres.
- **Transparência crítica nos valores (RF08, RNF06):** exibe preços convertidos em BRL junto das referências internacionais (USD / EUR), sempre explicitando moeda, fonte (Cardmarket / TCGplayer via TCGdex) e data da cotação/atualização.

## Operating Context

- **Enquadramento em IHC (Bødker, 2006; 2015):** predominantemente **terceira onda** (lazer, cultura, socialização, emoção e uso multi-dispositivo, inclusive compartilhando a tela com amigos em partidas e trocas), com elementos da **segunda onda** (comunidades de prática em lojas/torneios, design participativo via *Braindraw* e prototipagem) e da **primeira onda** (eficiência em busca, filtros, validação e resumos estatísticos).
- **Ambientes de uso:** em casa planejando decks no computador ou celular; em lojas de cartas e eventos consultando coleção/deck pelo smartphone; em encontros com amigos mostrando cartas e decks obtidos.
- **Equipamentos e rede:** smartphones (incluindo telas pequenas e aparelhos mais antigos) e computadores com navegadores modernos (Chrome, Edge, Firefox, Safari). Exige internet (Wi-Fi ou 4G comum/limitado) para dados de cartas, imagens e preços; buscas e filtros precisam ser rápidos, paginados e com imagens otimizadas (RNF02, RNF03).
- **Prática física preservada:** as cartas continuam sendo físicas e o jogo ocorre à mesa; o site apoia organização, planejamento e troca sem impor um único modo de uso.

## Capabilities and Constraints

### Funcionalidades confirmadas (requisitos RF01–RF20 e protótipo atual)
- **Acesso inicial e conta (RF01, RF02, RF20):** cadastro, login e encerramento de sessão; tela inicial com acesso rápido à coleção, aos decks e à busca.
- **Busca, filtros e detalhes de cartas (RF03–RF07):** busca por nome; filtros combináveis por atributos (tipo do Pokémon, PS/HP, categoria), expansão, raridade e idioma; ordenação (nome, PS, valor); detalhe completo da carta (imagem, atributos, ataques, fraqueza, raridade, expansão).
- **Preços e patrimônio (RF08, RF12, RNF06):** valor unitário da carta e valor total estimado da coleção e de cada deck, mantendo exibição em **BRL** (cotação do dia) junto das referências internacionais em **USD** (TCGplayer) e **EUR** (Cardmarket), sempre informando moeda, fonte e data da última atualização.
- **Coleção pessoal (RF09–RF12):** adicionar cartas informando quantidade (somente inteiros positivos), editar quantidades, remover cartas, agrupar e buscar dentro da coleção.
- **Montagem e gestão de decks (RF13–RF19):** criar múltiplos decks nomeados, listar, renomear, duplicar e excluir com confirmação explícita (e suporte a desfazer quando aplicável); adicionar/remover cartas a partir da busca ou da coleção; resumo do deck (contagem por categoria, distribuição por tipo e valor total); indicação clara de quais cartas do deck o usuário já possui na coleção e quais faltam (RF19).
- **Validação não bloqueante (RF17):** avisar claramente sobre 60 cartas, limite de 4 cópias com mesmo nome (exceto energias básicas) e presença de Pokémon Básico **sem bloquear** o uso casual. *(Nota de alinhamento: o código atual em `js/rules.js` e `js/views/editor.js` ainda bloqueia a adição acima de 60 cartas / 4 cópias e precisará ser ajustado para cumprir RF17.)*
- **Recursos extras já presentes no protótipo:** listas personalizadas de cartas ("Quero ter", "Para trocar", etc.), Pokédex (PokéAPI), perfil de treinador com estatísticas e ajuda/regras.

### Restrições técnicas e de escopo
- **Escopo de entrega da disciplina:** protótipo **front-end puro** (HTML, CSS e JavaScript sem etapa de build, servido localmente via `python3 -m http.server 5500` / `setup.bat`) com persistência local no navegador via **IndexedDB** (conta de teste automática `teste` / `123`).
- **Escopo futuro (fora da entrega atual):** backend/banco de dados remoto, sincronização multi-dispositivo real entre celular e computador, recuperação de senha por servidor (RF02) e proteção completa em servidor/HTTPS/LGPD (RNF04), observando também eventuais limites de tamanho de banco gratuito/mensalidade.
- **APIs externas obrigatórias:** [TCGdex](https://tcgdex.dev/) (dados, imagens e preços de cartas), [PokéAPI](https://pokeapi.co/) (dados da Pokédex) e [Frankfurter](https://frankfurter.dev/) com fallback CDN (cotações EUR/USD/BRL).

### Decisões explicitamente em aberto (do documento de IHC)
- Incorporação final dos resultados e fotos da dinâmica de Design Participativo (*Braindraw*, realizada em 16/11/2026 com ~30 alunos de IHC — seção 3.4).
- Protótipo de baixa/média fidelidade e Mapa Navegacional formais para documentação acadêmica (seções 3.4 e 6).
- Alinhamento pendente no código atual: garantir filtro/ordenação por PS (RF04/RF06) e exibir explicitamente fonte + moeda + data nos preços (RNF06).

## Brand Commitments

- **Nome oficial:** **PokeDeck** (em todo o código: banco IndexedDB `pokedeck`, chave `pokedeck:rates`, conta de teste `teste@pokedeck.local`. O nome antigo "Pokedeckt" só aparece onde é preciso ler dados salvos antes da troca — o banco `pokedeckt` é copiado para o novo uma vez e apagado).
- **Idioma e voz:** Português do Brasil (`pt-BR`), vocabulário simples, consistente e acolhedor para iniciantes ("Coleção", "Decks", "Buscar"), sem jargão desnecessário sem explicação.
- **Caráter acadêmico e créditos obrigatórios:** projeto acadêmico sem fins comerciais. Deve manter atribuição a TCGdex, PokéAPI, Frankfurter, sprites de terceiros (`vscode-pokemon` e PMD SpriteCollab — CC BY-NC 4.0) e aviso de que Pokémon e Pokémon TCG são marcas de Nintendo, Creatures e GAME FREAK.

## Evidence on Hand

- **Documento base de IHC:** fornecidos os capítulos 1 a 8 (introdução, ODS 3 e 12, perfis de usuários, RF01–RF20, RNF01–RNF06, ondas de Bødker, neutralidade/determinismo de Winner, princípios de Design de Interação e reflexões sociais).
- **Dinâmica de Design Participativo:** *Braindraw* realizado em 16/11/2026 com ~30 participantes (alunos de IHC) dividido em tela de Coleção/Filtros e tela de Montagem de Decks — fotos e síntese detalhada ainda não foram adicionadas ao repositório.
- **Protótipo web funcional existente:** `index.html`, `setup.bat`, `css/`, `js/` e `assets/` (`assets/scenes/`, `assets/pets/`, `assets/login-bg.gif`) já rodam localmente com dados reais da TCGdex, PokéAPI e Frankfurter.
- **Ausências que não devem ser fabricadas:** não inventar depoimentos de usuários, métricas de uso real em produção, números de jogadores ativos, preços de planos ou afirmações de backend/sincronização em nuvem que ainda não existem.

## Product Principles

1. **Autonomia acima de bloqueio:** orientar regras competitivas e boas práticas de forma clara, sem impedir que jogadores casuais montem decks ou organizem cartas à sua maneira (RF17).
2. **Metáfora fiel ao hobby físico:** estruturar coleção, filtros e decks como fichário, separadores e pilha de cartas, mantendo o site como apoio às cartas físicas e às trocas presenciais.
3. **Compreensão imediata para iniciantes, velocidade para veteranos:** manter ações centrais visíveis, feedback imediato e consistência de termos sem exigir tutorial, oferecendo filtros combináveis, atalhos e métricas confiáveis para quem já domina o jogo (RNF01).
4. **Transparência e responsabilidade social:** contextualizar valores com moeda, fonte e data (RNF06), minimizar coleta de dados com clareza sobre armazenamento local vs. futuro servidor (RNF04) e evitar incentivar consumo desnecessário (ODS 12).
5. **Inclusão técnica e perceptiva desde a base:** garantir desempenho leve em conexões móveis comuns e aparelhos antigos (RNF02, RNF03) e comunicação que nunca dependa apenas de cor (RNF05).

## Accessibility & Inclusion

- **Requisito obrigatório (RNF05):** contraste adequado em todos os textos e controles, navegação completa por teclado, texto alternativo (`alt`) significativo nas imagens das cartas e **nenhuma informação dependente exclusivamente de cor** (tipos de Pokémon devem sempre combinar cor + rótulo textual/ícone; avisos de regras devem combinar ícone + texto).
- **Acesso e inclusão (RNF02, RNF03):** pleno funcionamento em smartphones de telas pequenas, dispositivos mais antigos e conexões móveis (4G) com paginação e otimização de carregamento de imagens.
- **Prevenção e recuperação de erros (RNF01, RF16):** quantidades restritas a inteiros positivos, filtros incompatíveis desativados com explicação textual, confirmação explícita antes de excluir decks e retorno visível imediato para todas as ações.

// Aba "TCG": catálogo de cartas em qualquer idioma da TCGdex, com filtro de idioma.
// O "+" adiciona à coleção; cartas em português também podem ir para um deck pelo detalhe.
// Filtros vindos de um link (detalhe da carta): ?type=Água, ?set=sv01, ?illustrator=Nome, ?rarity=Rara, ?lang=en.
function ExploreView(root, { query = '', type = '', set = '', illustrator = '', rarity = '', lang = 'pt' } = {}) {
  root.innerHTML = `
    <section class="page">
      <div class="page-head"><h1 class="px-h1 tcg-title">TCG</h1></div>
      <div class="explore-search"></div>
    </section>`;

  const search = createCardSearch(root.querySelector('.explore-search'), {
    mode: 'explore',
    languages: true,
    query,
    lang: Api.LANGS[lang] ? lang : 'pt',
    initial: { type: type ? [type] : [], set: set ? [set] : [], illustrator: illustrator ? [illustrator] : [], rarity: rarity ? [rarity] : [] },
    pageBase: 64,
    onOpen: (card, lang, siblings) => CardDetail.open(card.id, { name: card.name, mode: 'explore', lang, siblings }),
  });
  const off = Collection.onChange(() => search.refresh());
  if (!query) search.focus();
  return { destroy: off };
}

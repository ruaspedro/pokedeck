// Dados dos filtros de cartas (usados na coleção do perfil e na busca do montador de decks / TCG):
// nomes de tipo e categoria em cada idioma da TCGdex ↔ português, gerações e coleção (set) de uma carta.
const CardFilters = (() => {
  const TYPE_NAMES = { // nome do tipo em português → [en, fr, es, it, de]
    Planta: ['Grass', 'Plante', 'Planta', 'Erba', 'Pflanze'], Fogo: ['Fire', 'Feu', 'Fuego', 'Fuoco', 'Feuer'],
    'Água': ['Water', 'Eau', 'Agua', 'Acqua', 'Wasser'], 'Elétrico': ['Lightning', 'Électrique', 'Rayo', 'Lampo', 'Elektro'],
    'Psíquico': ['Psychic', 'Psy', 'Psíquico', 'Psico', 'Psycho'], Lutador: ['Fighting', 'Combat', 'Lucha', 'Lotta', 'Kampf'],
    Sombrio: ['Darkness', 'Obscurité', 'Oscura', 'Oscurità', 'Unlicht'], Metal: ['Metal', 'Métal', 'Metálica', 'Metallo', 'Metall'],
    Fada: ['Fairy', 'Fée', 'Hada', 'Folletto', 'Fee'], 'Dragão': ['Dragon', 'Dragon', 'Dragón', 'Drago', 'Drache'],
    Incolor: ['Colorless', 'Incolore', 'Incolora', 'Incolore', 'Farblos'],
  };
  const typePt = new Map(Object.entries(TYPE_NAMES).flatMap(([pt, list]) => [[pt, pt], ...list.map((n) => [n, pt])]));
  const LANG_POS = { en: 0, ja: 0, ko: 0, th: 0, id: 0, zh: 0, 'zh-tw': 0, 'zh-cn': 0, fr: 1, es: 2, it: 3, de: 4 };
  const typeIn = (pt, lang) => (lang === 'pt' ? pt : LANG_POS[lang] != null ? (TYPE_NAMES[pt]?.[LANG_POS[lang]] || '') : '');

  const CAT_NAMES = {
    'Pokémon': ['Pokemon', 'Pokémon'],
    Treinador: ['Trainer', 'Dresseur', 'Entrenador', 'Allenatore'],
    Energia: ['Energy', 'Énergie', 'Energía', 'Energie'],
  };
  const catPt = new Map(Object.entries(CAT_NAMES).flatMap(([pt, list]) => [[pt, pt], ...list.map((n) => [n, pt])]));
  const CAT_IN = { // nome da categoria na TCGdex de cada idioma
    pt: { 'Pokémon': 'Pokémon', Treinador: 'Treinador', Energia: 'Energia' },
    en: { 'Pokémon': 'Pokemon', Treinador: 'Trainer', Energia: 'Energy' },
    fr: { 'Pokémon': 'Pokémon', Treinador: 'Dresseur', Energia: 'Énergie' },
    es: { 'Pokémon': 'Pokémon', Treinador: 'Entrenador', Energia: 'Energía' },
    it: { 'Pokémon': 'Pokémon', Treinador: 'Allenatore', Energia: 'Energia' },
    de: { 'Pokémon': 'Pokémon', Treinador: 'Trainer', Energia: 'Energie' },
  };
  const catIn = (pt, lang) => (CAT_IN[lang] || CAT_IN.en)[pt];

  const GEN_TOP = [151, 251, 386, 493, 649, 721, 809, 905, 1025];
  const genOfDex = (n) => GEN_TOP.findIndex((top) => n <= top) + 1 || 0;
  // Nomes de Pokémon do mais longo ao mais curto (para achar "Charizard" em "Charizard ex").
  let petNames = null;
  function genOf(card) {
    if (card.dexId?.length) return genOfDex(card.dexId[0]);
    petNames ||= PETS_DATA.map((p) => [p.name.toLowerCase(), p.dex]).sort((x, y) => y[0].length - x[0].length);
    const n = (card.name || '').toLowerCase();
    const hit = petNames.find(([name]) => n === name || n.startsWith(`${name} `) || n.startsWith(`${name}-`) || n.includes(` ${name}`));
    return hit ? genOfDex(hit[1]) : 0;
  }
  const setOf = (id) => id.slice(0, id.lastIndexOf('-'));

  return { TYPE_NAMES, typePt, typeIn, CAT_NAMES, catPt, catIn, GEN_TOP, genOf, setOf };
})();

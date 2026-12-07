// Cliente da API pública TCGdex (https://tcgdex.dev). O idioma padrão é português ("pt");
// a aba TCG pode consultar qualquer idioma de LANGS.
const Api = (() => {
  const ROOT = 'https://api.tcgdex.net/v2';
  const cache = new Map();

  // Idiomas com catálogo relevante na TCGdex.
  const LANGS = {
    pt: 'Português', en: 'Inglês', es: 'Espanhol', fr: 'Francês', it: 'Italiano', de: 'Alemão',
    ja: 'Japonês', ko: 'Coreano', 'zh-tw': 'Chinês (tradicional)', 'zh-cn': 'Chinês (simplificado)', id: 'Indonésio', th: 'Tailandês',
  };

  function get(path, lang = 'pt') {
    const url = `${ROOT}/${lang}${path}`;
    if (cache.has(url)) return cache.get(url);
    const request = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`A API respondeu com erro ${res.status}.`);
        return res.json();
      })
      .catch((err) => {
        cache.delete(url);
        if (err instanceof TypeError) {
          throw new Error('Não foi possível conectar à API TCGdex. Verifique sua internet.');
        }
        throw err;
      });
    cache.set(url, request);
    return request;
  }

  // Monta a query manualmente: a TCGdex usa ":" nas chaves (pagination:page, sort:field).
  function query(params) {
    return Object.entries(params)
      .filter(([, v]) => v !== '' && v != null)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
  }

  function searchCards({ name, category, type, set, illustrator, rarity, sort, order, dexId, page = 1, perPage = 24, lang = 'pt' }) {
    const q = query({
      name: name?.trim(),
      category,
      illustrator,
      rarity,
      types: type,
      set,
      dexId: dexId ? `eq:${dexId}` : '',
      image: 'notnull:', // ignora cartas sem imagem no idioma
      'sort:field': sort || '',
      'sort:order': sort && order ? order : '', // ex.: DESC para nome Z–A
      'pagination:page': page,
      'pagination:itemsPerPage': perPage,
    });
    return get(`/cards?${q}`, lang);
  }

  const card = (id, lang = 'pt') => get(`/cards/${encodeURIComponent(id)}`, lang);
  const types = (lang = 'pt') => get('/types', lang);
  const categories = (lang = 'pt') => get('/categories', lang);
  const sets = (lang = 'pt') => get('/sets', lang);
  const illustrators = () => get('/illustrators', 'en'); // nomes iguais em todos os idiomas
  const rarities = (lang = 'pt') => get('/rarities', lang);
  const RARITY_PT = {
    'Futuristic Rare': 'Rara Futurista', 'Mega Attack Rare': 'Rara Mega Ataque', 'Pikachu Rare': 'Rara Pikachu', 'RGB Rare': 'Rara RGB',
    'Rare Secreta': 'Rara Secreta', 'Shiny rara': 'Rara Brilhante', 'Shiny rara V': 'Rara Brilhante V', 'Shiny rara VMAX': 'Rara Brilhante VMAX',
    'Hiper rara': 'Hiper Rara', 'Rare Holo': 'Rara Holo', 'Common': 'Comum', 'Uncommon': 'Incomum', 'Rare': 'Rara',
  };
  const rarityName = (r) => RARITY_PT[r] || r;
  const set = (id, lang = 'pt') => get(`/sets/${encodeURIComponent(id)}`, lang);

  // URL da imagem: a TCGdex devolve a base e o cliente escolhe qualidade e formato.
  const image = (base, quality = 'high') => (base ? `${base}/${quality}.webp` : ''); // alta: as cartas ficam nítidas

  return { LANGS, searchCards, card, types, categories, sets, set, illustrators, rarities, rarityName, image };
})();

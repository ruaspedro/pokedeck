// Listas de cartas do usuário (banco local, store "lists"): "Quero ter", "Para trocar" etc.
// Mesmo esquema do Store: carregadas em memória no login, gravadas em segundo plano.
// Lista: { id, userId, name, description, cards: [{ ...resumo da carta, lang, qty }], createdAt, updatedAt,
//          system?: 'buylist', visibility?, cover?, hideValue? }
// Todo usuário tem a lista padrão "Lista de compras" (cartas que quer comprar), que não pode ser excluída.
const Lists = (() => {
  let userId = null;
  let cache = new Map();
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => fn());
  const persist = (l) => Db.put('lists', { ...l, userId }).catch(() => UI.toast('Não foi possível salvar a lista.', { type: 'error' }));

  async function init(uid) {
    userId = uid;
    const rows = await Db.allBy('lists', 'userId', uid);
    cache = new Map(rows.map(({ userId: _u, ...l }) => [l.id, l]));
    // Listas padrão de todo usuário: Lista de compras e Curtidas (as cartas curtidas entram e saem sozinhas).
    [['buylist', 'Lista de compras', 'Cartas que quero comprar.'], ['likes', 'Curtidas', 'Cartas que curti.']].forEach(([system, name, description]) => {
      const have = [...cache.values()].find((l) => l.system === system);
      if (have) {
        if (system === 'buylist' && have.name === 'Buylist') { have.name = name; persist(have); } // nome antigo, em inglês
        return;
      }
      const now = Date.now();
      const l = { id: `${system}-${uid}`, name, description, system, cards: [], createdAt: now, updatedAt: now };
      cache.set(l.id, l);
      persist(l);
    });
  }

  const system = (kind) => [...cache.values()].find((l) => l.system === kind) || null;

  const buylist = () => system('buylist');
  const likes = () => system('likes');
  const inBuylist = (cardId, lang) => { const b = buylist(); return !!b && has(b.id, cardId, lang); };
  const toggleBuylist = (entry, lang) => { const b = buylist(); return b ? toggleCard(b.id, entry, lang) : false; };

  // Muda campos da lista (ex.: capa, visibilidade) sem mexer na data de atualização.
  function patch(id, fields) {
    const l = cache.get(id);
    if (!l) return;
    Object.assign(l, fields);
    persist(l);
    notify();
  }

  async function ofUser(uid) {
    if (uid === userId) return all();
    return (await Db.allBy('lists', 'userId', uid)).sort(order);
  }

  // Buylist e Curtidas sempre primeiro; depois as mais recentes.
  const rank = (l) => (l.system === 'buylist' ? 2 : l.system === 'likes' ? 1 : 0);
  const order = (a, b) => rank(b) - rank(a) || b.updatedAt - a.updatedAt;
  const all = () => [...cache.values()].map((l) => structuredClone(l)).sort(order);
  const get = (id) => (cache.has(id) ? structuredClone(cache.get(id)) : null);
  // Lista de qualquer usuário (para abrir a lista de um amigo).
  const find = async (id) => get(id) || (await Db.get('lists', id)) || null;

  function save(list) {
    const l = { ...structuredClone(list), updatedAt: Date.now() };
    cache.set(l.id, l);
    persist(l);
    notify();
    return l;
  }

  function create(name, description = '') {
    const now = Date.now();
    return save({ id: now.toString(36) + Math.random().toString(36).slice(2, 7), name, description, cards: [], createdAt: now });
  }

  function remove(id) {
    if (cache.get(id)?.system) return; // Buylist e Curtidas não podem ser excluídas
    cache.delete(id);
    Db.remove('lists', id).catch(() => {});
    notify();
  }

  const has = (id, cardId, lang) => !!cache.get(id)?.cards.some((c) => c.id === cardId && c.lang === lang);

  function toggleCard(id, entry, lang) {
    const l = get(id);
    if (!l) return false;
    const i = l.cards.findIndex((c) => c.id === entry.id && c.lang === lang);
    if (i >= 0) l.cards.splice(i, 1);
    else l.cards.unshift({ ...entry, lang, qty: 1 });
    save(l);
    return i < 0;
  }

  const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

  return { init, ofUser, all, get, find, save, patch, create, remove, has, toggleCard, buylist, inBuylist, toggleBuylist, likes, onChange };
})();

// Decks do usuário logado. Ficam no banco local (Db, store "decks"), separados por usuário.
// As telas usam uma interface síncrona: os decks são carregados em memória no login (Store.init)
// e cada alteração é gravada no banco em segundo plano.
const Store = (() => {
  const LEGACY_KEYS = ['pokedeckt:decks', 'deckforge:decks']; // versões antigas (localStorage)
  let userId = null;
  let cache = new Map();

  const persist = (deck) => Db.put('decks', { ...deck, userId }).catch(fail);
  const drop = (id) => Db.remove('decks', id).catch(fail);
  function fail() {
    UI.toast('Não foi possível salvar no banco local deste navegador.', { type: 'error' });
  }

  // Decks salvos antes das contas existirem passam para o primeiro usuário que entrar.
  async function migrateLegacy() {
    for (const key of LEGACY_KEYS) {
      let old = null;
      try { old = JSON.parse(localStorage.getItem(key)); } catch { /* ignora */ }
      if (Array.isArray(old) && old.length) {
        for (const deck of old) {
          if (!cache.has(deck.id)) {
            cache.set(deck.id, deck);
            await Db.put('decks', { ...deck, userId });
          }
        }
      }
      try { localStorage.removeItem(key); } catch { /* ignora */ }
    }
  }

  async function init(uid) {
    userId = uid;
    const rows = await Db.allBy('decks', 'userId', uid);
    cache = new Map(rows.map(({ userId: _u, ...deck }) => [deck.id, deck]));
    await migrateLegacy();
  }

  // Decks de outro usuário (somente leitura, para ver o perfil de amigos).
  async function ofUser(uid) {
    if (uid === userId) return all();
    const rows = await Db.allBy('decks', 'userId', uid);
    return rows.map(({ userId: _u, ...d }) => d).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  const all = () => [...cache.values()].map((d) => structuredClone(d)).sort((a, b) => b.updatedAt - a.updatedAt);
  const get = (id) => (cache.has(id) ? structuredClone(cache.get(id)) : null);

  function upsert(deck) {
    const saved = { ...structuredClone(deck), updatedAt: Date.now() };
    cache.set(saved.id, saved);
    persist(saved);
  }

  // Copia preços para as cartas de um deck salvo sem mudar a data de atualização.
  function patchPrices(id, cards) {
    const deck = cache.get(id);
    if (!deck) return;
    const byId = new Map(cards.map((c) => [c.id, c]));
    deck.cards.forEach((c) => {
      if (c.price === undefined && byId.get(c.id)?.price !== undefined) c.price = byId.get(c.id).price;
    });
    persist(deck);
  }

  // Muda campos do deck salvo (ex.: visibilidade) sem mexer na data de atualização.
  function patch(id, fields) {
    const deck = cache.get(id);
    if (!deck) return;
    Object.assign(deck, fields);
    persist(deck);
  }

  function remove(id) {
    cache.delete(id);
    drop(id);
  }

  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function create(name) {
    const now = Date.now();
    const deck = { id: newId(), name, cards: [], createdAt: now, updatedAt: now };
    cache.set(deck.id, deck);
    persist(deck);
    return structuredClone(deck);
  }

  function duplicate(id) {
    const source = cache.get(id);
    if (!source) return null;
    const now = Date.now();
    const copy = {
      ...structuredClone(source),
      id: newId(),
      name: `${source.name} (cópia)`.slice(0, 40),
      createdAt: now,
      updatedAt: now,
    };
    cache.set(copy.id, copy);
    persist(copy);
    return structuredClone(copy);
  }

  // Restaura um deck exatamente como era (usado no "Desfazer").
  function restore(deck) {
    cache.set(deck.id, structuredClone(deck));
    persist(deck);
  }

  return { init, ofUser, all, get, upsert, patch, patchPrices, remove, create, duplicate, restore };
})();

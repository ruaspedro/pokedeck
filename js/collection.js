// Coleção de cartas do usuário logado (banco local, store "collection").
// Mesmo esquema do Store: carregada em memória no login, gravada em segundo plano.
// Uma entrada por carta e idioma: { key, userId, lang, qty, addedAt, ...resumo da carta (CardDetail.toEntry) }.
const Collection = (() => {
  let userId = null;
  let cache = new Map();
  const listeners = new Set();

  const keyOf = (lang, cardId) => `${userId}|${lang}|${cardId}`;
  const notify = () => listeners.forEach((fn) => fn());
  function fail() {
    UI.toast('Não foi possível salvar a coleção no banco local.', { type: 'error' });
  }

  async function init(uid) {
    userId = uid;
    const rows = await Db.allBy('collection', 'userId', uid);
    cache = new Map(rows.map((r) => [r.key, r]));
  }

  // Coleção de outro usuário (somente leitura).
  async function ofUser(uid) {
    if (uid === userId) return all();
    return Db.allBy('collection', 'userId', uid);
  }

  const all = () => [...cache.values()].sort((a, b) => b.addedAt - a.addedAt);
  const qtyOf = (cardId, lang) => cache.get(keyOf(lang, cardId))?.qty || 0;

  function setQty(entry, lang, qty) {
    const key = keyOf(lang, entry.id);
    if (qty <= 0) {
      cache.delete(key);
      Db.remove('collection', key).catch(fail);
    } else {
      const prev = cache.get(key);
      const row = { ...entry, key, userId, lang, qty, addedAt: prev?.addedAt || Date.now() };
      cache.set(key, row);
      Db.put('collection', row).catch(fail);
    }
    notify();
  }

  const add = (entry, lang, n = 1) => setQty(entry, lang, qtyOf(entry.id, lang) + n);

  function stats(rows = all()) {
    return {
      total: rows.reduce((n, r) => n + r.qty, 0),
      unique: rows.length,
    };
  }

  const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

  return { init, ofUser, all, qtyOf, setQty, add, stats, onChange };
})();

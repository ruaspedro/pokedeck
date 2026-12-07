// Banco local do PokeDeck (IndexedDB, dentro do navegador).
// Interface assíncrona e simples para poder trocar por um backend no futuro sem mexer nas telas.
const Db = (() => {
  const NAME = 'pokedeck';
  const LEGACY_NAME = 'pokedeckt'; // nome antigo do banco: os dados são copiados para o novo uma única vez
  const VERSION = 3;
  let dbPromise = null;

  function upgrade(db) {
    // Contas: chave "id"; índices únicos para login por usuário ou e-mail.
    if (!db.objectStoreNames.contains('users')) {
      const users = db.createObjectStore('users', { keyPath: 'id' });
      users.createIndex('username', 'usernameKey', { unique: true });
      users.createIndex('email', 'email', { unique: true });
    }
    // Chave/valor genérico (sessão, preferências).
    if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    // v2: decks e coleção de cartas, separados por usuário.
    if (!db.objectStoreNames.contains('decks')) {
      db.createObjectStore('decks', { keyPath: 'id' }).createIndex('userId', 'userId');
    }
    if (!db.objectStoreNames.contains('collection')) {
      // key = `${userId}|${lang}|${cardId}`
      db.createObjectStore('collection', { keyPath: 'key' }).createIndex('userId', 'userId');
    }
    // v3: listas de cartas do usuário (ex.: "Quero", "Para trocar").
    if (!db.objectStoreNames.contains('lists')) {
      db.createObjectStore('lists', { keyPath: 'id' }).createIndex('userId', 'userId');
    }
  }

  function open() {
    dbPromise ||= new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('Este navegador não tem suporte a banco local (IndexedDB).'));
        return;
      }
      const req = indexedDB.open(NAME, VERSION);
      let fresh = false;
      req.onupgradeneeded = (e) => { fresh = e.oldVersion === 0; upgrade(req.result); };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close(); // outra aba atualizou o banco
        // Banco recém-criado: traz os dados do banco com o nome antigo, se ele existir.
        (fresh ? migrateLegacy(db) : Promise.resolve()).then(() => resolve(db), () => resolve(db));
      };
      req.onerror = () => reject(req.error || new Error('Não foi possível abrir o banco local.'));
      req.onblocked = () => reject(new Error('Feche as outras abas do PokeDeck e recarregue a página.'));
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
    return dbPromise;
  }

  // Abre o banco antigo sem criá-lo: se ele não existe, o upgrade é cancelado e nada fica salvo.
  function openLegacy() {
    return new Promise((resolve) => {
      const req = indexedDB.open(LEGACY_NAME);
      req.onupgradeneeded = () => req.transaction.abort();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
  }

  // Copia tudo do banco antigo para o novo numa transação só; deu certo, apaga o antigo.
  async function migrateLegacy(db) {
    const old = await openLegacy();
    if (!old) return;
    const stores = [...old.objectStoreNames].filter((n) => db.objectStoreNames.contains(n));
    if (!stores.length) { old.close(); return; }
    const rows = {};
    const rtx = old.transaction(stores, 'readonly');
    await Promise.all(stores.map(async (n) => {
      const s = rtx.objectStore(n);
      const [keys, values] = await Promise.all([request(s.getAllKeys()), request(s.getAll())]);
      rows[n] = { keys, values, inline: !!s.keyPath };
    }));
    old.close();
    const wtx = db.transaction(stores, 'readwrite');
    const done = complete(wtx);
    for (const n of stores) {
      const s = wtx.objectStore(n), { keys, values, inline } = rows[n];
      values.forEach((v, i) => (inline ? s.put(v) : s.put(v, keys[i])));
    }
    await done;
    indexedDB.deleteDatabase(LEGACY_NAME);
  }

  const request = (req) => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  const complete = (tx) => new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });

  async function run(store, mode, op) {
    const db = await open();
    const tx = db.transaction(store, mode);
    const done = complete(tx);
    const result = await request(op(tx.objectStore(store)));
    await done;
    return result;
  }

  return {
    open,
    get: (store, key) => run(store, 'readonly', (s) => s.get(key)),
    getBy: (store, index, value) => run(store, 'readonly', (s) => s.index(index).get(value)),
    all: (store) => run(store, 'readonly', (s) => s.getAll()),
    allBy: (store, index, value) => run(store, 'readonly', (s) => s.index(index).getAll(value)),
    count: (store) => run(store, 'readonly', (s) => s.count()),
    put: (store, value, key) => run(store, 'readwrite', (s) => (key === undefined ? s.put(value) : s.put(value, key))),
    remove: (store, key) => run(store, 'readwrite', (s) => s.delete(key)),
  };
})();

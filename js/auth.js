// Contas e sessão, guardadas no banco local (Db / IndexedDB).
// A senha nunca é guardada em texto; fica um hash SHA-256 com salt aleatório.
const Auth = (() => {
  let user = null; // usuário logado em memória (Auth.current() é síncrono)

  class AuthError extends Error {
    constructor(message, field = null) {
      super(message);
      this.field = field;
    }
  }

  const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  const norm = (s) => String(s ?? '').trim().toLowerCase();

  async function hash(password, salt) {
    const data = new TextEncoder().encode(`${salt}:${password}`);
    if (crypto.subtle) return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
    // crypto.subtle só existe em contexto seguro (https, localhost, arquivo local).
    let h = 0x811c9dc5;
    for (const b of data) h = Math.imul(h ^ b, 0x01000193) >>> 0;
    return `fnv-${h.toString(16)}`;
  }

  const publicUser = ({ salt, hash: _h, usernameKey, ...u }) => u;

  // Conta de teste criada no banco local na primeira abertura, para quem for avaliar o site.
  // Fica fora das regras de cadastro (ex.: senha curta) e a senha aparece neste arquivo de propósito.
  const SEED_ACCOUNTS = [
    { username: 'teste', email: 'teste@pokedeck.local', password: '123' },
  ];

  async function seed() {
    for (const acc of SEED_ACCOUNTS) {
      const found = await Db.getBy('users', 'username', acc.username.toLowerCase());
      if (found) {
        // Conta criada antes da troca de nome (pokedeckt → pokedeck): atualiza só o e-mail.
        if (found.email !== acc.email && /@pokedeckt\.local$/.test(found.email || '')) { try { await Db.put('users', { ...found, email: acc.email }); } catch { /* e-mail novo já usado: fica o antigo */ } }
        continue;
      }
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      await Db.put('users', {
        id: `seed-${acc.username.toLowerCase()}`,
        username: acc.username,
        usernameKey: acc.username.toLowerCase(),
        email: acc.email,
        salt,
        hash: await hash(acc.password, salt),
        createdAt: Date.now(),
      });
    }
  }

  // Restaura a sessão salva. Chamado uma vez ao abrir o site.
  async function init() {
    await seed();
    const session = await Db.get('kv', 'session');
    const found = session && (await Db.get('users', session.userId));
    user = found ? publicUser(found) : null;
    return user;
  }

  const current = () => user;
  const hasAccounts = async () => (await Db.count('users')) > 0;

  async function startSession(record) {
    await Db.put('kv', { userId: record.id, at: Date.now() }, 'session');
    user = publicUser(record);
    return user;
  }

  async function login(identifier, password) {
    const id = norm(identifier);
    if (!id) throw new AuthError('Informe seu usuário ou e-mail.', 'identifier');
    if (!password) throw new AuthError('Informe sua senha.', 'password');
    const record = (await Db.getBy('users', 'username', id)) || (await Db.getBy('users', 'email', id));
    // Mensagem única para não revelar se o usuário existe.
    if (!record || (await hash(password, record.salt)) !== record.hash) {
      throw new AuthError('Usuário ou senha incorretos.', 'password');
    }
    return startSession(record);
  }

  async function register({ username, email, password }) {
    username = String(username ?? '').trim();
    email = norm(email);
    if (!/^[\w.-]{3,20}$/.test(username)) {
      throw new AuthError('Use de 3 a 20 caracteres: letras, números, ponto, hífen ou _.', 'username');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError('Digite um e-mail válido.', 'email');
    if (String(password ?? '').length < 6) throw new AuthError('A senha precisa ter pelo menos 6 caracteres.', 'password');

    if (await Db.getBy('users', 'username', username.toLowerCase())) {
      throw new AuthError('Esse nome de usuário já está em uso.', 'username');
    }
    if (await Db.getBy('users', 'email', email)) throw new AuthError('Já existe uma conta com esse e-mail.', 'email');

    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const record = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      username,
      usernameKey: username.toLowerCase(),
      email,
      salt,
      hash: await hash(password, salt),
      createdAt: Date.now(),
    };
    await Db.put('users', record);
    return startSession(record);
  }

  async function verifyRecovery(username, email) {
    const u = norm(username);
    const e = norm(email);
    if (!u) throw new AuthError('Informe o nome de usuário da conta.', 'recUsername');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new AuthError('Digite um e-mail válido.', 'recEmail');
    const record = await Db.getBy('users', 'username', u);
    // Mensagem única para não revelar qual dos campos existe no banco local.
    if (!record || norm(record.email) !== e) {
      throw new AuthError('Usuário e e-mail não conferem com nenhuma conta deste navegador.', 'recEmail');
    }
    return publicUser(record);
  }

  async function resetPassword({ username, email, password, confirm }) {
    const u = norm(username);
    const e = norm(email);
    const record = await Db.getBy('users', 'username', u);
    if (!record || norm(record.email) !== e) {
      throw new AuthError('Não foi possível confirmar a conta. Recomece a recuperação.', 'password');
    }
    if (String(password ?? '').length < 6) {
      throw new AuthError('A nova senha precisa ter pelo menos 6 caracteres.', 'password');
    }
    if (password !== confirm) {
      throw new AuthError('As senhas não coincidem. Digite novamente.', 'passwordConfirm');
    }
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    record.salt = salt;
    record.hash = await hash(password, salt);
    await Db.put('users', record);
    return publicUser(record);
  }

  async function logout() {
    await Db.remove('kv', 'session');
    user = null;
  }

  // ---------- Perfil ----------
  // Campos editáveis do perfil (o resto do registro é conta/senha).
  const PROFILE_FIELDS = ['displayName', 'pronouns', 'location', 'website', 'birthday', 'avatar', 'banner',
    'accent', 'about', 'aboutOpacity', 'sections', 'showcase', 'favPokemon', 'avatarHistory', 'bannerHistory', 'showcaseSpin', 'favoritesSpin', 'aboutSpin', 'aboutBg', 'aboutTitle', 'aboutHideTitle', 'bannerFit', 'avatarFit', 'accentTo', 'aboutBgTo', 'statsHidden'];
  const listeners = new Set();
  const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

  async function updateProfile(patch) {
    const record = await Db.get('users', user.id);
    PROFILE_FIELDS.forEach((k) => { if (k in patch) record[k] = patch[k]; });
    await Db.put('users', record);
    user = publicUser(record);
    listeners.forEach((fn) => fn(user));
    return user;
  }

  async function byUsername(name) {
    const r = await Db.getBy('users', 'username', String(name).toLowerCase());
    return r ? publicUser(r) : null;
  }
  async function byId(id) {
    const r = await Db.get('users', id);
    return r ? publicUser(r) : null;
  }
  const listUsers = async () => (await Db.all('users')).map(publicUser);

  // Amizade local (todas as contas estão neste navegador): adiciona ou remove dos dois lados.
  async function setFriend(otherId, on) {
    const [me, other] = await Promise.all([Db.get('users', user.id), Db.get('users', otherId)]);
    if (!other) return user;
    const toggle = (list = [], id) => (on ? [...new Set([...list, id])] : list.filter((x) => x !== id));
    me.friends = toggle(me.friends, otherId);
    other.friends = toggle(other.friends, me.id);
    await Db.put('users', me);
    await Db.put('users', other);
    user = publicUser(me);
    return user;
  }

  // Bloqueio: some da lista de amigos dos dois lados e nenhum dos dois vê o perfil do outro.
  async function setBlocked(otherId, on) {
    const [me, other] = await Promise.all([Db.get('users', user.id), Db.get('users', otherId)]);
    if (!other) return user;
    me.blocked = on ? [...new Set([...(me.blocked || []), otherId])] : (me.blocked || []).filter((x) => x !== otherId);
    if (on) {
      me.friends = (me.friends || []).filter((x) => x !== otherId);
      other.friends = (other.friends || []).filter((x) => x !== me.id);
      await Db.put('users', other);
    }
    await Db.put('users', me);
    user = publicUser(me);
    return user;
  }
  const iBlocked = (u) => !!u && (user?.blocked || []).includes(u.id);
  const blockedMe = (u) => !!u && !!user && (u.blocked || []).includes(user.id);
  const blockedBetween = (u) => iBlocked(u) || blockedMe(u);

  // Denúncia de um usuário: fica guardada no banco local (kv "reports") para a moderação.
  async function report({ targetId, reason, message }) {
    const all = (await Db.get('kv', 'reports')) || [];
    all.push({ id: Date.now().toString(36), from: user.id, target: targetId, reason, message, at: Date.now() });
    await Db.put('kv', all, 'reports');
  }

  return { AuthError, init, current, hasAccounts, login, register, verifyRecovery, resetPassword, logout, updateProfile, onChange, byUsername, byId, listUsers, setFriend, setBlocked, iBlocked, blockedMe, blockedBetween, report };
})();

// Perfil: capa com avatar "saindo" pela metade (Twitter), dados e "Editar perfil" no canto superior
// direito (Letterboxd), abas Profile / Collection / Decks / Lists / Friends / Stats (pkmn.gg) e a aba
// Profile customizável: cartas em destaque e Pokémon favoritos empilhados de um lado e "Sobre mim"
// (BBCode, como no MyAnimeList) do outro; dá para reordenar e esconder cada bloco.

// Partes do perfil reaproveitadas em outras telas (topo, amigos, BBCode, edição).
const ProfileUI = (() => {
  const { esc } = UI;

  const SECTIONS = {
    showcase: 'Cartas em destaque',
    favorites: 'Pokémon favoritos',
    about: 'Sobre mim',
  };
  const DEFAULT_SECTIONS = Object.keys(SECTIONS).map((id) => ({ id, visible: true }));
  const ACCENTS = ['#a3160b', '#d0731a', '#c9a227', '#3f8f3a', '#2f7fb8', '#5b4bb5', '#b4447e', '#5c6273'];

  // Seções salvas (só as que ainda existem) + as novas que faltarem.
  function sections(user) {
    const saved = Array.isArray(user.sections) ? user.sections.filter((s) => SECTIONS[s.id]) : [];
    const missing = DEFAULT_SECTIONS.filter((d) => !saved.some((s) => s.id === d.id));
    return [...saved, ...missing];
  }

  const name = (user) => user.displayName || user.username;

  // avatar === 'none': o usuário removeu a foto (fica só o espaço vazio).
  function avatar(user, cls = '') {
    if (user.avatar === 'none') return `<span class="avatar avatar-empty ${cls}" aria-hidden="true"></span>`;
    if (user.avatar) return `<span class="avatar ${cls}"><img src="${esc(user.avatar)}" alt="" style="${ImageFit.style(user.avatarFit)}"></span>`;
    return `<span class="avatar ${cls}" style="--av:${esc(user.accent || '#a3160b')};--av-ink:${UI.inkFor(user.accent || '#a3160b')}" aria-hidden="true">${esc(name(user)[0].toUpperCase())}</span>`;
  }

  const sprite = (id, shiny = false) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${shiny ? 'shiny/' : ''}${+id}.png`;

  // Blocos (usados nas seções e também dentro do "Sobre mim" via [showcase] e [favorites]).
  // Carrossel (gira sozinho, arrasta e pagina; ver js/carousel.js).
  const carousel = (cls, items, spin = true) => `<div class="carousel ${cls}" data-autoplay="${spin ? 1 : 0}"><div class="car-viewport"><div class="car-track">${items}</div></div></div>`;

  // spin: sobrescreve a opção de girar (usado pelos blocos dentro do "Sobre mim").
  function showcaseHtml(user, spin = user.showcaseSpin !== false) {
    const cards = user.showcase || [];
    if (!cards.length) return '<p class="muted small">Nenhuma carta em destaque.</p>';
    return carousel('car-cards', cards.map((c) => `<button type="button" class="car-item pf-card" data-card="${esc(c.id)}" data-lang="${esc(c.lang || 'pt')}" title="${esc(c.name)}"><img src="${esc(Api.image(c.image, 'high'))}" alt="${esc(c.name)}" loading="lazy" draggable="false"></button>`).join(''), spin);
  }

  // Pokémon favoritos: uma linha, só o sprite (o nome aparece ao passar o mouse).
  // max: limite de itens (10 no perfil; blocos do Sobre mim podem ter mais).
  function favoritesHtml(user, spin = user.favoritesSpin !== false, max = 10) {
    const fav = (user.favPokemon || []).slice(0, max);
    if (!fav.length) return '<p class="muted small">Nenhum Pokémon favorito.</p>';
    const mon = (p) => `<a class="car-item pf-mon" href="#/pokedex?n=${+p.id}" title="${esc(p.name)}${p.shiny ? ' (brilhante)' : ''}" aria-label="${esc(p.name)}" draggable="false"><img src="${sprite(p.id, p.shiny)}" alt="" loading="lazy" draggable="false"></a>`;
    return carousel('car-mons', fav.map(mon).join(''), spin);
  }

  return { SECTIONS, DEFAULT_SECTIONS, ACCENTS, sections, name, avatar, sprite, showcaseHtml, favoritesHtml };
})();

// Último perfil carregado: ao trocar de aba do mesmo perfil, o cabeçalho aparece na hora
// e só a área do conteúdo mostra a pokébola de carregamento.
let profileCache = null;

// Pokébola em pixel art girando (carregamento das abas).
const POKEBALL_LOADER = Loader.html();

// only: 'collection' mostra só a coleção (tela My Collection), igual à aba Collection do perfil.
function ProfileView(root, { username = null, tab = 'profile', only = null } = {}) {
  const { esc } = UI;
  const TABS = [['profile', 'Perfil'], ['collection', 'Coleção'], ['decks', 'Decks'], ['lists', 'Listas'], ['friends', 'Amigos'], ['stats', 'Estatísticas']];
  let alive = true, entered = false;
  let blocked = false; // perfil que eu bloqueei: só o cabeçalho, com Desbloquear
  let user = null, isMe = false, decks = [], collection = [], lists = [], friends = [], rates = null, likes = new Set();
  const monthYear = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
  if (tab === 'value') tab = 'stats';
  if (!TABS.some(([id]) => id === tab)) tab = 'profile';

  const base = () => (isMe ? '#/perfil' : `#/u/${encodeURIComponent(user.username)}`);

  async function load() {
    const me = Auth.current();
    user = username && username.toLowerCase() !== me.username.toLowerCase() ? await Auth.byUsername(username) : me;
    if (!alive) return;
    if (!user) {
      root.innerHTML = `<section class="page page-narrow"><div class="empty empty-hero"><h1>Usuário não encontrado</h1><p class="muted">Não existe ninguém com o usuário "${esc(username)}" neste navegador.</p><a class="btn btn-primary" href="#/perfil">Voltar ao meu perfil</a></div></section>`;
      return;
    }
    isMe = user.id === me.id;
    if (!isMe && Auth.blockedMe(user)) {
      root.innerHTML = `<section class="page page-narrow"><div class="empty empty-hero"><h1>Perfil indisponível</h1><p class="muted">Este perfil não está disponível para você.</p><a class="btn btn-primary" href="#/perfil">Voltar ao meu perfil</a></div></section>`;
      return;
    }
    blocked = !isMe && Auth.iBlocked(user);
    [decks, collection, lists, friends, rates, likes] = blocked ? [[], [], [], [], null, new Set()] : await Promise.all([
      Store.ofUser(user.id),
      Collection.ofUser(user.id),
      Lists.ofUser(user.id),
      Promise.all((user.friends || []).map((id) => Auth.byId(id))).then((l) => l.filter(Boolean)),
      Prices.rates(),
      Likes.ofUser(user.id),
    ]);
    if (!isMe) { decks = decks.filter((d) => d.visibility !== 'private'); lists = lists.filter((l) => l.visibility !== 'private'); }
    profileCache = { key: cacheKey, user, isMe, decks, collection, lists, friends, rates, likes };
    if (isMe) { // completa preços de decks antigos e redesenha
      Promise.all(decks.map(async (d) => { if (await Prices.backfill(d)) { Store.patchPrices(d.id, d.cards); return true; } return false; }))
        .then((r) => { if (alive && r.some(Boolean) && tab === 'decks') { decks = Store.all(); render(); } }).catch(() => {});
    }
    await tabDelay; // a pokébola aparece por um instante mesmo quando os dados chegam na hora
    if (alive) render();
  }

  // ---------- Cabeçalho ----------
  function header() {
    const st = Collection.stats(collection);
    const site = user.website && /^https?:\/\//i.test(user.website) ? user.website : null;
    const me = Auth.current();
    const amFriend = (me.friends || []).includes(user.id);
    const stat = (n, label, href) => `<a class="pf-stat" href="${base()}/${href}"><strong>${n}</strong><span>${label}</span></a>`;
    return `
      ${user.banner === 'none'
        ? '<div class="pf-banner pf-banner-empty"></div>'
        : user.banner
          ? `<div class="pf-banner pf-banner-img"><img src="${esc(user.banner)}" alt="" style="${ImageFit.style(user.bannerFit)}"></div>`
          : '<div class="pf-banner pf-banner-default"></div>'}
      <div class="pf-head">
        <div class="pf-ident">
          ${ProfileUI.avatar(user, 'avatar-xl pf-avatar')}
          <div class="pf-names">
            <h1>${esc(ProfileUI.name(user))}${user.pronouns ? ` <span class="pf-pronouns">${esc(user.pronouns)}</span>` : ''}</h1>
            <p class="muted">@${esc(user.username)}</p>
          </div>
        </div>
        <div class="pf-side">
          <div class="pf-actions">
            ${isMe
              ? '<button type="button" class="btn btn-primary btn-sm" data-action="edit">Editar perfil</button>'
              : blocked
                ? '<button type="button" class="btn btn-primary btn-sm" data-action="unblock">Desbloquear</button>'
                : `<button type="button" class="btn ${amFriend ? 'btn-danger' : 'btn-primary'} btn-sm" data-action="friend">${amFriend ? 'Remover amigo' : 'Adicionar amigo'}</button>
                   <button type="button" class="btn btn-danger btn-sm" data-action="block">Bloquear</button>
                   <button type="button" class="btn btn-ghost btn-sm" data-action="report">Reportar</button>`}
          </div>
          <div class="pf-stats">
            ${stat(st.total, 'Cartas', 'collection')}${stat(decks.length, 'Decks', 'decks')}${stat(lists.length, 'Listas', 'lists')}${stat(friends.length, 'Amigos', 'friends')}
          </div>
          <ul class="pf-meta">
            ${user.location ? `<li>${PixelIcons.icon('pin')} ${esc(user.location)}</li>` : ''}
            ${site ? `<li>${PixelIcons.icon('link')} <a href="${esc(site)}" target="_blank" rel="noopener nofollow">${esc(site.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a></li>` : ''}
            <li>${PixelIcons.icon('calendar')} Entrou em ${monthYear.format(new Date(user.createdAt))}</li>
          </ul>
        </div>
      </div>
      <nav class="pf-tabs" aria-label="Seções do perfil">
        ${TABS.map(([id, label]) => `<a href="${base()}${id === 'profile' ? '' : `/${id}`}" ${id === tab ? 'aria-current="page"' : ''}>${label}</a>`).join('')}
        ${isMe && tab === 'profile' ? '<span class="pf-tabs-end"><button type="button" class="btn btn-primary btn-sm" data-action="edit-layout">Editar</button></span>' : ''}
      </nav>`;
  }

  // ---------- Aba Profile (customizável) ----------
  function block(id) {
    const title = ProfileUI.SECTIONS[id];
    if (id === 'about') {
      const body = user.about ? `<div class="bb">${BBCode.render(user.about)}</div>` : '';
      // Opacidade do fundo escolhida pelo dono (0 a 100%); sem valor, usa o fundo padrão dos painéis.
      const bg = /^#[0-9a-f]{6}$/i.test(user.aboutBg || '') ? user.aboutBg : null;
      const bg2 = /^#[0-9a-f]{6}$/i.test(user.aboutBgTo || '') ? user.aboutBgTo : null;
      const vars = [Number.isFinite(user.aboutOpacity) ? `--about-a:${user.aboutOpacity / 100}` : '', bg ? `--about-bg:${bg}` : '', bg2 ? `--about-bg2:${bg2}` : ''].filter(Boolean).join(';');
      const alpha = vars ? ` has-alpha" style="${vars}` : '';
      // Título editável (ou escondido) pelo dono.
      // Mesmo cabeçalho dos outros blocos: o botão de pausar dos carrosséis do texto fica ao lado do título.
      const head = user.aboutHideTitle ? '' : `<div class="pf-section-head"><h2 class="px-title">${esc((user.aboutTitle || '').trim() || title)}</h2></div>`;
      return `<section class="pf-section pf-about${alpha}">${head}${body}</section>`;
    }
    const html = id === 'showcase' ? ProfileUI.showcaseHtml(user) : ProfileUI.favoritesHtml(user);
    const add = isMe ? `<button type="button" class="link-btn small" data-action="edit-highlights">Adicionar</button>` : '';
    return `<section class="pf-section"><div class="pf-section-head"><h2 class="px-title">${title}</h2>${add}</div>${html}</section>`;
  }

  function profileTab() {
    const secs = ProfileUI.sections(user).filter((s) => s.visible);
    const about = secs.find((s) => s.id === 'about');
    const others = secs.filter((s) => s.id !== 'about');
    const edit = '';
    if (!secs.length) {
      return `<div class="pf-section pf-empty-blocks"><p class="pf-empty-title">Este perfil não mostra nenhum bloco.</p></div>`;
    }
    // Dois lados: blocos empilhados de um lado e "Sobre mim" do outro. A ordem escolhida decide o lado.
    if (about && others.length) {
      const aboutFirst = secs.indexOf(about) === 0;
      const stack = `<div class="pf-stack">${others.map((s) => block(s.id)).join('')}</div>`;
      return `${edit}<div class="pf-split ${aboutFirst ? 'about-left' : ''}">${aboutFirst ? block('about') + stack : stack + block('about')}</div>`;
    }
    return `${edit}<div class="pf-stack pf-full">${secs.map((s) => block(s.id)).join('')}</div>`;
  }

  // ---------- Aba Collection ----------
  // Filtros no estilo das listas do Letterboxd: total à esquerda; busca e filtros em texto curto à direita.
  const { TYPE_NAMES, typePt, typeIn, CAT_NAMES, catPt, catIn, GEN_TOP, genOf, setOf } = CardFilters;

  // type, gen, set e lang aceitam várias escolhas (listas com caixinhas).
  // show: 'have' (tenho) e/ou 'missing' (não tenho); nenhuma ou as duas = todas.
  const col = { q: '', cat: [], type: [], gen: [], set: [], ill: [], lang: [], sort: 'added_new', show: ['have'] };
  const MULTI = ['cat', 'type', 'gen', 'set', 'ill', 'lang', 'show'];
  const haveMiss = () => col.show;
  const onlyLiked = () => !!col.liked;
  const isLiked = (c) => (isMe ? Likes.has(c.id, c.lang || 'pt') : likes.has(`${c.lang || 'pt'}|${c.id}`));
  const showsOwned = () => !haveMiss().length || haveMiss().includes('have');
  const showsMissing = () => !haveMiss().length || haveMiss().includes('missing');
  const showIsDefault = () => col.show.length === 1 && col.show[0] === 'have';
  let reopen = null; // filtro que estava aberto antes de redesenhar a tela
  // Data de lançamento de cada coleção (TCGdex), para ordenar por coleção mais nova/antiga.
  const releases = new Map(); // `${lang}|${setId}` → 'AAAA-MM-DD' ('' se não tiver)
  function loadReleases(cards) {
    const want = [...new Set(cards.map((c) => `${c.lang || 'pt'}|${setOf(c.id)}`))].filter((k) => !releases.has(k));
    if (!want.length) return;
    want.forEach((k) => releases.set(k, null)); // pendente
    Promise.all(want.map(async (k) => {
      const [lang, id] = k.split('|');
      try { releases.set(k, (await Api.set(id, lang)).releaseDate || ''); } catch {
        try { releases.set(k, (await Api.set(id, 'en')).releaseDate || ''); } catch { releases.set(k, ''); }
      }
    })).then(() => { if (alive && tab === 'collection' && col.sort.startsWith('release')) refreshCollection(); });
  }
  const releaseOf = (c) => releases.get(`${c.lang || 'pt'}|${setOf(c.id)}`) || '';
  let setsCache = null, missing = { key: '', cards: [], loading: false, error: '' };

  function loadSets() {
    if (setsCache) return;
    setsCache = [];
    Api.sets('pt').then((list) => { setsCache = [...list].reverse(); if (alive && tab === 'collection') refreshCollection(); }).catch(() => {});
  }

  function ownedRows() {
    let rows = collection.filter((r) => (!col.lang.length || col.lang.includes(r.lang))
      && (!col.q || r.name.toLowerCase().includes(col.q))
      && (!col.set.length || col.set.includes(setOf(r.id)))
      && (!col.cat.length || col.cat.includes(catPt.get(r.category)))
      && (!onlyLiked() || isLiked(r))
      && (!col.ill.length || col.ill.includes(r.illustrator))
      && (!col.type.length || (r.types || []).some((t) => col.type.includes(typePt.get(t))))
      && (!col.gen.length || col.gen.includes(String(genOf(r)))));
    const price = (r) => Prices.unitBRL(r.price, rates);
    const sorters = {
      added_new: (x, y) => (y.addedAt || 0) - (x.addedAt || 0),
      added_old: (x, y) => (x.addedAt || 0) - (y.addedAt || 0),
      release_new: (x, y) => (releaseOf(y) || '0').localeCompare(releaseOf(x) || '0'),
      release_old: (x, y) => (releaseOf(x) || '9').localeCompare(releaseOf(y) || '9'),
      expensive: (x, y) => (price(y) ?? -1) - (price(x) ?? -1),
      cheap: (x, y) => (price(x) ?? Infinity) - (price(y) ?? Infinity),
      name: (x, y) => x.name.localeCompare(y.name),
      name_desc: (x, y) => y.name.localeCompare(x.name),
    };
    if (col.sort.startsWith('release')) loadReleases(rows);
    return rows.sort(sorters[col.sort] || sorters.added_new);
  }

  // "Não tenho": busca na TCGdex as cartas da coleção escolhida (ou do nome) e tira as que já estão na coleção.
  async function loadMissing() {
    const langs = col.lang.length ? col.lang : ['pt'];
    const key = JSON.stringify([langs, col.set, col.q, col.type, col.cat]);
    if (missing.key === key) return;
    missing = { key, cards: [], loading: true, error: '' };
    setTimeout(refreshCollection);
    try {
      // Uma busca por idioma; vários valores no mesmo filtro vão juntos ("a|b", aceito pela TCGdex).
      const results = await Promise.all(langs.map(async (lang) => {
        const type = col.type.map((t) => typeIn(t, lang)).filter(Boolean).join('|');
        if (col.type.length && !type) return []; // idioma sem tradução para os tipos
        const category = col.cat.map((c) => catIn(c, lang)).filter(Boolean).join('|');
        try {
          return (await Api.searchCards({ name: col.q, set: col.set.join('|'), type, category, lang, perPage: 300 })).map((c) => ({ ...c, lang }));
        } catch { return []; }
      }));
      if (missing.key !== key) return;
      const owned = new Set(collection.map((r) => `${r.lang}|${r.id}`));
      const seen = new Set();
      missing.cards = results.flat().filter((c) => {
        const k = `${c.lang}|${c.id}`;
        if (owned.has(k) || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    } catch (err) {
      if (missing.key === key) missing.error = err.message;
    }
    if (missing.key === key) { missing.loading = false; if (alive && tab === 'collection') refreshCollection(); }
  }

  const opt = (v, label, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
  const sopt = (v, label, cur, pair, dir, group = label) => `<option value="${esc(v)}" data-pair="${pair}" data-dir="${dir}" data-label="${esc(group)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`; // par do menu Ordem (▼/▲)
  const mopt = (v, label, list) => `<option value="${esc(v)}" ${list.includes(String(v)) ? 'selected' : ''}>${esc(label)}</option>`;

  // Menu "⋮" de uma carta da galeria: preço para todos; quantidade e excluir só no próprio perfil.
  let openMenu = null; // key da carta com o menu aberto (continua aberto depois de redesenhar)
  function tileMenu(r) {
    const unit = Prices.unitBRL(r.price, rates);
    const price = unit != null
      ? `<div class="tm-price"><strong>${Prices.money(unit)}</strong> <span class="muted small">por cópia</span></div>${r.qty > 1 ? `<div class="muted small">${r.qty} cópias ≈ ${Prices.money(unit * r.qty)}</div>` : ''}`
      : '<div class="muted small">Sem preço disponível.</div>';
    const edit = isMe ? `
      <div class="tm-qty">
        <button type="button" class="tm-step" data-tm-step="-1" aria-label="Remover 1 cópia de ${esc(r.name)}">${Icons.minus}</button>
        <input type="number" class="tm-input" min="0" max="999" value="${r.qty}" data-tm-qty aria-label="Quantidade de ${esc(r.name)}">
        <button type="button" class="tm-step" data-tm-step="1" aria-label="Adicionar 1 cópia de ${esc(r.name)}">${Icons.plus}</button>
      </div>
      <div class="tm-row">
        <button type="button" class="tm-tog ${Likes.has(r.id, r.lang) ? 'is-on' : ''}" data-tm-like aria-pressed="${Likes.has(r.id, r.lang)}">${PixelIcons.icon('heart')} ${Likes.has(r.id, r.lang) ? 'Curtida' : 'Curtir'}</button>
        <button type="button" class="tm-tog ${Lists.inBuylist(r.id, r.lang) ? 'is-on' : ''}" data-tm-buy aria-pressed="${Lists.inBuylist(r.id, r.lang)}" title="${Lists.inBuylist(r.id, r.lang) ? 'Tirar da lista de compras' : 'Pôr na lista de compras'}">${PixelIcons.icon('cart')} ${Lists.inBuylist(r.id, r.lang) ? 'Nas compras' : 'Comprar'}</button>
      </div>
      <button type="button" class="tm-del" data-tm-del>${Icons.trash} Excluir da coleção</button>` : '';
    return `<div class="tile-menu" role="dialog" aria-label="Opções de ${esc(r.name)}">${price}${edit}</div>`;
  }

  function tile(r, have) {
    const open = have && openMenu === r.key;
    return `
      <article class="tile ${have ? '' : 'is-missing'} ${open ? 'menu-open' : ''}" data-card="${esc(r.id)}" data-lang="${esc(r.lang)}" ${have ? `data-key="${esc(r.key)}"` : ''}>
        <button type="button" class="tile-img" aria-label="Ver ${esc(r.name)}"><img loading="lazy" src="${esc(Api.image(r.image))}" alt=""></button>
        ${have ? `<span class="qty-badge">${r.qty}×</span>` : '<span class="miss-badge">não tenho</span>'}
        <div class="tile-foot">
          <span class="tile-name" title="${esc(r.name)}">${esc(r.name)}</span><span class="lang-chip">${esc(r.lang)}</span>
          ${have ? `<button type="button" class="tile-dots" data-tm-toggle aria-label="Mais opções para ${esc(r.name)}" aria-expanded="${open}">${PixelIcons.icon('dots')}</button>` : ''}
        </div>
        ${open ? tileMenu(r) : ''}
      </article>`;
  }

  const view = () => (isMe ? Settings.get('colView') : viewOther) || 'grid';
  let viewOther = 'grid';

  function collectionSummary() {
    const st = Collection.stats(collection);
    const value = collection.reduce((n, r) => n + (Prices.unitBRL(r.price, rates) || 0) * r.qty, 0);
    return `<strong>${st.total}</strong> cartas · <strong>${st.unique}</strong> únicas${rates ? ` · ≈ <strong>${Prices.money(value)}</strong>` : ''}`;
  }

  // Linha da visualização em lista (no próprio perfil, com quantidade e remover).
  function row(r, have) {
    const unit = Prices.unitBRL(r.price, rates);
    const meta = [r.setName, r.rarity && r.rarity !== 'None' ? r.rarity : ''].filter(Boolean).map(esc).join(' · ');
    return `
      <li class="col-row ${have ? '' : 'is-missing'}" data-card="${esc(r.id)}" data-lang="${esc(r.lang)}" ${have ? `data-key="${esc(r.key)}"` : ''}>
        <button type="button" class="row-thumb" aria-label="Ver ${esc(r.name)}"><img src="${esc(Api.image(r.image))}" alt="" loading="lazy"></button>
        <div class="row-text">
          <span class="row-name">${esc(r.name)}</span>
          <span class="row-sub muted small">${meta ? `${meta} · ` : ''}<span class="lang-chip">${esc(r.lang)}</span></span>
        </div>
        <span class="col-price small">${!have ? '<span class="miss-tag">não tenho</span>' : unit != null ? `${Prices.money(unit)} un.` : '<span class="muted">sem preço</span>'}</span>
        ${have && isMe ? `
          <div class="stepper">
            <button type="button" data-step="-1" aria-label="Remover 1 cópia de ${esc(r.name)}">${Icons.minus}</button>
            <output>${r.qty}</output>
            <button type="button" data-step="1" aria-label="Adicionar 1 cópia de ${esc(r.name)}">${Icons.plus}</button>
          </div>
          <button type="button" class="icon-btn icon-btn-danger" data-col-remove aria-label="Tirar ${esc(r.name)} da coleção">${Icons.trash}</button>`
        : have ? `<span class="col-qty">${r.qty}×</span>` : ''}
      </li>`;
  }

  function collectionTab() {
    loadSets();
    const langs = [...new Set(collection.map((r) => r.lang))];
    const sets = setsCache || [];
    const showMissing = showsMissing();
    const needScope = showMissing && !col.set.length && !col.q;
    if (showMissing && !needScope) loadMissing();
    const owned = showsOwned() ? ownedRows() : [];
    let miss = showMissing && !needScope ? missing.cards.filter((c) => (!col.gen.length || col.gen.includes(String(genOf(c)))) && (!onlyLiked() || isLiked(c))) : [];
    if (col.sort.startsWith('release') && miss.length) {
      loadReleases(miss);
      const dir = col.sort === 'release_new' ? -1 : 1;
      miss = [...miss].sort((x, y) => dir * (releaseOf(x) || (dir < 0 ? '0' : '9')).localeCompare(releaseOf(y) || (dir < 0 ? '0' : '9')));
    }
    const total = owned.length + miss.length;
    const active = col.q || col.liked || ['cat', 'type', 'gen', 'set', 'ill', 'lang'].some((k) => col[k].length) || !showIsDefault();

    const bar = `
      <div class="lb-bar">
        <div class="lb-top">
          <span class="lb-count" aria-live="polite"><strong>${total}</strong> ${total === 1 ? 'carta' : 'cartas'}</span>
          <button type="button" class="lb-clear ${active ? '' : 'is-idle'}" data-col-clear ${active ? '' : 'tabindex="-1" aria-hidden="true"'}>${Icons.x} Limpar filtros</button>
        </div>
        <div class="lb-filters">
          <label class="lb-search">${PixelIcons.icon('search')}<input type="search" data-col-q value="${esc(col.q)}" placeholder="Buscar" aria-label="Filtrar pelo nome"></label>
          <select class="lb-filter" multiple data-col="cat" data-label="Categoria" aria-label="Categoria">${Object.keys(CAT_NAMES).map((c) => mopt(c, c, col.cat)).join('')}</select>
          <select class="lb-filter" multiple data-col="type" data-label="Tipo" aria-label="Tipo">${Object.keys(TYPE_NAMES).map((t) => mopt(t, t, col.type)).join('')}</select>
          <select class="lb-filter" multiple data-col="gen" data-label="Geração" aria-label="Geração">${GEN_TOP.map((_, i) => mopt(String(i + 1), `Geração ${i + 1}`, col.gen)).join('')}</select>
          <select class="lb-filter" multiple data-col="set" data-label="Expansão" aria-label="Expansão">${sets.map((st) => mopt(st.id, (st.name || st.id).trim(), col.set)).join('')}</select>
          <select class="lb-filter" multiple data-col="ill" data-label="Ilustrador" aria-label="Ilustrador">${[...new Set([...col.ill, ...collection.map((r) => r.illustrator).filter(Boolean)])].sort((a, b) => a.localeCompare(b)).map((n) => mopt(n, n, col.ill)).join('')}</select>
          <select class="lb-filter" multiple data-col="lang" data-label="Idioma" aria-label="Idioma">${[...new Set([...langs, ...(showMissing ? Object.keys(Api.LANGS) : []), ...col.lang])].map((l) => mopt(l, Api.LANGS[l] || l, col.lang)).join('')}</select>
          <select class="lb-filter" multiple data-col="show" data-label="Coleção" data-default="have" aria-label="Coleção">${mopt('have', 'tenho', col.show)}${mopt('missing', 'não tenho', col.show)}</select>
          <select class="lb-filter lb-sort" data-col="sort" data-static="Ordem" data-sort-toggle aria-label="Ordenar">${sopt('release_new', 'mais nova', col.sort, 'release', 'desc')}${sopt('release_old', 'mais antiga', col.sort, 'release', 'asc', 'mais nova')}${sopt('added_new', 'adicionadas recentemente', col.sort, 'added', 'desc')}${sopt('added_old', 'adicionadas há mais tempo', col.sort, 'added', 'asc', 'adicionadas recentemente')}${sopt('expensive', 'mais caras', col.sort, 'price', 'desc')}${sopt('cheap', 'mais baratas', col.sort, 'price', 'asc', 'mais caras')}${sopt('name', 'nome (A–Z)', col.sort, 'name', 'desc', 'nome')}${sopt('name_desc', 'nome (Z–A)', col.sort, 'name', 'asc', 'nome')}</select>
          <span class="lb-view" role="group" aria-label="Visualização">
            <button type="button" class="lb-view-btn ${view() === 'grid' ? 'is-on' : ''}" data-col-view="grid" aria-pressed="${view() === 'grid'}" aria-label="Visualização em galeria" title="Galeria">${PixelIcons.icon('viewGrid')}</button>
            <button type="button" class="lb-view-btn ${view() === 'list' ? 'is-on' : ''}" data-col-view="list" aria-pressed="${view() === 'list'}" aria-label="Visualização em lista" title="Lista">${PixelIcons.icon('viewList')}</button>
          </span>
          <button type="button" class="lb-like ${col.liked ? 'is-on' : ''}" data-col-liked aria-pressed="${!!col.liked}" aria-label="Só as cartas que curti" title="${col.liked ? 'Mostrando só as curtidas' : 'Só as cartas que curti'}">${PixelIcons.icon('heart')}</button>
        </div>
      </div>`;

    let body;
    if (needScope && !showsOwned()) {
      body = '<div class="empty"><p><strong>Escolha uma coleção ou busque um nome</strong></p><p class="muted">Para mostrar as cartas que você ainda não tem.</p></div>';
    } else if (total) {
      body = view() === 'list'
        ? `<ul class="col-list">${owned.map((r) => row(r, true)).join('')}${miss.map((c) => row(c, false)).join('')}</ul>`
        : `<div class="card-grid col-grid">${owned.map((r) => tile(r, true)).join('')}${miss.map((c) => tile(c, false)).join('')}</div>`;
    } else if (showMissing && missing.loading) {
      body = '<div class="detail-loading"><div class="spinner"></div></div>';
    } else {
      body = `<div class="empty"><p><strong>${missing.error ? esc(missing.error) : collection.length ? 'Nada com esses filtros.' : 'Coleção vazia.'}</strong></p>${isMe && !collection.length ? '<a class="btn btn-primary" href="#/tcg">Adicionar cartas pelo TCG</a>' : ''}</div>`;
    }
    const note = '';
    const loadingMore = showMissing && !needScope && missing.loading && total ? '<p class="muted small lb-note">Buscando as que faltam…</p>' : '';
    return `<h2 class="sr-only">Coleção</h2>${bar}<div class="lb-results">${note}${loadingMore}${body}</div>`;
  }

  // Atualiza só o total, o "Limpar filtros", as opções que mudaram e os resultados — sem redesenhar a barra
  // (a lista de filtros aberta continua aberta e no mesmo lugar).
  function refreshCollection() {
    const body = root.querySelector('.pf-body[data-tab="collection"]');
    if (!body || !body.querySelector('.lb-bar')) { render(); return; }
    const tmp = document.createElement('div');
    tmp.innerHTML = collectionTab();
    body.querySelector('.lb-count').innerHTML = tmp.querySelector('.lb-count').innerHTML;
    const clr = body.querySelector('.lb-clear'), nclr = tmp.querySelector('.lb-clear');
    clr.className = nclr.className;
    ['tabindex', 'aria-hidden'].forEach((a) => (nclr.hasAttribute(a) ? clr.setAttribute(a, nclr.getAttribute(a)) : clr.removeAttribute(a)));
    tmp.querySelectorAll('select[data-col]').forEach((ns) => {
      const s = body.querySelector(`select[data-col="${ns.dataset.col}"]`);
      if (s && s.innerHTML !== ns.innerHTML && !s.closest('.pxs.is-open')) s.innerHTML = ns.innerHTML;
    });
    body.querySelector('.lb-results').innerHTML = tmp.querySelector('.lb-results').innerHTML;
  }

  // ---------- Abas Decks e Listas: busca à esquerda; quantidade, Ordem e "Novo" à direita ----------
  const nrm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  // Bate no nome, na descrição ou no nome de alguma carta do deck/lista.
  const matchQ = (x, q) => !q || nrm(x.name).includes(q) || nrm(x.description).includes(q) || x.cards.some((c) => nrm(c.name).includes(q));
  const searchBox = (kind, q, label) => `<label class="lb-search">${PixelIcons.icon('search')}<input type="search" data-${kind}-q value="${esc(q)}" placeholder="Buscar" aria-label="${label}"></label>`;
  const countHtml = (n, one, many) => `<span class="lb-count pf-deck-count" aria-live="polite"><span><strong>${n}</strong> ${n === 1 ? one : many}</span></span>`;

  let deckSort = 'updated_new', deckQ = '';
  function deckResults() {
    const shown = decks.filter((d) => matchQ(d, nrm(deckQ.trim())));
    const html = shown.length
      ? `<div class="deck-grid">${DeckCards.sort(shown, deckSort, rates).map((d) => DeckCards.card(d, { rates, editable: isMe })).join('')}</div>`
      : `<div class="empty"><p><strong>Nenhum deck encontrado para “${esc(deckQ.trim())}”.</strong></p></div>`;
    return { n: shown.length, html };
  }
  function decksTab() {
    const sortSel = `<select class="lb-filter lb-sort" data-deck-sort data-static="Ordem" data-sort-toggle aria-label="Ordenar decks">${Object.entries(DeckCards.SORTS).map(([k, [label, , pair, dir, group]]) => sopt(k, label, deckSort, pair, dir, group)).join('')}</select>`;
    const add = isMe ? `<button type="button" class="btn btn-primary btn-sm" data-action="new-deck">${Icons.plus} Novo deck</button>` : '';
    const r = deckResults();
    const bar = `<h2 class="sr-only">Decks</h2><div class="lb-bar pf-deck-bar">${searchBox('deck', deckQ, 'Buscar decks pelo nome ou por uma carta')}<div class="pf-deck-tools">${countHtml(r.n, 'deck', 'decks')}${sortSel}${add}</div></div>`;
    if (!decks.length) {
      return `${bar}<div class="empty empty-hero">
        <svg viewBox="0 0 32 32" class="empty-ball" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 16h9m10 0h9" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
        <h2>${isMe ? 'Nenhum deck por aqui ainda' : 'Nenhum deck'}</h2>
        ${isMe ? `<p class="muted">Crie seu primeiro deck, busque cartas pelo nome e acompanhe a contagem até chegar a 60.</p>
        <div class="row-gap">
          <button type="button" class="btn btn-primary" data-action="new-deck">${Icons.plus} Criar meu primeiro deck</button>
          <a class="btn btn-ghost" href="#/regras">${Icons.book} Ver regras de montagem</a>
        </div>` : ''}
      </div>`;
    }
    return `${bar}<div class="pf-deck-results">${r.html}</div>`;
  }

  // ---------- Aba Lists (mesmo formato dos decks) ----------
  let listSort = 'updated_new', listQ = '';
  function listResults() {
    // A Lista de compras e as Curtidas ficam sempre primeiro.
    const rank = (l) => (l.system === 'buylist' ? 2 : l.system === 'likes' ? 1 : 0);
    const shown = lists.filter((l) => matchQ(l, nrm(listQ.trim())));
    const html = shown.length
      ? `<div class="deck-grid">${DeckCards.sort(shown, listSort, rates).sort((x, y) => rank(y) - rank(x)).map((l) => DeckCards.listCard(l, { rates, editable: isMe })).join('')}</div>`
      : `<div class="empty"><p><strong>Nenhuma lista encontrada para “${esc(listQ.trim())}”.</strong></p></div>`;
    return { n: shown.length, html };
  }
  function listsTab() {
    const sortSel = `<select class="lb-filter lb-sort" data-list-sort data-static="Ordem" data-sort-toggle aria-label="Ordenar listas">${Object.entries(DeckCards.SORTS).map(([k, [label, , pair, dir, group]]) => sopt(k, label, listSort, pair, dir, group)).join('')}</select>`;
    const add = isMe ? `<button type="button" class="btn btn-primary btn-sm" data-action="new-list">${Icons.plus} Nova lista</button>` : '';
    const r = listResults();
    const bar = `<h2 class="sr-only">Listas</h2><div class="lb-bar pf-deck-bar">${searchBox('list', listQ, 'Buscar listas pelo nome ou por uma carta')}<div class="pf-deck-tools">${countHtml(r.n, 'lista', 'listas')}${sortSel}${add}</div></div>`;
    if (!lists.length) return `${bar}<div class="empty"><p><strong>Nenhuma lista.</strong></p></div>`;
    return `${bar}<div class="pf-deck-results">${r.html}</div>`;
  }
  // Digitar na busca troca só os cartões e a quantidade (o campo não perde o foco).
  function refreshDeckList(kind) {
    const box = root.querySelector('.pf-deck-results');
    if (!box) return;
    const r = kind === 'deck' ? deckResults() : listResults();
    box.innerHTML = r.html;
    const c = root.querySelector('.pf-deck-count');
    if (c) c.outerHTML = kind === 'deck' ? countHtml(r.n, 'deck', 'decks') : countHtml(r.n, 'lista', 'listas');
  }

  // ---------- Aba Friends ----------
  function friendsTab() {
    const list = friends.length
      ? `<div class="pf-friends">${friends.map((f) => `
          <a class="pf-friend" href="#/u/${encodeURIComponent(f.username)}">${ProfileUI.avatar(f, 'avatar-md')}<span><strong>${esc(ProfileUI.name(f))}</strong><br><span class="muted small">@${esc(f.username)}</span></span></a>`).join('')}</div>`
      : `<div class="empty"><p><strong>${isMe ? 'Você ainda não adicionou amigos.' : 'Nenhum amigo por aqui.'}</strong></p>${isMe ? '<p class="muted">Visite o perfil de outros usuários para adicioná-los como amigos.</p>' : ''}</div>`;
    return `<h2 class="sr-only">Amigos</h2>${list}`;
  }

  // ---------- Aba Stats ----------
  function statsTab() {
    const data = { collection, decks, rates, owner: user.id, isMe };
    const tools = isMe ? `<div class="pf-stats-bar"><button type="button" class="btn btn-ghost btn-sm" data-action="stats-custom">${PixelIcons.icon('cog')} Escolher quadros</button></div>` : '';
    const note = !rates ? '<p class="muted small">Cotação indisponível: valores em reais não puderam ser calculados.</p>' : '';
    const body = StatsUI.tab(data, user.statsHidden || []);
    return `${tools}${note}${body || '<div class="empty"><p><strong>Nenhum quadro de estatística escolhido.</strong></p></div>'}`;
  }

  // Escolher quais cards aparecem na aba Stats (e ver a tag de cada um para o Sobre mim).
  function statsCustom() {
    const hidden = new Set(user.statsHidden || []);
    const m = UI.openModal({
      title: 'Quadros de estatísticas',
      body: `<div class="st-pick">
        <p class="dk-hint">Marque os quadros que aparecem na aba Estatísticas. Qualquer um deles também pode ir para o seu Sobre mim com a tag ao lado.</p>
        ${StatsUI.CARDS.map(([id, label]) => `<label class="st-row"><input type="checkbox" data-st="${id}" ${hidden.has(id) ? '' : 'checked'}><span>${esc(label)}</span><code>[stats=${id}]</code></label>`).join('')}
        <p class="dk-hint">Os 4 números juntos: <code>[stats=kpis]</code></p>
      </div>`,
      footer: '<button type="button" class="btn btn-ghost" data-close>Fechar</button><button type="button" class="btn btn-primary btn-save" data-ok>Salvar</button>',
    });
    // Salvar grava e deixa a janela aberta (a aba Estatísticas atrás já mostra a escolha).
    m.foot.querySelector('[data-ok]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      const off = [...m.body.querySelectorAll('[data-st]')].filter((c) => !c.checked).map((c) => c.dataset.st);
      try { await Auth.updateProfile({ statsHidden: off }); UI.toast('Quadros salvos.', { type: 'success', timeout: 1800 }); }
      catch { UI.toast('Não foi possível salvar.', { type: 'error' }); }
      btn.disabled = false;
    });
  }

  // loading: mostra o cabeçalho e a pokébola no lugar do conteúdo (troca de aba).
  // O conteúdo é refeito com innerHTML: o controle que estava focado (aba, +/−, curtir…) volta a ter o foco no HTML novo.
  function render(loading = false) {
    UI.keepFocus(root, () => draw(loading));
  }

  function draw(loading) {
    const accent = blocked ? Settings.DEFAULT_SITE_COLOR : user.accent || '#a3160b'; // bloqueado: cores padrão do site
    const body = loading
      ? `<div class="pf-loading" style="min-height:${keepH}px">${POKEBALL_LOADER}</div>`
      : blocked
        ? `<div class="empty"><p><strong>Você bloqueou ${esc(ProfileUI.name(user))}.</strong></p><p class="muted">Vocês não veem o perfil um do outro e não podem se adicionar como amigos. Desbloqueie para ver o perfil de novo.</p></div>`
        : { profile: profileTab, collection: collectionTab, decks: decksTab, lists: listsTab, friends: friendsTab, stats: statsTab }[tab]();
    const top = only === 'collection'
      ? `<div class="page-head"><div><h1 class="px-h1">Minha coleção</h1><p class="muted">${collectionSummary()}</p></div><a class="btn btn-primary" href="#/tcg">${Icons.plus} Adicionar cartas</a></div>`
      : header();
    const accentTo = blocked ? Settings.DEFAULT_SITE_TO : /^#[0-9a-f]{6}$/i.test(user.accentTo || '') ? user.accentTo : null;
    const al = (c) => `color-mix(in srgb, ${c} calc(var(--btn-a, 1) * 100%), transparent)`; // opacidade dos botões
    const accentBg = `linear-gradient(to bottom, ${al(accent)}, ${al(accentTo || accent)})`;
    const accentInk = UI.inkFor(accentTo ? ColorPicker.mix(accent, accentTo) : accent);
    const style = `--accent:${esc(accent)};--accent-bg:${esc(accentBg)};--accent-ink:${accentInk}`;
    const bodyCls = `pf-body ${!loading && !entered ? 'pf-enter' : ''}`;
    // Cabeçalho sem a barra de abas (é o que muda entre uma aba e outra).
    const navRe = /<nav class="pf-tabs"[\s\S]*?<\/nav>/;
    const topKey = top.replace(navRe, '');
    const pf = root.querySelector(':scope > .pf');
    if (pf && pf.dataset.top === topKey) {
      // Mesmo cabeçalho: troca só a barra de abas e o conteúdo (a capa e o avatar não piscam).
      pf.setAttribute('style', style);
      const nav = pf.querySelector('.pf-tabs'), newNav = (top.match(navRe) || [''])[0];
      if (nav && newNav && nav.outerHTML !== newNav) syncTabs(nav, newNav);
      const b = pf.querySelector(':scope > .pf-body');
      b.className = bodyCls;
      b.dataset.tab = tab;
      b.innerHTML = body;
    } else {
      root.innerHTML = `<section class="page pf" style="${style}">${top}<div class="${bodyCls}" data-tab="${tab}">${body}</div></section>`;
      root.querySelector(':scope > .pf').dataset.top = topKey;
    }
    if (loading) return;
    entered = true; // o conteúdo da aba anima só quando chega (não a cada atualização)
    root.querySelectorAll('.bb').forEach((el) => BBCode.hydrate(el, user));
    if (tab === 'stats') StatsUI.mount(root, { collection, decks, rates, owner: user.id, isMe });
    syncSizes();
    Carousel.mountAll(root);
    root.dispatchEvent(new CustomEvent('view-ready')); // o roteador restaura a rolagem
    if (reopen) {
      const sel = root.querySelector(`[data-col="${reopen.k}"]`);
      const { query, active: idx } = reopen;
      reopen = null;
      if (sel) { PxSelect.enhance(sel); sel._pxsOpen?.(query, idx); }
    }
    if (tab === 'friends' && isMe) fillUserList();
  }

  // Atualiza a barra de abas no lugar (aria-current e botão Editar), sem recriar os links:
  // quem navega por teclado continua com o foco na aba que acabou de ativar.
  function syncTabs(nav, html) {
    const fresh = Object.assign(document.createElement('template'), { innerHTML: html }).content.firstElementChild;
    const hrefs = (n) => [...n.querySelectorAll('a')].map((x) => x.getAttribute('href')).join('|');
    if (!fresh || hrefs(nav) !== hrefs(fresh)) { nav.replaceWith(fresh); return; }
    const mine = [...nav.querySelectorAll('a')], theirs = [...fresh.querySelectorAll('a')];
    mine.forEach((a, i) => {
      if (theirs[i].hasAttribute('aria-current')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const end = nav.querySelector('.pf-tabs-end'), freshEnd = fresh.querySelector('.pf-tabs-end');
    if (end && !freshEnd) end.remove();
    else if (!end && freshEnd) nav.append(freshEnd);
  }

  // Carrosséis dentro do "Sobre mim" usam o mesmo tamanho das seções Cartas em destaque / Pokémon favoritos.
  function syncSizes() {
    const pf = root.querySelector('.pf');
    if (!pf) return;
    const outside = (sel) => [...root.querySelectorAll(sel)].find((el) => !el.closest('.bb'));
    const card = outside('.car-cards .car-item:not([data-clone])');
    const mon = outside('.car-mons .car-item:not([data-clone])');
    if (card) pf.style.setProperty('--card-w', `${card.getBoundingClientRect().width}px`);
    if (mon) pf.style.setProperty('--mon-w', `${mon.getBoundingClientRect().width}px`);
  }
  const ro = new ResizeObserver(() => syncSizes());
  ro.observe(root);

  async function fillUserList() {
    const all = await Auth.listUsers();
    const me = Auth.current();
    const dl = root.querySelector('#pf-users');
    if (dl) dl.innerHTML = all.filter((u) => u.id !== me.id && !(me.friends || []).includes(u.id) && !Auth.blockedBetween(u)).map((u) => `<option value="${esc(u.username)}">`).join('');
  }

  // ---------- Ações ----------
  root.onclick = async (e) => {
    // Pokémon favorito: abre a janela dele sem sair do perfil.
    const mon = e.target.closest('a.pf-mon[href*="pokedex?n="]');
    if (mon) {
      e.preventDefault();
      const n = +new URL(mon.href, location.href).hash.split('n=')[1];
      if (n) PokemonDetail.open(n, { shiny: /shiny/.test(mon.title) });
      return;
    }
    const a = e.target.closest('[data-action]');
    const card = e.target.closest('[data-card]');
    // Menu "⋮" das cartas da galeria.
    const tmTile = e.target.closest('.tile[data-key]');
    if (e.target.closest('[data-tm-toggle]')) {
      openMenu = openMenu === tmTile.dataset.key ? null : tmTile.dataset.key;
      return render();
    }
    if (e.target.closest('.tile-menu')) {
      const r = Collection.all().find((x) => x.key === tmTile?.dataset.key);
      if (!r || !isMe) return;
      const st = e.target.closest('[data-tm-step]');
      if (st) return Collection.setQty(r, r.lang, r.qty + +st.dataset.tmStep);
      if (e.target.closest('[data-tm-like]')) { Likes.toggle(r, r.lang); return render(); }
      if (e.target.closest('[data-tm-buy]')) {
        const on = Lists.toggleBuylist(r, r.lang);
        UI.toast(on ? `"${r.name}" na lista de compras.` : `"${r.name}" saiu da lista de compras.`, { type: on ? 'success' : 'info', timeout: 1800 });
        return render();
      }
      if (e.target.closest('[data-tm-del]')) {
        openMenu = null;
        Collection.setQty(r, r.lang, 0);
        return UI.toast(`"${r.name}" saiu da coleção.`, { action: { label: 'Desfazer', onClick: () => Collection.setQty(r, r.lang, r.qty) } });
      }
      return; // clique dentro do menu não abre a carta
    }
    if (openMenu && !e.target.closest('.tile-menu')) { openMenu = null; render(); if (!e.target.closest('[data-card]')) return; }
    if (e.target.closest('[data-col-liked]')) {
      col.liked = !col.liked;
      const b = root.querySelector('[data-col-liked]');
      b.classList.toggle('is-on', col.liked);
      b.setAttribute('aria-pressed', String(col.liked));
      b.title = col.liked ? 'Mostrando só as curtidas' : 'Só as cartas que curti';
      return refreshCollection();
    }
    const vb = e.target.closest('[data-col-view]');
    if (vb) {
      if (isMe) Settings.set({ colView: vb.dataset.colView }); else viewOther = vb.dataset.colView;
      return render();
    }
    const li = e.target.closest('.col-row[data-key]');
    if (li && isMe && (e.target.closest('[data-step]') || e.target.closest('[data-col-remove]'))) {
      const r = Collection.all().find((x) => x.key === li.dataset.key);
      if (!r) return;
      const st = e.target.closest('[data-step]');
      if (st) return Collection.setQty(r, r.lang, r.qty + +st.dataset.step);
      Collection.setQty(r, r.lang, 0);
      return UI.toast(`"${r.name}" saiu da coleção.`, { action: { label: 'Desfazer', onClick: () => Collection.setQty(r, r.lang, r.qty) } });
    }
    if (e.target.closest('[data-col-clear]')) {
      clearTimeout(colSearchTimer);
      Object.assign(col, { q: '', cat: [], type: [], gen: [], set: [], ill: [], lang: [], show: ['have'], liked: false });
      return render();
    }
    if (a?.dataset.action === 'new-deck') return DeckCards.create();
    const dk = e.target.closest('[data-deck-action]');
    if (dk) {
      const el = dk.closest('.deck-card');
      if (el?.dataset.kind === 'list') {
        const l = lists.find((x) => x.id === el.dataset.id);
        if (l) DeckCards.act(dk, l, { rates, changed: () => { if (alive && isMe) { lists = Lists.all(); render(); } } });
        return;
      }
      const deck = decks.find((d) => d.id === el?.dataset.id);
      if (deck) DeckCards.act(dk, deck, { rates, changed: () => { if (alive && isMe) { decks = Store.all(); render(); } } });
      return;
    }
    if (a?.dataset.action === 'stats-custom') return statsCustom();
    if (a?.dataset.action === 'edit') return ProfileEdit.open('info');
    if (a?.dataset.action === 'edit-layout') return ProfileEdit.open('layout');
    if (a?.dataset.action === 'edit-highlights') return ProfileEdit.open('highlights');
    if (a?.dataset.action === 'new-list') {
      const name = await UI.prompt({ title: 'Nova lista', label: 'Nome da lista', placeholder: 'Ex.: Quero ter', confirmLabel: 'Criar lista' });
      if (!name) return;
      const l = Lists.create(name);
      location.hash = `#/list/${l.id}`;
      return;
    }
    if (a?.dataset.action === 'block') {
      const ok = await UI.confirm({
        title: 'Confirme',
        message: `Tem certeza de que quer bloquear ${ProfileUI.name(user)}? Vocês deixam de ser amigos, nenhum dos dois vai conseguir ver o perfil, os decks, as listas e a coleção do outro, e vocês não poderão se adicionar como amigos.`,
        confirmLabel: 'Bloquear',
        danger: true,
      });
      if (!ok) return;
      await Auth.setBlocked(user.id, true);
      UI.toast(`${ProfileUI.name(user)} foi bloqueado(a).`, { type: 'success' });
      profileCache = null;
      Settings.viewProfile(user.id, { plain: true }); // perfil bloqueado aparece com o layout padrão do site
      return load();
    }
    if (a?.dataset.action === 'unblock') {
      await Auth.setBlocked(user.id, false);
      UI.toast(`${ProfileUI.name(user)} foi desbloqueado(a).`, { type: 'success' });
      profileCache = null;
      Settings.viewProfile(user.id);
      return load();
    }
    if (a?.dataset.action === 'report') return ReportModal.open(user);
    if (a?.dataset.action === 'friend') {
      const on = !(Auth.current().friends || []).includes(user.id);
      await Auth.setFriend(user.id, on);
      UI.toast(on ? `${ProfileUI.name(user)} agora é seu amigo.` : 'Amizade removida.', { type: on ? 'success' : 'info' });
      user = await Auth.byId(user.id);
      friends = (await Promise.all((user.friends || []).map((id) => Auth.byId(id)))).filter(Boolean);
      return render();
    }
    if (card) {
      const lang = card.dataset.lang || 'pt';
      const siblings = [...card.parentElement.querySelectorAll(':scope > [data-card]')].map((t) => {
        const lg = t.dataset.lang || 'pt';
        return { id: t.dataset.card, name: t.querySelector('.tile-name')?.textContent || 'Carta', lang: lg, mode: lg === 'pt' ? 'explore' : 'collection' };
      });
      return CardDetail.open(card.dataset.card, { name: card.querySelector('.tile-name')?.textContent || 'Carta', mode: lang === 'pt' ? 'explore' : 'collection', lang, siblings });
    }
  };

  // Esc fecha o menu "⋮" da carta e devolve o foco ao botão que o abriu.
  root.onkeydown = (e) => {
    if (e.key !== 'Escape' || !openMenu || !e.target.closest?.('.tile-menu, [data-tm-toggle]')) return;
    e.preventDefault();
    e.stopPropagation();
    const key = openMenu;
    openMenu = null;
    render();
    [...root.querySelectorAll('.tile[data-key]')].find((t) => t.dataset.key === key)?.querySelector('[data-tm-toggle]')?.focus();
  };

  let colSearchTimer = null, deckSearchTimer = null;
  root.oninput = (e) => {
    const dq = e.target.closest('[data-deck-q], [data-list-q]');
    if (dq) {
      const kind = dq.matches('[data-deck-q]') ? 'deck' : 'list';
      clearTimeout(deckSearchTimer);
      deckSearchTimer = setTimeout(() => {
        if (!alive) return;
        if (kind === 'deck') deckQ = dq.value; else listQ = dq.value;
        refreshDeckList(kind);
      }, 150);
      return;
    }
    if (e.target.matches('[data-col-q]')) {
      const val = e.target.value.trim().toLowerCase();
      clearTimeout(colSearchTimer);
      colSearchTimer = setTimeout(() => {
        if (!alive) return;
        col.q = val;
        refreshCollection();
      }, 300);
    }
  };
  root.onchange = (e) => {
    if (e.target.matches('[data-tm-qty]')) {
      const r = Collection.all().find((x) => x.key === e.target.closest('.tile')?.dataset.key);
      const n = Math.max(0, Math.min(999, Math.round(+e.target.value || 0)));
      if (r && isMe) { if (n === 0) openMenu = null; Collection.setQty(r, r.lang, n); }
      return;
    }
    if (e.target.matches('[data-deck-sort]')) { deckSort = e.target.value; return render(); }
    if (e.target.matches('[data-list-sort]')) { listSort = e.target.value; return render(); }
    if (e.target.matches('[data-col]')) {
      const k = e.target.dataset.col;
      if (MULTI.includes(k)) col[k] = [...e.target.selectedOptions].map((o) => o.value).filter(Boolean);
      else col[k] = e.target.value;
      refreshCollection();
    }
  };
  root.onsubmit = async (e) => {
    if (!e.target.matches('[data-add-friend]')) return;
    e.preventDefault();
    const u = e.target.elements.u.value.trim();
    const other = u && await Auth.byUsername(u);
    if (!other) return UI.toast('Nenhum usuário com esse nome neste navegador.', { type: 'warn' });
    if (other.id === Auth.current().id) return UI.toast('Você não pode adicionar a si mesmo.', { type: 'warn' });
    if (Auth.blockedBetween(other)) return UI.toast('Não é possível adicionar este usuário.', { type: 'warn' });
    await Auth.setFriend(other.id, true);
    user = Auth.current();
    friends = (await Promise.all((user.friends || []).map((id) => Auth.byId(id)))).filter(Boolean);
    UI.toast(`${ProfileUI.name(other)} adicionado(a) aos amigos.`, { type: 'success' });
    render();
  };

  // Mudanças feitas pelo próprio dono (coleção, listas, perfil) redesenham a tela.
  const offs = [
    Collection.onChange(() => { if (alive && isMe) { collection = Collection.all(); render(); } }),
    Lists.onChange(() => { if (alive && isMe) { lists = Lists.all(); render(); } }),
    Likes.onChange(() => { if (alive && isMe && tab === 'collection') refreshCollection(); }),
    Auth.onChange((u) => { if (alive && isMe) { user = u; render(); } }),
  ];

  // Altura do conteúdo anterior (para a página não encolher enquanto a aba carrega).
  const keepH = Math.max(320, root.querySelector('.pf-body')?.offsetHeight || 0);
  const cacheKey = (username || 'me').toLowerCase();
  const fromCache = profileCache && profileCache.key === cacheKey && only !== 'collection';
  const tabDelay = new Promise((r) => setTimeout(r, fromCache ? 380 : 0));
  if (fromCache) {
    ({ user, isMe, decks, collection, lists, friends, rates, likes } = profileCache);
    blocked = !isMe && Auth.iBlocked(user);
    if (isMe) user = Auth.current(); // dados atuais (ex.: cor de destaque) — o cabeçalho não muda ao terminar de carregar
    render(true);
  } else {
    root.innerHTML = `<section class="page">${POKEBALL_LOADER}</section>`;
  }
  load();

  return {
    destroy: () => {
      alive = false;
      clearTimeout(colSearchTimer);
      ro.disconnect();
      offs.forEach((off) => off());
      root.onclick = root.oninput = root.onchange = root.onsubmit = root.onkeydown = null;
    },
  };
}

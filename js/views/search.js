// Busca geral (#/busca?q=&tipo=): resultados à esquerda, em blocos na ordem Cartas, Decks, Listas e Usuários;
// à direita, "Mostrar resultados para" filtra uma categoria só (modelo da busca do Letterboxd).
function SearchView(root, { q = '', type = 'tudo' } = {}) {
  const { esc } = UI;
  const KINDS = [['tudo', 'Tudo'], ['cartas', 'Cartas'], ['decks', 'Decks'], ['listas', 'Listas'], ['usuarios', 'Usuários']];
  const PER_BLOCK = 4; // em "Tudo", quantos itens de cada bloco aparecem
  if (!KINDS.some(([k]) => k === type)) type = 'tudo';
  const query = q.trim();
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const nq = norm(query);
  const has = (s) => norm(s).includes(nq);
  const href = (t) => `#/busca?q=${encodeURIComponent(query)}${t === 'tudo' ? '' : `&tipo=${t}`}`;
  let alive = true;
  let res = null; // { cartas, decks, listas, usuarios }
  let setNames = new Map(); // id da coleção → nome

  // ---------- Coleta ----------
  async function searchCards() {
    try {
      const list = await Api.searchCards({ name: query, perPage: 30 });
      return (list || []).filter((c) => c.image);
    } catch { return null; } // sem internet: o bloco mostra o aviso
  }

  async function load() {
    const me = Auth.current();
    const users = (await Auth.listUsers()).filter((u) => u.id === me.id || !Auth.blockedBetween(u));
    const byId = new Map(users.map((u) => [u.id, u]));
    const visible = (x) => byId.has(x.userId) && (x.userId === me.id || x.visibility !== 'private');
    const matchCards = (x) => x.cards.some((c) => has(c.name));
    const [cards, allDecks, allLists, sets] = await Promise.all([searchCards(), Db.all('decks'), Db.all('lists'), Api.sets().catch(() => [])]);
    setNames = new Map((sets || []).map((x) => [x.id, x.name]));
    if (!alive) return;
    const rank = (x) => (has(x.name) ? 0 : 1); // nome bate antes de "tem a carta"
    res = {
      cartas: cards,
      decks: allDecks.filter((d) => visible(d) && (has(d.name) || matchCards(d))).sort((a, b) => rank(a) - rank(b) || b.updatedAt - a.updatedAt).map((d) => ({ ...d, owner: byId.get(d.userId) })),
      listas: allLists.filter((l) => visible(l) && !(l.system && !l.cards.length) && (has(l.name) || has(l.description) || matchCards(l)))
        .sort((a, b) => rank(a) - rank(b) || b.updatedAt - a.updatedAt).map((l) => ({ ...l, owner: byId.get(l.userId) })),
      usuarios: users.filter((u) => has(u.username) || has(u.displayName)).map((u) => ({
        ...u,
        decks: allDecks.filter((d) => d.userId === u.id && (u.id === me.id || d.visibility !== 'private')).length,
        listas: allLists.filter((l) => l.userId === u.id && !l.system && (u.id === me.id || l.visibility !== 'private')).length,
      })),
    };
    render();
  }

  // ---------- Linhas ----------
  const chips = (arr) => arr.filter(Boolean).map((t) => `<span class="sr-chip">${esc(t)}</span>`).join('');
  const total = (x) => x.cards.reduce((n, c) => n + (c.qty || 1), 0);
  // Cartas que fazem a busca bater (ou as primeiras do deck/lista), sem repetir nome.
  function including(x) {
    const seen = new Set();
    const names = [...x.cards.filter((c) => has(c.name)), ...x.cards].map((c) => c.name).filter((n) => !seen.has(n) && seen.add(n));
    return names.slice(0, 3);
  }

  function cardRow(c) {
    return `
      <li class="sr-row">
        <button type="button" class="sr-thumb sr-thumb-card" data-card="${esc(c.id)}" data-name="${esc(c.name)}" aria-label="Abrir ${esc(c.name)}"><img src="${esc(Api.image(c.image, 'low'))}" alt="" loading="lazy"></button>
        <div class="sr-info">
          <h3><button type="button" class="sr-title-btn" data-card="${esc(c.id)}" data-name="${esc(c.name)}">${esc(c.name)}</button> <span class="sr-sub">${esc(c.id)}</span></h3>
          <p class="sr-meta">Carta nº ${esc(c.localId || c.id.split('-').pop())} da coleção ${chips([setNames.get(c.id.split('-').slice(0, -1).join('-')) || c.id.split('-').slice(0, -1).join('-')])}</p>
        </div>
      </li>`;
  }

  function deckRow(d, kind) {
    const me = Auth.current();
    const mine = d.userId === me.id;
    const link = kind === 'deck' ? (mine ? `#/deck/${d.id}` : `#/u/${encodeURIComponent(d.owner.username)}/decks`) : `#/list/${d.id}`;
    const n = total(d);
    const inc = including(d);
    return `
      <li class="sr-row">
        <a class="sr-thumb sr-thumb-deck deck-card" href="${link}" aria-label="Abrir ${esc(d.name)}" tabindex="-1">${DeckCards.cover(d, kind === 'deck' ? 'deck' : 'list')}</a>
        <div class="sr-info">
          <h3><a href="${link}">${esc(d.name)}</a> <span class="sr-sub">${kind === 'deck' ? 'deck' : 'lista'}</span></h3>
          <p class="sr-meta">${n} ${n === 1 ? 'carta' : 'cartas'}${inc.length ? ', incluindo' : ''} ${chips(inc)}</p>
          <p class="sr-meta">De <a class="sr-chip" href="#/u/${encodeURIComponent(d.owner.username)}">${esc(ProfileUI.name(d.owner))}</a>${d.description ? ` · ${esc(d.description)}` : ''}</p>
        </div>
      </li>`;
  }

  function userRow(u) {
    const link = `#/u/${encodeURIComponent(u.username)}`;
    return `
      <li class="sr-row">
        <a class="sr-thumb sr-thumb-user" href="${link}" aria-label="Perfil de ${esc(ProfileUI.name(u))}" tabindex="-1">${ProfileUI.avatar(u, 'avatar-md')}</a>
        <div class="sr-info">
          <h3><a href="${link}">${esc(ProfileUI.name(u))}</a> <span class="sr-sub">@${esc(u.username)}</span></h3>
          <p class="sr-meta">${chips([`${u.decks} ${u.decks === 1 ? 'deck' : 'decks'}`, `${u.listas} ${u.listas === 1 ? 'lista' : 'listas'}`, `${(u.friends || []).length} ${(u.friends || []).length === 1 ? 'amigo' : 'amigos'}`])}</p>
          ${u.location ? `<p class="sr-meta">${PixelIcons.icon('pin')} ${esc(u.location)}</p>` : ''}
        </div>
      </li>`;
  }

  // ---------- Tela ----------
  function block(kind, label, items, row) {
    const all = type === kind;
    if (items === null) return `<section class="sr-block"><h2 class="sr-block-title">${label}</h2><p class="muted">Não foi possível buscar cartas agora (sem conexão com a TCGdex).</p></section>`;
    if (!items.length) return all ? `<section class="sr-block"><h2 class="sr-block-title">${label}</h2><p class="muted">Nada encontrado em ${label.toLowerCase()}.</p></section>` : '';
    const shown = all ? items : items.slice(0, PER_BLOCK);
    const more = !all && items.length > PER_BLOCK ? `<a class="sr-more" href="${href(kind)}">Ver ${items.length >= 30 && kind === 'cartas' ? 'mais' : `todos os ${items.length}`} →</a>` : '';
    return `
      <section class="sr-block">
        <h2 class="sr-block-title">${label} <span class="sr-count">${kind === 'cartas' && items.length >= 30 ? '30+' : items.length}</span></h2>
        <ul class="sr-list">${shown.map(row).join('')}</ul>
        ${more}
      </section>`;
  }

  function render() {
    const counts = res ? { cartas: res.cartas?.length ?? 0, decks: res.decks.length, listas: res.listas.length, usuarios: res.usuarios.length } : {};
    const sum = Object.values(counts).reduce((a, b) => a + b, 0);
    const blocks = !query
      ? '<p class="muted">Digite algo na busca do topo para procurar cartas, decks, listas e usuários.</p>'
      : !res
        ? `<div class="sr-loading">${Loader.html()}</div>`
        : !sum
          ? `<p class="sr-empty">Nada encontrado para “${esc(query)}”.</p>`
          : [
            (type === 'tudo' || type === 'cartas') && block('cartas', 'Cartas', res.cartas, cardRow),
            (type === 'tudo' || type === 'decks') && block('decks', 'Decks', res.decks, (d) => deckRow(d, 'deck')),
            (type === 'tudo' || type === 'listas') && block('listas', 'Listas', res.listas, (l) => deckRow(l, 'list')),
            (type === 'tudo' || type === 'usuarios') && block('usuarios', 'Usuários', res.usuarios, userRow),
          ].filter(Boolean).join('');
    root.innerHTML = `
      <section class="page sr-page">
        <div class="sr-main">
          <h1 class="sr-heading">${query ? `Mostrando resultados para “${esc(query)}”` : 'Busca'}</h1>
          ${blocks}
        </div>
        <aside class="sr-side" aria-label="Filtrar resultados">
          <h2 class="sr-heading">Mostrar resultados para</h2>
          <nav class="sr-kinds">
            ${KINDS.map(([k, label]) => `<a href="${href(k)}" ${k === type ? 'aria-current="page"' : ''}>${label}${res && k !== 'tudo' ? ` <span class="sr-count">${k === 'cartas' && counts.cartas >= 30 ? '30+' : counts[k]}</span>` : ''}</a>`).join('')}
          </nav>
          <a class="sr-tcg-link" href="#/tcg${query ? `?q=${encodeURIComponent(query)}` : ''}">Busca avançada de cartas (TCG) →</a>
        </aside>
      </section>`;
    root.dispatchEvent(new CustomEvent('view-ready'));
  }

  root.onclick = (e) => {
    const c = e.target.closest('[data-card]');
    if (!c) return;
    const siblings = (res?.cartas || []).map((x) => ({ id: x.id, name: x.name, lang: 'pt', mode: 'explore' }));
    CardDetail.open(c.dataset.card, { name: c.dataset.name, mode: 'explore', lang: 'pt', siblings });
  };

  render();
  if (query) load();

  return { destroy() { alive = false; root.onclick = null; } };
}

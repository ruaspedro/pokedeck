// Busca de cartas com os mesmos filtros da coleção do perfil (listas com caixinhas, no estilo do Letterboxd),
// resultados em grade e paginação numerada.
// mode "deck": cada carta tem botão de adicionar e mostra a quantidade já no deck.
// mode "explore": consulta; o clique abre os detalhes e o botão adiciona à coleção.
// languages: true mostra o filtro de idioma (aba TCG). query: busca inicial (barra do topo).
// qtyOf(card, lang) / blockReason(card): quantidade já escolhida e motivo de bloqueio (padrão: regras do deck).
// pageBase: cartas por página aproximadas (vira um múltiplo do número de colunas).
// initial: filtros já marcados ao abrir ({ set, type, illustrator, rarity, cat } — listas).
function createCardSearch(root, { mode = 'explore', getDeck, onAdd, onOpen, languages = false, lang = 'pt', query = '', qtyOf, blockReason, pageBase = 24, initial = {} }) {
  const { esc } = UI;
  const { TYPE_NAMES, typePt, typeIn, CAT_NAMES, catPt, catIn, GEN_TOP, genOf, setOf } = CardFilters;
  // Cartas por página: múltiplo do número de colunas da grade (perto de 24), para a última linha ficar cheia.
  let PER_PAGE = pageBase;
  const qtyFor = qtyOf || ((c) => Rules.qtyOf(getDeck(), c.id));
  const blockFor = blockReason || ((c) => Rules.blockReason(getDeck(), c));
  const CHUNK = 72; // cartas pedidas à TCGdex por vez (os filtros de geração e coleção são aplicados aqui)
  const MULTI = ['cat', 'type', 'gen', 'set', 'rar', 'ill', 'show'];
  const f = { q: query.trim(), lang, cat: initial.cat || [], type: initial.type || [], gen: [], set: initial.set || [], ill: initial.illustrator || [], rar: initial.rarity || [], show: [], sort: '' };
  const typeNoteId = `cs-type-note-${(createCardSearch._uid = (createCardSearch._uid || 0) + 1)}`;
  const typeDisabled = () => f.cat.length > 0 && !f.cat.includes('Pokémon');
  if (typeDisabled()) f.type = [];
  let sets = [];
  let ills = []; // ilustradores (TCGdex)
  let rars = []; // raridades no idioma escolhido (TCGdex)
  let reqId = 0;
  let debounce;
  const pending = new Set(); // ids com "adicionar" em andamento
  // Resultados já filtrados (buf) e de onde continuar buscando na TCGdex.
  let res = { buf: [], fetched: 0, done: false, loading: false, error: null, page: 1 };

  const opt = (v, label, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
  const sopt = (v, label, cur, pair, dir, group = label) => `<option value="${esc(v)}" data-pair="${pair}" data-dir="${dir}" data-label="${esc(group)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`; // par do menu Ordem (▼/▲)
  const mopt = (v, label, list) => `<option value="${esc(v)}" ${list.includes(String(v)) ? 'selected' : ''}>${esc(label)}</option>`;
  const isActive = () => !!f.q || MULTI.some((k) => f[k].length);

  function barHtml() {
    const active = isActive();
    const noType = typeDisabled();
    return `
      <div class="lb-top">
        <span class="lb-count" tabindex="-1" aria-live="polite"></span>
        <button type="button" class="lb-clear ${active ? '' : 'is-idle'}" data-f-clear ${active ? '' : 'tabindex="-1" aria-hidden="true"'}>${Icons.x} Limpar filtros</button>
      </div>
      <div class="lb-filters">
        <label class="lb-search">${PixelIcons.icon('search')}<input type="search" data-f-q value="${esc(f.q)}" placeholder="Buscar pelo nome" aria-label="Buscar carta pelo nome"></label>
        ${languages ? `<select class="lb-filter" data-f="lang" data-static="Idioma" aria-label="Idioma">${Object.entries(Api.LANGS).map(([k, v]) => opt(k, v, f.lang)).join('')}</select>` : ''}
        <select class="lb-filter" multiple data-f="cat" data-label="Categoria" aria-label="Categoria">${Object.keys(CAT_NAMES).map((c) => mopt(c, c, f.cat)).join('')}</select>
        <select class="lb-filter" multiple data-f="type" data-label="Tipo" aria-label="Tipo" ${noType ? `disabled aria-describedby="${typeNoteId}"` : ''}>${Object.keys(TYPE_NAMES).map((t) => mopt(t, t, f.type)).join('')}</select>
        <select class="lb-filter" multiple data-f="gen" data-label="Geração" aria-label="Geração">${GEN_TOP.map((_, i) => mopt(String(i + 1), `Geração ${i + 1}`, f.gen)).join('')}</select>
        <select class="lb-filter" multiple data-f="set" data-label="Expansão" aria-label="Expansão">${setOptions()}</select>
        <select class="lb-filter" multiple data-f="rar" data-label="Raridade" aria-label="Raridade">${rarOptions()}</select>
        <select class="lb-filter" multiple data-f="ill" data-label="Ilustrador" aria-label="Ilustrador">${illOptions()}</select>
        <select class="lb-filter" multiple data-f="show" data-label="Coleção" aria-label="Coleção">${mopt('have', 'tenho', f.show)}${mopt('missing', 'não tenho', f.show)}</select>
        <select class="lb-filter lb-sort" data-f="sort" data-static="Ordem" data-sort-toggle aria-label="Ordenar">${opt('', 'padrão', f.sort)}${sopt('name', 'nome (A–Z)', f.sort, 'name', 'desc', 'nome')}${sopt('name_desc', 'nome (Z–A)', f.sort, 'name', 'asc', 'nome')}${sopt('price_desc', 'preço (maior)', f.sort, 'price', 'desc', 'preço')}${sopt('price_asc', 'preço (menor)', f.sort, 'price', 'asc', 'preço')}</select>
      </div>
      <p class="lb-filter-note muted small" id="${typeNoteId}" aria-live="polite" ${noType ? '' : 'hidden'}>${noType ? 'Filtro de Tipo disponível apenas para cartas de Pokémon.' : ''}</p>`;
  }
  // Antes da lista chegar, as escolhas iniciais já aparecem como opções.
  const setOptions = () => (sets.length ? sets.map((st) => mopt(st.id, (st.name || st.id).trim(), f.set)) : f.set.map((s) => mopt(s, s, f.set))).join('');
  const rarOptions = () => [...new Set([...f.rar, ...rars])].map((n) => mopt(n, Api.rarityName(n), f.rar)).join('');
  const illOptions = () => [...new Set([...f.ill, ...ills])].map((n) => mopt(n, n, f.ill)).join('');

  root.innerHTML = `
    <form class="lb-bar cs-bar" role="search" autocomplete="off">${barHtml()}</form>
    <div class="cs-results">
      <div class="card-grid"></div>
      <div class="search-more"></div>
    </div>`;

  const form = root.querySelector('form');
  const grid = root.querySelector('.card-grid');
  const moreEl = root.querySelector('.search-more');
  const countEl = () => form.querySelector('.lb-count');

  // Expansões do idioma escolhido (vêm da própria TCGdex).
  function loadSets() {
    const l = f.lang;
    Api.sets(l).then((list) => {
      if (l !== f.lang) return;
      sets = [...list].reverse();
      const sel = form.querySelector('[data-f="set"]');
      if (sel && !sel.closest('.pxs.is-open')) sel.innerHTML = setOptions();
    }).catch(() => {});
  }
  loadSets();
  function loadRarities() {
    const l = f.lang;
    Api.rarities(l).then((list) => {
      if (l !== f.lang) return;
      rars = (list || []).filter((r) => r && r !== 'None').sort((a, b) => a.localeCompare(b));
      const sel = form.querySelector('[data-f="rar"]');
      if (sel && !sel.closest('.pxs.is-open')) sel.innerHTML = rarOptions();
    }).catch(() => {});
  }
  loadRarities();
  Api.illustrators().then((list) => {
    ills = (list || []).filter(Boolean).sort((a, b) => a.localeCompare(b));
    const sel = form.querySelector('[data-f="ill"]');
    if (sel && !sel.closest('.pxs.is-open')) sel.innerHTML = illOptions();
  }).catch(() => {});

  function syncClear() {
    const clr = form.querySelector('[data-f-clear]');
    const active = isActive();
    clr.classList.toggle('is-idle', !active);
    if (active) { clr.removeAttribute('tabindex'); clr.removeAttribute('aria-hidden'); } else { clr.setAttribute('tabindex', '-1'); clr.setAttribute('aria-hidden', 'true'); }
  }

  // RNF01: filtro de Tipo só se aplica a cartas de Pokémon.
  function syncTypeFilter() {
    const off = typeDisabled();
    const sel = form.querySelector('[data-f="type"]');
    const note = form.querySelector(`#${typeNoteId}`);
    if (off && f.type.length) {
      f.type = [];
      if (sel) [...sel.options].forEach((o) => { o.selected = false; });
    }
    if (sel) {
      sel.disabled = off;
      const btn = sel.closest('.pxs')?.querySelector('.pxs-btn');
      if (off) {
        sel.setAttribute('aria-describedby', typeNoteId);
        btn?.setAttribute('aria-describedby', typeNoteId);
      } else {
        sel.removeAttribute('aria-describedby');
        btn?.removeAttribute('aria-describedby');
      }
    }
    if (note) {
      note.hidden = !off;
      note.textContent = off ? 'Filtro de Tipo disponível apenas para cartas de Pokémon.' : '';
    }
  }
  syncTypeFilter();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(debounce);
    reload();
  });
  form.addEventListener('input', (e) => {
    if (!e.target.matches('[data-f-q]')) return;
    f.q = e.target.value.trim();
    syncClear();
    clearTimeout(debounce);
    debounce = setTimeout(reload, 450);
  });
  form.addEventListener('change', (e) => {
    const k = e.target.dataset?.f;
    if (!k) return;
    if (MULTI.includes(k)) f[k] = [...e.target.selectedOptions].map((o) => o.value).filter(Boolean);
    else f[k] = e.target.value;
    if (k === 'lang') { f.set = []; sets = []; f.rar = []; rars = []; form.querySelector('[data-f="set"]').innerHTML = ''; form.querySelector('[data-f="rar"]').innerHTML = ''; loadSets(); loadRarities(); }
    if (k === 'cat') syncTypeFilter();
    syncClear();
    reload();
  });
  form.addEventListener('click', (e) => {
    if (!e.target.closest('[data-f-clear]')) return;
    Object.assign(f, { q: '', cat: [], type: [], gen: [], set: [], rar: [], ill: [], show: [] });
    form.innerHTML = barHtml();
    syncTypeFilter();
    form.querySelector('[data-f-q]')?.focus(); // o botão clicado some junto: o foco vai para a busca
    reload();
  });

  // ---------- Resultados ----------
  const owned = (c) => Collection.qtyOf(c.id, f.lang) > 0;
  const onlyOwned = () => f.show.length === 1 && f.show[0] === 'have';
  const onlyMissing = () => f.show.length === 1 && f.show[0] === 'missing';

  // Cartas da própria coleção (filtro "tenho"), filtradas aqui mesmo.
  function ownedList() {
    const q = f.q.toLowerCase();
    const seen = new Set();
    const rows = Collection.all().filter((r) => {
      if (r.lang !== f.lang || seen.has(r.id)) return false;
      seen.add(r.id);
      return (!q || r.name.toLowerCase().includes(q))
        && (!f.set.length || f.set.includes(setOf(r.id)))
        && (!f.cat.length || f.cat.includes(catPt.get(r.category)))
        && (!f.type.length || (r.types || []).some((t) => f.type.includes(typePt.get(t))))
        && (!f.gen.length || f.gen.includes(String(genOf(r))))
        && (!f.rar.length || f.rar.includes(r.rarity))
        && (!f.ill.length || f.ill.includes(r.illustrator));
    });
    if (isPriceSort()) {
      rows.forEach((r) => { r._price = Prices.unitBRL(r.price, priceRates); });
      return sortByPrice(rows);
    }
    if (f.sort === 'name' || f.sort === 'name_desc') return rows.sort((x, y) => (f.sort === 'name' ? 1 : -1) * x.name.localeCompare(y.name));
    return rows.sort((x, y) => (y.addedAt || 0) - (x.addedAt || 0));
  }

  // Busca na TCGdex até ter cartas suficientes para a página pedida (e uma a mais, para saber se há próxima).
  // page = Infinity busca até o fim (botão "última página").
  async function fill(page, my, want = page * PER_PAGE + 1) {
    while (res.buf.length < want && !res.done) {
      const type = f.type.map((t) => typeIn(t, f.lang)).filter(Boolean).join('|');
      if (f.type.length && !type) { res.done = true; break; } // idioma sem tradução para os tipos
      // Pedidos maiores quando a página está longe: o tamanho dobra enquanto o deslocamento continuar alinhado.
      let per = CHUNK;
      if (want - res.buf.length > CHUNK * 2) while (per < CHUNK * 32 && res.fetched % (per * 2) === 0) per *= 2;
      const list = await Api.searchCards({
        name: f.q, lang: f.lang, sort: isPriceSort() ? '' : f.sort === 'name_desc' ? 'name' : f.sort, order: f.sort === 'name_desc' ? 'DESC' : '', set: f.set.join('|'), type, illustrator: f.ill.join('|'), rarity: f.rar.join('|'),
        category: f.cat.map((c) => catIn(c, f.lang)).filter(Boolean).join('|'),
        page: res.fetched / per + 1, perPage: per,
      });
      if (my !== reqId) return;
      res.fetched += list.length;
      if (list.length < per) res.done = true;
      res.buf.push(...list.filter((c) => (!f.gen.length || f.gen.includes(String(genOf(c)))) && (!onlyMissing() || !owned(c))));
    }
  }

  async function goTo(page, scroll = false) {
    const my = reqId;
    const results = root.querySelector('.cs-results');
    const focused = UI.captureFocus(results); // paginar redesenha o paginador: o foco volta ao mesmo botão no fim
    const far = page === Infinity || page > Math.ceil(res.buf.length / PER_PAGE) + 1;
    res.page = page === Infinity ? Math.max(1, Math.ceil(res.buf.length / PER_PAGE)) : page;
    res.far = far && !res.done;
    res.loading = true;
    res.error = null;
    render();
    if (scroll) root.querySelector('.cs-results').scrollIntoView({ block: 'start', behavior: 'smooth' });
    try {
      await fill(page, my);
    } catch (err) {
      if (my !== reqId) return;
      res.error = err.message;
    }
    if (my !== reqId) return;
    res.loading = false;
    res.far = false;
    // Página além do fim (ou "última"): vai para a última que existe.
    res.page = Math.max(1, Math.min(page, Math.ceil(res.buf.length / PER_PAGE)));
    render();
    if (scroll) countEl()?.focus({ preventScroll: true });
    else UI.restoreFocus(results, focused);
  }

  // ---------- Ordem por preço ----------
  // A TCGdex não ordena por preço: com até PRICE_MAX cartas no resultado, o site busca o preço de cada uma
  // (Cardmarket, em reais) e ordena aqui. Cartas sem preço vão para o fim.
  const PRICE_MAX = 400;
  let priceRates = null;
  const isPriceSort = () => f.sort === 'price_desc' || f.sort === 'price_asc';
  function sortByPrice(list) {
    const dir = f.sort === 'price_asc' ? 1 : -1;
    return list.sort((a, b) => (a._price == null) - (b._price == null) || dir * ((a._price || 0) - (b._price || 0)));
  }
  async function priceReload(my) {
    res.loading = true;
    render();
    try {
      priceRates = await Prices.rates().catch(() => null);
      if (my !== reqId) return;
      if (onlyOwned()) { res.buf = ownedList(); res.done = true; }
      else {
        await fill(0, my, PRICE_MAX + 1);
        if (my !== reqId) return;
        if (!res.done) { res.priceNote = true; } // muitas cartas: fica na ordem padrão e avisa
        else {
          let i = 0, doneN = 0;
          const list = res.buf;
          res.progress = [0, list.length];
          render();
          const worker = async () => {
            while (i < list.length) {
              const c = list[i++];
              try { c._price = Prices.unitBRL(Prices.fromCard(await Api.card(c.id, f.lang)), priceRates); } catch { c._price = null; }
              doneN++;
              if (my !== reqId) return;
              if (doneN % 6 === 0) { res.progress = [doneN, list.length]; countEl().innerHTML = progressHtml(); }
            }
          };
          await Promise.all(Array.from({ length: 8 }, worker));
          if (my !== reqId) return;
          sortByPrice(list);
          res.progress = null;
        }
      }
    } catch (err) {
      if (my !== reqId) return;
      res.error = err.message;
    }
    if (my !== reqId) return;
    res.loading = false;
    res.page = 1;
    render();
  }
  const progressHtml = () => `Buscando preços… ${res.progress[0]}/${res.progress[1]}`;

  function reload() {
    reqId++;
    res = { buf: [], fetched: 0, done: false, loading: false, error: null, page: 1, priceNote: false, progress: null };
    if (isPriceSort()) return priceReload(reqId);
    if (onlyOwned()) { res.buf = ownedList(); res.done = true; }
    goTo(1);
  }

  function tileHtml(c) {
    const qty = mode === 'deck' ? qtyFor(c, f.lang) : 0;
    const reason = mode === 'deck' ? blockFor(c) : null;
    const busy = pending.has(c.id);
    const have = mode === 'explore' ? Collection.qtyOf(c.id, f.lang) : 0;
    return `
      <article class="tile ${qty ? 'in-deck' : ''}" role="listitem" data-id="${esc(c.id)}" data-name="${esc(c.name)}">
        <button type="button" class="tile-img" data-action="open" aria-label="Ver detalhes de ${esc(c.name)}">
          <img loading="lazy" src="${esc(Api.image(c.image))}" alt="">
        </button>
        ${qty ? `<span class="qty-badge"><span aria-hidden="true">${qty}×</span><span class="sr-only">${qty} no deck</span></span>` : ''}
        ${have ? `<span class="qty-badge owned-badge" title="Na sua coleção"><span aria-hidden="true">${have}×</span><span class="sr-only">${have} na coleção</span></span>` : ''}
        <div class="tile-foot">
          <span class="tile-name" title="${esc(c.name)}">${esc(c.name)}</span>
          ${isPriceSort() && '_price' in c ? `<span class="tile-price">${c._price == null ? 'sem preço' : Prices.money(c._price)}</span>` : ''}
          ${mode === 'deck'
            ? `<button type="button" class="add-btn ${reason ? 'is-blocked' : ''}" data-action="add"
                 aria-label="Adicionar ${esc(c.name)} ao deck" aria-disabled="${!!reason || busy}" ${busy ? 'aria-busy="true"' : ''}
                 title="${esc(reason || 'Adicionar ao deck')}">${busy ? '<span class="spinner spinner-sm" aria-hidden="true"></span>' : Icons.plus}</button>`
            : `<button type="button" class="add-btn" data-action="collect" aria-label="Adicionar ${esc(c.name)} à coleção"
                 ${busy ? 'aria-busy="true"' : ''} title="Adicionar à coleção">${busy ? '<span class="spinner spinner-sm" aria-hidden="true"></span>' : Icons.plus}</button>`}
        </div>
      </article>`;
  }

  const pageItems = () => (res.far ? [] : res.buf.slice((res.page - 1) * PER_PAGE, res.page * PER_PAGE));

  // Paginação: ‹ 1 2 3 … › — sem total conhecido, as páginas aparecem conforme a busca avança.
  function pagerHtml() {
    const known = Math.max(1, Math.ceil(res.buf.length / PER_PAGE));
    const last = res.done ? known : known + 1; // +1: existe pelo menos mais uma página
    if (last <= 1) return '';
    const cur = res.page;
    const nums = [...new Set([1, cur - 2, cur - 1, cur, cur + 1, cur + 2, res.done ? last : 0])]
      .filter((n) => n >= 1 && n <= Math.min(last, known)).sort((a, b) => a - b);
    let prev = 0;
    const parts = [];
    nums.forEach((n) => {
      if (n - prev > 1) parts.push('<span class="pager-gap" aria-hidden="true">…</span>');
      parts.push(`<button type="button" class="pager-btn ${n === cur ? 'is-on' : ''}" data-page="${n}" ${n === cur ? 'aria-current="page"' : ''} aria-label="Página ${n}">${n}</button>`);
      prev = n;
    });
    if (!res.done) parts.push('<span class="pager-gap" aria-hidden="true">…</span>');
    return `<nav class="pager" aria-label="Páginas">
      <button type="button" class="pager-btn" data-page="1" ${cur <= 1 ? 'disabled' : ''} title="Primeira página" aria-label="Primeira página">${PixelIcons.icon('first')}</button>
      <button type="button" class="pager-btn" data-page="${cur - 1}" ${cur <= 1 ? 'disabled' : ''} title="Página anterior" aria-label="Página anterior">${PixelIcons.icon('left')}</button>
      ${parts.join('')}
      <button type="button" class="pager-btn" data-page="${cur + 1}" ${cur >= last ? 'disabled' : ''} title="Próxima página" aria-label="Próxima página">${PixelIcons.icon('right')}</button>
      <button type="button" class="pager-btn" data-page="last" ${!res.done || cur >= last ? 'disabled' : ''} title="${res.done ? 'Última página' : 'Carregue mais páginas para saber a última'}" aria-label="Última página">${PixelIcons.icon('last')}</button>
      <form class="pager-go" data-pager-go>
        <label><span>Ir para</span><input type="number" min="1" ${res.done ? `max="${last}"` : ''} inputmode="numeric" value="${cur}" aria-label="Número da página"></label>
        <button type="submit" class="pager-btn">Ir</button>
      </form>
    </nav>`;
  }

  function render() {
    const items = pageItems();
    const n = res.buf.length;
    countEl().innerHTML = res.progress ? progressHtml() : res.far ? 'Buscando as páginas…' : res.loading && !items.length ? 'Buscando cartas…'
      : `<span><strong>${n}${res.done ? '' : '+'}</strong> ${n === 1 && res.done ? 'carta' : 'cartas'}</span>${res.priceNote ? `<span class="cs-note">Para ordenar por preço, filtre até ${PRICE_MAX} cartas (nome, expansão, tipo…)</span>` : ''}`;

    if (res.error && !items.length) {
      grid.removeAttribute('role');
      grid.innerHTML = '';
      moreEl.innerHTML = `
        <div class="empty">
          ${Icons.alert}
          <p><strong>Não conseguimos buscar as cartas.</strong></p>
          <p class="muted">${esc(res.error)}</p>
          <button type="button" class="btn btn-ghost" data-action="retry">${Icons.refresh} Tentar novamente</button>
        </div>`;
      return;
    }
    if (res.loading && (!items.length || res.progress)) {
      grid.removeAttribute('role');
      grid.innerHTML = `<div class="cs-loading">${Loader.html(res.progress ? 'Buscando preços' : 'Buscando cartas')}</div>`;
      moreEl.innerHTML = '';
      return;
    }
    if (!items.length) {
      grid.removeAttribute('role');
      grid.innerHTML = '';
      moreEl.innerHTML = `
        <div class="empty">
          ${Icons.search}
          <p><strong>Nenhuma carta encontrada.</strong></p>
          <p class="muted">${onlyOwned() ? 'Nenhuma carta da sua coleção combina com esses filtros.' : 'Confira a grafia do nome (no idioma escolhido) ou remova alguns filtros.'}</p>
          ${isActive() ? `<button type="button" class="btn btn-ghost" data-f-clear>${Icons.filterOff} Limpar filtros</button>` : ''}
        </div>`;
      return;
    }
    grid.setAttribute('role', 'list');
    grid.innerHTML = items.map(tileHtml).join('');
    moreEl.innerHTML = res.error
      ? `<p class="muted small">${esc(res.error)}</p><button type="button" class="btn btn-ghost" data-action="retry">${Icons.refresh} Tentar novamente</button>`
      : pagerHtml();
  }

  // Atualiza só os botões/quantidades, sem refazer a busca.
  function refresh() {
    if (!res.buf.length) return;
    const active = document.activeElement;
    const focusTile = active?.closest?.('.tile')?.dataset.id;
    const focusAction = active?.dataset?.action;
    const byId = new Map(pageItems().map((c) => [c.id, c]));
    grid.querySelectorAll('.tile[data-id]').forEach((tile) => {
      const c = byId.get(tile.dataset.id);
      if (c) tile.outerHTML = tileHtml(c);
    });
    // Mantém o foco do teclado no mesmo botão após redesenhar.
    if (focusTile && focusAction) {
      grid.querySelector(`.tile[data-id="${CSS.escape(focusTile)}"] [data-action="${focusAction}"]`)?.focus();
    }
  }

  root.querySelector('.cs-results').addEventListener('click', async (e) => {
    if (e.target.closest('[data-f-clear]')) {
      Object.assign(f, { q: '', cat: [], type: [], gen: [], set: [], rar: [], ill: [], show: [] });
      form.innerHTML = barHtml();
      syncTypeFilter();
      form.querySelector('[data-f-q]')?.focus(); // "Limpar filtros" do estado vazio some: o foco vai para a busca
      return reload();
    }
    const pg = e.target.closest('[data-page]');
    if (pg && !pg.disabled) {
      const n = pg.dataset.page === 'last' ? Infinity : +pg.dataset.page;
      if (n >= 1 && n !== res.page && !res.loading) goTo(n, true);
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'retry') return goTo(res.page);

    const tile = btn.closest('.tile');
    const card = res.buf.find((c) => c.id === tile?.dataset.id);
    if (!card) return;

    if (action === 'open') return onOpen?.(card, f.lang, pageItems().map((c) => ({ id: c.id, name: c.name, lang: f.lang })));

    if (action === 'collect') {
      if (pending.has(card.id)) return;
      pending.add(card.id);
      refresh();
      try {
        const full = await Api.card(card.id, f.lang);
        Collection.add(CardDetail.toEntry(full), f.lang);
        UI.toast(`"${full.name}" adicionada à coleção.`, { type: 'success', timeout: 2000 });
      } catch (err) {
        UI.toast(err.message, { type: 'error' });
      } finally {
        pending.delete(card.id);
        refresh();
      }
      return;
    }

    if (action === 'add') {
      if (pending.has(card.id)) return;
      const reason = blockFor(card);
      if (reason) {
        UI.toast(reason, { type: 'warn' });
        return;
      }
      pending.add(card.id);
      refresh();
      try {
        await onAdd(card, f.lang);
      } finally {
        pending.delete(card.id);
        refresh();
      }
    }
  });

  // "Ir para" página N.
  root.querySelector('.cs-results').addEventListener('submit', (e) => {
    if (!e.target.matches('[data-pager-go]')) return;
    e.preventDefault();
    const n = Math.floor(+e.target.querySelector('input').value);
    if (n >= 1 && n !== res.page && !res.loading) goTo(n, true);
  });

  // Imagem que falhar vira um verso de carta genérico.
  grid.addEventListener('error', (e) => {
    if (e.target.tagName === 'IMG') e.target.closest('.tile-img')?.classList.add('img-missing');
  }, true);

  function fitPage() {
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    const per = cols * Math.max(1, Math.round(pageBase / cols));
    if (per === PER_PAGE) return false;
    const first = (res.page - 1) * PER_PAGE; // continua mostrando a mesma primeira carta
    PER_PAGE = per;
    res.page = Math.floor(first / PER_PAGE) + 1;
    return true;
  }
  const ro = new ResizeObserver(() => {
    if (!grid.isConnected) { ro.disconnect(); return; } // tela fechada
    if (!fitPage() || res.loading) return;
    if (res.buf.length < res.page * PER_PAGE + 1 && !res.done) goTo(res.page); else render();
  });
  ro.observe(grid);
  fitPage();

  reload();

  return { refresh, focus: () => form.querySelector('[data-f-q]')?.focus() };
}

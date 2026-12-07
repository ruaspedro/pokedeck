// Editor de deck (#/deck/:id) e de lista (#/list/:id), no mesmo formato:
// à esquerda as cartas escolhidas (com os filtros da coleção) e "Adicionar cartas" (abre a busca num modal);
// à direita as métricas, sempre relativas aos filtros: cartas na coleção / cartas filtradas e o valor delas.
// Lista: sem limite de cartas, sem regras e sem a divisão Pokémon/Treinador/Energia.
function EditorView(root, id, kind = 'deck') {
  const { esc } = UI;
  const isList = kind === 'list';
  const { TYPE_NAMES, typePt, CAT_NAMES, catPt, GEN_TOP, genOf, setOf } = CardFilters;
  const S = isList
    ? { get: (i) => Lists.get(i), save: (d) => Lists.save(d), patch: (i, f) => Lists.patch(i, f), remove: (i) => Lists.remove(i), back: '#/perfil/lists', backLabel: 'Minhas listas', noun: 'lista' }
    : { get: (i) => Store.get(i), save: (d) => Store.upsert(d), patch: (i, f) => Store.patch(i, f), remove: (i) => Store.remove(i), back: '#/perfil/decks', backLabel: 'Meus decks', noun: 'deck' };
  const saved = S.get(id);

  if (!saved) {
    root.innerHTML = `
      <section class="page"><div class="empty empty-hero">
        ${Icons.alert}<h1>${isList ? 'Lista não encontrada' : 'Deck não encontrado'}</h1>
        <p class="muted">Ele pode ter sido excluído ou criado em outro navegador.</p>
        <a class="btn btn-primary" href="${S.back}">${Icons.back} ${S.backLabel}</a>
      </div></section>`;
    return {};
  }

  let deck = structuredClone(saved);
  deck.cards.forEach((c) => { c.qty ||= 1; });
  let dirty = false;
  let rates = null;
  let adder = null; // busca de cartas aberta no modal "Adicionar cartas"
  const dismissed = new Set(); // avisos fechados (enquanto o editor estiver aberto)
  const f = { q: '', cat: [], type: [], gen: [], set: [], ill: [], lang: [], show: [], sort: '' };
  const MULTI = ['cat', 'type', 'gen', 'set', 'ill', 'lang', 'show'];

  const langOf = (c) => c.lang || 'pt';
  const keyOf = (c) => `${langOf(c)}|${c.id}`;
  const ownedOf = (c) => Collection.qtyOf(c.id, langOf(c));
  const unit = (c) => Prices.unitBRL(c.price, rates);
  const total = () => deck.cards.reduce((n, c) => n + c.qty, 0);

  const titlePrefix = isList ? 'Editor de lista' : 'Editor de deck';
  root.innerHTML = `
    <section class="editor ${isList ? 'is-list' : ''}">
      <h1 class="sr-only" data-editor-title>${titlePrefix}${deck.name ? `: ${esc(deck.name)}` : ''}</h1>
      <div class="editor-head">
        <div class="editor-head-main">
          <a class="btn btn-ghost btn-sm" href="${S.back}">${Icons.back} ${S.backLabel}</a>
          <div class="deck-name-wrap">
            <label for="deck-name" class="sr-only">Nome ${isList ? 'da lista' : 'do deck'}</label>
            <input id="deck-name" class="deck-name" type="text" maxlength="40" value="${esc(deck.name)}" placeholder="Nome ${isList ? 'da lista' : 'do deck'}" aria-describedby="deck-name-error">
            <span class="deck-name-icon" aria-hidden="true">${Icons.edit}</span>
            <span id="deck-name-error" class="field-error deck-name-error" aria-live="polite"></span>
          </div>
        </div>
        <div class="editor-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-action="export" aria-label="Copiar lista">${Icons.list} <span class="hide-sm">Copiar lista</span></button>
          <button type="button" class="btn btn-primary btn-sm btn-save" data-action="save" title="Salvar (Ctrl+S)">${Icons.save} <span class="save-label">Salvar</span></button>
          <button type="button" class="btn btn-ghost btn-sm editor-gear" data-action="deck-settings" title="Configurações ${isList ? 'da lista' : 'do deck'}" aria-label="Configurações ${isList ? 'da lista' : 'do deck'}">${PixelIcons.icon('cog')}</button>
        </div>
      </div>

      <div class="editor-body">
        <section class="pane search-pane deck-main" aria-label="Cartas ${isList ? 'da lista' : 'do deck'}">
          <form class="lb-bar cs-bar ed-bar" autocomplete="off"></form>
          <div class="ed-results"></div>
        </section>
        <aside class="pane deck-pane" aria-label="Métricas"></aside>
      </div>
    </section>`;

  const editorTitle = root.querySelector('[data-editor-title]');
  const nameInput = root.querySelector('#deck-name');
  const nameError = root.querySelector('.deck-name-error');
  const saveBtn = root.querySelector('[data-action="save"]');
  const deckPane = root.querySelector('.deck-pane');
  const bar = root.querySelector('.ed-bar');
  const results = root.querySelector('.ed-results');

  // ---------- Estado "salvo / não salvo" ----------
  function setDirty(v) {
    dirty = v;
    saveBtn.disabled = !dirty;
    saveBtn.title = dirty ? 'Salvar (Ctrl+S) — há alterações não salvas' : 'Tudo salvo';
  }

  // ---------- Operações ----------
  async function addFromSearch(card, lang = 'pt') {
    try {
      const detail = await Api.card(card.id, lang);
      addEntry(CardDetail.toEntry(detail), lang);
    } catch (err) {
      UI.toast(`Não foi possível adicionar "${card.name}": ${err.message}`, { type: 'error' });
    }
  }

  function addEntry(entry, lang = 'pt') {
    if (!isList) {
      const check = Rules.canAdd(deck, entry);
      if (!check.ok) { UI.toast(check.reason, { type: 'warn' }); return false; }
    }
    const key = keyOf({ id: entry.id, lang: isList ? lang : 'pt' });
    const existing = deck.cards.find((c) => keyOf(c) === key);
    if (existing) existing.qty++;
    else deck.cards.push({ ...entry, ...(isList ? { lang } : {}), qty: 1 });
    changed(key);
    if (!isList && total() === Rules.DECK_SIZE) {
      UI.toast(Rules.isReady(deck) ? 'Deck completo com 60 cartas! Não esqueça de salvar.' : 'Deck com 60 cartas. Confira os avisos antes de salvar.', { type: Rules.isReady(deck) ? 'success' : 'warn' });
    }
    return true;
  }

  function removeOne(key) {
    const entry = deck.cards.find((c) => keyOf(c) === key);
    if (!entry) return;
    if (entry.qty > 1) { entry.qty--; changed(key); } else removeAll(key);
  }

  function removeAll(key) {
    const index = deck.cards.findIndex((c) => keyOf(c) === key);
    if (index < 0) return;
    const [entry] = deck.cards.splice(index, 1);
    changed();
    UI.toast(`${entry.qty}× "${entry.name}" removida ${isList ? 'da lista' : 'do deck'}.`, {
      action: {
        label: 'Desfazer',
        onClick: () => {
          if (!isList && total() + entry.qty > Rules.DECK_SIZE) {
            UI.toast('Não dá para desfazer: o deck passaria de 60 cartas.', { type: 'warn' });
            return;
          }
          deck.cards.splice(Math.min(index, deck.cards.length), 0, entry);
          changed(keyOf(entry));
        },
      },
      timeout: 6000,
    });
  }

  function changed(highlight) {
    setDirty(true);
    renderAll(highlight);
    adder?.refresh();
  }

  // ---------- Filtros ----------
  const isActive = () => !!f.q || !!f.liked || MULTI.some((k) => f[k].length);
  const opt = (v, label, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
  const sopt = (v, label, cur, pair, dir, group = label) => `<option value="${esc(v)}" data-pair="${pair}" data-dir="${dir}" data-label="${esc(group)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`; // par do menu Ordem (▼/▲)
  const mopt = (v, label, list) => `<option value="${esc(v)}" ${list.includes(String(v)) ? 'selected' : ''}>${esc(label)}</option>`;

  function setOptions() {
    const seen = new Map();
    deck.cards.forEach((c) => { const s = setOf(c.id); if (!seen.has(s)) seen.set(s, c.setName || s); });
    return [...seen].map(([s, name]) => mopt(s, name, f.set)).join('');
  }
  const langs = () => [...new Set(deck.cards.map(langOf))];

  function barHtml() {
    const active = isActive();
    return `
      <div class="lb-top">
        <span class="lb-count" aria-live="polite"></span>
        <button type="button" class="lb-clear ${active ? '' : 'is-idle'}" data-f-clear ${active ? '' : 'tabindex="-1" aria-hidden="true"'}>${Icons.x} Limpar filtros</button>
        <button type="button" class="btn btn-primary btn-sm ed-add" data-action="add-cards">${Icons.plus} Adicionar cartas</button>
      </div>
      <label class="lb-search">${PixelIcons.icon('search')}<input type="search" data-f-q value="${esc(f.q)}" placeholder="Buscar ${isList ? 'na lista' : 'no deck'}" aria-label="Buscar pelo nome"></label>
      <div class="lb-filters">
        ${isList ? `<select class="lb-filter" multiple data-f="lang" data-label="Idioma" aria-label="Idioma">${langs().map((l) => mopt(l, Api.LANGS[l] || l, f.lang)).join('')}</select>` : ''}
        <select class="lb-filter" multiple data-f="cat" data-label="Categoria" aria-label="Categoria">${Object.keys(CAT_NAMES).map((c) => mopt(c, c, f.cat)).join('')}</select>
        <select class="lb-filter" multiple data-f="type" data-label="Tipo" aria-label="Tipo">${Object.keys(TYPE_NAMES).map((t) => mopt(t, t, f.type)).join('')}</select>
        <select class="lb-filter" multiple data-f="gen" data-label="Geração" aria-label="Geração">${GEN_TOP.map((_, i) => mopt(String(i + 1), `Geração ${i + 1}`, f.gen)).join('')}</select>
        <select class="lb-filter" multiple data-f="set" data-label="Expansão" aria-label="Expansão">${setOptions()}</select>
        <select class="lb-filter" multiple data-f="ill" data-label="Ilustrador" aria-label="Ilustrador">${[...new Set([...f.ill, ...deck.cards.map((c) => c.illustrator).filter(Boolean)])].sort((a, b) => a.localeCompare(b)).map((n) => mopt(n, n, f.ill)).join('')}</select>
        <select class="lb-filter" multiple data-f="show" data-label="Coleção" aria-label="Coleção">${mopt('have', 'tenho', f.show)}${mopt('missing', 'não tenho', f.show)}</select>
        <select class="lb-filter lb-sort" data-f="sort" data-static="Ordem" data-sort-toggle aria-label="Ordenar">${opt('', 'padrão', f.sort)}${sopt('name', 'nome (A–Z)', f.sort, 'name', 'desc', 'nome')}${sopt('name_desc', 'nome (Z–A)', f.sort, 'name', 'asc', 'nome')}${sopt('expensive', 'mais caras', f.sort, 'price', 'desc')}${sopt('cheap', 'mais baratas', f.sort, 'price', 'asc', 'mais caras')}${sopt('qty', 'mais cópias', f.sort, 'qty', 'desc')}${sopt('qty_asc', 'menos cópias', f.sort, 'qty', 'asc', 'mais cópias')}</select>
        <button type="button" class="lb-like ${f.liked ? 'is-on' : ''}" data-f-liked aria-pressed="${!!f.liked}" aria-label="Só cartas que curti" title="Só as cartas que curti">${PixelIcons.icon('heart')}</button>
      </div>`;
  }

  function filtered() {
    const q = f.q.toLowerCase();
    const rows = deck.cards.filter((c) => {
      const own = ownedOf(c);
      return (!q || c.name.toLowerCase().includes(q))
        && (!f.lang.length || f.lang.includes(langOf(c)))
        && (!f.cat.length || f.cat.includes(catPt.get(c.category)))
        && (!f.type.length || (c.types || []).some((t) => f.type.includes(typePt.get(t))))
        && (!f.gen.length || f.gen.includes(String(genOf(c))))
        && (!f.set.length || f.set.includes(setOf(c.id)))
        && (!f.ill.length || f.ill.includes(c.illustrator))
        && (!f.liked || Likes.has(c.id, langOf(c)))
        && (!f.show.length || (f.show.includes('have') && own > 0) || (f.show.includes('missing') && own === 0));
    });
    const catIdx = (c) => Rules.CATEGORIES.indexOf(catPt.get(c.category) || c.category);
    const sorters = {
      '': (x, y) => catIdx(x) - catIdx(y) || x.name.localeCompare(y.name, 'pt'),
      name: (x, y) => x.name.localeCompare(y.name, 'pt'),
      expensive: (x, y) => (unit(y) ?? -1) - (unit(x) ?? -1),
      cheap: (x, y) => (unit(x) ?? Infinity) - (unit(y) ?? Infinity),
      qty: (x, y) => y.qty - x.qty || x.name.localeCompare(y.name, 'pt'),
      qty_asc: (x, y) => x.qty - y.qty || x.name.localeCompare(y.name, 'pt'),
      name_desc: (x, y) => y.name.localeCompare(x.name, 'pt'),
    };
    return rows.sort(sorters[f.sort] || sorters['']);
  }

  // ---------- Cartas escolhidas ----------
  function tileHtml(c, highlight) {
    const key = keyOf(c);
    const own = ownedOf(c);
    const check = isList ? { ok: true } : Rules.canAdd(deck, c);
    const price = Prices.short(c.price, rates);
    const ownBadge = own === 0
      ? `<span class="own-badge is-missing" title="Você não tem esta carta na coleção (faltam ${c.qty})">${Icons.alert} Falta ${c.qty}<span class="sr-only"> na coleção</span></span>`
      : own >= c.qty
        ? `<span class="own-badge is-full" title="Na sua coleção: ${own} de ${c.qty}">${Icons.check} ${own}/${c.qty}<span class="sr-only"> na coleção (completo)</span></span>`
        : `<span class="own-badge is-partial" title="Na sua coleção: ${own} de ${c.qty} (faltam ${c.qty - own})">${Icons.alert} ${own}/${c.qty}<span class="sr-only"> na coleção (faltam ${c.qty - own})</span></span>`;
    return `
      <article class="tile ed-tile ${highlight ? 'flash' : ''} ${own ? '' : 'is-unowned'}" role="listitem" data-key="${esc(key)}">
        <button type="button" class="tile-img" data-action="detail" aria-label="Ver detalhes de ${esc(c.name)}"><img loading="lazy" src="${esc(Api.image(c.image))}" alt=""></button>
        <span class="qty-badge" aria-label="${c.qty} ${isList ? 'na lista' : 'no deck'}">${c.qty}×</span>
        ${ownBadge}
        <div class="tile-foot">
          <span class="tile-name" title="${esc(c.name)}">${esc(c.name)}</span>
          ${isList && langOf(c) !== 'pt' ? `<span class="lang-chip">${esc(langOf(c))}</span>` : ''}
        </div>
        <div class="ed-tile-row">
          <div class="stepper" role="group" aria-label="Quantidade de ${esc(c.name)}">
            <button type="button" data-action="dec" aria-label="Remover uma cópia de ${esc(c.name)}">${Icons.minus}</button>
            <output>${c.qty}</output>
            <button type="button" data-action="inc" aria-label="Adicionar uma cópia de ${esc(c.name)}" aria-disabled="${!check.ok}" title="${esc(check.ok ? 'Adicionar uma cópia' : check.reason)}">${Icons.plus}</button>
          </div>
          ${price ? `<span class="ed-price">${esc(price)}</span>` : ''}
          <button type="button" class="icon-btn icon-btn-danger" data-action="remove" aria-label="Remover todas as cópias de ${esc(c.name)}" title="Remover">${Icons.trash}</button>
        </div>
      </article>`;
  }

  function renderResults(rows, highlight) {
    if (!deck.cards.length) {
      results.innerHTML = `
        <div class="ed-empty">
          ${Icons.layers}
          <p><strong>${isList ? 'Sua lista está vazia.' : 'Seu deck está vazio.'}</strong></p>
          <p class="muted">Clique em "Adicionar cartas" para buscar e escolher cartas.</p>
        </div>`;
      return;
    }
    if (!rows.length) {
      results.innerHTML = `
        <div class="ed-empty">
          ${Icons.search}
          <p><strong>Nenhuma carta ${isList ? 'da lista' : 'do deck'} com esses filtros.</strong></p>
          <button type="button" class="btn btn-ghost" data-f-clear>${Icons.filterOff} Limpar filtros</button>
        </div>`;
      return;
    }
    results.innerHTML = `<div class="card-grid ed-grid" role="list">${rows.map((c) => tileHtml(c, keyOf(c) === highlight)).join('')}</div>`;
    if (highlight) results.querySelector(`.ed-tile[data-key="${CSS.escape(highlight)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // ---------- Métricas (relativas aos filtros) ----------
  function renderMetrics(rows) {
    const shown = rows.reduce((n, c) => n + c.qty, 0);
    const owned = rows.reduce((n, c) => n + Math.min(c.qty, ownedOf(c)), 0);
    let value = 0, priced = 0, missing = 0;
    rows.forEach((c) => {
      const u = unit(c);
      if (u == null) missing += c.qty; else { value += u * c.qty; priced++; }
    });
    const valueText = !rows.length ? Prices.money(0) : rates ? Prices.money(value) : '…';
    const hidden = isList && deck.hideValue;
    const n = total();
    const full = !isList && n === Rules.DECK_SIZE;
    const pct = isList ? 0 : Math.min(100, Math.round((n / Rules.DECK_SIZE) * 100));
    const byCat = Rules.CATEGORIES.reduce((acc, cat) => ({ ...acc, [cat]: rows.filter((c) => (catPt.get(c.category) || c.category) === cat).reduce((s, c) => s + c.qty, 0) }), {});
    const issues = isList ? [] : Rules.validate(deck).filter((i) => !dismissed.has(i.msg));

    deckPane.innerHTML = `
      <div class="deck-summary">
        <div class="ed-metric-top">
          <div class="counter ${shown && owned === shown ? 'is-full' : ''}" aria-live="polite" aria-atomic="true" title="Cartas que você já tem na coleção / cartas ${isActive() ? 'filtradas' : (isList ? 'na lista' : 'no deck')}">
            <span class="counter-num">${owned}</span><span class="counter-max">/${shown}</span>
            <span class="counter-label">na coleção</span>
          </div>
          <span class="ed-value" title="${hidden ? 'Valor oculto nas configurações da lista' : `Valor de mercado das ${shown} cartas${isActive() ? ' filtradas' : ''}${missing ? ` (${missing} sem preço)` : ''}`}">${hidden ? 'valor oculto' : `≈ ${valueText}`}</span>
        </div>
        ${isList
          ? `<p class="ed-total"><strong>${n}</strong> ${n === 1 ? 'carta' : 'cartas'} na lista</p>`
          : `<div class="meter ${full ? 'is-full' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${Rules.DECK_SIZE}" aria-valuenow="${n}" aria-label="Cartas no deck"><span style="width:${pct}%"></span></div>
             <p class="ed-total"><strong>${n}</strong>/${Rules.DECK_SIZE} cartas no deck</p>
             <div class="cat-split">${Rules.CATEGORIES.map((cat) => `<div><strong>${byCat[cat]}</strong><span>${esc(cat)}</span></div>`).join('')}</div>`}
      </div>
      ${isList ? '' : issues.length
        ? `<ul class="issues" aria-label="Avisos do deck">${issues.map((i) => `<li class="issue issue-${i.level}">${i.level === 'error' ? Icons.alert : Icons.info}<span>${esc(i.msg)}</span><button type="button" class="issue-x" data-dismiss="${esc(i.msg)}" aria-label="Fechar aviso" title="Fechar aviso">${Icons.x}</button></li>`).join('')}</ul>`
        : Rules.validate(deck).length ? '' : `<p class="issue issue-ok">${Icons.check}<span>Deck válido e pronto para jogar!</span></p>`}`;
  }

  function renderAll(highlight) {
    const rows = filtered();
    const count = bar.querySelector('.lb-count');
    if (count) count.innerHTML = `<span><strong>${rows.length}</strong> ${rows.length === 1 ? 'carta' : 'cartas'}${isActive() ? ` de ${deck.cards.length}` : ''}</span>`;
    // Opções que dependem das cartas (expansões, idiomas), sem mexer numa lista aberta.
    const tmp = document.createElement('div');
    tmp.innerHTML = barHtml();
    ['set', 'ill', 'lang'].forEach((k) => {
      const s = bar.querySelector(`select[data-f="${k}"]`), ns = tmp.querySelector(`select[data-f="${k}"]`);
      if (s && ns && s.innerHTML !== ns.innerHTML && !s.closest('.pxs.is-open')) s.innerHTML = ns.innerHTML;
    });
    const clr = bar.querySelector('[data-f-clear]');
    if (clr) {
      const active = isActive();
      clr.classList.toggle('is-idle', !active);
      if (active) { clr.removeAttribute('tabindex'); clr.removeAttribute('aria-hidden'); } else { clr.setAttribute('tabindex', '-1'); clr.setAttribute('aria-hidden', 'true'); }
    }
    renderResults(rows, highlight);
    renderMetrics(rows);
  }

  bar.innerHTML = barHtml();
  bar.addEventListener('submit', (e) => e.preventDefault());
  bar.addEventListener('input', (e) => {
    if (!e.target.matches('[data-f-q]')) return;
    f.q = e.target.value.trim();
    renderAll();
  });
  bar.addEventListener('change', (e) => {
    const k = e.target.dataset?.f;
    if (!k) return;
    if (MULTI.includes(k)) f[k] = [...e.target.selectedOptions].map((o) => o.value).filter(Boolean);
    else f[k] = e.target.value;
    renderAll();
  });
  function clearFilters() {
    Object.assign(f, { q: '', cat: [], type: [], gen: [], set: [], ill: [], lang: [], show: [], liked: false });
    bar.innerHTML = barHtml();
    renderAll();
  }

  root.querySelector('.deck-main').addEventListener('click', (e) => {
    if (e.target.closest('[data-f-clear]')) return clearFilters();
    const lk = e.target.closest('[data-f-liked]');
    if (lk) {
      f.liked = !f.liked;
      lk.classList.toggle('is-on', f.liked);
      lk.setAttribute('aria-pressed', String(f.liked));
      return renderAll();
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'add-cards') return openAdder();
    const tileEl = btn.closest('.ed-tile');
    const key = tileEl?.dataset.key;
    const entry = deck.cards.find((c) => keyOf(c) === key);
    if (!entry) return;
    const tilesBefore = [...results.querySelectorAll('.ed-tile[data-key]')];
    const tileIdx = tilesBefore.indexOf(tileEl);
    const willRemove = action === 'remove' || (action === 'dec' && entry.qty <= 1);
    if (action === 'inc') addEntry(entry, langOf(entry));
    if (action === 'dec') removeOne(key);
    if (action === 'remove') removeAll(key);
    if (action === 'detail') openDetail(entry);
    if (willRemove) {
      const tilesAfter = [...results.querySelectorAll('.ed-tile[data-key]')];
      const nextTile = tilesAfter[Math.min(tileIdx, tilesAfter.length - 1)];
      (nextTile?.querySelector('[data-action="detail"]') || bar.querySelector('[data-action="add-cards"]'))?.focus();
    } else if (action === 'inc' || action === 'dec') {
      results.querySelector(`.ed-tile[data-key="${CSS.escape(key)}"] [data-action="${action}"]`)?.focus();
    }
  });

  function openDetail(entry) {
    // Vizinhas: as cartas que estão na tela, na mesma ordem.
    const siblings = [...results.querySelectorAll('.ed-tile[data-key]')]
      .map((t) => deck.cards.find((c) => keyOf(c) === t.dataset.key)).filter(Boolean)
      .map((c) => ({ id: c.id, name: c.name, lang: langOf(c) }));
    if (isList) return CardDetail.open(entry.id, { name: entry.name, lang: langOf(entry), siblings });
    CardDetail.open(entry.id, {
      name: entry.name,
      siblings,
      mode: 'deck',
      getDeck: () => deck,
      onAdd: (e) => addEntry(e),
      onRemove: (cardId) => removeOne(`pt|${cardId}`),
    });
  }

  // ---------- "Adicionar cartas": a busca de cartas num modal ----------
  function openAdder() {
    const m = UI.openModal({
      title: isList ? 'Adicionar cartas à lista' : 'Adicionar cartas ao deck',
      size: 'xl',
      body: '<div class="adder"></div>',
      footer: `<span class="adder-status" aria-live="polite"></span><button type="button" class="btn btn-primary" data-close>Concluir</button>`,
      onClose: () => { adder = null; },
    });
    const status = () => {
      const el = m.foot.querySelector('.adder-status');
      if (el) el.innerHTML = isList ? `<strong>${total()}</strong> ${total() === 1 ? 'carta' : 'cartas'} na lista` : `<strong>${total()}</strong>/${Rules.DECK_SIZE} cartas no deck`;
    };
    const search = createCardSearch(m.body.querySelector('.adder'), {
      mode: 'deck',
      languages: isList,
      getDeck: () => deck,
      qtyOf: (c, lang) => deck.cards.find((x) => keyOf(x) === `${isList ? lang : 'pt'}|${c.id}`)?.qty || 0,
      blockReason: isList ? () => null : (c) => Rules.blockReason(deck, c),
      onAdd: (card, lang) => addFromSearch(card, isList ? lang : 'pt'),
      onOpen: (card, lang, siblings) => CardDetail.open(card.id, { name: card.name, lang, siblings }),
    });
    adder = { refresh: () => { search.refresh(); status(); } };
    status();
    search.focus();
  }

  deckPane.addEventListener('click', (e) => {
    const x = e.target.closest('[data-dismiss]');
    if (!x) return;
    const allDismiss = [...deckPane.querySelectorAll('[data-dismiss]')];
    const idx = allDismiss.indexOf(x);
    dismissed.add(x.dataset.dismiss);
    renderAll();
    const remaining = [...deckPane.querySelectorAll('[data-dismiss]')];
    const nextBtn = remaining[Math.min(idx, remaining.length - 1)];
    (nextBtn || bar.querySelector('[data-action="add-cards"]') || nameInput)?.focus();
  });

  // ---------- Nome ----------
  nameInput.addEventListener('input', () => {
    deck.name = nameInput.value;
    const trimmed = deck.name.trim();
    if (editorTitle) editorTitle.textContent = trimmed ? `${titlePrefix}: ${trimmed}` : titlePrefix;
    nameError.textContent = '';
    nameInput.removeAttribute('aria-invalid');
    setDirty(true);
  });

  // ---------- Salvar ----------
  async function save() {
    const name = nameInput.value.trim();
    if (!name) {
      nameError.textContent = `${isList ? 'A lista' : 'O deck'} precisa de um nome.`;
      nameInput.setAttribute('aria-invalid', 'true');
      nameInput.focus();
      UI.toast(`Dê um nome ${isList ? 'à lista' : 'ao deck'} antes de salvar.`, { type: 'warn' });
      return false;
    }
    deck.name = name;
    nameInput.value = name;
    if (editorTitle) editorTitle.textContent = `${titlePrefix}: ${name}`;
    const errors = isList ? [] : Rules.validate(deck).filter((i) => i.level === 'error');
    if (errors.length) {
      const ok = await UI.confirm({
        title: 'Deck ainda incompleto',
        message: 'Este deck ainda não segue todas as regras. Você pode salvá-lo como rascunho e terminar depois.',
        details: errors.map((e) => e.msg),
        confirmLabel: 'Salvar como rascunho',
        cancelLabel: 'Continuar editando',
      });
      if (!ok) return false;
    }
    S.save(deck);
    setDirty(false);
    UI.toast(isList ? 'Lista salva.' : errors.length ? 'Rascunho salvo.' : 'Deck salvo e pronto para jogar!', { type: 'success' });
    return true;
  }

  root.querySelector('.editor-head').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'save') save();
    if (btn.dataset.action === 'export') exportList();
    if (btn.dataset.action === 'deck-settings') openSettings();
  });

  // Texto da lista: decks usam o formato com categorias; listas, uma carta por linha.
  function listText() {
    if (!isList) return deckListText(deck, rates);
    const lines = [`${deck.name} (${total()} cartas)`, ''];
    deck.cards.forEach((c) => lines.push(`${c.qty} ${c.name} (${c.id})${langOf(c) !== 'pt' ? ` [${langOf(c)}]` : ''}`));
    return lines.join('\n');
  }

  async function exportList() {
    const text = listText();
    if (await UI.copyText(text)) UI.toast('Lista copiada para a área de transferência.', { type: 'success' });
    else UI.openModal({ title: isList ? 'Cartas da lista' : 'Lista do deck', body: `<textarea class="export-box" readonly rows="14" aria-label="Lista em texto">${esc(text)}</textarea>` });
  }

  // ---------- Configurações: capa, visibilidade, valor (listas), exportar/importar e excluir ----------
  function openSettings() {
    const vis = () => (deck.visibility === 'private' ? 'private' : 'public');
    const noun = isList ? 'esta lista' : 'este deck';
    const m = UI.openModal({
      title: isList ? 'Configurações da lista' : 'Configurações do deck',
      body: `
        <div class="dk-set">
          <section class="dk-sec">
            <h3 class="dk-sec-title">Capa</h3>
            <div class="dk-cover">
              <div class="dk-cover-prev deck-card"></div>
              <div class="dk-cover-side">
                <p class="dk-hint">Escolha uma carta ${isList ? 'da lista' : 'do deck'} ou envie uma imagem. Na automática, aparecem até 3 cartas em leque.</p>
                <div class="dk-cover-opts"></div>
                <div class="dk-row">
                  <button type="button" class="btn btn-ghost btn-sm" data-cover-upload>${Icons.plus} Enviar imagem</button>
                </div>
              </div>
            </div>
          </section>
          <section class="dk-sec">
            <h3 class="dk-sec-title">Visibilidade</h3>
            <div class="dk-vis" role="radiogroup" aria-label="Visibilidade">
              <button type="button" class="dk-vis-btn" role="radio" data-vis="public">${PixelIcons.icon('eye')}<span><strong>Público</strong><small>Aparece no seu perfil para outros usuários.</small></span></button>
              <button type="button" class="dk-vis-btn" role="radio" data-vis="private">${PixelIcons.icon('lock')}<span><strong>Privado</strong><small>Só você vê ${noun}.</small></span></button>
            </div>
            ${isList ? `<label class="px-check dk-hide-value"><input type="checkbox" data-hide-value ${deck.hideValue ? 'checked' : ''}> Esconder o valor desta lista</label>` : ''}
          </section>
          <section class="dk-sec">
            <h3 class="dk-sec-title">Exportar</h3>
            <p class="dk-hint">A lista sai no formato "quantidade nome (código)", que pode ser importada de volta.</p>
            <div class="dk-row">
              <button type="button" class="btn btn-ghost btn-sm" data-dk="copy">${Icons.list} Copiar lista</button>
              <button type="button" class="btn btn-ghost btn-sm" data-dk="download">${Icons.save} Baixar arquivo .txt</button>
            </div>
          </section>
          <section class="dk-sec">
            <h3 class="dk-sec-title">Importar</h3>
            <p class="dk-hint">Cole uma lista (uma carta por linha, ex.: <code>4 Pikachu (sv01-063)</code>) ou carregue um arquivo .txt.</p>
            <textarea class="px-input dk-import" rows="5" spellcheck="false" aria-label="Lista de cartas para importar" placeholder="4 Pikachu (sv01-063)&#10;2 Pesquisa de Professores (sv01-189)"></textarea>
            <div class="dk-row dk-import-row">
              <label class="btn btn-ghost btn-sm dk-file">${Icons.plus} Carregar arquivo<input type="file" accept=".txt,text/plain" class="sr-only"></label>
              <button type="button" class="btn btn-primary btn-sm dk-import-btn" data-dk="import">Importar</button>
              <label class="px-check"><input type="checkbox" data-dk-replace> Substituir cartas</label>
            </div>
          </section>
          ${deck.system ? '' : `<section class="dk-sec">
            <button type="button" class="btn btn-ghost btn-sm btn-danger" data-dk="delete">${Icons.trash} Excluir ${noun}</button>
          </section>`}
        </div>`,
    });
    const body = m.body;
    const paintVis = () => body.querySelectorAll('[data-vis]').forEach((b) => {
      const on = b.dataset.vis === vis();
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    paintVis();
    const visGroup = body.querySelector('.dk-vis');
    visGroup.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      const btns = [...visGroup.querySelectorAll('[data-vis]')];
      const i = btns.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
      const next = btns[(i + dir + btns.length) % btns.length];
      deck.visibility = next.dataset.vis;
      setDirty(true); // só grava no botão Salvar do editor
      paintVis();
      next.focus();
      UI.toast(`${deck.visibility === 'private' ? 'Privado' : 'Público'}. Clique em Salvar para manter.`, { type: 'info', timeout: 2200 });
    });
    const paintCover = () => {
      body.querySelector('.dk-cover-prev').innerHTML = DeckCards.cover(deck, isList ? 'list' : 'deck');
      const cur = deck.cover?.image ? 'image' : deck.cover?.card && deck.cards.some((c) => c.id === deck.cover.card) ? deck.cover.card : 'auto';
      const seen = new Set();
      const cards = deck.cards.filter((c) => !seen.has(c.id) && seen.add(c.id));
      body.querySelector('.dk-cover-opts').innerHTML = `
        <button type="button" class="dk-cover-opt dk-cover-auto ${cur === 'auto' ? 'is-on' : ''}" data-cover="auto" title="Automática" aria-label="Capa automática" aria-pressed="${cur === 'auto'}">Auto</button>
        ${cur === 'image' ? `<button type="button" class="dk-cover-opt is-on" data-cover="image" title="Imagem enviada" aria-label="Imagem enviada" aria-pressed="true" style="background-image:url('${esc(deck.cover.image)}')"></button>` : ''}
        ${cards.map((c) => `<button type="button" class="dk-cover-opt ${cur === c.id ? 'is-on' : ''}" data-cover="${esc(c.id)}" title="${esc(c.name)}" aria-label="Usar ${esc(c.name)} como capa" aria-pressed="${cur === c.id}"><img src="${esc(Api.image(c.image))}" alt="" loading="lazy"></button>`).join('')}
        ${cards.length ? '' : `<span class="dk-hint dk-cover-empty">Adicione cartas ${isList ? 'à lista' : 'ao deck'} para escolher uma delas.</span>`}`;
    };
    const setCover = (cover) => {
      deck.cover = cover;
      setDirty(true); // só grava no botão Salvar do editor (sair sem salvar avisa)
      paintCover();
      renderAll();
    };
    paintCover();
    body.querySelector('input[type=file]').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (file) body.querySelector('.dk-import').value = await file.text();
    });
    body.addEventListener('change', (e) => {
      if (!e.target.matches('[data-hide-value]')) return;
      deck.hideValue = e.target.checked;
      setDirty(true);
      renderAll();
    });
    body.addEventListener('click', async (e) => {
      const cv = e.target.closest('[data-cover]');
      if (cv) {
        if (cv.dataset.cover === 'auto') setCover(null);
        else if (cv.dataset.cover !== 'image') setCover({ card: cv.dataset.cover });
        return;
      }
      if (e.target.closest('[data-cover-upload]')) {
        try {
          const image = await Images.pick({ w: 720, h: 400, fit: 'cover' });
          if (image) setCover({ image });
        } catch (err) { UI.toast(err.message, { type: 'error' }); }
        return;
      }
      const v = e.target.closest('[data-vis]');
      if (v) {
        deck.visibility = v.dataset.vis;
        setDirty(true); // só grava no botão Salvar do editor
        paintVis();
        UI.toast(`${deck.visibility === 'private' ? 'Privado' : 'Público'}. Clique em Salvar para manter.`, { type: 'info', timeout: 2200 });
        return;
      }
      const act = e.target.closest('[data-dk]')?.dataset.dk;
      if (act === 'copy') return exportList();
      if (act === 'download') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([listText()], { type: 'text/plain;charset=utf-8' }));
        a.download = `${(deck.name || S.noun).replace(/[\\/:*?"<>|]+/g, '_')}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        return;
      }
      if (act === 'delete') {
        const ok = await UI.confirm({
          title: isList ? 'Excluir lista?' : 'Excluir deck?',
          message: `"${deck.name}" e suas ${total()} cartas serão removidos deste navegador.`,
          confirmLabel: 'Excluir',
          danger: true,
        });
        if (!ok) return;
        S.remove(deck.id);
        dirty = false;
        m.close();
        location.hash = S.back;
        UI.toast(`"${deck.name}" excluído.`);
        return;
      }
      if (act === 'import') {
        const btn = e.target.closest('[data-dk]');
        if (btn.disabled) return;
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner spinner-sm"></span> Importando';
        const ok = await importList(body.querySelector('.dk-import').value, body.querySelector('[data-dk-replace]').checked);
        btn.disabled = false;
        btn.textContent = 'Importar';
        if (ok) m.close();
      }
    });
  }

  // Lê linhas "4 Pikachu (sv01-063)" (ou "4x ...", com "[en]" no fim para outro idioma nas listas).
  async function importList(text, replace) {
    const lines = text.split(/\r?\n/).map((l) => /^\s*(\d+)\s*x?\s+(.+?)\s*\(([^()\s]+)\)(?:\s*\[([\w-]+)\])?/i.exec(l)).filter(Boolean);
    if (!lines.length) {
      UI.toast('Nenhuma carta reconhecida. Use uma linha por carta: "4 Pikachu (sv01-063)".', { type: 'warn' });
      return false;
    }
    const found = await Promise.all(lines.map(async ([, qty, name, cid, lng]) => {
      const lang = isList && lng ? lng : 'pt';
      try { return { qty: +qty, lang, entry: CardDetail.toEntry(await Api.card(cid, lang)) }; } catch { return { qty: +qty, name, missing: true }; }
    }));
    const before = structuredClone(deck.cards);
    if (replace) deck.cards = [];
    let added = 0, blocked = 0;
    const missing = found.filter((x) => x.missing).length;
    found.filter((x) => !x.missing).forEach(({ qty, lang, entry }) => {
      for (let i = 0; i < qty; i++) {
        if (!isList && !Rules.canAdd(deck, entry).ok) { blocked++; continue; }
        const key = `${isList ? lang : 'pt'}|${entry.id}`;
        const ex = deck.cards.find((c) => keyOf(c) === key);
        if (ex) ex.qty++; else deck.cards.push({ ...entry, ...(isList ? { lang } : {}), qty: 1 });
        added++;
      }
    });
    changed();
    const extra = [blocked ? `${blocked} fora das regras` : '', missing ? `${missing} não encontradas` : ''].filter(Boolean).join(', ');
    UI.toast(`${added} ${added === 1 ? 'carta importada' : 'cartas importadas'}${extra ? ` (${extra})` : ''}. Não esqueça de salvar.`, {
      type: added ? 'success' : 'warn',
      action: { label: 'Desfazer', onClick: () => { deck.cards = before; changed(); } },
      timeout: 7000,
    });
    return added > 0;
  }

  // Ctrl+S salva; aviso do navegador ao fechar com alterações pendentes.
  function onKey(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (dirty) save();
    }
  }
  function onBeforeUnload(e) {
    if (dirty) { e.preventDefault(); e.returnValue = ''; }
  }
  document.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', onBeforeUnload);
  const offCol = Collection.onChange(() => renderAll());

  setDirty(false);
  renderAll();

  // Cotação do dia e preços de cartas salvas antes de existir o campo de preço.
  Prices.rates().then((r) => { rates = r; renderAll(); });
  if (!isList) {
    Prices.backfill(deck).then((ch) => {
      if (!ch) return;
      Store.patchPrices(deck.id, deck.cards);
      renderAll();
    });
  }

  return {
    isDirty: () => dirty,
    save,
    destroy() {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onBeforeUnload);
      offCol();
    },
  };
}

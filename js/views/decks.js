// Lista do deck em texto (usada em "Copiar lista" aqui e no editor).
function deckListText(deck, rates) {
  const lines = [`${deck.name} (${Rules.total(deck)}/${Rules.DECK_SIZE})`];
  Rules.CATEGORIES.forEach((cat) => {
    const cards = deck.cards.filter((c) => c.category === cat);
    if (!cards.length) return;
    lines.push('', `${cat}: ${cards.reduce((n, c) => n + c.qty, 0)}`);
    cards.forEach((c) => {
      const unit = Prices.short(c.price, rates);
      lines.push(`${c.qty} ${c.name} (${c.id})${unit ? ` · ${unit} un.` : ''}`);
    });
  });
  const v = Prices.deckValue(deck, rates);
  const total = v.total != null ? Prices.money(v.total) : v.eur ? Prices.money(v.eur, 'EUR') : null;
  if (total) lines.push('', `Valor estimado: ${total}${v.missing ? ` (${v.missing} cartas sem preço)` : ''}`);
  return lines.join('\n');
}

// Cartões de deck (aba Decks do perfil): capa, situação, contagem, valor e ações.
const DeckCards = (() => {
  const { esc } = UI;

  // Capa: imagem enviada, uma carta escolhida ou (automática) até 3 cartas em leque.
  function cover(deck, kind = 'deck') {
    if (deck.cover?.image) return `<div class="cover cover-img" style="background-image:url('${esc(deck.cover.image)}')"></div>`;
    const chosen = deck.cover?.card && deck.cards.find((c) => c.id === deck.cover.card);
    if (chosen) return `<div class="cover cover-1 cover-chosen"><img src="${esc(Api.image(chosen.image))}" alt="" loading="lazy"></div>`;
    // Automática: prioriza Pokémon, depois o resto.
    const sorted = [...deck.cards].sort((a, b) => (a.category === 'Pokémon' ? -1 : 0) - (b.category === 'Pokémon' ? -1 : 0));
    const picks = sorted.slice(0, 3);
    if (!picks.length) return `<div class="cover cover-empty">${Icons.layers}<span>${kind === 'list' ? 'Lista vazia' : 'Deck vazio'}</span></div>`;
    return `<div class="cover cover-${picks.length}">${picks.map((c) => `<img src="${esc(Api.image(c.image))}" alt="" loading="lazy">`).join('')}</div>`;
  }

  const qtyOf = (c) => c.qty || 1;
  const count = (deck) => deck.cards.reduce((n, c) => n + qtyOf(c), 0);
  const valueTitle = (rates) => `Valor estimado de mercado (Cardmarket / TCGplayer via TCGdex${rates?.date ? ` · cotação de ${rates.date}` : ''})`;

  // Valor estimado em reais (ou em euros quando não há cotação); null sem preço.
  function value(deck, rates) {
    if (!deck.cards.length || deck.hideValue) return null;
    if (deck.cards.some((c) => !c.qty)) deck = { ...deck, cards: deck.cards.map((c) => ({ ...c, qty: qtyOf(c) })) };
    const v = Prices.deckValue(deck, rates);
    return v.total != null ? { n: v.total, text: Prices.money(v.total) } : v.eur ? { n: v.eur, text: Prices.money(v.eur, 'EUR') } : null;
  }

  // Cartão de uma lista: mesmo formato, sem limite de cartas, sem situação e sem a divisão por categoria.
  function listCard(list, { rates = null, editable = true } = {}) {
    const n = count(list);
    const v = value(list, rates);
    const href = `#/list/${esc(list.id)}`;
    const buy = !!list.system; // Buylist ou Curtidas (listas padrão)
    return `
      <article class="deck-card list-card" data-id="${esc(list.id)}" data-kind="list">
        <a class="deck-card-link" href="${href}" aria-label="Abrir lista ${esc(list.name)}">${cover(list, 'list')}</a>
        <div class="deck-card-body">
          <div class="deck-card-title">
            <h3><a href="${href}">${esc(list.name)}</a></h3>
            <span class="deck-badges">${list.visibility === 'private' ? `<span class="badge badge-private" title="Só você vê esta lista">${PixelIcons.icon('lock')} Privada</span>` : ''}${list.system === 'buylist' ? '<span class="badge badge-buy">Compras</span>' : list.system === 'likes' ? `<span class="badge badge-like">${PixelIcons.icon('heart')} Curtidas</span>` : ''}</span>
          </div>
          <p class="deck-card-count"><strong>${n}</strong> ${n === 1 ? 'carta' : 'cartas'}${v ? ` <span class="deck-card-value" title="${esc(valueTitle(rates))}">≈ ${v.text}</span>` : ''}</p>
          ${list.description ? `<p class="small muted">${esc(list.description)}</p>` : ''}
          <p class="small muted">Atualizada em ${UI.formatDate(list.updatedAt)}</p>
        </div>
        <div class="deck-card-actions">
          ${editable ? `<a class="btn btn-primary btn-sm" href="${href}" aria-label="Editar lista ${esc(list.name)}">${Icons.edit} Editar</a>` : `<a class="btn btn-ghost btn-sm" href="${href}" aria-label="Ver lista ${esc(list.name)}">Ver lista</a>`}
          <button type="button" class="icon-btn" data-deck-action="export" title="Copiar lista" aria-label="Copiar lista de ${esc(list.name)}">${Icons.list}</button>
          ${editable && !buy ? `<button type="button" class="icon-btn icon-btn-danger" data-deck-action="delete" title="Excluir" aria-label="Excluir ${esc(list.name)}">${Icons.trash}</button>` : ''}
        </div>
      </article>`;
  }

  // editable: false mostra o deck de outro usuário (sem editar nem excluir).
  function card(deck, { rates = null, editable = true } = {}) {
    const n = Rules.total(deck);
    const ready = Rules.isReady(deck);
    const byCat = Rules.countByCategory(deck);
    const pct = Math.min(100, Math.round((n / Rules.DECK_SIZE) * 100));
    const v = value(deck, rates);
    const href = `#/deck/${esc(deck.id)}`;
    const title = editable ? `<a href="${href}">${esc(deck.name)}</a>` : esc(deck.name);
    return `
      <article class="deck-card" data-id="${esc(deck.id)}">
        ${editable ? `<a class="deck-card-link" href="${href}" aria-label="Abrir deck ${esc(deck.name)}">${cover(deck)}</a>` : cover(deck)}
        <div class="deck-card-body">
          <div class="deck-card-title">
            <h3>${title}</h3>
            <span class="deck-badges">${deck.visibility === 'private' ? `<span class="badge badge-private" title="Só você vê este deck">${PixelIcons.icon('lock')} Privado</span>` : ''}<span class="badge ${ready ? 'badge-ok' : 'badge-warn'}">${ready ? `${Icons.check} Pronto` : `${Icons.edit} Rascunho`}</span></span>
          </div>
          <div class="meter ${n === Rules.DECK_SIZE ? 'is-full' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${Rules.DECK_SIZE}" aria-valuenow="${n}" aria-label="Cartas no deck ${esc(deck.name)}">
            <span style="width:${pct}%"></span>
          </div>
          <p class="deck-card-count"><strong>${n}</strong>/${Rules.DECK_SIZE} cartas${v ? ` <span class="deck-card-value" title="${esc(valueTitle(rates))}">≈ ${v.text}</span>` : ''}</p>
          <p class="deck-card-cats small muted">Pokémon ${byCat['Pokémon']} · Treinador ${byCat['Treinador']} · Energia ${byCat['Energia']}</p>
          <p class="small muted">Atualizado em ${UI.formatDate(deck.updatedAt)}</p>
        </div>
        <div class="deck-card-actions">
          ${editable ? `<a class="btn btn-primary btn-sm" href="${href}" aria-label="Editar deck ${esc(deck.name)}">${Icons.edit} Editar</a>
          <button type="button" class="icon-btn" data-deck-action="duplicate" title="Duplicar" aria-label="Duplicar ${esc(deck.name)}">${Icons.copy}</button>` : ''}
          <button type="button" class="icon-btn" data-deck-action="export" title="Copiar lista" aria-label="Copiar lista de ${esc(deck.name)}">${Icons.list}</button>
          ${editable ? `<button type="button" class="icon-btn icon-btn-danger" data-deck-action="delete" title="Excluir" aria-label="Excluir ${esc(deck.name)}">${Icons.trash}</button>` : ''}
        </div>
      </article>`;
  }

  // Cartas do deck que o dono já tem na coleção (contando cópias, até a quantidade do deck).
  const ownedIn = (deck) => deck.cards.reduce((n, c) => n + Math.min(c.qty || 1, Collection.qtyOf(c.id, c.lang || 'pt')), 0);

  // Ordens das abas Decks e Lists.
  const SORTS = {
    // [rótulo, ordenação, par, direção, rótulo do par] — no menu Ordem cada par vira uma linha com seta (▼/▲).
    updated_new: ['alterados recentemente', (x, y) => (y.updatedAt || 0) - (x.updatedAt || 0), 'updated', 'desc', 'alterados recentemente'],
    updated_old: ['alterados há mais tempo', (x, y) => (x.updatedAt || 0) - (y.updatedAt || 0), 'updated', 'asc', 'alterados recentemente'],
    value_high: ['mais caros', (x, y, r) => (value(y, r)?.n ?? -1) - (value(x, r)?.n ?? -1), 'value', 'desc', 'mais caros'],
    value_low: ['mais baratos', (x, y, r) => (value(x, r)?.n ?? Infinity) - (value(y, r)?.n ?? Infinity), 'value', 'asc', 'mais caros'],
    owned: ['mais cartas na minha coleção', (x, y) => ownedIn(y) - ownedIn(x) || (y.updatedAt || 0) - (x.updatedAt || 0), 'owned', 'desc', 'mais cartas na minha coleção'],
    owned_low: ['menos cartas na minha coleção', (x, y) => ownedIn(x) - ownedIn(y) || (y.updatedAt || 0) - (x.updatedAt || 0), 'owned', 'asc', 'mais cartas na minha coleção'],
  };
  const sort = (decks, key, rates) => [...decks].sort((x, y) => (SORTS[key] || SORTS.updated_new)[1](x, y, rates));

  async function exportDeck(deck, rates, isList = false) {
    const text = isList
      ? [`${deck.name} (${count(deck)} cartas)`, '', ...deck.cards.map((c) => `${qtyOf(c)} ${c.name} (${c.id})${c.lang && c.lang !== 'pt' ? ` [${c.lang}]` : ''}`)].join('\n')
      : deckListText(deck, rates);
    if (await UI.copyText(text)) {
      UI.toast('Lista copiada para a área de transferência.', { type: 'success' });
      return;
    }
    UI.openModal({ title: isList ? 'Cartas da lista' : 'Lista do deck', body: `<textarea class="export-box" readonly rows="14" aria-label="Lista em texto">${esc(text)}</textarea>` });
  }

  async function create() {
    const name = await UI.prompt({ title: 'Novo deck', label: 'Nome do deck', placeholder: 'Ex.: Pikachu Elétrico', confirmLabel: 'Criar deck' });
    if (!name) return;
    const deck = Store.create(name);
    location.hash = `#/deck/${deck.id}`;
  }

  // Ações dos botões de um cartão. changed() é chamado quando a lista de decks muda.
  async function act(btn, deck, { rates, changed }) {
    const action = btn.dataset.deckAction;
    const isList = btn.closest('[data-kind="list"]') != null;
    if (action === 'export') return exportDeck(deck, rates, isList);
    if (isList && action === 'delete') {
      const ok = await UI.confirm({ title: 'Excluir lista?', message: `A lista "${deck.name}" e suas ${count(deck)} cartas serão removidas.`, confirmLabel: 'Excluir lista', danger: true });
      if (!ok) return;
      Lists.remove(deck.id);
      changed();
      UI.toast(`Lista "${deck.name}" excluída.`, { action: { label: 'Desfazer', onClick: () => { Lists.save(deck); changed(); } }, timeout: 7000 });
      return;
    }
    if (action === 'duplicate') {
      const copy = Store.duplicate(deck.id);
      changed();
      UI.toast(`Deck duplicado como "${copy.name}".`, { type: 'success' });
    }
    if (action === 'delete') {
      const ok = await UI.confirm({
        title: 'Excluir deck?',
        message: `O deck "${deck.name}" e suas ${Rules.total(deck)} cartas serão removidos deste navegador.`,
        confirmLabel: 'Excluir deck',
        danger: true,
      });
      if (!ok) return;
      Store.remove(deck.id);
      changed();
      UI.toast(`Deck "${deck.name}" excluído.`, {
        action: { label: 'Desfazer', onClick: () => { Store.restore(deck); changed(); } },
        timeout: 7000,
      });
    }
  }

  return { card, listCard, cover, SORTS, sort, create, act };
})();

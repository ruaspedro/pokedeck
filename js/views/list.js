// Uma lista de cartas (#/list/:id). O dono pode renomear, descrever, tirar cartas e excluir.
function ListView(root, id) {
  const { esc } = UI;
  let list = null, owner = null, isMine = false, alive = true;

  async function load() {
    list = await Lists.find(id);
    if (!alive) return;
    if (!list) {
      root.innerHTML = '<section class="page page-narrow"><div class="empty empty-hero"><h2>Lista não encontrada</h2><a class="btn btn-primary" href="#/perfil/lists">Minhas listas</a></div></section>';
      return;
    }
    isMine = !!Lists.get(id);
    owner = isMine ? Auth.current() : await Auth.byId(list.userId);
    render();
  }

  function render() {
    const back = isMine ? '#/perfil/lists' : `#/u/${encodeURIComponent(owner?.username || '')}/lists`;
    root.innerHTML = `
      <section class="page">
        <div class="page-head">
          <div>
            <a class="link-btn" href="${back}">← Listas de ${esc(owner ? ProfileUI.name(owner) : '')}</a>
            <h1 class="px-h1">${esc(list.name)}</h1>
            ${list.description ? `<p class="muted">${esc(list.description)}</p>` : ''}
            <p class="muted small">${list.cards.length} ${list.cards.length === 1 ? 'carta' : 'cartas'}</p>
          </div>
          ${isMine ? `<div class="row-gap">
            <button type="button" class="btn btn-ghost btn-sm" data-action="rename">${Icons.edit} Renomear</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="describe">Descrição</button>
            <button type="button" class="btn btn-ghost btn-sm btn-danger-text" data-action="delete">${Icons.trash} Excluir</button>
          </div>` : ''}
        </div>
        ${list.cards.length
          ? `<div class="card-grid">${list.cards.map((c, i) => `
              <article class="tile" data-i="${i}">
                <button type="button" class="tile-img" data-action="open" aria-label="Ver ${esc(c.name)}"><img loading="lazy" src="${esc(Api.image(c.image))}" alt=""></button>
                <div class="tile-foot"><span class="tile-name" title="${esc(c.name)}">${esc(c.name)}</span><span class="lang-chip">${esc(c.lang)}</span>
                  ${isMine ? `<button type="button" class="add-btn" data-action="remove" aria-label="Tirar ${esc(c.name)} da lista" title="Tirar da lista">${Icons.minus}</button>` : ''}</div>
              </article>`).join('')}</div>`
          : `<div class="empty"><p><strong>Lista vazia.</strong></p>${isMine ? '<p class="muted">Abra qualquer carta (no TCG, na coleção ou na Pokédex) e use "Lista" no rodapé.</p><a class="btn btn-primary" href="#/tcg">Ir para o TCG</a>' : ''}</div>`}
      </section>`;
  }

  root.onclick = async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const act = b.dataset.action;
    const card = list.cards[+b.closest('[data-i]')?.dataset.i];
    if (act === 'open' && card) {
      const modeOf = (c) => (c.lang === 'pt' ? 'explore' : 'collection');
      const siblings = [...root.querySelectorAll('.tile[data-i]')].map((t) => list.cards[+t.dataset.i]).filter(Boolean).map((c) => ({ id: c.id, name: c.name, lang: c.lang, mode: modeOf(c) }));
      return CardDetail.open(card.id, { name: card.name, mode: modeOf(card), lang: card.lang, siblings });
    }
    if (!isMine) return;
    if (act === 'remove' && card) {
      Lists.toggleCard(list.id, card, card.lang);
      UI.toast(`"${card.name}" saiu da lista.`, { action: { label: 'Desfazer', onClick: () => Lists.toggleCard(list.id, card, card.lang) } });
    }
    if (act === 'rename') {
      const name = await UI.prompt({ title: 'Renomear lista', label: 'Nome da lista', value: list.name });
      if (name) Lists.save({ ...Lists.get(list.id), name });
    }
    if (act === 'describe') {
      const d = await UI.prompt({ title: 'Descrição', label: 'Descrição da lista', value: list.description || ' ', maxLength: 120 });
      if (d) Lists.save({ ...Lists.get(list.id), description: d.trim() });
    }
    if (act === 'delete') {
      const ok = await UI.confirm({ title: 'Excluir lista?', message: `A lista "${list.name}" será apagada (as cartas continuam na sua coleção).`, confirmLabel: 'Excluir', danger: true });
      if (!ok) return;
      Lists.remove(list.id);
      location.hash = '#/perfil/lists';
    }
  };

  const off = Lists.onChange(() => { if (alive && isMine) { list = Lists.get(id); if (list) render(); } });
  root.innerHTML = '<section class="page"><div class="detail-loading"><div class="spinner"></div></div></section>';
  load();
  return { destroy: () => { alive = false; off(); root.onclick = null; } };
}

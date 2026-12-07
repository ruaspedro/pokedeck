// Modal com os detalhes completos de uma carta.
const CardDetail = (() => {
  const { esc, typeChip, energyDot } = UI;

  // Formato resumido que guardamos dentro do deck.
  function toEntry(card) {
    return {
      id: card.id,
      name: card.name,
      image: card.image,
      category: card.category,
      types: card.types || [],
      stage: card.stage || '',
      hp: card.hp || null,
      energyType: card.energyType || '',
      trainerType: card.trainerType || '',
      setName: card.set?.name || '',
      rarity: card.rarity || '',
      dexId: card.dexId || [],
      illustrator: card.illustrator || '',
      price: Prices.fromCard(card),
    };
  }

  function subtitle(card) {
    const parts = [card.category];
    if (card.stage) parts.push(card.stage);
    if (card.trainerType) parts.push(card.trainerType);
    if (card.energyType) parts.push(`Energia ${card.energyType === 'Normal' ? 'Básica' : card.energyType}`);
    if (card.hp) parts.push(`${card.hp} PS`);
    return parts.map(esc).join(' · ');
  }

  // Corpo: imagem no canto superior esquerdo com as ações embaixo; à direita, informações e o gráfico de preço.
  function renderBody(card, rates, lang) {
    const attacks = (card.attacks || []).map((a) => `
      <li class="attack">
        <div class="attack-head">
          <span class="attack-cost">${(a.cost || []).map(energyDot).join('') || '<span class="muted small">sem custo</span>'}</span>
          <strong>${esc(a.name)}</strong>
          ${a.damage ? `<span class="attack-dmg">${esc(a.damage)}</span>` : ''}
        </div>
        ${a.effect ? `<p>${esc(a.effect)}</p>` : ''}
      </li>`).join('');

    const abilities = (card.abilities || []).map((a) => `
      <li class="attack ability">
        <div class="attack-head"><span class="ability-tag">${esc(a.type || 'Habilidade')}</span><strong>${esc(a.name)}</strong></div>
        ${a.effect ? `<p>${esc(a.effect)}</p>` : ''}
      </li>`).join('');

    const wr = (list) => (list || []).map((w) => `${typeChip(w.type)} <span class="small">${esc(w.value || '')}</span>`).join(' ');

    return `
      <div class="detail cd">
        <div class="cd-left">
          <div class="detail-img">
            <button type="button" class="detail-img-btn" aria-label="Ampliar imagem da carta ${esc(card.name)}">
              <img src="${esc(Api.image(card.image, 'high'))}" decoding="async" alt="" onerror="this.closest('.detail-img').classList.add('img-missing')">
            </button>
          </div>
          <div class="cd-actions"></div>
        </div>
        <div class="detail-info">
          <p class="detail-sub">${(() => { const [base, pre = '', post = ''] = splitName(card.name); return `${pre ? `<span class="cd-name-extra">${esc(pre.trim())}</span> ` : ''}<a class="cd-link cd-name" href="${tcgLink({ q: base, lang })}" title="Ver todas as cartas de ${esc(base)} no TCG">${esc(base)}</a>${post ? `<span class="cd-name-extra">${esc(post)}</span>` : ''}`; })()} · ${subtitle(card)}</p>
          ${card.types?.length ? `<div class="chips">${card.types.map((t) => `<a class="cd-chip-link" href="${tcgLink({ type: CardFilters.typePt.get(t) || t, lang })}" title="Ver cartas do tipo ${esc(t)} no TCG">${typeChip(t)}</a>`).join('')}</div>` : ''}
          ${card.evolveFrom ? `<p class="small muted">Evolui de <a class="cd-link" href="${tcgLink({ q: card.evolveFrom, lang })}">${esc(card.evolveFrom)}</a></p>` : ''}
          ${abilities || attacks ? `<ul class="attacks">${abilities}${attacks}</ul>` : ''}
          ${card.effect ? `<div class="effect"><p>${esc(card.effect)}</p></div>` : ''}
          ${card.weaknesses || card.resistances || card.retreat != null
            ? `<dl class="stats">
                ${card.weaknesses ? `<div><dt>Fraqueza</dt><dd>${wr(card.weaknesses)}</dd></div>` : ''}
                ${card.resistances ? `<div><dt>Resistência</dt><dd>${wr(card.resistances)}</dd></div>` : ''}
                ${card.retreat != null ? `<div><dt>Recuo</dt><dd>${Array.from({ length: card.retreat }, () => energyDot('Incolor')).join('') || '0'}</dd></div>` : ''}
              </dl>`
            : ''}
          <dl class="meta">
            <div><dt>Coleção</dt><dd>${card.set?.id ? `<a class="cd-link" href="${tcgLink({ set: card.set.id, lang })}" title="Ver as cartas desta coleção no TCG">${esc(card.set.name || card.set.id)}</a>` : '—'}</dd></div>
            <div><dt>Número</dt><dd>${esc(card.localId)}${card.set?.cardCount?.official ? `/${esc(card.set.cardCount.official)}` : ''}</dd></div>
            <div><dt>Raridade</dt><dd>${card.rarity && card.rarity !== 'None' ? `<a class="cd-link" href="${tcgLink({ rarity: card.rarity, lang })}" title="Ver as cartas desta raridade no TCG">${esc(Api.rarityName(card.rarity))}</a>` : '—'}</dd></div>
            ${card.illustrator ? `<div><dt>Ilustração</dt><dd><a class="cd-link" href="${tcgLink({ illustrator: card.illustrator, lang })}" title="Ver as cartas deste ilustrador no TCG">${esc(card.illustrator)}</a></dd></div>` : ''}
          </dl>
          ${Rules.isBasicEnergy(card) ? `<p class="hint">${Icons.info} Energia Básica: pode ter quantas cópias quiser.</p>` : ''}
          ${priceBlock(card, rates)}
        </div>
      </div>`;
  }

  // Link para o TCG já com um filtro (tipo, coleção, ilustrador ou nome).
  function tcgLink({ lang = 'pt', ...params }) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
    if (lang !== 'pt') qs.set('lang', lang);
    return esc(`#/tcg?${qs}`);
  }
  // Separa o nome do Pokémon da "categoria" da carta: "Celebi V" → ["Celebi", " V"], "Yveltal-ex" → ["Yveltal", "-ex"],
  // "Lapras Gx" → ["Lapras", " Gx"], "M Charizard EX" → ["M Charizard", " EX"] (M/Mega fazem parte do nome), "Charizard Radiante" → ["Charizard", " Radiante"].
  // O nome puro é o que vai para a busca do TCG (acha todas as cartas dele).
  const SUFFIX = /[\s-]+(ex|gx|v|vmax|vstar|v-union|v-astro|break|lv\.?\s?x|prime|legend|δ|☆|star|radiante|brilhante|tag team)$/iu;
  function splitName(name) {
    let base = String(name || '').trim();
    while (SUFFIX.test(base)) base = base.replace(SUFFIX, '').trim();
    base = base.replace(/\s+(do|da|dos|das)\s+\S.*$/i, '').trim(); // "Pinsir do Ethan" (cartas de treinador); "de Alola" fica (é forma)
    if (!base) return [String(name || ''), ''];
    const at = String(name).indexOf(base);
    return at < 0 ? [base, ''] : [base, String(name).slice(0, at), String(name).slice(at + base.length)];
  }
  const baseName = (name) => splitName(name)[0];

  function formatIsoDate(raw) {
    if (!raw) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(raw));
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    const dt = new Date(raw);
    return Number.isNaN(dt.getTime()) ? String(raw) : new Intl.DateTimeFormat('pt-BR').format(dt);
  }

  // Preço por cópia + gráfico do preço ao longo do tempo.
  function priceBlock(card, rates) {
    const summary = Prices.fromCard(card);
    if (!summary) return `<section class="prices cd-prices"><h3>Preço de mercado</h3><p class="muted small">Sem preço disponível para esta carta.</p></section>`;
    const brl = Prices.unitBRL(summary, rates);
    const refs = [];
    if (summary.eur != null) refs.push(`Cardmarket: ${Prices.money(summary.eur, 'EUR')}`);
    if (summary.usd != null) refs.push(`TCGplayer: ${Prices.money(summary.usd, 'USD')}`);
    const meta = ['Cardmarket / TCGplayer via TCGdex'];
    const updated = formatIsoDate(summary.updated);
    if (updated) meta.push(`Atualizado em ${updated}`);
    const rateDate = formatIsoDate(rates?.date);
    if (brl != null && rateDate) meta.push(`Cotação de ${rateDate}`);
    return `
      <section class="prices cd-prices">
        <div class="prices-head">
          <h3>Preço de mercado</h3>
          <p class="price-main">${brl != null ? `≈ ${Prices.money(brl)}` : Prices.short(summary, null)} <span class="muted small">por cópia</span></p>
        </div>
        ${refs.length ? `<p class="price-refs muted small">${esc(refs.join(' · '))}</p>` : ''}
        <p class="price-meta muted small">${esc(meta.join(' · '))}</p>
        <div class="cd-chart"></div>
        ${PriceHistory.periodButtons(30)}
      </section>`;
  }

  // mode "deck": aberto pelo editor (o botão Deck mexe no deck em edição).
  // siblings: as cartas vizinhas na tela de onde veio ([{ id, name, lang, mode }]) — as setas ao lado do nome passam entre elas.
  function open(cardId, { name = 'Carta', mode = 'explore', lang = 'pt', getDeck, onAdd, onRemove, siblings = null } = {}) {
    const m = UI.openModal({
      title: name,
      size: 'lg',
      zoom: 'card',
      body: `<div class="detail-loading cd-load" role="status"><div class="spinner" aria-hidden="true"></div><p>Carregando carta…</p></div>`,
    });
    let chart = null, req = 0;
    let cur = { id: cardId, name, lang, mode };
    const list = Array.isArray(siblings) && siblings.length > 1 ? siblings : null;
    const title = m.el.querySelector('.modal-head h2');
    const idxOf = () => (list ? list.findIndex((s) => s.id === cur.id && (s.lang || lang) === cur.lang) : -1);

    // Setas ao lado do nome (e ← → do teclado) para passar pelas cartas da tela de onde a janela abriu.
    let nav = null;
    if (list) {
      title.insertAdjacentHTML('afterend', `
        <span class="cd-nav">
          <button type="button" class="icon-btn cd-arrow" data-cd-step="-1" aria-label="Carta anterior" title="Carta anterior (←)">${PixelIcons.icon('left')}</button>
          <span class="cd-nav-pos" aria-live="polite"></span>
          <button type="button" class="icon-btn cd-arrow" data-cd-step="1" aria-label="Próxima carta" title="Próxima carta (→)">${PixelIcons.icon('right')}</button>
        </span>`);
      nav = m.el.querySelector('.cd-nav');
      nav.addEventListener('click', (e) => { const b = e.target.closest('[data-cd-step]'); if (b && !b.disabled) step(+b.dataset.cdStep); });
    }
    const syncNav = () => {
      if (!nav) return;
      const i = idxOf();
      nav.querySelector('[data-cd-step="-1"]').disabled = i <= 0;
      nav.querySelector('[data-cd-step="1"]').disabled = i < 0 || i >= list.length - 1;
      nav.querySelector('.cd-nav-pos').textContent = i >= 0 ? `${i + 1}/${list.length}` : '';
    };
    // Já busca as vizinhas (dados e imagem), para a troca ser rápida.
    const prefetch = () => {
      const i = idxOf();
      [list?.[i - 1], list?.[i + 1]].filter(Boolean).forEach((s) => {
        Api.card(s.id, s.lang || lang).then((c) => { if (c?.image) new Image().src = Api.image(c.image, 'high'); }).catch(() => {});
      });
    };
    function step(d) {
      const s = list?.[idxOf() + d];
      if (!s) return;
      cur = { id: s.id, name: s.name || 'Carta', lang: s.lang || lang, mode: s.mode || mode };
      load();
    }
    const onKey = (e) => {
      if (!m.el.isConnected) { document.removeEventListener('keydown', onKey); return; }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (document.querySelector('.cd-zoom') || m.el.closest('.modal-overlay') !== document.querySelector('#modal-root > .modal-overlay:last-child')) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    };
    if (list) document.addEventListener('keydown', onKey);

    // Links para o TCG fecham as janelas abertas de forma limpa (sem travar no-scroll nem vazar listeners).
    m.body.addEventListener('click', (e) => {
      if (!e.target.closest('a[href^="#/tcg"]')) return;
      m.close();
      document.querySelectorAll('#modal-root > .modal-overlay').forEach((ov) => ov.remove());
      document.body.classList.remove('no-scroll');
    });

    function load() {
      const my = ++req;
      const { id, lang: lg, mode: md } = cur;
      title.textContent = cur.name;
      syncNav();
      if (my > 1) m.body.classList.add('cd-switching'); // troca de carta: o conteúdo antigo apaga até a nova chegar
      Promise.all([Api.card(id, lg), Prices.rates(), m.opened])
        .then(([card, rates]) => {
          if (my !== req) return;
          chart?.destroy(); chart = null;
          m.body.classList.remove('cd-switching');
          title.textContent = card.name;
          UI.morph(m.el, () => { m.body.innerHTML = renderBody(card, rates, lg); }); // a janela cresce até o conteúdo
          m.body.querySelector('.cd')?.classList.add('cd-enter'); // o conteúdo entra suave
          const entry = toEntry(card);
          const fmt = (v) => (rates ? Prices.money(v) : Prices.money(v, 'EUR'));
          const el = m.body.querySelector('.cd-chart');
          if (el) {
            const avg = PriceHistory.fromAverages(card, rates);
            const key = `${lg}|${card.id}`;
            let saved = {}, period = 30;
            const draw = () => {
              chart?.destroy();
              const periodLabel = Number.isFinite(period) ? `${period} dias` : 'todo o período';
              chart = PxChart.line(el, PriceHistory.points(avg, saved, period), { format: fmt, height: 170, title: `Histórico de preço de ${card.name} (${periodLabel})`, empty: 'Sem histórico de preço do Cardmarket neste período.' });
            };
            // Gráfico desenhado depois que a janela termina de abrir (a animação fica lisa).
            m.opened.then(() => PriceHistory.record(key, Prices.unitBRL(Prices.fromCard(card), rates))).then((h) => { saved = h; if (el.isConnected && my === req) draw(); });
            m.body.querySelector('.pxc-periods')?.addEventListener('click', (e) => {
              const b = e.target.closest('[data-period]');
              if (!b) return;
              period = +b.dataset.period;
              m.body.querySelectorAll('[data-period]').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
              draw();
            });
          }
          // Clicar ou pressionar Enter na carta: ela cresce e vai para o centro, com o fundo borrado.
          m.body.querySelector('.detail-img-btn')?.addEventListener('click', (e) => {
            const btn = e.currentTarget;
            zoomCard(btn.querySelector('img'), card.name, btn);
          });
          renderActions(m, entry, lg, { mode: md, getDeck, onAdd, onRemove });
          if (list) prefetch();
        })
        .catch((err) => {
          if (my !== req) return;
          m.body.classList.remove('cd-switching');
          m.body.innerHTML = `
            <div class="empty">
              ${Icons.alert}<p><strong>Não foi possível carregar esta carta.</strong></p><p class="muted">${esc(err.message)}</p>
              <button type="button" class="btn btn-ghost" data-retry>${Icons.refresh} Tentar novamente</button>
            </div>`;
          m.body.querySelector('[data-retry]').addEventListener('click', () => load());
        });
    }
    load();
    const close = m.close;
    m.close = (...a) => { chart?.destroy(); document.removeEventListener('keydown', onKey); return close(...a); };
    return m;
  }

  // Carta em destaque: sai da posição da imagem e cresce até o centro da tela; clicar, Esc ou fechar volta.
  function zoomCard(img, name, returnFocus = null) {
    const from = img.getBoundingClientRect();
    const ratio = from.width / from.height || 63 / 88;
    const h = Math.min(innerHeight * 0.9, (innerWidth * 0.9) / ratio), w = h * ratio;
    const layer = document.createElement('div');
    layer.className = 'cd-zoom';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-label', `Carta ${name} ampliada`);
    layer.innerHTML = `<img src="${esc(img.currentSrc || img.src)}" alt="Carta ${esc(name)}"><button type="button" class="cd-zoom-x" aria-label="Fechar ampliação">${Icons.x}</button>`;
    const big = layer.querySelector('img');
    const closeBtn = layer.querySelector('.cd-zoom-x');
    Object.assign(big.style, { width: `${w}px`, height: `${h}px`, left: `${(innerWidth - w) / 2}px`, top: `${(innerHeight - h) / 2}px` });
    document.body.append(layer);
    // Transformação que leva a carta grande de volta para o tamanho/posição da imagem original.
    const startT = () => {
      const r = img.isConnected ? img.getBoundingClientRect() : from;
      return `translate(${r.left - (innerWidth - w) / 2}px, ${r.top - (innerHeight - h) / 2}px) scale(${r.width / w})`;
    };
    big.style.transformOrigin = '0 0';
    big.style.transform = startT(); // já nasce no lugar da imagem pequena: nada pisca antes de animar
    let closing = false, grow = null;
    // Espera a imagem grande estar decodificada para a animação não travar no primeiro quadro.
    (big.decode ? big.decode() : Promise.resolve()).catch(() => {}).then(() => requestAnimationFrame(() => {
      if (closing) return;
      img.style.visibility = 'hidden';
      layer.classList.add('show');
      big.style.transform = '';
      grow = big.animate([{ transform: startT() }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.2, .9, .3, 1.1)' });
      grow.onfinish = () => { if (!closing) layer.classList.add('is-settled'); };
    }));
    const close = () => {
      if (closing) return;
      closing = true;
      grow?.cancel();
      layer.classList.remove('show', 'is-settled');
      const a = big.animate([{ transform: getComputedStyle(big).transform }, { transform: startT() }], { duration: 260, easing: 'cubic-bezier(.5, 0, .8, .4)', fill: 'forwards' });
      a.onfinish = () => {
        img.style.visibility = '';
        layer.remove();
        if (returnFocus?.isConnected) returnFocus.focus();
      };
      document.removeEventListener('keydown', onKey, true);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
      else if (e.key === 'Tab') { e.preventDefault(); closeBtn.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    layer.addEventListener('click', close);
    closeBtn.focus();
  }

  // Ações embaixo da imagem: Coleção, Deck e Lista (cada uma abre o seu modal), curtir e lista de compras.
  function renderActions(m, entry, lang, ctx) {
    const box = m.body.querySelector('.cd-actions');
    if (!box) return;
    const draw = () => {
      const n = Collection.qtyOf(entry.id, lang);
      const inDeck = ctx.mode === 'deck' ? Rules.qtyOf(ctx.getDeck(), entry.id) : 0;
      const liked = Likes.has(entry.id, lang);
      const buy = Lists.inBuylist(entry.id, lang);
      UI.keepFocus(box, () => {
        box.innerHTML = `
        <button type="button" class="btn btn-primary cd-act" data-cd="collection">${Icons.plus} Coleção${n ? ` <span class="cd-count">${n}</span>` : ''}</button>
        <button type="button" class="btn btn-primary cd-act" data-cd="deck">${Icons.plus} Deck${inDeck ? ` <span class="cd-count">${inDeck}</span>` : ''}</button>
        <button type="button" class="btn btn-primary cd-act" data-cd="list">${Icons.plus} Lista</button>
        <div class="cd-mini">
          <button type="button" class="btn btn-ghost btn-sm cd-like ${liked ? 'is-on' : ''}" data-cd="like" aria-pressed="${liked}" title="${liked ? 'Descurtir' : 'Curtir'}">${PixelIcons.icon('heart')} ${liked ? 'Curtida' : 'Curtir'}</button>
          <button type="button" class="btn btn-ghost btn-sm cd-buy ${buy ? 'is-on' : ''}" data-cd="buy" aria-pressed="${buy}" title="${buy ? 'Tirar da lista de compras' : 'Pôr na lista de compras'}">${PixelIcons.icon('cart')} ${buy ? 'Nas compras' : 'Comprar'}</button>
        </div>`;
      });
    };
    draw();
    box.addEventListener('click', (e) => {
      const act = e.target.closest('[data-cd]')?.dataset.cd;
      if (act === 'collection') collectionModal(entry, lang, draw);
      if (act === 'deck') deckModal(entry, lang, ctx, draw);
      if (act === 'list') listModal(entry, lang, draw);
      if (act === 'like') {
        const on = Likes.toggle(entry, lang);
        UI.toast(on ? `Você curtiu "${entry.name}".` : 'Curtida removida.', { type: on ? 'success' : 'info', timeout: 1800 });
        draw();
      }
      if (act === 'buy') {
        const on = Lists.toggleBuylist(entry, lang);
        UI.toast(on ? `"${entry.name}" na lista de compras.` : `"${entry.name}" saiu da lista de compras.`, { type: on ? 'success' : 'info', timeout: 1800 });
        draw();
      }
    });
  }

  // Rodapé dos modais de adicionar: nada muda até clicar em "Confirmar" (canto inferior direito).
  const CONFIRM_FOOT = '<span class="cd-pending muted small" aria-live="polite"></span><button type="button" class="btn btn-ghost" data-close>Cancelar</button><button type="button" class="btn btn-primary btn-save" data-ok disabled>Confirmar</button>';
  function bindConfirm(m, { summary, apply }) {
    const ok = m.foot.querySelector('[data-ok]');
    const info = m.foot.querySelector('.cd-pending');
    const sync = () => {
      const text = summary();
      ok.disabled = !text;
      info.textContent = text || '';
    };
    ok.addEventListener('click', () => { if (!ok.disabled) { apply(); m.close(); } });
    return sync;
  }

  // Modal "Coleção": quantidade desta carta (neste idioma) na coleção.
  function collectionModal(entry, lang, after) {
    const m = UI.openModal({ title: 'Adicionar à coleção', size: 'sm', body: '<div class="cd-pick"></div>', footer: CONFIRM_FOOT });
    const pick = m.body.querySelector('.cd-pick');
    let d = 0; // mudança pendente
    const sync = bindConfirm(m, {
      summary: () => (d ? `${d > 0 ? '+' : ''}${d} na coleção` : ''),
      apply: () => {
        Collection.add(entry, lang, d);
        UI.toast(`"${entry.name}" na coleção: ${Collection.qtyOf(entry.id, lang)}.`, { type: 'success', timeout: 2000 });
        after();
      },
    });
    const draw = () => {
      const n = Collection.qtyOf(entry.id, lang) + d;
      const sig = UI.captureFocus(pick);
      pick.innerHTML = `
        <div class="cd-pick-card"><img src="${esc(Api.image(entry.image))}" alt=""><div><strong>${esc(entry.name)}</strong><span class="muted small">${esc(entry.setName || '')} · ${esc(Api.LANGS[lang] || lang)}</span></div></div>
        <div class="cd-qty">
          <span>Na coleção</span>
          <button type="button" class="btn btn-ghost btn-sm" data-q="-1" ${n ? '' : 'disabled'} aria-label="Remover uma">${Icons.minus}</button>
          <output class="${d ? 'is-pending' : ''}">${n}</output>
          <button type="button" class="btn btn-primary btn-sm" data-q="1" aria-label="Adicionar uma">${Icons.plus}</button>
        </div>`;
      if (!UI.restoreFocus(pick, sig) && sig) pick.querySelector('[data-q="1"]')?.focus({ preventScroll: true });
      sync();
    };
    draw();
    m.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-q]');
      if (!b || b.disabled) return;
      d += +b.dataset.q;
      draw();
    });
  }

  // Modal "Deck": os decks do usuário (ou o deck em edição); o "+" marca quantas cópias entram em cada um.
  function deckModal(entry, lang, ctx, after) {
    const m = UI.openModal({ title: 'Adicionar a um deck', size: 'sm', body: '<div class="cd-pick"></div>', footer: lang === 'pt' ? CONFIRM_FOOT : '' });
    const box = m.body.querySelector('.cd-pick');
    if (lang !== 'pt') {
      box.innerHTML = `<p class="muted">Os decks usam as cartas em português (regras oficiais). Abra esta carta em português para pô-la num deck.</p>`;
      return;
    }
    const pending = new Map(); // id do deck ('editing' no editor) → cópias a mais (ou a menos)
    // Deck com as cópias pendentes, para checar as regras antes de confirmar.
    const withPending = (deck, key) => {
      const add = pending.get(key) || 0;
      if (!add) return deck;
      const d = structuredClone(deck);
      const ex = d.cards.find((c) => c.id === entry.id);
      if (ex) ex.qty += add; else if (add > 0) d.cards.push({ ...entry, qty: add });
      d.cards = d.cards.filter((c) => c.qty > 0);
      return d;
    };
    const sync = bindConfirm(m, {
      summary: () => {
        const n = [...pending.values()].reduce((a, b) => a + Math.abs(b), 0);
        return n ? `${[...pending.values()].filter(Boolean).length} ${pending.size === 1 ? 'deck' : 'decks'} com mudança` : '';
      },
      apply: () => {
        pending.forEach((n, key) => {
          for (let i = 0; i < Math.abs(n); i++) {
            if (key === 'editing') { if (n > 0) ctx.onAdd(entry); else ctx.onRemove(entry.id); } else addToSaved(key, entry);
          }
        });
        after();
      },
    });
    const draw = () => {
      const sig = UI.captureFocus(box);
      if (ctx.mode === 'deck') {
        const deck = withPending(ctx.getDeck(), 'editing');
        const q = Rules.qtyOf(deck, entry.id), check = Rules.canAdd(deck, entry), p = pending.get('editing') || 0;
        box.innerHTML = `
          <div class="cd-row"><span class="cd-row-name"><strong>${esc(deck.name || 'Deck em edição')}</strong><span class="muted small">${Rules.total(deck)}/${Rules.DECK_SIZE} cartas</span></span>
            <button type="button" class="btn btn-ghost btn-sm cd-plus" data-dk-rem ${q ? '' : 'disabled'} aria-label="Remover uma">${Icons.minus}</button>
            <output class="cd-row-q ${p ? 'is-pending' : ''}">${q}</output>
            <button type="button" class="btn btn-primary btn-sm cd-plus" data-dk-add aria-disabled="${!check.ok}" title="${esc(check.ok ? 'Adicionar' : check.reason)}" aria-label="Adicionar uma">${Icons.plus}</button></div>`;
        if (!UI.restoreFocus(box, sig) && sig) box.querySelector('[data-dk-add]')?.focus({ preventScroll: true });
        sync();
        return;
      }
      const decks = Store.all();
      box.innerHTML = `${decks.map((d0) => {
        const d = withPending(d0, d0.id);
        const q = Rules.qtyOf(d, entry.id), check = Rules.canAdd(d, entry), p = pending.get(d0.id) || 0;
        return `<div class="cd-row ${p ? 'is-pending' : ''}" data-deck="${esc(d0.id)}"><span class="cd-row-name"><strong>${esc(d0.name)}</strong><span class="muted small">${Rules.total(d)}/${Rules.DECK_SIZE} cartas${q ? ` · ${q} desta carta` : ''}</span></span>
          ${p ? `<span class="cd-row-badge">+${p}</span>` : ''}
          <button type="button" class="btn btn-primary btn-sm cd-plus" data-dk-add="${esc(d0.id)}" aria-disabled="${!check.ok}" title="${esc(check.ok ? 'Adicionar' : check.reason)}" aria-label="Adicionar a ${esc(d0.name)}">${Icons.plus}</button></div>`;
      }).join('') || '<p class="muted">Você ainda não tem decks.</p>'}
        <button type="button" class="btn btn-ghost btn-sm cd-new" data-dk-new>${Icons.plus} Criar deck com esta carta</button>`;
      UI.restoreFocus(box, sig);
      sync();
    };
    draw();
    box.addEventListener('click', async (e) => {
      const blocked = (deck) => { const c = Rules.canAdd(deck, entry); if (!c.ok) UI.toast(c.reason, { type: 'warn' }); return !c.ok; };
      if (ctx.mode === 'deck') {
        const deck = withPending(ctx.getDeck(), 'editing');
        if (e.target.closest('[data-dk-add]') && !blocked(deck)) pending.set('editing', (pending.get('editing') || 0) + 1);
        if (e.target.closest('[data-dk-rem]') && Rules.qtyOf(deck, entry.id)) pending.set('editing', (pending.get('editing') || 0) - 1);
        draw();
        return;
      }
      if (e.target.closest('[data-dk-new]')) {
        const deckName = await UI.prompt({ title: 'Novo deck', label: 'Nome do deck', placeholder: 'Ex.: Pikachu Elétrico', confirmLabel: 'Criar deck' });
        if (!deckName) return;
        addToSaved(Store.create(deckName).id, entry);
        draw(); after();
        return;
      }
      const id = e.target.closest('[data-dk-add]')?.closest('[data-deck]')?.dataset.deck;
      if (!id) return;
      const deck = Store.get(id);
      if (deck && !blocked(withPending(deck, id))) { pending.set(id, (pending.get(id) || 0) + 1); draw(); }
    });
  }

  // Modal "Lista": as listas do usuário; o "+" marca para pôr (ou tirar) e "Confirmar" aplica.
  function listModal(entry, lang, after) {
    const m = UI.openModal({ title: 'Adicionar a uma lista', size: 'sm', body: '<div class="cd-pick"></div>', footer: CONFIRM_FOOT });
    const box = m.body.querySelector('.cd-pick');
    const toggled = new Set(); // listas que vão mudar
    const sync = bindConfirm(m, {
      summary: () => (toggled.size ? `${toggled.size} ${toggled.size === 1 ? 'lista' : 'listas'} com mudança` : ''),
      apply: () => {
        toggled.forEach((id) => Lists.toggleCard(id, entry, lang));
        UI.toast(`Listas de "${entry.name}" atualizadas.`, { type: 'success', timeout: 1800 });
        after();
      },
    });
    const draw = () => {
      UI.keepFocus(box, () => {
        box.innerHTML = `${Lists.all().map((l) => {
          const on = Lists.has(l.id, entry.id, lang) !== toggled.has(l.id);
          return `<div class="cd-row ${toggled.has(l.id) ? 'is-pending' : ''}" data-list="${esc(l.id)}"><span class="cd-row-name"><strong>${esc(l.name)}</strong><span class="muted small">${l.cards.length} ${l.cards.length === 1 ? 'carta' : 'cartas'}</span></span>
            <button type="button" class="btn ${on ? 'btn-ghost' : 'btn-primary'} btn-sm cd-plus" data-ls-toggle="${esc(l.id)}" aria-pressed="${on}" title="${on ? 'Na lista (clique para tirar)' : 'Pôr na lista'}" aria-label="${on ? 'Tirar de' : 'Pôr em'} ${esc(l.name)}">${on ? Icons.check : Icons.plus}</button></div>`;
        }).join('')}
          <button type="button" class="btn btn-ghost btn-sm cd-new" data-ls-new>${Icons.plus} Nova lista com esta carta</button>`;
      });
      sync();
    };
    draw();
    box.addEventListener('click', async (e) => {
      if (e.target.closest('[data-ls-new]')) {
        const name = await UI.prompt({ title: 'Nova lista', label: 'Nome da lista', placeholder: 'Ex.: Quero ter', confirmLabel: 'Criar lista' });
        if (!name) return;
        toggled.add(Lists.create(name).id); // a carta entra ao confirmar
        draw();
        return;
      }
      const id = e.target.closest('[data-ls-toggle]')?.closest('[data-list]')?.dataset.list;
      if (!id) return;
      if (toggled.has(id)) toggled.delete(id); else toggled.add(id);
      draw();
    });
  }

  // Adiciona direto a um deck salvo (usado fora do editor).
  function addToSaved(deckId, entry) {
    const deck = Store.get(deckId);
    if (!deck) return;
    const check = Rules.canAdd(deck, entry);
    if (!check.ok) {
      UI.toast(check.reason, { type: 'warn' });
      return;
    }
    const existing = deck.cards.find((c) => c.id === entry.id);
    existing ? existing.qty++ : deck.cards.push({ ...entry, qty: 1 });
    Store.upsert(deck);
    UI.toast(`"${entry.name}" adicionada a "${deck.name}" (${Rules.total(deck)}/${Rules.DECK_SIZE}).`, {
      type: 'success',
      action: { label: 'Abrir deck', onClick: () => (location.hash = `#/deck/${deck.id}`) },
    });
  }

  return { open, toEntry };
})();

// Cards de estatísticas da coleção (aba Stats e tag [stats=...] do "Sobre mim").
// data: { collection, decks, rates } do dono do perfil.
const StatsUI = (() => {
  const { esc } = UI;
  // Ordem e nomes dos cards. "kpis" (os 4 números) existe só como atalho para o Sobre mim.
  const CARDS = [
    ['value', 'Valor da coleção'],
    ['decks', 'Valor dos decks'],
    ['unique', 'Cartas únicas'],
    ['langs', 'Idiomas'],
    ['chart', 'Valor da coleção ao longo do tempo'],
    ['by-lang', 'Por idioma'],
    ['by-rarity', 'Por raridade'],
    ['by-set', 'Por coleção'],
    ['top', 'Cartas mais valiosas'],
  ];
  const KPIS = ['value', 'decks', 'unique', 'langs'];
  const TITLE = Object.fromEntries(CARDS);

  const unit = (r, rates) => Prices.unitBRL(r.price, rates);

  function formatRateDate(raw) {
    if (!raw) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(raw));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(raw);
  }

  function priceNote(rates) {
    const d = formatRateDate(rates?.date);
    const text = `Valores estimados em BRL · Cardmarket/TCGplayer via TCGdex${d ? ` · Cotação de ${d}` : ''}`;
    return `<p class="stat-price-note muted small">${esc(text)}</p>`;
  }

  function groupBy(rows, keyFn, rates) {
    const map = new Map();
    rows.forEach((r) => {
      const k = keyFn(r) || '—';
      const g = map.get(k) || { key: k, qty: 0, value: 0 };
      g.qty += r.qty;
      g.value += (unit(r, rates) || 0) * r.qty;
      map.set(k, g);
    });
    return [...map.values()].sort((a, b) => b.value - a.value || b.qty - a.qty);
  }

  // Barras horizontais de uma série (um tom só). Botões "Valor" e "Quantidade" trocam a medida (as duas listas já vêm prontas).
  function bars(title, groups, labelFn = (k) => k) {
    const cartas = (n) => `${n} ${n === 1 ? 'carta' : 'cartas'}`;
    const list = (mode) => {
      const by = mode === 'qty' ? (g) => g.qty : (g) => g.value;
      const top = [...groups].sort((x, y) => by(y) - by(x) || (mode === 'qty' ? y.value - x.value : y.qty - x.qty)).slice(0, 8);
      const max = Math.max(...top.map(by), 0) || 1;
      return `<ul class="bars" data-bars="${mode}" ${mode === 'qty' ? 'hidden' : ''}>${top.map((g) => `
        <li class="bar-row" title="${esc(labelFn(g.key))}: ${Prices.money(g.value)} · ${cartas(g.qty)}">
          <span class="bar-label">${esc(labelFn(g.key))}</span>
          <span class="bar-track"><span class="bar-fill" style="width:${Math.max(1, (by(g) / max) * 100)}%"></span></span>
          <span class="bar-value">${mode === 'qty' ? `${cartas(g.qty)} <span class="muted">· ${Prices.money(g.value)}</span>` : `${Prices.money(g.value)} <span class="muted">· ${g.qty}</span>`}</span>
        </li>`).join('')}</ul>`;
    };
    const modes = `<div class="pxc-periods stat-modes" role="group" aria-label="Medida do gráfico">
        <button type="button" class="pxc-period is-on" data-bars-mode="value" aria-pressed="true">Valor</button>
        <button type="button" class="pxc-period" data-bars-mode="qty" aria-pressed="false">Quantidade</button>
      </div>`;
    return `<section class="pf-section stat-card stat-bars"><div class="stat-head"><h2 class="px-title">${esc(title)}</h2>${groups.length ? modes : ''}</div>
      ${groups.length ? list('value') + list('qty') : '<p class="pxc-empty">Sem cartas na coleção.</p>'}</section>`;
  }

  function kpi(id, { collection, decks, rates }) {
    let v = '—';
    if (id === 'value') { const t = collection.reduce((n, r) => n + (unit(r, rates) || 0) * r.qty, 0); v = rates ? Prices.money(t) : '—'; }
    if (id === 'decks') v = rates ? Prices.money(decks.reduce((n, d) => n + (Prices.deckValue(d, rates).total || 0), 0)) : '—';
    if (id === 'unique') v = String(Collection.stats(collection).unique);
    if (id === 'langs') v = String(new Set(collection.map((r) => r.lang)).size);
    return `<div class="kpi stat-card" data-stat="${id}"><span>${esc(TITLE[id])}</span><strong>${esc(v)}</strong></div>`;
  }

  // Quanto as cartas que a pessoa tem HOJE valiam ao longo do tempo: soma, para cada dia, o preço de cada carta
  // (médias do Cardmarket de 30/7/1 dia e a tendência atual) × quantidade. O total de hoje fica registrado no
  // banco local (dono do perfil), então os dias seguintes entram no gráfico com o valor real daquele dia.
  async function collectionHistory({ collection, rates, owner, isMe }) {
    if (!collection.length || !rates) return { avg: {}, saved: {} };
    const rows = collection;
    // RNF03: limita buscas ao vivo às 15 cartas de maior valor total para evitar N+1 requisições em coleções grandes.
    const ranked = rows
      .map((r, idx) => ({ r, idx, val: (unit(r, rates) || 0) * r.qty }))
      .sort((a, b) => b.val - a.val)
      .slice(0, 15);
    const fetched = new Map();
    for (let i = 0; i < ranked.length; i += 8) { // até 8 buscas ao mesmo tempo
      const batch = ranked.slice(i, i + 8);
      const res = await Promise.all(batch.map(({ r }) => PriceHistory.card(r.id, r.lang || 'pt')));
      batch.forEach(({ idx }, j) => { fetched.set(idx, res[j]); });
    }
    const perCard = rows.map((r, i) => {
      const full = fetched.get(i) || null;
      const avg = full ? PriceHistory.fromAverages(full, rates) : {};
      const now = full ? Prices.unitBRL(Prices.fromCard(full), rates) : null;
      return { r, avg, fallback: now ?? unit(r, rates) ?? 0 };
    });
    // Todos os dias que aparecem nas médias (e hoje); carta sem a média daquele dia usa o preço atual.
    const days = new Set([PriceHistory.dayKey(Date.now()), ...perCard.flatMap((p) => Object.keys(p.avg))]);
    const sums = {}, notes = {};
    days.forEach((d) => {
      sums[d] = perCard.reduce((n, p) => n + (p.avg[d]?.v ?? p.fallback) * p.r.qty, 0);
      notes[d] = perCard.map((p) => p.avg[d]?.note).find(Boolean);
    });
    const avg = Object.fromEntries(Object.entries(sums).map(([d, v]) => [d, { v, note: notes[d] ? `${notes[d]} das suas cartas` : 'Valor das suas cartas' }]));
    const today = avg[PriceHistory.dayKey(Date.now())]?.v;
    const saved = isMe ? await PriceHistory.record(`col:${owner}`, today) : await PriceHistory.stored(`col:${owner}`);
    return { avg, saved };
  }

  // HTML de um card (ou de "kpis", os 4 números juntos).
  function card(id, data) {
    const { collection, rates } = data;
    if (id === 'kpis') return `<div class="pf-kpis pf-kpis-big">${KPIS.map((k) => kpi(k, data)).join('')}</div>`;
    if (KPIS.includes(id)) return kpi(id, data);
    if (id === 'chart') {
      return `<section class="pf-section stat-card stat-chart-card"><h2 class="px-title">${esc(TITLE.chart)}</h2>
        <div class="stat-chart"></div>
        ${PriceHistory.periodButtons(30)}
        ${priceNote(rates)}</section>`;
    }
    if (id === 'by-lang') return bars(TITLE[id], groupBy(collection, (r) => r.lang, rates), (k) => Api.LANGS[k] || k);
    if (id === 'by-rarity') return bars(TITLE[id], groupBy(collection, (r) => (r.rarity && r.rarity !== 'None' ? r.rarity : 'Sem raridade'), rates), Api.rarityName);
    if (id === 'by-set') return bars(TITLE[id], groupBy(collection, (r) => r.setName, rates));
    if (id === 'top') {
      const top = collection.map((r) => ({ r, u: unit(r, rates) })).filter((x) => x.u != null).sort((a, b) => b.u - a.u).slice(0, 10);
      return `<section class="pf-section stat-card"><h2 class="px-title">${esc(TITLE.top)}</h2>
        ${top.length ? `<div class="table-scroll" tabindex="0" role="region" aria-label="Cartas mais valiosas"><table class="px-table stat-table"><caption class="sr-only">Cartas mais valiosas da coleção</caption><thead><tr><th scope="col">Carta</th><th scope="col">Idioma</th><th scope="col">Qtd.</th><th scope="col">Unidade</th><th scope="col">Total</th></tr></thead><tbody>
        ${top.map(({ r, u }) => `<tr><td>${esc(r.name)} <span class="muted">${esc(r.setName || '')}</span></td><td>${esc(r.lang)}</td><td>${r.qty}</td><td>${Prices.money(u)}</td><td>${Prices.money(u * r.qty)}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="pxc-empty">Sem preços para mostrar.</p>'}</section>`;
    }
    return '';
  }

  // Desenha os gráficos que estiverem dentro de el (com a pokébola enquanto busca os preços).
  // Números das caixas (valor da coleção etc.): usam o tamanho máximo do CSS e encolhem só o necessário para caber.
  const fitObs = typeof ResizeObserver === 'function' ? new ResizeObserver((list) => list.forEach((e) => fitKpi(e.target))) : null;
  function fitKpi(box) {
    const s = box.querySelector('strong');
    if (!s) return;
    s.style.fontSize = '';
    const avail = s.clientWidth, need = s.scrollWidth;
    if (need <= avail || !avail) return;
    const max = parseFloat(getComputedStyle(s).fontSize);
    s.style.fontSize = `${Math.max(10, Math.floor((max * avail) / need / 2) * 2)}px`; // passos de 2px: a fonte pixel fica nítida
  }

  function mount(el, data) {
    // Valor / Quantidade nos gráficos de barras.
    el.querySelectorAll('.stat-bars:not([data-bound])').forEach((sec) => {
      sec.dataset.bound = '1';
      sec.addEventListener('click', (e) => {
        const b = e.target.closest('[data-bars-mode]');
        if (!b) return;
        sec.querySelectorAll('[data-bars-mode]').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        sec.querySelectorAll('[data-bars]').forEach((ul) => { ul.hidden = ul.dataset.bars !== b.dataset.barsMode; });
      });
    });
    el.querySelectorAll('.kpi').forEach((k) => { fitKpi(k); fitObs?.observe(k); });
    document.fonts?.ready.then(() => el.querySelectorAll('.kpi').forEach(fitKpi));
    el.querySelectorAll('.stat-chart:not([data-drawn])').forEach(async (c) => {
      c.dataset.drawn = '1';
      c.innerHTML = Loader.html();
      const { avg, saved } = await collectionHistory(data);
      if (!c.isConnected) return;
      let period = 30, chart = null;
      const draw = () => {
        chart?.destroy();
        const periodLabel = Number.isFinite(period) ? `${period} dias` : 'todo o período';
        chart = PxChart.line(c, PriceHistory.points(avg, saved, period), { format: (v) => Prices.money(v), height: 220, title: `Evolução do valor da coleção (${periodLabel})`, empty: 'Adicione cartas à coleção para ver o gráfico.' });
      };
      draw();
      c.parentElement.querySelector('.pxc-periods')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-period]');
        if (!b) return;
        period = +b.dataset.period;
        b.parentElement.querySelectorAll('[data-period]').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        draw();
      });
    });
  }

  // Aba Stats: os cards escolhidos pelo dono, na ordem padrão.
  function tab(data, hidden = []) {
    const show = (id) => !hidden.includes(id);
    const kp = KPIS.filter(show);
    const out = [];
    if (kp.length) out.push(`<div class="pf-kpis pf-kpis-big">${kp.map((k) => kpi(k, data)).join('')}</div>`);
    if (show('chart')) out.push(card('chart', data));
    const pair = ['by-lang', 'by-rarity'].filter(show);
    if (pair.length) out.push(`<div class="pf-cols">${pair.map((id) => card(id, data)).join('')}</div>`);
    ['by-set', 'top'].filter(show).forEach((id) => out.push(card(id, data)));
    if (!show('chart') && out.length) out.push(priceNote(data.rates));
    return out.join('');
  }

  return { CARDS, KPIS, card, tab, mount };
})();

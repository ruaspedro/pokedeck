// Pokédex: todos os Pokémon (PokéAPI) com sprite em pixel art; o detalhe mostra tipos e as cartas
// do TCG daquele Pokémon (TCGdex, filtro dexId) e permite marcar como favorito no perfil.
const PokeApi = (() => {
  const BASE = 'https://pokeapi.co/api/v2';
  const cache = new Map();
  const get = (path) => {
    if (!cache.has(path)) {
      cache.set(path, fetch(BASE + path).then((r) => {
        if (!r.ok) throw new Error(`A PokéAPI respondeu com erro ${r.status}.`);
        return r.json();
      }).catch((e) => { cache.delete(path); throw e instanceof TypeError ? new Error('Não foi possível conectar à PokéAPI.') : e; }));
    }
    return cache.get(path);
  };
  const LIMIT = 1025;
  async function list() {
    const data = await get(`/pokemon-species?limit=${LIMIT}`);
    return data.results.map((r) => {
      const id = +r.url.match(/\/(\d+)\/?$/)[1];
      return { id, name: r.name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) };
    }).sort((a, b) => a.id - b.id);
  }
  const pokemon = (id) => get(`/pokemon/${id}`);
  // Números da Pokédex de um tipo (nome em inglês: fire, water…).
  async function ofType(type) {
    const data = await get(`/type/${type}`);
    return new Set(data.pokemon.map((p) => +p.pokemon.url.match(/\/(\d+)\/?$/)[1]).filter((n) => n <= LIMIT));
  }
  return { list, pokemon, ofType };
})();

// Janela de um Pokémon: ele em destaque no meio, os vizinhos da Pokédex atrás; setas trocam ali mesmo.
// Usada pela Pokédex e pelos Pokémon favoritos do perfil (abre sem sair da página).
const PokemonDetail = (() => {
  const { esc } = UI;
  const TYPE_PT = { normal: 'Normal', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', ice: 'Gelo', fighting: 'Lutador', poison: 'Venenoso', ground: 'Terrestre', flying: 'Voador', psychic: 'Psíquico', bug: 'Inseto', rock: 'Pedra', ghost: 'Fantasma', dragon: 'Dragão', dark: 'Sombrio', steel: 'Metal', fairy: 'Fada' };
  const isFav = (id) => (Auth.current().favPokemon || []).some((p) => p.id === id);

  // order(cur): lista na ordem dos vizinhos; all: todos (nomes); shiny: sprites shiny; onFav: depois de (des)favoritar.
  async function open(id, { order: orderFn = null, all: allList = null, shiny = false, onFav = () => {} } = {}) {
    const all = allList || await PokeApi.list().catch(() => []);
    const sprite = (n) => ProfileUI.sprite(n, shiny);
    const order = () => (orderFn ? orderFn(cur) : all);
    let cur = id;
    let reqId = 0;
    const nameOf = (n) => (all.find((x) => x.id === n) || { name: `#${n}` }).name;
    const m = UI.openModal({
      title: nameOf(id),
      size: 'lg',
      zoom: 'mon',
      body: `
        <div class="dex-detail">
          <span class="dex-fav-slot" data-favslot></span>
          <div class="dex-stage" aria-hidden="true"></div>
          <div class="dex-under">
            <div class="chips dex-types"></div>
          </div>
          <h3 class="px-title">Cartas no TCG <span class="muted small">(português)</span></h3>
          <div class="card-grid dex-cards"></div>
        </div>`,
    });
    m.el.classList.add('dex-modal'); // tamanho fixo: não muda conforme o número de cartas do Pokémon
    // Setas ao lado do X para trocar de Pokémon ali mesmo.
    const head = m.el.querySelector('.modal-head');
    head.querySelector('[data-close]').insertAdjacentHTML('beforebegin', `
      <span class="dex-nav">
        <button type="button" class="icon-btn dex-arrow" data-step="-1" aria-label="Pokémon anterior">${PixelIcons.icon('left')}</button>
        <button type="button" class="icon-btn dex-arrow" data-step="1" aria-label="Próximo Pokémon">${PixelIcons.icon('right')}</button>
      </span>`);
    const stage = m.body.querySelector('.dex-stage');
    const favBtn = () => {
      const fav = isFav(cur);
      const name = nameOf(cur);
      return `<button type="button" class="btn ${fav ? 'btn-ghost' : 'btn-primary'} btn-sm" data-favtoggle aria-pressed="${fav}" aria-label="${esc(fav ? `Tirar ${name} dos favoritos` : `Favoritar ${name}`)}">${fav ? '★ Tirar dos favoritos' : '☆ Favoritar'}</button>`;
    };

    // Sprites nas posições -2..2 (0 = destaque). Os elementos são reaproveitados para a troca animar.
    function drawStage() {
      const list = order();
      const i = list.findIndex((p) => p.id === cur);
      const want = new Map();
      for (let d = -2; d <= 2; d++) { const p = list[i + d]; if (p) want.set(p.id, d); }
      stage.querySelectorAll('.dex-slot').forEach((el) => {
        const n = +el.dataset.id;
        if (!want.has(n)) { el.dataset.pos = +el.dataset.pos < 0 ? '-3' : '3'; setTimeout(() => el.remove(), 360); el.dataset.leaving = '1'; }
      });
      want.forEach((d, n) => {
        let el = stage.querySelector(`.dex-slot[data-id="${n}"]:not([data-leaving])`);
        if (!el) {
          el = document.createElement('button');
          el.type = 'button';
          el.className = 'dex-slot';
          el.tabIndex = -1;
          el.dataset.id = n;
          el.dataset.pos = d < 0 ? '-3' : d > 0 ? '3' : '0'; // entra pela borda
          el.innerHTML = `<img src="${sprite(n)}" alt="" width="192" height="192">`;
          stage.append(el);
          el.getBoundingClientRect(); // aplica a posição inicial antes de animar
        }
        el.querySelector('img').src = sprite(n);
        el.dataset.pos = String(d);
        el.title = nameOf(n);
      });
    }

    async function show(id2) {
      cur = id2;
      const my = ++reqId;
      m.el.querySelector('.modal-head h2').textContent = nameOf(cur);
      drawStage();
      m.body.querySelector('[data-favslot]').innerHTML = favBtn();
      m.body.querySelector('.dex-types').innerHTML = '';
      const cardsEl = m.body.querySelector('.dex-cards');
      const loading = () => { cardsEl.innerHTML = Loader.html('Carregando cartas'); };
      if (!cardsEl.firstElementChild) loading(); // primeira abertura: já nasce carregando
      else if (!cardsEl.querySelector(':scope > .pf-loader')) UI.morph(m.el, loading); // trocou de Pokémon: encolhe animado
      PokeApi.pokemon(cur).then((info) => {
        if (my !== reqId) return;
        m.body.querySelector('.dex-types').innerHTML = info.types.map((t) => UI.typeChip(TYPE_PT[t.type.name] || t.type.name)).join('');
      }).catch(() => {});
      try {
        const cards = await Api.searchCards({ dexId: cur, perPage: 48 });
        if (my !== reqId) return;
        UI.morph(m.el, () => { cardsEl.innerHTML = cards.length
          ? cards.map((c) => `<button type="button" class="tile" data-card="${esc(c.id)}" data-name="${esc(c.name)}"><span class="tile-img"><img loading="lazy" src="${esc(Api.image(c.image))}" alt=""></span><span class="tile-foot"><span class="tile-name">${esc(c.name)}</span></span></button>`).join('')
          : '<p class="muted">Nenhuma carta em português com imagem para este Pokémon.</p>'; });
      } catch (err) {
        if (my === reqId) cardsEl.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
      }
    }

    const step = (d) => {
      const list = order();
      const i = list.findIndex((p) => p.id === cur);
      const next = list[i + d];
      if (next) show(next.id);
    };
    head.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) step(+b.dataset.step); });
    const onKey = (e) => {
      if (!m.el.isConnected) { document.removeEventListener('keydown', onKey); return; }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (m.el.closest('.modal-overlay') !== document.querySelector('#modal-root > .modal-overlay:last-child')) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    };
    document.addEventListener('keydown', onKey);
    m.body.addEventListener('click', async (e) => {
      const slot = e.target.closest('.dex-slot');
      if (slot && slot.dataset.pos !== '0') return show(+slot.dataset.id);
      if (e.target.closest('[data-favtoggle]')) {
        const fav = Auth.current().favPokemon || [];
        const next = isFav(cur) ? fav.filter((x) => x.id !== cur) : [...fav, { id: cur, name: nameOf(cur) }].slice(-10);
        await Auth.updateProfile({ favPokemon: next });
        m.body.querySelector('[data-favslot]').innerHTML = favBtn();
        m.body.querySelector('[data-favtoggle]')?.focus();
        onFav();
      }
      const c = e.target.closest('[data-card]');
      if (c) CardDetail.open(c.dataset.card, { name: c.dataset.name, mode: 'explore', siblings: [...c.parentElement.querySelectorAll(':scope > [data-card]')].map((t) => ({ id: t.dataset.card, name: t.dataset.name, lang: 'pt' })) });
    });
    show(id);
  }

  return { open };
})();

function PokedexView(root, { open: openId = null } = {}) {
  const { esc } = UI;
  const GENS = [[1, 151], [152, 251], [252, 386], [387, 493], [494, 649], [650, 721], [722, 809], [810, 905], [906, 1025]];
  const TYPE_PT = { normal: 'Normal', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', ice: 'Gelo', fighting: 'Lutador', poison: 'Venenoso', ground: 'Terrestre', flying: 'Voador', psychic: 'Psíquico', bug: 'Inseto', rock: 'Pedra', ghost: 'Fantasma', dragon: 'Dragão', dark: 'Sombrio', steel: 'Metal', fairy: 'Fada' };
  const PER_PAGE = 64; // 8 por linha × 8 linhas
  let all = [], q = '', gens = [], types = [], onlyFav = false, shiny = false, page = 1;
  let typeSets = new Map(); // tipo → Set de números (PokéAPI)
  let alive = true;
  const isFav = (id) => (Auth.current().favPokemon || []).some((p) => p.id === id);
  const sprite = (id) => ProfileUI.sprite(id, shiny);
  const mopt = (v, label, list) => `<option value="${esc(v)}" ${list.includes(String(v)) ? 'selected' : ''}>${esc(label)}</option>`;

  function filtered() {
    const typeOk = types.length ? (id) => types.some((t) => typeSets.get(t)?.has(id)) : () => true;
    return all.filter((p) => {
      if (gens.length && !gens.some((g) => p.id >= GENS[g - 1][0] && p.id <= GENS[g - 1][1])) return false;
      if (onlyFav && !isFav(p.id)) return false;
      if (!typeOk(p.id)) return false;
      return !q || p.name.toLowerCase().includes(q) || String(p.id) === q;
    });
  }

  function shell() {
    root.innerHTML = `
      <section class="page dex-page">
        <div class="page-head"><h1 class="px-h1 tcg-title">Pokédex</h1></div>
        <div class="lb-bar dex-bar">
          <div class="lb-top"><span class="lb-count" aria-live="polite"></span>
            <button type="button" class="lb-clear is-idle" data-clear tabindex="-1" aria-hidden="true">${Icons.x} Limpar filtros</button></div>
          <div class="lb-filters">
            <label class="lb-search">${PixelIcons.icon('search')}<input type="search" data-q placeholder="Nome ou número" aria-label="Buscar Pokémon"></label>
            <select class="lb-filter" multiple data-f="gen" data-label="Geração" aria-label="Geração">${GENS.map((_, i) => mopt(i + 1, `Geração ${i + 1}`, gens.map(String))).join('')}</select>
            <select class="lb-filter" multiple data-f="type" data-label="Tipo" aria-label="Tipo">${Object.entries(TYPE_PT).map(([k, v]) => mopt(k, v, types)).join('')}</select>
            <button type="button" class="lb-like lb-toggle dex-fav-btn" data-fav aria-pressed="false" title="Só os favoritos">${PixelIcons.icon('star')}<span>Favoritos</span></button>
            <button type="button" class="lb-like lb-toggle dex-shiny-btn" data-shiny aria-pressed="false" title="Versão brilhante">${PixelIcons.icon('sparkle')}<span>Brilhante</span></button>
          </div>
        </div>
        <div class="dex-grid" role="list"></div>
        <div class="search-more"></div>
      </section>`;
  }

  function syncBar(n) {
    root.querySelector('.lb-count').innerHTML = `<span><strong>${n}</strong> Pokémon</span>`;
    const active = !!q || gens.length || types.length || onlyFav;
    const clr = root.querySelector('[data-clear]');
    clr.classList.toggle('is-idle', !active);
    if (active) { clr.removeAttribute('tabindex'); clr.removeAttribute('aria-hidden'); } else { clr.setAttribute('tabindex', '-1'); clr.setAttribute('aria-hidden', 'true'); }
  }

  function renderGrid() {
    const list = filtered();
    const last = Math.max(1, Math.ceil(list.length / PER_PAGE));
    page = Math.min(page, last);
    syncBar(list.length);
    const grid = root.querySelector('.dex-grid');
    grid.innerHTML = list.length
      ? list.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((p) => `
        <button type="button" class="dex-tile" role="listitem" data-id="${p.id}">
          ${isFav(p.id) ? '<span class="dex-fav" aria-label="Favorito">★</span>' : ''}
          <img src="${sprite(p.id)}" alt="" loading="lazy" width="96" height="96">
          <span class="dex-name">${esc(p.name)}</span>
        </button>`).join('')
      : '<div class="empty"><p><strong>Nenhum Pokémon encontrado.</strong></p></div>';
    root.querySelector('.search-more').innerHTML = Pager.html(page, last);
  }

  async function loadTypes() {
    const want = types.filter((t) => !typeSets.has(t));
    if (!want.length) return renderGrid();
    root.querySelector('.dex-grid').innerHTML = Loader.html('Carregando tipos');
    await Promise.all(want.map(async (t) => { try { typeSets.set(t, await PokeApi.ofType(t)); } catch { typeSets.set(t, new Set()); } }));
    if (alive) renderGrid();
  }

  // Detalhe do Pokémon (janela compartilhada com o perfil): vizinhos na ordem da lista filtrada.
  function openDetail(id) {
    PokemonDetail.open(id, {
      order: (cur) => { const f = filtered(); return f.some((p) => p.id === cur) ? f : all; },
      all,
      shiny,
      onFav: renderGrid,
    });
  }

  const setToggle = (b, on) => { b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); };
  root.onclick = (e) => {
    const fv = e.target.closest('[data-fav]');
    if (fv) { onlyFav = !onlyFav; setToggle(fv, onlyFav); page = 1; return renderGrid(); }
    const sh = e.target.closest('[data-shiny]');
    if (sh) { shiny = !shiny; setToggle(sh, shiny); return renderGrid(); }
    const t = e.target.closest('.dex-tile');
    if (t) return openDetail(+t.dataset.id);
    const pg = e.target.closest('[data-page]');
    if (pg && !pg.disabled) {
      page = pg.dataset.page === 'last' ? Infinity : +pg.dataset.page;
      renderGrid();
      root.querySelector('.dex-bar').scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    if (e.target.closest('[data-clear]')) {
      q = ''; gens = []; types = []; onlyFav = false; page = 1;
      const shinyNow = shiny;
      shell();
      setToggle(root.querySelector('[data-shiny]'), shinyNow);
      renderGrid();
    }
  };
  root.onsubmit = (e) => {
    if (!e.target.matches('[data-pager-go]')) return;
    e.preventDefault();
    const n = Math.floor(+e.target.querySelector('input').value);
    if (n >= 1) { page = n; renderGrid(); root.querySelector('.dex-bar').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  };
  root.oninput = (e) => {
    if (e.target.matches('[data-q]')) { q = e.target.value.trim().toLowerCase(); page = 1; renderGrid(); }
  };
  root.onchange = (e) => {
    const k = e.target.dataset?.f;
    if (k === 'gen') { gens = [...e.target.selectedOptions].map((o) => +o.value); page = 1; renderGrid(); }
    if (k === 'type') { types = [...e.target.selectedOptions].map((o) => o.value); page = 1; loadTypes(); }

  };

  shell();
  root.querySelector('.dex-grid').innerHTML = Loader.html('Carregando Pokédex');
  PokeApi.list().then((list) => {
    if (!alive) return;
    all = list;
    renderGrid();
    if (openId) openDetail(+openId);
  }).catch((err) => {
    if (!alive) return;
    root.querySelector('.dex-grid').innerHTML = `<div class="empty"><p><strong>Não foi possível carregar a Pokédex.</strong></p><p class="muted">${esc(err.message)}</p></div>`;
  });

  return { destroy: () => { alive = false; root.onclick = root.oninput = root.onchange = root.onsubmit = null; } };
}

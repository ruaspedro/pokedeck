// Lista de opções do próprio site no lugar do <select> nativo, aplicada automaticamente a todos os selects.
// O <select> original continua no DOM (escondido) com o valor real: o código existente lê .value, ouve "change"
// e troca as <option> normalmente; aqui só desenhamos o botão e a lista em pixel art e mantemos tudo sincronizado.
const PxSelect = (() => {
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const idxDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  let openOne = null;

  function enhance(select) {
    if (select.dataset.px || select.dataset.native !== undefined) return;
    const multi = select.multiple; // várias escolhas: caixinhas, a lista fica aberta
    select.dataset.px = '1';
    const wrap = document.createElement('div');
    // Não copia px-input: o botão já tem o visual de campo (senão vira uma caixa dentro da outra).
    wrap.className = `pxs ${select.className.replace(/\bpx-input\b/g, '')}`.trim();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pxs-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    const label = select.getAttribute('aria-label') || select.closest('label')?.querySelector('span')?.textContent;
    if (label) btn.setAttribute('aria-label', label);
    btn.innerHTML = `<span class="pxs-text"></span>${PixelIcons.icon('down', 'px-arrow pxs-arrow')}`;
    const list = document.createElement('div');
    list.className = 'pxs-list';
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    select.after(wrap);
    wrap.append(select, btn, list);
    select.classList.add('pxs-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const text = btn.querySelector('.pxs-text');
    let active = -1;

    function sync() {
      if (multi) {
        // O botão mostra sempre só o nome do filtro (a barra não muda de tamanho); com algo marcado, fica destacado.
        // data-default: valores que contam como "sem filtro" (ex.: Coleção = tenho).
        const sel = [...select.selectedOptions].filter((o) => o.value).map((o) => o.value);
        const def = (select.dataset.default || '').split(',').filter(Boolean);
        const isDefault = def.length ? sel.length === def.length && def.every((v) => sel.includes(v)) : !sel.length;
        text.textContent = select.dataset.label || '';
        wrap.classList.toggle('is-active', !isDefault);
        btn.title = sel.length ? [...select.selectedOptions].map((o) => o.textContent).join(', ') : '';
        btn.disabled = select.disabled;
        return;
      }
      const opt = select.selectedOptions[0] || select.options[0];
      // data-static: o botão mostra sempre o mesmo texto (ex.: "Ordem"); a escolha aparece na lista e na dica.
      if (select.dataset.static) {
        text.textContent = select.dataset.static;
        btn.title = opt ? `${select.dataset.static}: ${opt.textContent}` : '';
        wrap.classList.remove('is-active');
        btn.disabled = select.disabled;
        return;
      }
      const empty = !desc.get.call(select);
      // data-label: texto do botão quando nada está escolhido; data-prefix: texto antes do valor (ex.: "Ordenar por").
      text.textContent = empty && select.dataset.label ? select.dataset.label
        : `${select.dataset.prefix ? `${select.dataset.prefix} ` : ''}${opt ? opt.textContent : ''}`;
      wrap.classList.toggle('is-active', !empty && !select.dataset.prefix);
      btn.disabled = select.disabled;
      wrap.classList.toggle('is-disabled', select.disabled);
    }

    // A lista abre com um campo de busca no topo que filtra as opções enquanto se digita.
    list.innerHTML = '<input type="search" class="pxs-search" placeholder="Filtrar…" aria-label="Filtrar opções" autocomplete="off" spellcheck="false"><div class="pxs-opts"></div>';
    const search = list.querySelector('.pxs-search');
    const opts = list.querySelector('.pxs-opts');
    const norm = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    function build() {
      const q = norm(search.value.trim());
      const items = [...select.options].map((o, i) => [o, i])
        .filter(([o]) => (!multi || o.value) && (!q || norm(o.textContent).includes(q)));
      const check = (o) => (multi ? `<span class="pxs-check ${o.selected ? 'is-on' : ''}" aria-hidden="true"></span>` : '');
      const clear = multi && select.selectedOptions.length && !q ? '<div class="pxs-clear" data-clear>Desmarcar tudo</div>' : '';
      opts.innerHTML = clear + (items.length
        ? items.map(([o, i]) => `<div class="pxs-opt ${multi ? 'is-multi' : ''} ${o.selected ? 'is-on' : ''} ${o.disabled ? 'is-off' : ''}" role="option" data-i="${i}" aria-selected="${o.selected}">${check(o)}${UI.esc(o.textContent)}</div>`).join('')
        : '<div class="pxs-none">Nada encontrado.</div>');
    }

    // Destaque pelo índice entre as opções visíveis.
    const visible = () => [...opts.querySelectorAll('.pxs-opt')];
    function highlight(k) {
      const els = visible();
      active = Math.max(0, Math.min(els.length - 1, k));
      els.forEach((el, j) => el.classList.toggle('is-active', j === active));
      els[active]?.scrollIntoView({ block: 'nearest' });
    }

    function open() {
      if (btn.disabled) return;
      if (openOne && openOne !== close) openOne();
      search.value = '';
      // Busca só em listas longas (ou quando pedido com data-search); listas curtas abrem direto nas opções.
      const withSearch = select.dataset.search === 'on' || (select.dataset.search !== 'off' && select.options.length >= 8);
      search.hidden = !withSearch;
      build();
      list.getAnimations().forEach((a) => a.cancel());
      list.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      wrap.classList.add('is-open');
      // Abre para cima se não couber embaixo.
      const r = btn.getBoundingClientRect();
      wrap.classList.toggle('drop-up', innerHeight - r.bottom < Math.min(320, list.scrollHeight + 12) && r.top > innerHeight - r.bottom);
      highlight(Math.max(0, visible().findIndex((el) => el.classList.contains('is-on'))));
      // Abre "desenrolando" a partir do botão.
      const up = wrap.classList.contains('drop-up');
      list.style.transformOrigin = up ? 'bottom' : 'top';
      list.animate([{ opacity: 0, transform: 'scaleY(.6)' }, { opacity: 1, transform: 'scaleY(1)' }], { duration: 150, easing: 'cubic-bezier(.2, .8, .3, 1)' });
      (withSearch ? search : btn).focus();
      openOne = close;
    }
    function close() {
      if (openOne === close) openOne = null;
      btn.setAttribute('aria-expanded', 'false');
      wrap.classList.remove('is-open');
      if (list.hidden) return;
      // Fecha "enrolando" de volta para o botão.
      const anim = list.animate([{ opacity: 1, transform: 'scaleY(1)' }, { opacity: 0, transform: 'scaleY(.6)' }], { duration: 110, easing: 'ease-in' });
      anim.onfinish = () => { if (!wrap.classList.contains('is-open')) list.hidden = true; };
    }
    // Várias escolhas: marca/desmarca sem fechar a lista.
    function toggle(i) {
      const o = select.options[i];
      if (!o || o.disabled) return;
      o.selected = !o.selected;
      const keep = active;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      if (!select.isConnected) return; // a tela foi redesenhada (quem redesenha reabre a lista)
      sync();
      build();
      highlight(keep);
    }
    function clearAll() {
      [...select.options].forEach((o) => { o.selected = false; });
      select.dispatchEvent(new Event('change', { bubbles: true }));
      if (!select.isConnected) return;
      sync();
      build();
    }

    function choose(i) {
      if (multi) return toggle(i);
      const o = select.options[i];
      if (!o || o.disabled) return;
      if (select.selectedIndex !== i) {
        idxDesc.set.call(select, i);
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      sync();
      close();
      btn.focus();
    }

    btn.addEventListener('click', () => (list.hidden ? open() : close()));
    list.addEventListener('mousedown', (e) => { if (e.target !== search) e.preventDefault(); });
    list.addEventListener('click', (e) => {
      if (e.target.closest('[data-clear]')) return clearAll();
      const el = e.target.closest('.pxs-opt');
      if (el) choose(+el.dataset.i);
    });
    search.addEventListener('input', () => { build(); highlight(0); });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); const el = visible()[active]; if (el) choose(+el.dataset.i); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
      else if (e.key === 'Tab') close();
    });
    btn.addEventListener('keydown', (e) => {
      if (list.hidden) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); }
        return;
      }
      // Sem campo de busca, o próprio botão navega pela lista aberta.
      if (!search.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const el = visible()[active]; if (el) choose(+el.dataset.i); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') close();
    });

    // Mantém o botão certo quando o código troca opções, valor ou desativa o select.
    new MutationObserver(sync).observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    select.addEventListener('change', sync);
    select.form?.addEventListener('reset', () => setTimeout(sync));
    Object.defineProperty(select, 'value', {
      configurable: true,
      get() { return desc.get.call(this); },
      set(v) { desc.set.call(this, v); sync(); },
    });
    Object.defineProperty(select, 'selectedIndex', {
      configurable: true,
      get() { return idxDesc.get.call(this); },
      set(v) { idxDesc.set.call(this, v); sync(); },
    });
    // Para reabrir a lista depois que a tela for redesenhada (filtros com caixinhas).
    select._pxsOpen = (query = '', activeIdx = 0) => {
      open();
      if (query && !search.hidden) { search.value = query; build(); }
      highlight(activeIdx);
    };
    select._pxsState = () => ({ open: !list.hidden, query: search.value, active });
    sync();
  }

  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.tagName === 'SELECT') enhance(root);
    root.querySelectorAll?.('select').forEach(enhance);
  }

  function init() {
    scan(document.body);
    new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('pointerdown', (e) => { if (openOne && !e.target.closest('.pxs.is-open')) openOne(); });
    window.addEventListener('resize', () => openOne?.());
  }

  return { init, enhance };
})();

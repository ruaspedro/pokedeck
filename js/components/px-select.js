// Lista de opções do próprio site no lugar do <select> nativo, aplicada automaticamente a todos os selects.
// O <select> original continua no DOM (escondido) com o valor real: o código existente lê .value, ouve "change"
// e troca as <option> normalmente; aqui só desenhamos o botão e a lista em pixel art e mantemos tudo sincronizado.
const PxSelect = (() => {
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const idxDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  let openOne = null;
  let uid = 0;

  function enhance(select) {
    if (select.dataset.px || select.dataset.native !== undefined) return;
    const multi = select.multiple; // várias escolhas: caixinhas, a lista fica aberta
    select.dataset.px = '1';
    const optsId = `pxs-opts-${++uid}`;
    const wrap = document.createElement('div');
    // Não copia px-input: o botão já tem o visual de campo (senão vira uma caixa dentro da outra).
    wrap.className = `pxs ${select.className.replace(/\bpx-input\b/g, '')}`.trim();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pxs-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', optsId);
    const extLabel = select.id ? document.querySelector(`label[for="${CSS.escape(select.id)}"]`) : null;
    const baseLabel = (select.getAttribute('aria-label') || extLabel?.textContent || select.closest('label')?.querySelector('span')?.textContent || select.dataset.label || select.dataset.static || '').trim();
    if (extLabel) extLabel.addEventListener('click', (e) => { e.preventDefault(); btn.focus(); });
    btn.innerHTML = `<span class="pxs-text"></span>${PixelIcons.icon('down', 'px-arrow pxs-arrow')}`;
    const list = document.createElement('div');
    list.className = 'pxs-list';
    list.hidden = true;
    select.after(wrap);
    wrap.append(select, btn, list);
    select.classList.add('pxs-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const text = btn.querySelector('.pxs-text');
    let active = -1;

    function sync() {
      btn.disabled = select.disabled;
      wrap.classList.toggle('is-disabled', select.disabled);
      if (multi) {
        // O botão mostra sempre só o nome do filtro (a barra não muda de tamanho); com algo marcado, fica destacado.
        // data-default: valores que contam como "sem filtro" (ex.: Coleção = tenho).
        const selOpts = [...select.selectedOptions].filter((o) => o.value);
        const sel = selOpts.map((o) => o.value);
        const selNames = selOpts.map((o) => o.textContent.trim());
        const def = (select.dataset.default || '').split(',').filter(Boolean);
        const isDefault = def.length ? sel.length === def.length && def.every((v) => sel.includes(v)) : !sel.length;
        text.textContent = select.dataset.label || '';
        wrap.classList.toggle('is-active', !isDefault);
        btn.title = selNames.length ? selNames.join(', ') : '';
        if (baseLabel) btn.setAttribute('aria-label', selNames.length ? `${baseLabel}: ${selNames.join(', ')}` : `${baseLabel}: nenhum selecionado`);
        return;
      }
      const opt = select.selectedOptions[0] || select.options[0];
      // data-static: o botão mostra sempre o mesmo texto (ex.: "Ordem"); a escolha aparece na lista e na dica.
      if (select.dataset.static) {
        text.textContent = select.dataset.static;
        btn.title = opt ? `${select.dataset.static}: ${opt.textContent}` : '';
        if (baseLabel && opt) btn.setAttribute('aria-label', `${baseLabel}: ${opt.textContent.trim()}`);
        wrap.classList.remove('is-active');
        return;
      }
      const empty = !desc.get.call(select);
      // data-label: texto do botão quando nada está escolhido; data-prefix: texto antes do valor (ex.: "Ordenar por").
      const display = empty && select.dataset.label ? select.dataset.label
        : `${select.dataset.prefix ? `${select.dataset.prefix} ` : ''}${opt ? opt.textContent : ''}`;
      text.textContent = display;
      if (baseLabel) btn.setAttribute('aria-label', opt && !empty ? `${baseLabel}: ${opt.textContent.trim()}` : baseLabel);
      wrap.classList.toggle('is-active', !empty && !select.dataset.prefix);
    }

    // A lista abre com um campo de busca no topo (fora da listbox) + botão "Desmarcar tudo" + listbox de opções.
    list.innerHTML = `<input type="search" class="pxs-search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${optsId}" placeholder="Filtrar…" aria-label="Filtrar opções" autocomplete="off" spellcheck="false"><button type="button" class="pxs-clear" data-clear hidden>Desmarcar tudo</button><div class="pxs-opts" id="${optsId}" role="listbox"${multi ? ' aria-multiselectable="true"' : ''}></div><div class="pxs-none" hidden>Nada encontrado.</div><span class="sr-only pxs-live" aria-live="polite" aria-atomic="true"></span>`;
    const search = list.querySelector('.pxs-search');
    const clearBtn = list.querySelector('.pxs-clear');
    const opts = list.querySelector('.pxs-opts');
    const noneEl = list.querySelector('.pxs-none');
    const live = list.querySelector('.pxs-live');
    const norm = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    // data-sort-toggle (menus "Ordem"): opções com o mesmo data-pair viram UMA linha com seta (▼ padrão, ▲ invertida).
    // Escolher outro critério usa a direção padrão; clicar de novo no critério escolhido inverte.
    const sortToggle = select.dataset.sortToggle !== undefined;
    const pairOf = (o) => (sortToggle && o.dataset.pair) || null;
    const groupOf = (o) => (pairOf(o) ? [...select.options].filter((x) => x.dataset.pair === o.dataset.pair) : [o]);
    function sortRow(o, i) {
      const group = groupOf(o);
      const on = group.find((x) => x.selected);
      const shown = on || group[0];
      const up = group.length > 1 && shown.dataset.dir === 'asc';
      const arrow = group.length > 1 ? `<span class="pxs-dir ${on ? '' : 'is-dim'}" aria-hidden="true">${PixelIcons.icon(up ? 'up' : 'down')}</span>` : '';
      const label = group[0].dataset.label || group[0].textContent;
      return `<div class="pxs-opt pxs-sort ${on ? 'is-on' : ''}" id="${optsId}-opt-${i}" role="option" data-i="${i}" aria-selected="${!!on}" aria-label="${UI.esc(on ? on.textContent : label)}"><span>${UI.esc(label)}</span>${arrow}</div>`;
    }

    function build() {
      const q = norm(search.value.trim());
      const items = [...select.options].map((o, i) => [o, i])
        .filter(([o]) => (!multi || o.value) && (!q || norm(o.textContent).includes(q)))
        .filter(([o]) => !pairOf(o) || groupOf(o)[0] === o); // uma linha por critério
      const check = (o) => (multi ? `<span class="pxs-check ${o.selected ? 'is-on' : ''}" aria-hidden="true"></span>` : '');
      clearBtn.hidden = !(multi && select.selectedOptions.length && !q);
      opts.innerHTML = sortToggle ? items.map(([o, i]) => sortRow(o, i)).join('') : items.map(([o, i]) => `<div class="pxs-opt ${multi ? 'is-multi' : ''} ${o.selected ? 'is-on' : ''} ${o.disabled ? 'is-off' : ''}" id="${optsId}-opt-${i}" role="option" data-i="${i}" aria-selected="${o.selected}"${o.disabled ? ' aria-disabled="true"' : ''}>${check(o)}${UI.esc(o.textContent)}</div>`).join('');
      noneEl.hidden = items.length > 0;
      if (q) live.textContent = items.length ? `${items.length} ${items.length === 1 ? 'opção' : 'opções'}` : 'Nada encontrado.';
      else live.textContent = '';
    }

    // Destaque pelo índice entre as opções visíveis habilitadas.
    const visible = () => [...opts.querySelectorAll('.pxs-opt:not(.is-off)')];
    function setActiveDesc(el) {
      const target = search.hidden ? btn : search;
      const other = search.hidden ? search : btn;
      other.removeAttribute('aria-activedescendant');
      if (el?.id) target.setAttribute('aria-activedescendant', el.id);
      else target.removeAttribute('aria-activedescendant');
    }
    function highlight(k) {
      const els = visible();
      if (!els.length) { active = -1; setActiveDesc(null); return; }
      active = Math.max(0, Math.min(els.length - 1, k));
      els.forEach((el, j) => el.classList.toggle('is-active', j === active));
      els[active]?.scrollIntoView({ block: 'nearest' });
      setActiveDesc(els[active]);
    }

    function open() {
      if (btn.disabled) return;
      if (openOne && openOne !== close) openOne();
      search.value = '';
      // Busca só em listas longas (ou quando pedido com data-search); listas curtas abrem direto nas opções.
      const withSearch = !sortToggle && (select.dataset.search === 'on' || (select.dataset.search !== 'off' && select.options.length >= 8)); // menus Ordem: poucas linhas, sem busca
      search.hidden = !withSearch;
      search.setAttribute('aria-expanded', String(withSearch));
      build();
      list.getAnimations().forEach((a) => a.cancel());
      list.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      wrap.classList.add('is-open');
      // Abre para cima se não couber embaixo.
      const r = btn.getBoundingClientRect();
      const float = select.dataset.float !== undefined;
      if (float) placeFloat(r);
      wrap.classList.toggle('drop-up', innerHeight - r.bottom < Math.min(float ? 480 : 320, list.scrollHeight + 12) && r.top > innerHeight - r.bottom);
      if (float) placeFloat(r);
      highlight(Math.max(0, visible().findIndex((el) => el.classList.contains('is-on'))));
      // Abre "desenrolando" a partir do botão.
      const up = wrap.classList.contains('drop-up');
      list.style.transformOrigin = up ? 'bottom' : 'top';
      list.animate([{ opacity: 0, transform: 'scaleY(.6)' }, { opacity: 1, transform: 'scaleY(1)' }], { duration: 150, easing: 'cubic-bezier(.2, .8, .3, 1)' });
      (withSearch ? search : btn).focus();
      openOne = close;
    }
    // data-float: a lista "escapa" da janela (posição fixa na tela), do tamanho do texto mais longo, com as frases
    // inteiras (como o select do Letterboxd). Fecha se a página ou a janela rolar.
    function placeFloat(r) {
      wrap.classList.add('pxs-float');
      const up = wrap.classList.contains('drop-up');
      Object.assign(list.style, {
        left: `${Math.round(r.left)}px`,
        minWidth: `${Math.round(r.width)}px`,
        maxWidth: `${Math.round(innerWidth - r.left - 12)}px`,
        top: up ? 'auto' : `${Math.round(r.bottom + 4)}px`,
        bottom: up ? `${Math.round(innerHeight - r.top + 4)}px` : 'auto',
        maxHeight: `${Math.round(Math.max(160, (up ? r.top : innerHeight - r.bottom) - 16))}px`,
      });
    }
    const onScrollAway = (e) => { if (wrap.classList.contains('is-open') && !list.contains(e.target)) close(); };
    if (select.dataset.float !== undefined) document.addEventListener('scroll', onScrollAway, true);

    function close() {
      if (openOne === close) openOne = null;
      btn.setAttribute('aria-expanded', 'false');
      search.setAttribute('aria-expanded', 'false');
      btn.removeAttribute('aria-activedescendant');
      search.removeAttribute('aria-activedescendant');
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
      highlight(0);
      (search.hidden ? btn : search).focus();
    }

    function choose(i) {
      if (multi) return toggle(i);
      if (sortToggle && pairOf(select.options[i])) {
        const group = groupOf(select.options[i]);
        const cur = group.findIndex((x) => x.selected);
        if (cur >= 0) i = group[(cur + 1) % group.length].index; // mesmo critério: inverte a direção
      }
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

    btn.addEventListener('click', () => (wrap.classList.contains('is-open') ? close() : open()));
    list.addEventListener('mousedown', (e) => { if (e.target !== search && !e.target.closest('button')) e.preventDefault(); });
    list.addEventListener('click', (e) => {
      if (e.target.closest('[data-clear]')) return clearAll();
      const el = e.target.closest('.pxs-opt');
      if (el) choose(+el.dataset.i);
    });
    clearBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
    });
    search.addEventListener('input', () => { build(); highlight(0); });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
      else if (e.key === 'Home') { e.preventDefault(); highlight(0); }
      else if (e.key === 'End') { e.preventDefault(); highlight(visible().length - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); const el = visible()[active]; if (el) choose(+el.dataset.i); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
      else if (e.key === 'Tab' && clearBtn.hidden) close();
    });
    btn.addEventListener('keydown', (e) => {
      if (!wrap.classList.contains('is-open')) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); }
        return;
      }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      // Sem campo de busca, o próprio botão navega pela lista aberta.
      if (!search.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
      else if (e.key === 'Home') { e.preventDefault(); highlight(0); }
      else if (e.key === 'End') { e.preventDefault(); highlight(visible().length - 1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const el = visible()[active]; if (el) choose(+el.dataset.i); }
      else if (e.key === 'Tab' && clearBtn.hidden) close();
    });
    wrap.addEventListener('focusout', (e) => {
      if (wrap.classList.contains('is-open') && e.relatedTarget && !wrap.contains(e.relatedTarget)) close();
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
    select._pxsState = () => ({ open: wrap.classList.contains('is-open'), query: search.value, active });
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
    // Ignora resize apenas vertical (teclado virtual no celular não fecha a lista ao digitar).
    let lastW = window.innerWidth;
    window.addEventListener('resize', () => {
      if (window.innerWidth !== lastW) { lastW = window.innerWidth; openOne?.(); }
    });
  }

  return { init, enhance };
})();

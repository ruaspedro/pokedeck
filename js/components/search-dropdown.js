// Campo de busca com lista suspensa rolável (Pokémon do topo, cartas e Pokémon em destaque).
// search(q) devolve itens (pode ser async); render(item) devolve o HTML da linha; onPick(item, row) ao escolher.
// Clique numa linha escolhe o item, a menos que o clique seja num controle dela (input, label, botão).
let _ddUid = 0;
function createSearchDropdown(input, { search, render, onPick, empty = 'Nada encontrado.', delay = 180 }) {
  const listId = `dd-list-${++_ddUid}`;
  const wrap = document.createElement('div');
  wrap.className = 'dd-wrap';
  input.replaceWith(wrap);
  wrap.append(input);
  const popup = document.createElement('div');
  popup.className = 'dd';
  popup.hidden = true;
  popup.innerHTML = `<div class="dd-status" role="status" aria-live="polite" aria-atomic="true"></div><div class="dd-opts" id="${listId}" role="listbox"></div>`;
  const statusEl = popup.querySelector('.dd-status');
  const optsEl = popup.querySelector('.dd-opts');
  wrap.append(popup);

  input.setAttribute('autocomplete', 'off');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', listId);

  let items = [], active = -1, timer, seq = 0;

  function open(state) {
    popup.hidden = !state;
    input.setAttribute('aria-expanded', String(state));
    if (!state) {
      active = -1;
      input.removeAttribute('aria-activedescendant');
    }
  }

  function highlight(i) {
    active = i;
    const rows = [...optsEl.querySelectorAll('.dd-row')];
    rows.forEach((r, j) => {
      const on = j === i;
      r.classList.toggle('is-active', on);
      const opt = r.querySelector('.dd-opt');
      opt?.setAttribute('aria-selected', String(on));
    });
    const cur = rows[i];
    const opt = cur?.querySelector('.dd-opt');
    if (opt?.id) input.setAttribute('aria-activedescendant', opt.id);
    else input.removeAttribute('aria-activedescendant');
    cur?.scrollIntoView({ block: 'nearest' });
  }

  async function run() {
    const q = input.value.trim();
    const my = ++seq;
    if (!q) { open(false); optsEl.innerHTML = ''; statusEl.innerHTML = ''; items = []; return; }
    optsEl.innerHTML = '';
    statusEl.innerHTML = '<div class="dd-empty"><span class="spinner spinner-sm" aria-hidden="true"></span><span class="sr-only">Buscando…</span></div>';
    open(true);
    let res = [];
    try { res = await search(q); } catch (err) {
      if (my === seq) statusEl.innerHTML = `<div class="dd-empty">${UI.esc(err.message)}</div>`;
      return;
    }
    if (my !== seq) return;
    items = res;
    active = -1;
    input.removeAttribute('aria-activedescendant');
    if (!items.length) {
      optsEl.innerHTML = '';
      statusEl.innerHTML = `<div class="dd-empty">${UI.esc(empty)}</div>`;
      return;
    }
    statusEl.innerHTML = `<span class="sr-only">${items.length} ${items.length === 1 ? 'resultado encontrado' : 'resultados encontrados'}.</span>`;
    optsEl.innerHTML = items.map((it, i) => `<div class="dd-row" data-i="${i}"><div class="dd-opt" role="option" id="${listId}-opt-${i}" aria-selected="false">${render(it)}</div></div>`).join('');
    // Move controles interativos (ex.: checkbox .dd-shiny) para fora de role="option" (ARIA proíbe interativos aninhados em option).
    optsEl.querySelectorAll('.dd-row').forEach((row) => {
      row.querySelectorAll('.dd-opt .dd-shiny').forEach((ctrl) => row.append(ctrl));
    });
  }

  function pick(i, row) {
    const it = items[i];
    if (!it) return;
    onPick(it, row);
  }

  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, delay); });
  input.addEventListener('focus', () => { if (input.value.trim() && items.length) open(true); });
  input.addEventListener('keydown', (e) => {
    if (popup.hidden) {
      if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); open(true); highlight(0); }
      return;
    }
    if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); highlight(active < items.length - 1 ? active + 1 : 0); }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); highlight(active <= 0 ? items.length - 1 : active - 1); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(active, optsEl.querySelectorAll('.dd-row')[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); open(false); }
  });
  wrap.addEventListener('focusout', (e) => { if (!wrap.contains(e.relatedTarget)) open(false); });
  // Clicar na lista (inclusive no "brilhante") não tira o foco do campo: sem foco, a lista fechava.
  // O clique continua marcando a caixinha (o mousedown só decide o foco).
  popup.addEventListener('mousedown', (e) => { if (!e.target.closest('input:not([type=checkbox]):not([type=radio]), textarea')) e.preventDefault(); });
  popup.addEventListener('click', (e) => {
    const row = e.target.closest('.dd-row');
    if (!row || e.target.closest('input, label, button')) return;
    pick(+row.dataset.i, row);
  });
  const onOutside = (e) => {
    if (!wrap.isConnected) { document.removeEventListener('pointerdown', onOutside); return; }
    if (!wrap.contains(e.target)) open(false);
  };
  document.addEventListener('pointerdown', onOutside);

  return {
    refresh: run,
    close: () => open(false),
    clear: () => { input.value = ''; run(); },
    destroy: () => document.removeEventListener('pointerdown', onOutside),
  };
}

// Campo de busca com lista suspensa rolável (Pokémon do topo, cartas e Pokémon em destaque).
// search(q) devolve itens (pode ser async); render(item) devolve o HTML da linha; onPick(item, row) ao escolher.
// Clique numa linha escolhe o item, a menos que o clique seja num controle dela (input, label, botão).
function createSearchDropdown(input, { search, render, onPick, empty = 'Nada encontrado.', delay = 180 }) {
  const wrap = document.createElement('div');
  wrap.className = 'dd-wrap';
  input.replaceWith(wrap);
  wrap.append(input);
  const list = document.createElement('div');
  list.className = 'dd';
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  wrap.append(list);
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('aria-expanded', 'false');

  let items = [], active = -1, timer, seq = 0;

  function open(state) {
    list.hidden = !state;
    input.setAttribute('aria-expanded', String(state));
  }

  function highlight(i) {
    active = i;
    list.querySelectorAll('.dd-row').forEach((r, j) => r.classList.toggle('is-active', j === i));
    list.querySelectorAll('.dd-row')[i]?.scrollIntoView({ block: 'nearest' });
  }

  async function run() {
    const q = input.value.trim();
    const my = ++seq;
    if (!q) { open(false); list.innerHTML = ''; items = []; return; }
    list.innerHTML = '<div class="dd-empty"><span class="spinner spinner-sm"></span></div>';
    open(true);
    let res = [];
    try { res = await search(q); } catch (err) { if (my === seq) list.innerHTML = `<div class="dd-empty">${UI.esc(err.message)}</div>`; return; }
    if (my !== seq) return;
    items = res;
    active = -1;
    list.innerHTML = items.length
      ? items.map((it, i) => `<div class="dd-row" role="option" data-i="${i}">${render(it)}</div>`).join('')
      : `<div class="dd-empty">${UI.esc(empty)}</div>`;
  }

  function pick(i, row) {
    const it = items[i];
    if (!it) return;
    onPick(it, row);
  }

  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, delay); });
  input.addEventListener('focus', () => { if (input.value.trim() && items.length) open(true); });
  input.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(items.length - 1, active + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(0, active - 1)); }
    if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(active, list.querySelectorAll('.dd-row')[active]); }
    if (e.key === 'Escape') { e.stopPropagation(); open(false); }
  });
  list.addEventListener('mousedown', (e) => { if (!e.target.closest('input, label')) e.preventDefault(); }); // não tira o foco do campo
  list.addEventListener('click', (e) => {
    const row = e.target.closest('.dd-row');
    if (!row || e.target.closest('input, label, button')) return;
    pick(+row.dataset.i, row);
  });
  document.addEventListener('pointerdown', (e) => { if (!wrap.contains(e.target)) open(false); });

  return { refresh: run, close: () => open(false), clear: () => { input.value = ''; run(); } };
}

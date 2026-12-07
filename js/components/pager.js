// Paginação numerada com total conhecido: « ‹ 1 … 4 5 6 … 20 › » e "Ir para".
// Os botões têm data-page (número ou "last"); o formulário "Ir para" tem data-pager-go.
const Pager = (() => {
  function html(cur, last) {
    if (last <= 1) return '';
    const nums = [...new Set([1, cur - 2, cur - 1, cur, cur + 1, cur + 2, last])].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
    let prev = 0;
    const parts = [];
    nums.forEach((n) => {
      if (n - prev > 1) parts.push('<span class="pager-gap" aria-hidden="true">…</span>');
      parts.push(`<button type="button" class="pager-btn ${n === cur ? 'is-on' : ''}" data-page="${n}" ${n === cur ? 'aria-current="page"' : ''} aria-label="Página ${n}">${n}</button>`);
      prev = n;
    });
    return `<nav class="pager" aria-label="Páginas">
      <span class="sr-only">Página ${cur} de ${last}</span>
      <button type="button" class="pager-btn" data-page="1" ${cur <= 1 ? 'disabled' : ''} title="Primeira página" aria-label="Primeira página">${PixelIcons.icon('first')}</button>
      <button type="button" class="pager-btn" data-page="${cur - 1}" ${cur <= 1 ? 'disabled' : ''} title="Página anterior" aria-label="Página anterior">${PixelIcons.icon('left')}</button>
      ${parts.join('')}
      <button type="button" class="pager-btn" data-page="${cur + 1}" ${cur >= last ? 'disabled' : ''} title="Próxima página" aria-label="Próxima página">${PixelIcons.icon('right')}</button>
      <button type="button" class="pager-btn" data-page="last" ${cur >= last ? 'disabled' : ''} title="Última página" aria-label="Última página">${PixelIcons.icon('last')}</button>
      <form class="pager-go" data-pager-go>
        <label><span>Ir para página</span><input type="number" min="1" max="${last}" inputmode="numeric" value="${cur}"></label>
        <button type="submit" class="pager-btn" aria-label="Ir para a página informada">Ir</button>
      </form>
    </nav>`;
  }
  return { html };
})();

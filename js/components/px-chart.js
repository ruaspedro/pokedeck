// Gráfico de linha em pixel art (SVG nítido): uma série, grade discreta, eixo único e dica ao passar o mouse.
// PxChart.line(el, points, { format, height, zero, xLabel })
//   points: [{ x: número (ex.: data em ms) ou índice, label: texto do eixo/dica, value: número }]
//   format(v): texto do valor (ex.: dinheiro). zero: o eixo começa em 0.
const PxChart = (() => {
  const NS = 'http://www.w3.org/2000/svg';

  // Marcas "redondas" para o eixo (1, 2, 5 × 10^n).
  function niceTicks(min, max, count = 4) {
    if (min === max) { max = min + 1; min = Math.max(0, min - 1); }
    const raw = (max - min) / count;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw) || raw;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(10));
    return ticks;
  }

  // Largura de um texto na fonte dos rótulos (10px, fonte pixel do site).
  let ctx = null;
  function textWidth(text) {
    ctx ||= document.createElement('canvas').getContext('2d');
    const fam = getComputedStyle(document.documentElement).getPropertyValue('--font-px').trim() || 'monospace';
    ctx.font = `10px ${fam}`;
    return Math.max(ctx.measureText(text).width, String(text).length * 6.5); // piso: fonte ainda carregando
  }

  function line(el, points, { format = (v) => String(v), height = 190, zero = false, empty = 'Sem dados ainda.', title = 'Gráfico de evolução' } = {}) {
    el.classList.add('pxc');
    if (!points.length) { el.innerHTML = `<p class="pxc-empty">${UI.esc(empty)}</p>`; return { destroy() {} }; }

    const first = points[0], last = points[points.length - 1];
    const minVal = Math.min(...points.map((p) => p.value));
    const maxVal = Math.max(...points.map((p) => p.value));
    const summaryLabel = `${title}: ${points.length} ${points.length === 1 ? 'ponto' : 'pontos'}, de ${first.label} (${format(first.value)}) a ${last.label} (${format(last.value)}), mínimo ${format(minVal)}, máximo ${format(maxVal)}. Use as setas esquerda e direita para inspecionar os valores.`;

    function draw() {
      const W = Math.max(240, Math.round(el.clientWidth || 480));
      const H = height;
      const xs = points.map((p, i) => (typeof p.x === 'number' ? p.x : i));
      const vs = points.map((p) => p.value);
      const ticks = niceTicks(zero ? 0 : Math.min(...vs), Math.max(...vs));
      // Margem esquerda do tamanho do maior rótulo do eixo Y (ex.: "R$ 3.000,00" na fonte pixel), para nada sair do gráfico.
      const pad = { l: Math.max(48, Math.ceil(Math.max(...ticks.map((t) => textWidth(format(t))))) + 14), r: 16, t: 14, b: 30 };
      const y0 = ticks[0], y1 = ticks[ticks.length - 1];
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      const px = (x) => Math.round(pad.l + (x1 === x0 ? (W - pad.l - pad.r) / 2 : ((x - x0) / (x1 - x0)) * (W - pad.l - pad.r)));
      const py = (v) => Math.round(pad.t + (1 - (v - y0) / (y1 - y0 || 1)) * (H - pad.t - pad.b));
      const pts = points.map((p, i) => [px(xs[i]), py(p.value)]);
      // Linha em degraus de pixel: horizontal até o meio, depois vertical (fica nítida em pixel art).
      let d = `M${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) {
        const mid = Math.round((pts[i - 1][0] + pts[i][0]) / 2);
        d += ` H${mid} V${pts[i][1]} H${pts[i][0]}`;
      }
      // Rótulos do eixo X: no máximo ~6, sempre o primeiro e o último.
      const every = Math.max(1, Math.ceil(points.length / 6));
      const xl = points.map((p, i) => (i % every === 0 || i === points.length - 1)
        ? `<text x="${pts[i][0]}" y="${H - 8}" text-anchor="${i === 0 && points.length > 1 ? 'start' : i === points.length - 1 && points.length > 1 ? 'end' : 'middle'}">${UI.esc(p.label)}</text>` : '').join('');
      const tableHtml = `<table class="sr-only"><caption>${UI.esc(title)}</caption><thead><tr><th scope="col">Data</th><th scope="col">Valor</th></tr></thead><tbody>${points.map((p) => `<tr><td>${UI.esc(p.tip || p.label)}</td><td>${UI.esc(format(p.value))}</td></tr>`).join('')}</tbody></table>`;
      el.innerHTML = `
        <svg class="pxc-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" tabindex="0" role="img" aria-label="${UI.esc(summaryLabel)}">
          ${ticks.map((t) => `<line class="pxc-grid" x1="${pad.l}" x2="${W - pad.r}" y1="${py(t)}" y2="${py(t)}"/><text class="pxc-ytick" x="${pad.l - 8}" y="${py(t) + 4}" text-anchor="end">${UI.esc(format(t))}</text>`).join('')}
          <line class="pxc-cross" x1="0" x2="0" y1="${pad.t}" y2="${H - pad.b}" visibility="hidden"/>
          <path class="pxc-line" d="${d}"/>
          ${pts.map(([x, y], i) => `<rect class="pxc-dot" data-i="${i}" x="${x - 4}" y="${y - 4}" width="8" height="8"/>`).join('')}
          <g class="pxc-xl">${xl}</g>
          ${pts.map(([x], i) => {
            const left = i === 0 ? pad.l : Math.round((pts[i - 1][0] + x) / 2);
            const right = i === pts.length - 1 ? W - pad.r : Math.round((x + pts[i + 1][0]) / 2);
            return `<rect class="pxc-hit" data-i="${i}" x="${left}" y="0" width="${Math.max(1, right - left)}" height="${H}"/>`;
          }).join('')}
        </svg>
        <div class="pxc-tip" hidden></div>
        <div class="sr-only pxc-live" aria-live="polite" aria-atomic="true"></div>
        ${tableHtml}`;
      const svg = el.querySelector('svg'), tip = el.querySelector('.pxc-tip'), cross = el.querySelector('.pxc-cross'), live = el.querySelector('.pxc-live');
      let curIdx = -1;
      const show = (i, announce = false) => {
        const idx = Math.max(0, Math.min(points.length - 1, i));
        if (idx === curIdx && !tip.hidden) return;
        curIdx = idx;
        const [x, y] = pts[idx];
        cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
        el.querySelectorAll('.pxc-dot').forEach((r) => r.classList.toggle('is-on', +r.dataset.i === idx));
        const labelText = points[idx].tip || points[idx].label;
        const valText = format(points[idx].value);
        tip.innerHTML = `<span>${UI.esc(labelText)}</span><strong>${UI.esc(valText)}</strong>`;
        tip.hidden = false;
        const tw = tip.offsetWidth;
        tip.style.left = `${Math.min(W - tw, Math.max(0, x - tw / 2))}px`;
        tip.style.top = `${Math.max(0, y - tip.offsetHeight - 12)}px`;
        if (announce && live) live.textContent = `${labelText}: ${valText} (${idx + 1} de ${points.length})`;
      };
      const hide = () => {
        curIdx = -1;
        cross.setAttribute('visibility', 'hidden');
        tip.hidden = true;
        el.querySelectorAll('.pxc-dot.is-on').forEach((r) => r.classList.remove('is-on'));
      };
      svg.addEventListener('pointermove', (e) => { const h = e.target.closest('.pxc-hit'); if (h) show(+h.dataset.i); });
      svg.addEventListener('pointerdown', (e) => { const h = e.target.closest('.pxc-hit'); if (h) show(+h.dataset.i, true); });
      svg.addEventListener('pointerleave', () => { if (document.activeElement !== svg) hide(); });
      svg.addEventListener('focus', () => { if (curIdx < 0) show(points.length - 1, true); });
      svg.addEventListener('blur', hide);
      svg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); show(curIdx < 0 ? 0 : Math.min(points.length - 1, curIdx + 1), true); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); show(curIdx < 0 ? points.length - 1 : Math.max(0, curIdx - 1), true); }
        else if (e.key === 'Home') { e.preventDefault(); show(0, true); }
        else if (e.key === 'End') { e.preventDefault(); show(points.length - 1, true); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); }
      });
    }

    draw();
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; draw(); } });
    ro.observe(el);
    return { destroy: () => ro.disconnect() };
  }

  return { line };
})();

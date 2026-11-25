// Ajuste de como a capa/foto aparece no perfil: arrastar para posicionar e zoom.
// Não recorta o arquivo (GIF continua animado): guarda { x, y, z } (posição em % e zoom) e o perfil aplica com CSS.
const ImageFit = (() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const DEFAULT = { x: 50, y: 50, z: 1 };

  // Estilo da <img> dentro de uma moldura com overflow escondido (object-fit: cover).
  function style(fit) {
    const f = { ...DEFAULT, ...(fit || {}) };
    return `object-position:${f.x}% ${f.y}%;transform:scale(${f.z});transform-origin:${f.x}% ${f.y}%`;
  }

  // kind: 'banner' (faixa larga) ou 'avatar' (quadrado). Devolve o ajuste escolhido ou null se cancelar.
  function open(url, kind, initial) {
    return new Promise((resolve) => {
      let fit = { ...DEFAULT, ...(initial || {}) };
      let result = null;
      const m = UI.openModal({
        title: kind === 'avatar' ? 'Ajustar foto' : 'Ajustar capa',
        size: kind === 'avatar' ? 'sm' : 'lg',
        body: `
          <div class="fit">
            <div class="fit-frame fit-${kind}" tabindex="0" aria-label="Arraste para posicionar a imagem">
              <img src="${UI.esc(url)}" alt="" draggable="false">
              <span class="fit-grid" aria-hidden="true"></span>
            </div>
            <p class="muted small fit-hint">Arraste a imagem para posicionar. Use o zoom para aproximar.</p>
            <div class="fit-row">
              <label class="field field-inline fit-zoom"><span>Zoom</span>
                <input type="range" min="1" max="4" step="0.01" value="${fit.z}" aria-label="Zoom">
                <output>${Math.round(fit.z * 100)}%</output>
              </label>
              <button type="button" class="btn btn-ghost btn-sm" data-fit-reset>Centralizar</button>
            </div>
          </div>`,
        footer: '<button type="button" class="btn btn-ghost" data-close>Cancelar</button><button type="button" class="btn btn-primary" data-ok>Usar imagem</button>',
        onClose: () => resolve(result),
      });
      const frame = m.body.querySelector('.fit-frame');
      const img = frame.querySelector('img');
      const zoom = m.body.querySelector('.fit-zoom input');
      const out = m.body.querySelector('.fit-zoom output');
      const draw = () => {
        img.setAttribute('style', style(fit));
        zoom.value = fit.z;
        out.textContent = `${Math.round(fit.z * 100)}%`;
      };

      // Quanto a imagem "sobra" além da moldura em cada direção (para o arraste ter a velocidade certa).
      function overflow() {
        const W = frame.clientWidth, H = frame.clientHeight;
        const iw = img.naturalWidth || W, ih = img.naturalHeight || H;
        const s = Math.max(W / iw, H / ih) * fit.z;
        return { ox: Math.max(1, iw * s - W), oy: Math.max(1, ih * s - H) };
      }

      frame.addEventListener('pointerdown', (e) => {
        frame.setPointerCapture(e.pointerId);
        frame.classList.add('is-dragging');
        const start = { px: e.clientX, py: e.clientY, x: fit.x, y: fit.y };
        const { ox, oy } = overflow();
        const move = (ev) => {
          fit.x = clamp(start.x - ((ev.clientX - start.px) / ox) * 100, 0, 100);
          fit.y = clamp(start.y - ((ev.clientY - start.py) / oy) * 100, 0, 100);
          draw();
        };
        const up = () => {
          frame.classList.remove('is-dragging');
          frame.removeEventListener('pointermove', move);
          frame.removeEventListener('pointerup', up);
        };
        frame.addEventListener('pointermove', move);
        frame.addEventListener('pointerup', up);
      });
      // Roda do mouse dá zoom; setas do teclado movem.
      frame.addEventListener('wheel', (e) => {
        e.preventDefault();
        fit.z = clamp(fit.z - e.deltaY * 0.002, 1, 4);
        draw();
      }, { passive: false });
      frame.addEventListener('keydown', (e) => {
        const step = e.shiftKey ? 10 : 2;
        const map = { ArrowLeft: ['x', -step], ArrowRight: ['x', step], ArrowUp: ['y', -step], ArrowDown: ['y', step] };
        if (!map[e.key]) return;
        e.preventDefault();
        const [k, d] = map[e.key];
        fit[k] = clamp(fit[k] + d, 0, 100);
        draw();
      });
      zoom.addEventListener('input', () => { fit.z = +zoom.value; draw(); });
      m.body.querySelector('[data-fit-reset]').addEventListener('click', () => { fit = { ...DEFAULT }; draw(); });
      m.foot.querySelector('[data-ok]').addEventListener('click', () => {
        result = { x: Math.round(fit.x * 10) / 10, y: Math.round(fit.y * 10) / 10, z: Math.round(fit.z * 100) / 100 };
        m.close();
      });
      draw();
    });
  }

  return { open, style, DEFAULT };
})();

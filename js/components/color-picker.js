// Seletor de cor do próprio site (no lugar do seletor nativo do navegador), em pixel art e centralizado.
// Sempre a janela de degradê: Cor 1 (em cima) e Cor 2 (embaixo); com as duas iguais é uma cor sólida.
// ColorPicker.open('#a3160b', { gradient: { to } }) → Promise com { color, gradient: { to, dir: 'down' } | null }
// (ou null se cancelar).
const ColorPicker = (() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const PRESETS = ['#a3160b', '#e3350d', '#d0731a', '#c9a227', '#f2c230', '#3f8f3a', '#2c9f8f', '#2f7fb8',
    '#3a63c8', '#5b4bb5', '#8a3fb5', '#b4447e', '#e06b9a', '#7a5230', '#5c6273', '#2b2b38'];

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgbToHex = (r, g, b) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [((h * 60) + 360) % 360, max ? d / max : 0, max];
  }
  function hsvToRgb(h, s, v) {
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return [f(5) * 255, f(3) * 255, f(1) * 255];
  }
  const toHsv = (hex) => rgbToHsv(...(hexToRgb(hex) || [163, 22, 11]));

  // CSS do degradê: dir 'down' = Cor 1 em cima indo para a Cor 2 embaixo; 'up' = Cor 1 embaixo.
  const gradientCss = (from, to, dir = 'down') => `linear-gradient(to ${dir === 'up' ? 'top' : 'bottom'}, ${from}, ${to})`;

  // extra: cores a mostrar antes das sugestões (ex.: a cor padrão do elemento).
  // canReset: mostra "Padrão" ao lado do título; clicar devolve { reset: true }.
  function open(initial = '#a3160b', { extra = [], gradient = null, canReset = false } = {}) {
    return new Promise((resolve) => {
      const first = hexToRgb(initial) ? initial : '#a3160b';
      // Sem degradê salvo, a Cor 2 começa igual à Cor 1 (fica uma cor só até mudar).
      const colors = [first, hexToRgb(gradient?.to) ? gradient.to : first];
      const start = [...colors];
      const mode = 'gradient';
      const dir = 'down'; // convenção: Cor 1 em cima, Cor 2 embaixo
      let editing = 0; // qual cor os controles editam (0 = Cor 1, 1 = Cor 2)
      let [h, s, v] = toHsv(colors[0]);
      let result = null;

      const id = `cp-${Math.random().toString(36).slice(2, 8)}`;
      const m = UI.openModal({
        title: 'Escolher cor',
        size: 'sm',
        body: `
          <div class="cp">
            <div class="cp-grad">
              <button type="button" class="cp-stop" data-stop="0" title="Cor de cima" aria-pressed="true"><span class="cp-stop-sw"></span>Cor 1</button>
              <span class="cp-grad-bar" aria-hidden="true"></span>
              <button type="button" class="cp-stop" data-stop="1" title="Cor de baixo" aria-pressed="false"><span class="cp-stop-sw"></span>Cor 2</button>
            </div>
            <div class="cp-sv" tabindex="0" role="slider" aria-label="Saturação e brilho" aria-roledescription="seletor de duas dimensões" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-describedby="${id}-keys"><span class="cp-sv-knob"></span></div>
            <p class="sr-only" id="${id}-keys">Setas esquerda e direita mudam a saturação; setas para cima e para baixo mudam o brilho. Shift anda mais rápido.</p>
            <div class="cp-hue" tabindex="0" role="slider" aria-label="Matiz" aria-valuemin="0" aria-valuemax="359" aria-valuenow="0"><span class="cp-hue-knob"></span></div>
            <div class="cp-row">
              <span class="cp-preview"><span class="cp-old" style="background:${UI.esc(initial)}" title="Cor atual"></span><span class="cp-new"></span></span>
              <label class="field field-inline cp-hex"><span>Hex</span><input class="px-input" maxlength="7" spellcheck="false" aria-label="Cor em hexadecimal" aria-describedby="${id}-hex-err"></label>
            </div>
            <div class="cp-hex-msg"><span class="field-error" id="${id}-hex-err" role="alert"></span>
            </div>
            <div class="cp-presets">${[...extra, ...PRESETS].slice(0, 16).map((c) => `<button type="button" class="cp-preset" style="--c:${c}" data-c="${c}" aria-label="${c}"></button>`).join('')}</div>
          </div>`,
        footer: '<button type="button" class="btn btn-ghost" data-close>Cancelar</button><button type="button" class="btn btn-primary btn-save" data-ok>Usar cor</button>',
        onClose: () => resolve(result),
        // Cor mudada e janela fechada sem "Usar cor": pergunta antes de descartar.
        beforeClose: async () => {
          if (result) return true;
          colors[editing] = hexNow();
          const changed = colors[0].toLowerCase() !== start[0].toLowerCase() || colors[1].toLowerCase() !== start[1].toLowerCase();
          if (!changed) return true;
          return UI.confirm({ title: 'Descartar a cor?', message: 'Você mudou a cor e não clicou em "Usar cor". Sair sem usar a nova cor?', confirmLabel: 'Descartar', cancelLabel: 'Continuar escolhendo', danger: true });
        },
      });
      const $ = (sel) => m.body.querySelector(sel);
      if (canReset) {
        m.el.querySelector('.modal-head h2').insertAdjacentHTML('afterend', '<button type="button" class="btn btn-ghost btn-sm cp-reset" data-reset title="Voltar esta cor para o padrão">Padrão</button>');
        m.el.querySelector('[data-reset]').addEventListener('click', () => { result = { reset: true }; m.close(); });
      }
      const sv = $('.cp-sv'), hue = $('.cp-hue'), hex = $('.cp-hex input'), root = $('.cp');
      const hexNow = () => rgbToHex(...hsvToRgb(h, s, v));

      function draw(fromInput = false) {
        colors[editing] = hexNow();
        root.classList.toggle('is-gradient', mode === 'gradient');
        m.body.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === mode));
        m.body.querySelectorAll('[data-dir]').forEach((b) => b.classList.toggle('is-on', b.dataset.dir === dir));
        m.body.querySelectorAll('[data-stop]').forEach((b) => {
          b.classList.toggle('is-on', +b.dataset.stop === editing);
          b.setAttribute('aria-pressed', String(+b.dataset.stop === editing));
          b.querySelector('.cp-stop-sw').style.background = colors[+b.dataset.stop];
        });
        $('.cp-grad-bar').style.background = `linear-gradient(to right, ${colors[0]}, ${colors[1]})`;
        sv.style.setProperty('--hue', `hsl(${h} 100% 50%)`);
        $('.cp-sv-knob').style.left = `${s * 100}%`;
        $('.cp-sv-knob').style.top = `${(1 - v) * 100}%`;
        $('.cp-hue-knob').style.left = `${(h / 360) * 100}%`;
        sv.setAttribute('aria-valuenow', String(Math.round(s * 100)));
        sv.setAttribute('aria-valuetext', `Saturação ${Math.round(s * 100)}%, brilho ${Math.round(v * 100)}%`);
        hue.setAttribute('aria-valuenow', String(Math.round(h)));
        hue.setAttribute('aria-valuetext', `Matiz ${Math.round(h)} graus`);
        // Prévia: no degradê mostra a direção escolhida.
        $('.cp-new').style.background = mode === 'gradient' ? gradientCss(colors[0], colors[1], dir) : hexNow();
        if (!fromInput) hex.value = hexNow();
      }

      function editStop(i) {
        editing = i;
        [h, s, v] = toHsv(colors[i]);
        draw();
      }

      function drag(el, onMove) {
        const move = (e) => {
          const r = el.getBoundingClientRect();
          onMove(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1));
          draw();
        };
        el.addEventListener('pointerdown', (e) => {
          el.setPointerCapture(e.pointerId);
          move(e);
          // pointercancel (toque interrompido, ex.: a página rolou ou chegou uma ligação) e lostpointercapture também
          // encerram o arraste; sem isso o seletor continuava mudando a cor só com o mouse passando por cima.
          const up = () => {
            ['pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.removeEventListener(t, t === 'pointermove' ? move : up));
          };
          el.addEventListener('pointermove', move);
          ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, up));
        });
      }
      drag(sv, (x, y) => { s = x; v = 1 - y; });
      drag(hue, (x) => { h = x * 359.9; });

      // Teclado: setas ajustam os controles.
      sv.addEventListener('keydown', (e) => {
        const step = e.shiftKey ? 0.1 : 0.02;
        if (e.key === 'ArrowLeft') s = clamp(s - step, 0, 1);
        else if (e.key === 'ArrowRight') s = clamp(s + step, 0, 1);
        else if (e.key === 'ArrowUp') v = clamp(v + step, 0, 1);
        else if (e.key === 'ArrowDown') v = clamp(v - step, 0, 1);
        else return;
        e.preventDefault(); draw();
      });
      hue.addEventListener('keydown', (e) => {
        const step = e.shiftKey ? 20 : 4;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') h = (h - step + 360) % 360;
        else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') h = (h + step) % 360;
        else if (e.key === 'Home') h = 0;
        else if (e.key === 'End') h = 359.9;
        else return;
        e.preventDefault(); draw();
      });
      hex.addEventListener('input', () => {
        const val = hex.value.startsWith('#') ? hex.value : `#${hex.value}`;
        const rgb = hexToRgb(val);
        // aria-invalid="" (valor vazio) conta como "válido" para leitores de tela: precisa ser "true" + a mensagem.
        if (rgb || !hex.value) hex.removeAttribute('aria-invalid'); else hex.setAttribute('aria-invalid', 'true');
        $('.cp-hex-msg .field-error').textContent = rgb || !hex.value ? '' : 'Use 6 dígitos hexadecimais, como #a3160b.';
        if (rgb) { [h, s, v] = rgbToHsv(...rgb); draw(true); }
      });
      m.body.addEventListener('click', (e) => {
        const p = e.target.closest('[data-c]');
        if (p) { [h, s, v] = toHsv(p.dataset.c); draw(); }
        const st = e.target.closest('[data-stop]');
        if (st) editStop(+st.dataset.stop);
      });
      m.foot.querySelector('[data-ok]').addEventListener('click', () => {
        colors[editing] = hexNow();
        result = { color: colors[0], gradient: colors[1].toLowerCase() === colors[0].toLowerCase() ? null : { to: colors[1], dir } };
        m.close();
      });
      draw();
    });
  }

  // Cor média de duas (para escolher a cor do texto sobre um degradê).
  function mix(a, b) {
    const x = hexToRgb(a), y = hexToRgb(b);
    if (!x || !y) return a;
    return rgbToHex((x[0] + y[0]) / 2, (x[1] + y[1]) / 2, (x[2] + y[2]) / 2);
  }

  return { open, gradientCss, mix, hexToRgb };
})();

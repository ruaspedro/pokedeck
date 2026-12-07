// Utilitários de interface: escape, chips de tipo, toasts, modais e confirmações.
const UI = (() => {
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Cores características de cada tipo (TCG e jogos). Tons vizinhos bem separados: Planta × Inseto (verde claro × escuro),
  // Psíquico × Fada × Venenoso × Fantasma (lilás claro → orquídea → roxo → roxo escuro).
  const TYPE_COLORS = {
    Planta: '#5cb544', Inseto: '#557a14', Fogo: '#e0592a', 'Água': '#2f8fd8', 'Elétrico': '#e8b416', Gelo: '#6fcfd8',
    'Psíquico': '#b58be8', Fada: '#c45fc9', Venenoso: '#8a3ab0', Fantasma: '#4b2f78',
    Lutador: '#b0402f', Terrestre: '#c9a04a', Voador: '#7f9ae6', Pedra: '#9c8434', Normal: '#a8a383',
    Sombrio: '#3a3540', Metal: '#7f909c', 'Dragão': '#a88a1e', Incolor: '#a9a396',
  };
  const typeColor = (t) => TYPE_COLORS[t] || '#8a8a8a';

  // Texto legível sobre uma cor: branco ou preto puro, garantindo >= 4,5:1 (WCAG 2.1 AA).
  function inkFor(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return '#ffffff';
    const n = parseInt(m[1], 16);
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    const dark = 0; // luminância de #000000
    return (1.05) / (L + 0.05) >= (L + 0.05) / (dark + 0.05) ? '#ffffff' : '#000000';
  }

  // Siglas das energias (sempre 2 letras, sem repetir) e nome mostrado na dica (Incolor aparece como "Normal").
  const ENERGY_NAME = { Incolor: 'Normal' };
  const TYPE_ABBR = {
    Planta: 'Pl', Fogo: 'Fo', 'Água': 'Ág', 'Elétrico': 'El',
    'Psíquico': 'Ps', Lutador: 'Lu', Sombrio: 'Sb', Metal: 'Me',
    Fada: 'Fa', 'Dragão': 'Dr', Incolor: 'No',
    Normal: 'No', Gelo: 'Ge', Venenoso: 'Ve', Terrestre: 'Te',
    Voador: 'Vo', Inseto: 'In', Pedra: 'Pe', Fantasma: 'Ft',
  };
  const typeChip = (t) => `<span class="type-chip" style="--tc:${typeColor(t)};--ti:${inkFor(typeColor(t))}">${esc(t)}</span>`;
  const energyDot = (t) => {
    const bg = typeColor(t);
    const fg = inkFor(bg);
    const name = ENERGY_NAME[t] || t || '?';
    const abbr = TYPE_ABBR[t] || String(name).slice(0, 2);
    return `<span class="energy-dot" style="--tc:${bg};--ti:${fg}" data-tip="${esc(name)}" role="img" aria-label="Energia ${esc(name)}"><span aria-hidden="true">${esc(abbr)}</span></span>`;
  };

  const dateFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const formatDate = (ms) => dateFmt.format(new Date(ms));

  // ---------- Toasts (feedback rápido, não bloqueante) ----------
  const TOAST_ICONS = { info: Icons.info, success: Icons.check, warn: Icons.alert, error: Icons.alert };

  // Avisos rápidos (entre 1,8 s e 5 s); a barrinha verde mostra o tempo restante.
  // Mouse ou foco do teclado em cima pausam a contagem, para dar tempo de ler ou clicar em "Desfazer".
  const TOAST_MIN = 1800;
  const TOAST_MAX = 5000;
  const TOAST_TIME = { success: 2500, info: 3000, warn: 5000, error: 5000 };
  function toast(message, { type = 'info', action, timeout } = {}) {
    timeout = Math.min(TOAST_MAX, Math.max(TOAST_MIN, timeout ?? (action ? 4500 : TOAST_TIME[type] ?? 3000)));
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', type === 'error' || type === 'warn' ? 'alert' : 'status');
    el.innerHTML = `<span class="toast-icon">${TOAST_ICONS[type]}</span><span class="toast-msg">${esc(message)}</span>`;

    let timer;
    const close = () => {
      clearTimeout(timer);
      el.classList.remove('show');
      setTimeout(() => el.remove(), 250);
    };

    if (action) {
      const btn = document.createElement('button');
      btn.className = 'toast-action';
      btn.type = 'button';
      btn.textContent = action.label;
      btn.addEventListener('click', () => { action.onClick(); close(); });
      el.append(btn);
    }
    const x = document.createElement('button');
    x.className = 'toast-close';
    x.type = 'button';
    x.setAttribute('aria-label', 'Fechar aviso');
    x.innerHTML = Icons.x;
    x.addEventListener('click', close);
    el.append(x);

    const bar = document.createElement('span');
    bar.className = 'toast-bar';
    bar.style.animationDuration = `${timeout}ms`;
    el.append(bar);

    root.append(el);
    // Mantém no máximo 4 avisos visíveis.
    while (root.children.length > 4) root.firstElementChild.remove();
    requestAnimationFrame(() => el.classList.add('show'));
    // Mouse ou foco do teclado em cima pausam o tempo (e a barrinha); ao sair os dois, continua de onde parou.
    let remaining = timeout, started = performance.now(), paused = false;
    timer = setTimeout(close, remaining);
    const pause = () => {
      if (paused) return;
      paused = true;
      clearTimeout(timer);
      remaining -= performance.now() - started;
      bar.style.animationPlayState = 'paused';
    };
    const resume = () => {
      if (!paused || el.matches(':hover, :focus-within')) return;
      paused = false;
      started = performance.now();
      bar.style.animationPlayState = 'running';
      timer = setTimeout(close, Math.max(1500, remaining));
    };
    el.addEventListener('mouseenter', pause);
    el.addEventListener('focusin', pause);
    el.addEventListener('mouseleave', resume);
    el.addEventListener('focusout', () => setTimeout(resume, 0));
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    return close;
  }

  // ---------- Foco e avisos para leitores de tela ----------
  // Telas que se redesenham com innerHTML destroem o elemento focado e o foco cai no <body>.
  // captureFocus guarda "qual era o controle" (por atributos estáveis + posição); restoreFocus o encontra no HTML novo.
  // Só devolve o foco se ele realmente se perdeu: quem já foi para outro lugar não é puxado de volta.
  function captureFocus(container) {
    const el = document.activeElement;
    if (!container || !el || el === document.body || el === container || !container.contains(el)) return null;
    const attrs = [...el.attributes].filter((a) => ['id', 'name', 'href'].includes(a.name) || a.name.startsWith('data-'));
    const tag = el.tagName.toLowerCase();
    const classes = [...el.classList].filter((c) => !/^(is-|show$|menu-open$)/.test(c)).map((c) => `.${CSS.escape(c)}`).join('');
    const exact = tag + attrs.map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
    const loose = tag + classes + attrs.filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}]`).join('');
    const idx = [...container.querySelectorAll(loose)].indexOf(el);
    const sel = typeof el.selectionStart === 'number' ? [el.selectionStart, el.selectionEnd] : null;
    return { exact, loose, idx, sel };
  }

  function restoreFocus(container, sig) {
    if (!sig || !container?.isConnected) return false;
    const now = document.activeElement;
    if (now && now !== document.body && now !== document.documentElement && now.isConnected) return false;
    const usable = (x) => x && !x.disabled && x.getAttribute('aria-hidden') !== 'true';
    let el = container.querySelector(sig.exact);
    if (!usable(el)) {
      const all = [...container.querySelectorAll(sig.loose)].filter(usable);
      el = all.length ? all[Math.min(Math.max(sig.idx, 0), all.length - 1)] : null;
    }
    if (!el) return false;
    el.focus({ preventScroll: true });
    if (sig.sel && el.setSelectionRange) { try { el.setSelectionRange(...sig.sel); } catch { /* tipo sem seleção */ } }
    return document.activeElement === el;
  }

  // Redesenha (fn) sem perder o foco do teclado dentro de container.
  function keepFocus(container, fn) {
    const sig = captureFocus(container);
    const out = fn();
    restoreFocus(container, sig);
    return out;
  }

  // Fala uma mensagem curta para leitores de tela (região #sr-live, sempre presente no index.html).
  let announceTimer = 0;
  function announce(message) {
    const live = document.getElementById('sr-live');
    if (!live) return;
    clearTimeout(announceTimer);
    live.textContent = '';
    announceTimer = setTimeout(() => { live.textContent = message; }, 60); // limpar antes faz repetir a mesma frase
  }

  // ---------- Modais ----------
  let modalSeq = 0;
  // Com uma janela aberta, o resto da página fica inerte (sem foco, sem clique, fora da árvore de acessibilidade);
  // com janelas empilhadas, só a de cima é interativa.
  const INERT_SEL = '.skip-link, .scene-bar, .float-nav, #app, .sitefoot';
  function syncInert() {
    const host = document.getElementById('modal-root');
    if (!host) return;
    const open = [...host.querySelectorAll(':scope > .modal-overlay')].filter((o) => !o.dataset.closing);
    document.querySelectorAll(INERT_SEL).forEach((el) => {
      if (open.length) { el.inert = true; el.dataset.modalInert = '1'; }
      else if (el.dataset.modalInert) { el.inert = false; delete el.dataset.modalInert; }
    });
    open.forEach((o, i) => { o.inert = i < open.length - 1; });
  }
  // Qualquer jeito de limpar o #modal-root (troca de rota, fechar) também libera o resto da página.
  const modalHost = document.getElementById('modal-root');
  if (modalHost) new MutationObserver(syncInert).observe(modalHost, { childList: true });
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  // beforeClose (opcional, pode ser async): chamado quando o usuário tenta fechar ("x", Cancelar, Esc, clique fora).
  // Se devolver false, a janela continua aberta. close(result, true) fecha sem perguntar.
  // Último item clicado (carta, Pokémon…): de onde as janelas de detalhe "saem" ao abrir e para onde voltam.
  let lastOrigin = null, lastOriginAt = 0;
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest?.('.tile, .dex-tile, .dex-slot, .car-item, [data-card], .bb-card, .col-row, .pf-mon');
    if (el) { lastOrigin = el; lastOriginAt = Date.now(); }
  }, true);
  let hoverTimer = 0;
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest?.('.tile[data-id], [data-card]');
    clearTimeout(hoverTimer);
    if (!t) return;
    hoverTimer = setTimeout(() => {
      const id = t.dataset.id || t.dataset.card;
      const lang = t.dataset.lang || t.closest('[data-lang]')?.dataset.lang || 'pt';
      if (id && window.Api) Api.card(id, Api.LANGS[lang] ? lang : 'pt').catch(() => {});
    }, 180);
  });
  const originRect = (el) => {
    if (!el || !el.isConnected) return null;
    const r = (el.querySelector('img') || el).getBoundingClientRect();
    return r.width && r.height && r.bottom > 0 && r.top < innerHeight ? r : null;
  };

  // Cor que predomina em uma ou mais imagens: agrupa os pixels por matiz (12 faixas + cinzas), escolhe o grupo
  // mais presente e vivo e devolve a média dele (#rrggbb) ou null. Imagens de outro site precisam de CORS.
  const colorCache = new Map();
  function dominantColor(urls) {
    const list = (Array.isArray(urls) ? urls : [urls]).filter(Boolean);
    const key = list.join('|');
    if (colorCache.has(key)) return colorCache.get(key);
    const bins = Array.from({ length: 13 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
    const W = 48, H = 27;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const sample = (url) => new Promise((done) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          ctx.clearRect(0, 0, W, H);
          ctx.drawImage(img, 0, 0, W, H);
          const px = ctx.getImageData(0, 0, W, H).data;
          for (let i = 0; i < px.length; i += 4) {
            const r = px[i], g = px[i + 1], b = px[i + 2];
            const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
            const s = max ? d / max : 0, v = max / 255;
            let bin = 12, w = 0.25;
            if (s > 0.18 && v > 0.15) {
              let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
              h = (h * 60 + 360) % 360;
              bin = Math.floor(h / 30) % 12;
              w = s * (0.4 + v);
            }
            const B = bins[bin];
            B.w += w; B.r += r * w; B.g += g * w; B.b += b * w;
          }
        } catch { /* imagem sem CORS: ignora */ }
        done();
      };
      img.onerror = () => done();
      img.src = url;
    });
    const p = Promise.all(list.map(sample)).then(() => {
      const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
      if (!best.w) return null;
      const hex = (n) => Math.round(n / best.w).toString(16).padStart(2, '0');
      return `#${hex(best.r)}${hex(best.g)}${hex(best.b)}`;
    });
    colorCache.set(key, p);
    return p;
  }

  // Troca o conteúdo da janela (fn) e anima a altura da antiga para a nova, em vez de pular.
  function morph(modal, fn) {
    const from = modal.offsetHeight;
    modal.getAnimations().filter((a) => a.id === 'morph').forEach((a) => a.cancel());
    fn();
    const to = modal.offsetHeight;
    if (!modal.animate || Math.abs(to - from) < 6) return;
    modal.style.overflow = 'hidden';
    const a = modal.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 280, easing: 'cubic-bezier(.2, .8, .3, 1)', id: 'morph' });
    a.onfinish = a.oncancel = () => { modal.style.overflow = ''; };
  }

  // zoom: 'card' | 'mon' — a janela cresce a partir do item clicado (a carta com um leve giro) e volta para ele ao fechar.
  function openModal({ title, body = '', footer = '', size = '', onClose, beforeClose, zoom = null } = {}) {
    const id = `modal-${++modalSeq}`;
    const prevFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal ${size ? `modal-${size}` : ''}" role="dialog" aria-modal="true" aria-labelledby="${id}-title">
        <header class="modal-head">
          <h2 id="${id}-title">${esc(title)}</h2>
          <button type="button" class="icon-btn" data-close aria-label="Fechar">${Icons.x}</button>
        </header>
        <div class="modal-body"></div>
        <footer class="modal-foot"></footer>
      </div>`;
    const modal = overlay.querySelector('.modal');
    const bodyEl = overlay.querySelector('.modal-body');
    const footEl = overlay.querySelector('.modal-foot');
    typeof body === 'string' ? (bodyEl.innerHTML = body) : bodyEl.append(body);
    typeof footer === 'string' ? (footEl.innerHTML = footer) : footEl.append(footer);
    if (!footer) footEl.hidden = true;

    let closed = false, asking = false, settleTimer = 0;
    function close(result) {
      if (closed) return;
      closed = true;
      clearTimeout(settleTimer);
      overlay.classList.remove('show', 'is-settled'); // o desfoque sai antes da animação (fica leve)
      overlay.dataset.closing = '1';
      const back = zoom && zoomTo(origin, false);
      setTimeout(() => overlay.remove(), back ? 300 : 240);
      if (!document.querySelector('.modal-overlay.show')) document.body.classList.remove('no-scroll');
      syncInert(); // libera a página (ou a janela de baixo) antes de devolver o foco
      prevFocus?.focus?.();
      onClose?.(result);
    }

    // Fechamento pedido pelo usuário: passa pelo beforeClose.
    async function requestClose() {
      if (closed || asking) return;
      if (beforeClose) {
        asking = true;
        let ok = true;
        try { ok = (await beforeClose()) !== false; } finally { asking = false; }
        if (!ok) return;
      }
      close();
    }

    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) requestClose(); });
    overlay.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) requestClose(); });
    overlay.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); requestClose(); }
      if (e.key === 'Tab') {
        const items = [...modal.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    // Animação "sai do item / volta para o item" (Web Animations; o CSS padrão da janela fica de fora).
    const origin = zoom && Date.now() - lastOriginAt < 1500 ? lastOrigin : null;
    function zoomTo(from, opening) {
      if (!modal.animate) return false;
      const r = originRect(from);
      const m = modal.getBoundingClientRect();
      let start;
      if (r && m.width) {
        const dx = (r.left + r.width / 2) - (m.left + m.width / 2);
        const dy = (r.top + r.height / 2) - (m.top + m.height / 2);
        const s = Math.max(0.08, Math.min(r.width / m.width, r.height / m.height));
        start = `translate(${dx}px, ${dy}px) scale(${s})${zoom === 'card' ? ' perspective(900px) rotateY(-28deg)' : ''}`;
      } else {
        start = `scale(.6)${zoom === 'card' ? ' perspective(900px) rotateY(-28deg)' : ''}`;
      }
      const frames = [{ transform: start, opacity: 0.35 }, { transform: 'none', opacity: 1 }];
      modal.style.willChange = 'transform, opacity';
      const anim = modal.animate(opening ? frames : frames.reverse(), {
        duration: opening ? 340 : 240,
        easing: opening ? 'cubic-bezier(.2, .9, .3, 1.12)' : 'cubic-bezier(.5, 0, .9, .5)',
        fill: opening ? 'none' : 'forwards',
      });
      anim.onfinish = () => { if (opening) modal.style.willChange = ''; };
      return true;
    }
    if (zoom) modal.classList.add('modal-zoom');

    document.getElementById('modal-root').append(overlay);
    syncInert();
    document.body.classList.add('no-scroll');
    if (zoom) zoomTo(origin, true);
    void modal.offsetWidth; // aplica o estado inicial (escondido) antes de mostrar — a transição de abrir roda
    overlay.classList.add('show');
    // O fundo só é desfocado depois que a janela termina de abrir (desfocar a cada quadro da animação pesa).
    const waitMs = zoom ? 340 : 240;
    settleTimer = setTimeout(() => { if (!closed) overlay.classList.add('is-settled'); }, waitMs);
    // Quem quiser esperar a abertura terminar (ex.: desenhar gráficos depois).
    const opened = new Promise((r) => setTimeout(r, zoom ? 350 : 250));
    const autofocus = modal.querySelector('[autofocus]') || modal.querySelector('.modal-foot .btn-primary, .modal-foot .btn-danger') || modal.querySelector('[data-close]');
    setTimeout(() => autofocus?.focus(), 30);

    return { el: modal, body: bodyEl, foot: footEl, close, opened };
  }

  // Confirmação explícita para ações destrutivas ou com consequências.
  // danger: o foco inicial fica em "Cancelar" (Enter sem querer não apaga nada).
  function confirm({ title, message, details = [], confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger = false }) {
    return new Promise((resolve) => {
      const list = details.length ? `<ul class="confirm-list">${details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : '';
      const m = openModal({
        title,
        size: 'sm',
        body: `<p>${esc(message)}</p>${list}`,
        footer: `
          <button type="button" class="btn btn-ghost" data-close ${danger ? 'autofocus' : ''}>${esc(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(confirmLabel)}</button>`,
        onClose: (result) => resolve(result === true),
      });
      m.foot.querySelector('[data-ok]').addEventListener('click', () => m.close(true));
    });
  }

  // Pede um texto (ex.: nome do deck) com validação inline.
  function prompt({ title, label, value = '', placeholder = '', confirmLabel = 'Salvar', maxLength = 40, hint = '' }) {
    return new Promise((resolve) => {
      const form = document.createElement('form');
      form.className = 'form';
      form.noValidate = true;
      form.innerHTML = `
        <label class="field field-block">
          <span>${esc(label)}</span>
          <input name="value" type="text" maxlength="${maxLength}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" autofocus aria-describedby="prompt-help">
        </label>
        <div class="field-help" id="prompt-help"><span class="field-error" aria-live="polite"></span><span class="char-count"></span></div>
        ${hint ? `<p class="muted small">${esc(hint)}</p>` : ''}`;
      const input = form.querySelector('input');
      const counter = form.querySelector('.char-count');
      const error = form.querySelector('.field-error');
      const updateCount = () => (counter.textContent = `${input.value.length}/${maxLength}`);
      updateCount();
      input.addEventListener('input', () => { updateCount(); error.textContent = ''; input.removeAttribute('aria-invalid'); });

      let result = null;
      const m = openModal({
        title,
        size: 'sm',
        body: form,
        footer: `
          <button type="button" class="btn btn-ghost" data-close>Cancelar</button>
          <button type="button" class="btn btn-primary" data-ok>${esc(confirmLabel)}</button>`,
        onClose: () => resolve(result),
      });
      function submit(e) {
        e?.preventDefault();
        const v = input.value.trim();
        if (!v) {
          error.textContent = 'Dê um nome ao deck para continuar.';
          input.setAttribute('aria-invalid', 'true');
          input.focus();
          return;
        }
        result = v;
        m.close();
      }
      form.addEventListener('submit', submit);
      m.foot.querySelector('[data-ok]').addEventListener('click', submit);
      setTimeout(() => input.select(), 40);
    });
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  return { esc, inkFor, typeColor, typeChip, energyDot, formatDate, toast, openModal, morph, dominantColor, confirm, prompt, copyText, captureFocus, restoreFocus, keepFocus, announce, syncInert };
})();

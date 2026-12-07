// Tela de entrada: pokébola girando (carregamento) → abre com o card de login →
// fecha e dá mais uma rodada (entrando) → abre como um feixe de luz que leva ao perfil.
const Gate = (() => {
  // As animações são o próprio carregamento (pokébola girando), então rodam mesmo com
  // "reduzir movimento"/"efeitos de animação" desligados no sistema.
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // Com sessão ativa o site abre direto (tela de carregamento do index.html); a pokébola grande e o feixe ficam para o login.

  let gate, spinner, card, form, status, beam, submitBtn, errorEl, successEl, pwLabel, resetWhoEl;
  let mode = 'login';
  let recoverTarget = null; // { username, email } confirmado no passo 1 da recuperação

  // ---------- Pokébola em pixel art (32×32), no estilo do GIF de referência ----------
  // Cada pixel vira um <rect>; a bola é dividida em metade de cima e de baixo para poder abrir.
  // Cores já escurecidas (em vez de filtro CSS, que pesa na animação).
  const PALETTE = {
    k: '#0e0e15', // contorno e faixa
    r: '#c9170a', rd: '#951008', rl: '#d24f36', // vermelho, sombra, luz
    w: '#d4d4d8', g: '#a6a6af', gd: '#7b7b88', // branco, cinza, cinza escuro
    f: 'currentColor', // preenchimento do card dentro do encaixe (cor definida no CSS)
  };

  // part: 'body' desenha a bola sem o botão; 'button' só o botão (peça inteira, presa à metade de cima);
  // 'notch' só o formato do encaixe, usado pelo card para preencher o furo da metade de baixo.
  function ballPixel(x, y, part = 'body') {
    const dx = x + 0.5 - 16, dy = y + 0.5 - 16;
    const d = Math.hypot(dx, dy);
    if (part === 'notch') return dy > 0 ? (d < 5.2 ? 'f' : d < 6.2 ? 'k' : null) : null;
    if (part === 'button') {
      if (d >= 5.2) return null;
      if (d > 4.2) return 'k'; // anel fino
      if (d > 2.8) return 'w';
      return dx + dy < 0 ? 'w' : 'g';
    }
    if (d > 15.6) return null;
    // Encaixe vazado na metade de baixo: a parte de baixo do botão preenche esse buraco quando a bola fecha.
    if (dy > 0 && d < 5.2) return null;
    if (d < 6.2) return 'k'; // borda preta em volta do encaixe (e do botão, na metade de cima)
    if (d > 14.6) return 'k'; // contorno de 1px
    if (Math.abs(dy) < 1) return 'k'; // faixa de 2px (1 em cada metade)
    const shade = (dx + dy) / 14.6 * 0.7; // luz vindo de cima à esquerda
    if (dy < 0) {
      if (shade > 0.5) return 'rd';
      if (shade < -0.72) return 'rl';
      return 'r';
    }
    if (shade > 0.66) return 'gd';
    if (shade > 0.34) return 'g';
    return 'w';
  }

  // Desenha a área [x0, x1) × [y0, y1) da grade como uma imagem única, ampliada 16× (cada "pixel" vira um
  // quadrado de 16×16). Uma imagem só não abre frestas entre os pixels quando a bola gira.
  const SCALE = 16;
  function pixelImg(x0, x1, y0, y1, part, cls = '') {
    const canvas = document.createElement('canvas');
    canvas.width = (x1 - x0) * SCALE;
    canvas.height = (y1 - y0) * SCALE;
    const ctx = canvas.getContext('2d');
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const c = ballPixel(x, y, part);
        if (!c) continue;
        ctx.fillStyle = PALETTE[c];
        ctx.fillRect((x - x0) * SCALE, (y - y0) * SCALE, SCALE, SCALE);
      }
    }
    const img = new Image();
    img.src = canvas.toDataURL('image/png');
    img.alt = '';
    img.draggable = false;
    if (cls) img.className = cls;
    return img;
  }

  // Versão em SVG (usada só no encaixe do card, que precisa da cor do card via currentColor).
  function pixelSvg(x0, x1, y0, y1, part, cls = '') {
    let rects = '';
    for (let y = y0; y < y1; y++) {
      let x = x0;
      while (x < x1) {
        const c = ballPixel(x, y, part);
        let end = x + 1;
        while (end < x1 && ballPixel(end, y, part) === c) end++;
        if (c) rects += `<rect x="${x - x0}" y="${y - y0}" width="${end - x}" height="1" fill="${PALETTE[c]}"/>`;
        x = end;
      }
    }
    return `<svg class="${cls}" viewBox="0 0 ${x1 - x0} ${y1 - y0}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  }

  // Desenha assim que o script carrega, para a bola aparecer junto com a tela.
  // O botão (12×12, centrado na emenda) fica dentro da metade de cima e continua inteiro quando ela abre.
  document.querySelector('#gate .pb-top')?.append(
    pixelImg(0, 32, 0, 16, 'body'), pixelImg(10, 22, 10, 22, 'button', 'pb-btn-art'));
  document.querySelector('#gate .pb-bottom')?.append(pixelImg(0, 32, 16, 32, 'body'));
  // Parte do card que desce para dentro do encaixe (linhas 18 a 21, com contorno preto; as linhas 16 e 17
  // já ficam sob o card).
  document.querySelector('#gate .gate-card')?.insertAdjacentHTML('beforeend', pixelSvg(10, 22, 18, 22, 'notch', 'card-notch'));

  // Conteúdo atrás da tela de entrada fica inacessível até o login terminar.
  const behind = () => document.querySelectorAll('.skip-link, .scene-bar, .float-nav, #app, .sitefoot');

  function lockPage() {
    document.body.classList.add('gate-active');
    behind().forEach((el) => (el.inert = true));
  }
  function unlockPage() {
    document.body.classList.remove('gate-active');
    behind().forEach((el) => (el.inert = false));
  }

  // ---------- Giro ----------
  function currentAngle(el) {
    const t = getComputedStyle(el).transform;
    if (!t || t === 'none') return 0;
    const [a, b] = t.match(/matrix\(([^)]+)\)/)[1].split(',').map(Number);
    return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  }

  function startSpin() {
    gate.classList.add('is-spinning');
  }

  // Para de girar: segue na mesma velocidade até faltar meia volta, faz essa última meia volta
  // desacelerando até ficar em pé e espera um instante antes de abrir.
  async function stopSpin() {
    if (!gate.classList.contains('is-spinning')) return;
    const angle = currentAngle(spinner);
    gate.classList.remove('is-spinning');
    const speed = 360 / 850; // graus por ms (mesma velocidade do giro em CSS)
    let halfStart = Math.ceil(angle / 360) * 360 - 180;
    if (halfStart < angle + 20) halfStart += 360;
    const fast = (halfStart - angle) / speed;
    const slow = 950;
    await spinner.animate([
      { transform: `rotate(${angle}deg)`, easing: 'linear' },
      { transform: `rotate(${halfStart}deg)`, offset: fast / (fast + slow), easing: 'cubic-bezier(.3, .55, .35, 1)' },
      { transform: `rotate(${halfStart + 180}deg)` },
    ], { duration: fast + slow }).finished;
    await wait(320);
  }

  // "Rodadinha" depois do login: mesma rotação constante do primeiro carregamento.
  function quickSpin() {
    startSpin();
  }

  // ---------- Tamanhos ----------
  // A pokébola é sempre mais larga que o card; aberta, as metades cobrem um pouco as bordas dele
  // e o conjunto (metade + card + metade) cabe na altura da tela.
  const CARD_RATIO = 0.82; // largura do card em relação à pokébola
  const OVERLAP_RATIO = 2 / 32; // quanto cada metade cobre o card (2 "pixels" da bola)
  const BUTTON_DROP = 5 / 32; // quanto o botão desce abaixo da emenda (as abas ficam logo abaixo dele)
  const CARD_MAX = 320, BALL_MIN = 250, BALL_MAX = 420;
  const ERROR_SPACE = 20; // folga para a mensagem de erro

  const fieldMatchesMode = (el, targetMode) => String(el.dataset.modeField || '').split(/\s+/).includes(targetMode);

  function fitLayout() {
    if (!card) return;
    // Mede a altura no modo mais alto (criar conta / recuperar) para o tamanho caber na tela em qualquer etapa.
    const fields = [...card.querySelectorAll('[data-mode-field]')];
    const prev = fields.map((el) => el.hidden);

    let size = BALL_MAX;
    for (let pass = 0; pass < 2; pass++) { // a sobreposição depende do tamanho: duas passadas bastam
      const overlap = size * OVERLAP_RATIO;
      gate.style.setProperty('--overlap', `${overlap}px`);
      gate.style.setProperty('--btn-drop', `${Math.round(size * BUTTON_DROP)}px`);
      card.style.setProperty('--card-w', `${Math.round(Math.min(CARD_MAX, size * CARD_RATIO))}px`);
      let tallest = 0;
      for (const m of ['register', 'recover', 'reset']) {
        fields.forEach((el) => (el.hidden = !fieldMatchesMode(el, m)));
        tallest = Math.max(tallest, card.offsetHeight + ERROR_SPACE);
      }
      const byHeight = innerHeight - tallest + overlap * 2 - 16;
      size = Math.max(BALL_MIN, Math.min(BALL_MAX, byHeight, innerWidth - 16, CARD_MAX / CARD_RATIO));
    }
    fields.forEach((el, i) => (el.hidden = prev[i]));

    size = Math.round(size);
    gate.style.setProperty('--size', `${size}px`);
    gate.style.setProperty('--overlap', `${size * OVERLAP_RATIO}px`);
    gate.style.setProperty('--btn-drop', `${Math.round(size * BUTTON_DROP)}px`);
    card.style.setProperty('--card-w', `${Math.round(Math.min(CARD_MAX, size * CARD_RATIO))}px`);
  }

  // ---------- Abrir / fechar ----------
  function updateGap() {
    // As metades param sobre as bordas de cima e de baixo do card.
    const size = gate.querySelector('.pokeball').offsetWidth;
    // Altura de layout (sem a escala da animação de abertura), com fração de pixel.
    const cardH = parseFloat(getComputedStyle(card).height);
    const gap = cardH / 2 - size * OVERLAP_RATIO;
    gate.style.setProperty('--open-gap', `${gap}px`);
  }

  async function openCard() {
    status.textContent = '';
    updateGap();
    gate.classList.add('is-open');
    await wait(620);
    form.querySelector('[data-mode-field]:not([hidden]) input')?.focus();
  }

  async function closeCard() {
    gate.classList.remove('is-open');
    await wait(560);
  }

  // Abre como um feixe de luz branca e revela o site por trás.
  async function release(onReveal) {
    gate.classList.add('is-cracked');
    await wait(320);

    // Fresta: a luz se espalha na horizontal...
    await beam.animate(
      [{ opacity: 0, transform: 'scaleX(0) scaleY(.008)' }, { opacity: 1, transform: 'scaleX(1) scaleY(.008)' }],
      { duration: 340, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'forwards' },
    ).finished;
    // ...e invade a tela enquanto a pokébola se abre por completo.
    gate.classList.add('is-flood');
    const bg = gate.querySelector('.gate-bg');
    bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 300, easing: 'ease-in', fill: 'forwards' });
    // Pico em ~90% de opacidade: luz branca, mas sem estourar.
    await beam.animate(
      [{ opacity: 1, transform: 'scaleX(1) scaleY(.008)' }, { opacity: 0.9, transform: 'scaleX(1) scaleY(3.6)' }],
      { duration: 760, easing: 'cubic-bezier(.6, 0, .3, 1)', fill: 'forwards' },
    ).finished;

    onReveal();
    unlockPage();
    await gate.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 750, easing: 'ease-out', fill: 'forwards' }).finished;
    gate.remove();
  }

  // ---------- Formulário ----------
  const SUBMIT_LABELS = { login: 'Entrar', register: 'Cadastrar', recover: 'Continuar', reset: 'Redefinir senha' };

  function setMode(next, animate = false, { keepSuccess = false } = {}) {
    const fromH = card.offsetHeight;
    mode = next;
    if (mode === 'login' || mode === 'register') recoverTarget = null;
    form.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === mode)));
    const shown = [];
    form.querySelectorAll('[data-mode-field]').forEach((el) => {
      const visible = fieldMatchesMode(el, mode);
      if (visible && el.hidden) shown.push(el);
      el.hidden = !visible;
    });
    const pw = form.elements.password;
    pw.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    if (pwLabel) pwLabel.textContent = mode === 'reset' ? 'Nova senha' : 'Senha';
    if (mode === 'reset' && resetWhoEl && recoverTarget) {
      resetWhoEl.textContent = `Conta @${recoverTarget.username} confirmada.`;
    }
    submitBtn.textContent = SUBMIT_LABELS[mode] || 'Entrar';
    clearError();
    if (!keepSuccess && successEl) successEl.textContent = '';
    updateGap(); // altura do card mudou: as metades acompanham
    if (animate) resizeCard(fromH, shown);
  }

  // O card se estende (ou encolhe) até a nova altura, e os campos novos entram deslizando.
  function resizeCard(fromH, shown) {
    const toH = card.offsetHeight;
    if (fromH === toH) return;
    // Recorta o conteúdo durante a animação, mas deixa visível a parte do card que entra no encaixe.
    card.style.clipPath = 'inset(-12px -16px calc(var(--size) * -4 / 32 - 2px) -16px)';
    gate.classList.add('is-resizing');
    card.animate([{ height: `${fromH}px` }, { height: `${toH}px` }], {
      duration: 550, easing: 'cubic-bezier(.25, .8, .3, 1)',
    }).finished.finally(() => {
      card.style.clipPath = '';
      gate.classList.remove('is-resizing');
    });
    shown.forEach((el) => el.animate(
      [{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 320, delay: 160, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' },
    ));
  }

  // Animação de botão pressionado também em cliques rápidos e pelo teclado.
  function press(btn) {
    btn.classList.add('is-pressed');
    setTimeout(() => btn.classList.remove('is-pressed'), 130);
  }

  function clearError() {
    errorEl.textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    if (gate.classList.contains('is-open')) updateGap();
  }

  function showError(message, field) {
    errorEl.textContent = message;
    updateGap(); // o card cresceu: as metades se afastam para não encostar
    const input = field && form.elements[field];
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    }
    card.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(9px)' },
        { transform: 'translateX(-6px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }],
      { duration: 380, easing: 'ease-in-out' },
    );
  }

  function setBusy(busy) {
    submitBtn.disabled = busy;
    if (busy) submitBtn.innerHTML = '<span class="spinner spinner-sm" aria-hidden="true"></span> Verificando';
    else submitBtn.textContent = SUBMIT_LABELS[mode] || 'Entrar';
  }

  // Aquece os dados usados logo após entrar (cache em memória/localStorage).
  const warmup = () => Promise.allSettled([Api.types(), Api.sets(), Prices.rates()]);
  const capped = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

  function bindForm(onSuccess) {
    const focusFirst = () => form.querySelector('[data-mode-field]:not([hidden]) input')?.focus();
    form.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-mode]');
      const pxBtn = e.target.closest('.px-btn');
      if (pxBtn) press(pxBtn);
      if (tab && tab.dataset.mode !== mode) {
        setMode(tab.dataset.mode, true);
        focusFirst();
        return;
      }
      const act = e.target.closest('[data-action]')?.dataset.action;
      if (act === 'recover') {
        const typed = form.elements.identifier.value.trim();
        if (typed.includes('@')) {
          form.elements.recEmail.value = typed;
          form.elements.recUsername.value = '';
        } else if (typed) {
          form.elements.recUsername.value = typed;
          form.elements.recEmail.value = '';
        }
        setMode('recover', true);
        (typed && !typed.includes('@') ? form.elements.recEmail : form.elements.recUsername).focus();
        return;
      }
      if (act === 'back-login') {
        setMode('login', true);
        focusFirst();
        return;
      }
      const toggle = e.target.closest('.pw-toggle');
      if (toggle) {
        const input = toggle.closest('.pw-wrap')?.querySelector('input');
        if (!input) return;
        const show = toggle.getAttribute('aria-pressed') !== 'true';
        const isConfirm = input.name === 'passwordConfirm';
        toggle.setAttribute('aria-pressed', String(show));
        toggle.setAttribute('aria-label', isConfirm ? (show ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha') : (show ? 'Ocultar senha' : 'Mostrar senha'));
        input.type = show ? 'text' : 'password';
      }
    });
    form.addEventListener('keydown', (e) => {
      const tab = e.target.closest('[data-mode]');
      if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        const tabs = [...form.querySelectorAll('[data-mode]')];
        const idx = tabs.indexOf(tab);
        if (idx !== -1 && tabs.length) {
          e.preventDefault();
          const nextIdx = e.key === 'Home' ? 0
            : e.key === 'End' ? tabs.length - 1
            : (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          const target = tabs[nextIdx];
          if (target.dataset.mode !== mode) setMode(target.dataset.mode, true);
          target.focus();
        }
        return;
      }
      if (e.key === 'Escape' && (mode === 'recover' || mode === 'reset')) {
        e.preventDefault();
        setMode('login', true);
        focusFirst();
      }
    });
    form.addEventListener('input', (e) => {
      if (e.target.matches('[aria-invalid]')) clearError();
      if (successEl?.textContent) { successEl.textContent = ''; updateGap(); }
    });
    window.addEventListener('resize', () => {
      if (!gate.isConnected) return;
      fitLayout();
      updateGap();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitBtn.disabled) return;
      clearError();
      if (successEl) successEl.textContent = '';
      setBusy(true);
      const f = form.elements;
      try {
        if (mode === 'login') {
          await Auth.login(f.identifier.value, f.password.value);
        } else if (mode === 'register') {
          await Auth.register({ username: f.username.value, email: f.email.value, password: f.password.value });
        } else if (mode === 'recover') {
          const acc = await Auth.verifyRecovery(f.recUsername.value, f.recEmail.value);
          recoverTarget = { username: acc.username, email: acc.email };
          f.password.value = '';
          f.passwordConfirm.value = '';
          setBusy(false);
          setMode('reset', true);
          f.password.focus();
          return;
        } else if (mode === 'reset') {
          const acc = await Auth.resetPassword({
            username: recoverTarget?.username || f.recUsername.value,
            email: recoverTarget?.email || f.recEmail.value,
            password: f.password.value,
            confirm: f.passwordConfirm.value,
          });
          f.identifier.value = acc.username;
          f.password.value = '';
          f.passwordConfirm.value = '';
          setBusy(false);
          if (successEl) successEl.innerHTML = `${Icons.check}<span>Senha redefinida! Entre com a nova senha.</span>`;
          setMode('login', true, { keepSuccess: true });
          f.password.focus();
          return;
        }
      } catch (err) {
        setBusy(false);
        if (mode === 'login' && !(await Auth.hasAccounts().catch(() => true))) {
          setMode('register');
          showError('Ainda não há contas neste navegador. Crie a sua para começar.', 'username');
          return;
        }
        showError(err.message || 'Algo deu errado. Tente de novo.', err.field);
        return;
      }
      onSuccess();
    });
  }

  // ---------- Fluxo principal ----------
  // prepare (async) carrega os dados do usuário enquanto a bola ainda gira;
  // onReveal é chamado no auge da luz, para o site renderizar por trás.
  async function start(onReveal, prepare = async () => {}) {
    gate = document.getElementById('gate');
    spinner = gate.querySelector('.pb-spin');
    card = gate.querySelector('.gate-card');
    form = card;
    status = gate.querySelector('.gate-status');
    beam = gate.querySelector('.gate-beam');
    submitBtn = form.querySelector('.gate-submit');
    errorEl = form.querySelector('.gate-error');
    successEl = form.querySelector('.gate-success');
    pwLabel = form.querySelector('#gate-pw-label');
    resetWhoEl = form.querySelector('#gate-reset-who');
    form.querySelectorAll('.pw-toggle').forEach((b) => (b.innerHTML = `<span class="icon-on">${Icons.eye}</span><span class="icon-off">${Icons.eyeOff}</span>`));

    // Nunca envia o formulário do jeito padrão (recarregaria a página), nem antes de bindForm.
    form.addEventListener('submit', (e) => e.preventDefault());
    fitLayout();
    lockPage();
    startSpin();
    const minTime = wait(1500);

    // Tela de carregamento inicial (index.html): some com um fade.
    const hideBoot = () => {
      const boot = document.getElementById('boot');
      if (!boot) return;
      boot.classList.add('is-out');
      setTimeout(() => boot.remove(), 320);
    };

    let user = null;
    try {
      user = await Auth.init();
      // Já logado (ex.: atualizou a página): carrega por trás da tela de carregamento e mostra o site, sem a animação de entrada.
      if (user) {
        await prepare();
        onReveal();
        unlockPage();
        gate.remove();
        requestAnimationFrame(hideBoot);
        return;
      }
      hideBoot(); // sem conta: mostra a tela de entrada
    } catch (err) {
      hideBoot();
      await minTime;
      await stopSpin();
      status.textContent = err.message;
      status.classList.add('is-visible');
      return;
    }
    await Promise.all([minTime, capped(warmup(), 2500), document.fonts?.ready]);
    fitLayout(); // fontes carregadas: medidas finais (a bola ainda está girando)
    await stopSpin();

    setMode(mode);
    await openCard();

    await new Promise((resolve) => bindForm(resolve));

    await closeCard();
    status.textContent = `Bem-vindo, ${Auth.current().username}!`;
    await Promise.all([quickSpin(), wait(1300), capped(warmup(), 2000), prepare()]);
    await stopSpin();
    history.replaceState(null, '', '#/perfil');
    await release(onReveal);
  }

  return { start };
})();

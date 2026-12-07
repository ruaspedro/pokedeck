// Carrossel que gira sozinho (em loop), pode ser arrastado com o mouse/dedo e tem setas para paginar.
// Depois de arrastar ou paginar, fica parado 2 s onde parou e volta a girar.
// Marcação: .carousel > .car-viewport > .car-track > .car-item…  (+ botões .car-prev/.car-next criados aqui)
const Carousel = (() => {
  const SPEED = 28; // px/s
  const PAUSE = 2000;

  function mount(root) {
    if (root.dataset.mounted) return;
    root.dataset.mounted = '1';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-roledescription', 'carrossel');
    if (!root.getAttribute('aria-label') && !root.getAttribute('aria-labelledby')) {
      root.setAttribute('aria-label', 'Carrossel');
    }
    const viewport = root.querySelector('.car-viewport');
    const track = root.querySelector('.car-track');
    const originals = [...track.children];
    if (!originals.length) return;

    const prev = document.createElement('button');
    const next = document.createElement('button');
    prev.type = next.type = 'button';
    prev.className = 'car-btn car-prev'; next.className = 'car-btn car-next';
    prev.setAttribute('aria-label', 'Anterior'); next.setAttribute('aria-label', 'Próximo');
    prev.innerHTML = PixelIcons.icon('left', 'px-arrow'); next.innerHTML = PixelIcons.icon('right', 'px-arrow');

    const autoplay = root.dataset.autoplay !== '0'; // "girar sozinho" (escolhido no Editar perfil)

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'car-pause';
    pauseBtn.hidden = true;
    pauseBtn.style.cssText = 'min-width:18px;height:18px;padding:0 3px;display:none;align-items:center;justify-content:center;cursor:pointer;background:var(--accent,var(--brand));color:var(--accent-ink,var(--brand-ink));border:2px solid #0c0c12;box-shadow:0 1px 0 #0c0c12;font-size:.5rem;line-height:1;';
    root.append(prev, next);
    // Com título de seção (perfil), o botão fica ao lado do título; sem título (ex.: BBCode), no canto do carrossel.
    const sectionTitle = root.closest('.pf-section')?.querySelector('.pf-section-head > .px-title');
    if (sectionTitle) {
      pauseBtn.style.alignSelf = 'center';
      pauseBtn.style.marginBottom = getComputedStyle(sectionTitle).marginBottom; // mesma margem do título: centro alinhado ao texto
      pauseBtn.style.marginRight = 'auto'; // empurra o "Adicionar" para a direita
      sectionTitle.after(pauseBtn);
    } else {
      Object.assign(pauseBtn.style, { position: 'absolute', top: '3px', right: '3px', zIndex: '3' });
      root.append(pauseBtn);
    }

    let looping = false, setW = 0, x = 0, last = 0, pausedUntil = 0, raf = 0, anim = null;
    let userPaused = false, hoverPaused = false, focusPaused = false;
    let drag = null, moved = false, downAt = 0;
    const HOLD = 250; // segurar mais que isso não conta como clique

    function syncPauseBtn() {
      const show = autoplay && looping;
      pauseBtn.hidden = !show;
      pauseBtn.style.display = show ? 'inline-flex' : 'none';
      pauseBtn.setAttribute('aria-pressed', String(userPaused));
      pauseBtn.setAttribute('aria-label', userPaused ? 'Retomar rotação do carrossel' : 'Pausar rotação do carrossel');
      pauseBtn.title = userPaused ? 'Retomar rotação' : 'Pausar rotação';
      pauseBtn.textContent = userPaused ? '▶' : '❚❚';
    }

    function stopLoop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    function syncLoop() {
      if (!looping || !autoplay || userPaused) {
        stopLoop();
        return;
      }
      if (!raf && root.isConnected) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    }

    // Só gira (e clona os itens) quando eles não cabem na largura.
    function measure() {
      track.querySelectorAll('[data-clone]').forEach((c) => c.remove());
      track.style.transform = '';
      const fits = track.scrollWidth <= viewport.clientWidth + 2;
      looping = !fits;
      root.classList.toggle('is-static', fits);
      if (fits) {
        x = 0;
        syncPauseBtn();
        syncLoop();
        return;
      }
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      setW = track.scrollWidth + gap;
      originals.forEach((el) => {
        const c = el.cloneNode(true);
        c.dataset.clone = '1';
        c.setAttribute('aria-hidden', 'true');
        c.querySelectorAll('a, button').forEach((b) => b.setAttribute('tabindex', '-1'));
        track.append(c);
      });
      x = ((x % setW) + setW) % setW;
      apply();
      syncPauseBtn();
      syncLoop();
    }

    const wrapX = (v) => ((v % setW) + setW) % setW;
    function apply() { track.style.transform = `translate3d(${-Math.round(x)}px, 0, 0)`; }

    function loop(now) {
      if (!root.isConnected || !looping || !autoplay || userPaused) { raf = 0; return; }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!drag && !anim && !hoverPaused && !focusPaused && now >= pausedUntil) {
        x = wrapX(x + SPEED * dt);
        apply();
      }
      raf = requestAnimationFrame(loop);
    }

    function pause() { pausedUntil = performance.now() + PAUSE; }

    pauseBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      syncPauseBtn();
      syncLoop();
    });
    root.addEventListener('mouseenter', () => { hoverPaused = true; });
    root.addEventListener('mouseleave', () => { hoverPaused = false; });
    root.addEventListener('focusin', () => { focusPaused = true; });
    root.addEventListener('focusout', (e) => {
      if (!root.contains(e.relatedTarget)) focusPaused = false;
    });

    // Paginação: anda um item (carta/Pokémon) para o lado, parando alinhado no começo de um item.
    let animTo = null, animId = 0;
    function page(dir) {
      if (!looping) return;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const itemW = (originals[0].getBoundingClientRect().width || 1) + gap;
      const base = animTo ?? x; // cliques seguidos somam a partir do destino atual
      const to = (Math.round(base / itemW) + dir) * itemW;
      const from = x;
      // Caminho mais curto considerando o loop (do fim volta para o começo).
      let delta = to - from;
      if (delta > setW / 2) delta -= setW;
      if (delta < -setW / 2) delta += setW;
      animTo = to;
      anim = true;
      const my = ++animId, t0 = performance.now(), dur = 320;
      const step = (now) => {
        if (my !== animId) return; // outro clique assumiu
        const p = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        x = wrapX(from + delta * e);
        apply();
        if (p < 1) requestAnimationFrame(step);
        else { anim = null; animTo = null; pause(); }
      };
      requestAnimationFrame(step);
    }
    prev.addEventListener('click', () => page(-1));
    next.addEventListener('click', () => page(1));

    // Arrastar.
    viewport.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      downAt = performance.now();
      moved = false;
      if (looping) drag = { startX: e.clientX, startPos: x, id: e.pointerId };
    });
    // Evita seleção de imagem/texto e o foco visual ao segurar e arrastar.
    viewport.addEventListener('mousedown', (e) => e.preventDefault());
    viewport.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      if (!moved && Math.abs(dx) > 5) { moved = true; viewport.setPointerCapture(drag.id); root.classList.add('is-dragging'); }
      if (moved) { x = wrapX(drag.startPos - dx); apply(); }
    });
    const end = (cancel) => {
      if (cancel) downAt = 0;
      if (!drag) return;
      drag = null;
      root.classList.remove('is-dragging');
      if (moved) pause();
    };
    viewport.addEventListener('pointerup', () => { end(false); setTimeout(() => { downAt = 0; }, 0); });
    viewport.addEventListener('pointercancel', () => end(true));
    // Só um clique rápido (sem arrastar e sem segurar) abre a carta/Pokémon; ativação por teclado (downAt === 0) sempre funciona.
    viewport.addEventListener('click', (e) => {
      const held = downAt > 0 && performance.now() - downAt > HOLD;
      if (moved || held) { e.preventDefault(); e.stopPropagation(); }
      moved = false;
      downAt = 0;
    }, true);
    viewport.addEventListener('dragstart', (e) => e.preventDefault());

    new ResizeObserver(() => measure()).observe(viewport);
    // Imagens carregando podem mudar a largura dos itens.
    track.querySelectorAll('img').forEach((img) => { if (!img.complete) img.addEventListener('load', measure, { once: true }); });
    measure();
  }

  const mountAll = (root) => root.querySelectorAll('.carousel').forEach(mount);
  return { mount, mountAll };
})();

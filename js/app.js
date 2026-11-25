// Roteador por hash com proteção de alterações não salvas. Só começa depois da tela de entrada (Gate).
// Rotas: #/perfil[/aba], #/u/:usuario[/aba], #/collection, #/decks, #/deck/:id, #/pokedex[?n=], #/tcg[?q=], #/regras.
(() => {
  const root = document.getElementById('app');
  let current = null;
  let currentHash = location.hash || '#/';
  let ready = false;

  const routes = [
    { pattern: /^#\/deck\/([\w-]+)$/, nav: 'decks', view: (m) => EditorView(root, m[1]) },
    { pattern: /^#\/decks$/, nav: 'decks', redirect: '#/perfil/decks' },
    { pattern: /^#\/collection$/, nav: 'collection', redirect: '#/perfil/collection' },
    // Lista própria abre no mesmo editor dos decks; lista de outro treinador abre só para ver.
    { pattern: /^#\/list\/([\w-]+)$/, nav: 'profile', view: (m) => (Lists.get(m[1]) ? EditorView(root, m[1], 'list') : ListView(root, m[1])) },
    { pattern: /^#\/pokedex$/, nav: 'pokedex', view: (m, qs) => PokedexView(root, { open: qs.get('n') }) },
    { pattern: /^#\/(?:tcg|explorar)$/, nav: 'tcg', view: (m, qs) => ExploreView(root, { query: qs.get('q') || '', type: qs.get('type') || '', set: qs.get('set') || '', illustrator: qs.get('illustrator') || '', rarity: qs.get('rarity') || '', lang: qs.get('lang') || 'pt' }) },
    { pattern: /^#\/regras$/, nav: 'rules', view: () => RulesView(root) },
    // A aba Collection do perfil é a tela "My Collection" (o menu destaca a aba certa).
    { pattern: /^#\/perfil(?:\/(\w+))?$/, nav: (m) => (m[1] === 'collection' ? 'collection' : m[1] === 'decks' ? 'decks' : 'profile'), view: (m) => ProfileView(root, { tab: m[1] }) },
    { pattern: /^#\/u\/([^/?]+)(?:\/(\w+))?$/, nav: 'profile-other', view: (m) => ProfileView(root, { username: decodeURIComponent(m[1]), tab: m[2] }) },
    { pattern: /^#\/?$/, nav: 'profile', view: () => ProfileView(root) },
  ];

  // Qual perfil uma rota mostra ('me', um usuário ou null), para manter a rolagem entre abas do mesmo perfil.
  function profileKey(hash) {
    const path = (hash || '').split('?')[0];
    if (/^#\/(?:perfil(?:\/\w+)?)?$/.test(path) || path === '#/') return 'me';
    const m = /^#\/u\/([^/?]+)/.exec(path);
    return m ? decodeURIComponent(m[1]).toLowerCase() : null;
  }

  function render() {
    // Sessão encerrada: recarrega para mostrar a tela de entrada.
    if (!Auth.current()) {
      location.reload();
      return;
    }
    const hash = location.hash || '#/';
    const [path, search = ''] = hash.split('?');
    const route = routes.find((r) => r.pattern.test(path));
    if (!route) {
      location.replace('#/perfil');
      return;
    }
    if (route.redirect) {
      location.replace(route.redirect);
      return;
    }
    const prevKey = profileKey(currentHash);
    const keepScroll = !!prevKey && prevKey === profileKey(hash) && hash !== currentHash;
    const y = window.scrollY;
    if (keepScroll) root.style.minHeight = `${root.offsetHeight}px`; // não encolhe enquanto carrega
    current?.destroy?.();
    document.getElementById('modal-root').innerHTML = '';
    document.body.classList.remove('no-scroll');
    currentHash = hash;
    const match = path.match(route.pattern);
    current = route.view(match, new URLSearchParams(search));
    // Página nova entra com animação (entre abas do mesmo perfil, só o conteúdo da aba anima — ver ProfileView).
    // (uma animação só, no #app: trocar o conteúdo depois de carregar não reinicia nem pisca)
    if (!keepScroll && root.animate) {
      root.getAnimations().forEach((a) => a.cancel());
      root.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .3, 1)' });
    }
    const nav = typeof route.nav === 'function' ? route.nav(match) : route.nav;

    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (keepScroll) {
      // Mantém a rolagem travada na mesma altura enquanto a aba carrega (alguns navegadores pulam ao trocar o conteúdo);
      // quando a aba fica pronta, volta para a mesma altura (o navegador só limita se a aba for curta).
      let ready = false, raf = 0;
      const hold = () => { if (ready) return; if (window.scrollY !== y) window.scrollTo(0, y); raf = requestAnimationFrame(hold); };
      const done = () => {
        if (ready) return;
        ready = true;
        cancelAnimationFrame(raf);
        root.style.minHeight = '';
        window.scrollTo(0, y);
      };
      root.addEventListener('view-ready', done, { once: true });
      setTimeout(done, 3000);
      window.scrollTo(0, y);
      hold();
    } else {
      root.style.minHeight = '';
      window.scrollTo(0, 0);
    }
  }

  // ---------- Abas flutuantes (recolhíveis) ----------
  function initNav() {
    const nav = document.querySelector('.float-nav');
    nav.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = PixelIcons.icon(el.dataset.icon)));
    const toggle = nav.querySelector('.float-toggle');
    const apply = () => {
      const collapsed = Settings.get('navCollapsed');
      document.body.classList.toggle('nav-collapsed', collapsed);
      toggle.setAttribute('aria-expanded', String(!collapsed));
      toggle.setAttribute('aria-label', collapsed ? 'Expandir abas' : 'Recolher abas');
      toggle.querySelector('.float-ico').innerHTML = PixelIcons.icon(collapsed ? 'expand' : 'collapse');
      toggle.querySelector('.float-label').textContent = collapsed ? 'Expandir' : 'Recolher';
    };
    toggle.addEventListener('click', () => Settings.set({ navCollapsed: !Settings.get('navCollapsed') }));
    Settings.onChange(apply);
    apply();
  }

  // Pergunta antes de sair do editor com alterações pendentes.
  function askLeave() {
    return new Promise((resolve) => {
      let choice = 'stay';
      const m = UI.openModal({
        title: 'Sair sem salvar?',
        size: '',
        body: '<p>Você tem alterações neste deck que ainda não foram salvas.</p>',
        footer: `
          <button type="button" class="btn btn-ghost" data-close>Continuar editando</button>
          <button type="button" class="btn btn-ghost btn-danger-text" data-choice="discard">Descartar</button>
          <button type="button" class="btn btn-primary" data-choice="save">Salvar e sair</button>`,
        onClose: () => resolve(choice),
      });
      m.foot.addEventListener('click', (e) => {
        const b = e.target.closest('[data-choice]');
        if (!b) return;
        choice = b.dataset.choice;
        m.close();
      });
    });
  }

  // Abas do perfil: troca o endereço sem a navegação padrão do link (que em alguns navegadores rola a página).
  document.addEventListener('click', (e) => {
    const a = e.target.closest('.pf-tabs a[href^="#/"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (a.getAttribute('href') === location.hash) return;
    history.pushState(null, '', a.getAttribute('href'));
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });

  window.addEventListener('hashchange', async () => {
    if (!ready) return;
    const target = location.hash || '#/';
    if (target === currentHash) return;
    if (current?.isDirty?.()) {
      // Volta o endereço sem disparar outro hashchange e pergunta ao usuário.
      history.replaceState(null, '', currentHash);
      const choice = await askLeave();
      if (choice === 'stay') return;
      if (choice === 'save' && !(await current.save())) return;
      if (choice === 'discard') current.destroy?.(), (current = null);
      location.hash = target;
      return;
    }
    render();
  });

  // Cor de destaque derivada da cor do papel de parede: mesmo tom, com claridade ajustada para aparecer sobre o fundo.
  function accentFrom(hex) {
    const rgb = ColorPicker.hexToRgb(hex);
    if (!rgb) return '#a3160b';
    let [r, g, b] = rgb.map((v) => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, l = (max + min) / 2;
    let s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    l = Math.min(0.62, Math.max(0.42, l)); // nem escuro demais (some no fundo), nem claro demais
    s = d && s >= 0.15 ? Math.max(0.45, s) : Math.min(s, 0.2); // tons acinzentados continuam acinzentados
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
  }

  // Cor que predomina numa imagem (papel de parede): agrupa os pixels por matiz e escolhe o grupo mais
  // presente e vivo; devolve a média desse grupo. Fica guardada por endereço.
  const imageColors = new Map();
  function imageColor(url) {
    if (imageColors.has(url)) return imageColors.get(url);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const W = 48, H = 27, c = document.createElement('canvas');
          c.width = W; c.height = H;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, W, H);
          const px = ctx.getImageData(0, 0, W, H).data;
          const bins = Array.from({ length: 13 }, () => ({ w: 0, r: 0, g: 0, b: 0 })); // 12 matizes + cinzas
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
          const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
          const hex = (n) => Math.round(n / best.w).toString(16).padStart(2, '0');
          resolve(best.w ? `#${hex(best.r)}${hex(best.g)}${hex(best.b)}` : null);
        } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    imageColors.set(url, p);
    return p;
  }

  // Sincroniza a cor de destaque do perfil com o papel de parede (fica salva no perfil para visitantes também).
  async function syncAccent() {
    // Papel de parede "Cor": segue a cor/degradê escolhido. Imagem: a cor que predomina nela.
    const SCENE_COLORS = { forest: '#6b4423', field: '#7a5230', beach: '#c9a46a', custom: '#4a5068', none: '#2a2a3c' };
    const sc = Settings.get('siteColor'), sg = Settings.get('siteGradient');
    const byWallpaper = Settings.get('wallpaper') === 'color' && sc;
    const url = !byWallpaper && Settings.wallpaperUrl();
    const fromImage = url ? await imageColor(url) : null;
    const base = byWallpaper ? sc : fromImage || SCENE_COLORS[Settings.get('scene')] || SCENE_COLORS.none;
    const baseTo = byWallpaper && sg?.to ? sg.to : null;
    // Botões: a cor escolhida nas Configurações ou o degradê padrão (#38383b → #09090f).
    const bc = Settings.get('btnColor');
    const custom = bc && /^#[0-9a-f]{6}$/i.test(bc.color || '');
    const accent = custom ? bc.color : Settings.DEFAULT_SITE_COLOR;
    const accentTo = custom ? (/^#[0-9a-f]{6}$/i.test(bc.to || '') && bc.to !== bc.color ? bc.to : null) : Settings.DEFAULT_SITE_TO;
    Look.apply({ base, baseTo, accent, accentTo });
    const u = Auth.current();
    if (u && (u.accent !== accent || (u.accentTo || null) !== accentTo)) Auth.updateProfile({ accent, accentTo });
  }

  // Cor de destaque do perfil vale para os botões e destaques do site todo.
  function applyAccent(user) {
    const c = user?.accent || '#a3160b';
    const c2 = /^#[0-9a-f]{6}$/i.test(user?.accentTo || '') ? user.accentTo : null; // degradê (Cor 2)
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--brand', c);
    // Fundo dos elementos preenchidos (com a opacidade dos botões).
    const a = (col) => `color-mix(in srgb, ${col} calc(var(--btn-a, 1) * 100%), transparent)`;
    rootStyle.setProperty('--brand-bg', `linear-gradient(to bottom, ${a(c)}, ${a(c2 || c)})`);
    // Texto dos botões: escuro quando a cor (ou a média do degradê) é clara.
    rootStyle.setProperty('--brand-ink', UI.inkFor(c2 ? ColorPicker.mix(c, c2) : c));
    rootStyle.setProperty('--brand-soft', `color-mix(in srgb, ${c} 22%, #14141c)`);
  }

  // Dados do usuário (decks, coleção, listas, preferências) carregam enquanto a pokébola gira.
  async function prepare() {
    const user = Auth.current();
    await Promise.all([Store.init(user.id), Collection.init(user.id), Lists.init(user.id), Settings.load(user.id)]);
    Likes.init(user.id); // passa curtidas antigas para a lista "Curtidas" (em segundo plano)
  }

  Gate.start(() => {
    ready = true;
    applyAccent(Auth.current());
    Auth.onChange((u) => { applyAccent(u); Scene.renderUser(); });
    syncAccent();
    Settings.onChange(syncAccent);
    Scene.init();
    PxSelect.init(); // listas de opções do site no lugar dos selects nativos
    initNav();
    render();
  }, prepare);
})();

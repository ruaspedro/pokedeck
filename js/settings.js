// Preferências do usuário logado (banco local, kv "settings:<userId>").
const Settings = (() => {
  // Papéis de parede prontos. "custom" usa a imagem enviada pelo usuário.
  const WALLPAPERS = {
    field: { label: 'Campo do Pikachu', url: 'assets/login-bg.gif', tone: '#89c0f3' }, // tone: cor que predomina (sem ler a imagem, que o file:// bloqueia)
  };

  // Cenários do card do topo (vscode-pokemon + o campo da tela de login). "custom" usa a imagem enviada.
  const SCENES = {
    none: { label: 'Sem cenário' }, // card do topo no mesmo formato dos painéis do site
    forest: { label: 'Floresta' },
    beach: { label: 'Praia' },
    field: { label: 'Campo' },
  };
  const DEFAULT_SITE_COLOR = '#38383b'; // Cor 1 padrão do papel de parede "Cor"
  const DEFAULT_SITE_TO = '#09090f'; // Cor 2 padrão

  // Pokémon disponíveis para andar pelo topo (gerações 1 a 9; sprites em assets/pets/<id>/). Ver js/pets-data.js.
  const PETS = PETS_DATA;
  const PET_IDS = new Set(PETS.map((p) => p.id));

  // Aparência inicial (o botão "Padrão" das Configurações volta para estes valores).
  const LOOK_DEFAULTS = {
    wallpaper: 'color', // 'color' (degradê), 'custom' (imagem enviada) ou um papel de parede pronto
    wallpaperDim: 0, // película escura sobre o papel de parede (0 a 0.85)
    cardOpacity: 0.6, // opacidade geral dos painéis (0.2 a 1) — padrão 60% em todos os campos de opacidade
    scene: 'none',
    sceneOpacity: 0.6, // opacidade do card do topo (0.2 a 1)
    siteColor: DEFAULT_SITE_COLOR, // Cor 1 (em cima) do papel de parede "Cor"
    siteGradient: { to: DEFAULT_SITE_TO, dir: 'down' }, // Cor 2 (embaixo) ou null
    btnColor: null, // { color, to } dos botões; null = segue o fundo
    btnOpacity: 0.6,
    cardColor: null, // { color, to } dos cards; null = tom escuro do fundo
    modalColor: null, // { color, to } das janelas; null = tom escuro do fundo
    modalOpacity: 0.6,
  };
  const DEFAULTS = {
    ...LOOK_DEFAULTS,
    customWallpaper: null, // dataURL enviado pelo usuário
    customScene: null, // dataURL do cenário do topo enviado pelo usuário
    pets: [{ id: 'pikachu' }, { id: 'bulbasaur' }, { id: 'charmander' }], // { id, shiny }
    petHistory: [], // últimos Pokémon adicionados ao topo (mais recente primeiro)
    navCollapsed: false,
    colView: 'grid', // coleção: 'grid' (galeria) ou 'list' (lista)
    hideOthersLayout: false, // true: perfis dos outros aparecem com o layout padrão do site
  };

  let userId = null;
  let data = { ...DEFAULTS };
  const listeners = new Set();

  // Completa e corrige preferências salvas (de qualquer usuário: as minhas ou as de um perfil visitado).
  function normalize(saved) {
    const d = { ...DEFAULTS, ...(saved || {}) };
    // Cenário que deixou de existir (ex.: castelo) volta para a floresta.
    if (d.scene === 'color') { d.scene = 'none'; d.wallpaper = 'color'; } // "Cor" saiu dos cenários e foi para o papel de parede
    if (!SCENES[d.scene] && !(d.scene === 'custom' && d.customScene)) d.scene = 'forest';
    // Sem papel de parede (o antigo "Tema escuro") ou um que deixou de existir: vira o "Cor" padrão.
    if (!d.wallpaper || (!['custom', 'color'].includes(d.wallpaper) && !WALLPAPERS[d.wallpaper])
      || (d.wallpaper === 'custom' && !d.customWallpaper)) d.wallpaper = 'color';
    if (!/^#[0-9a-f]{6}$/i.test(d.siteColor || '')) { d.siteColor = DEFAULT_SITE_COLOR; d.siteGradient = { to: DEFAULT_SITE_TO, dir: 'down' }; }
    // Formato antigo: lista de ids (strings).
    d.pets = (d.pets || []).map((p) => (typeof p === 'string' ? { id: p } : p)).filter((p) => PET_IDS.has(p.id));
    d.petHistory = (d.petHistory || []).filter((p) => PET_IDS.has(p.id));
    if (d.siteGradient?.dir === 'up' && d.siteColor) {
      d.siteGradient = { to: d.siteColor, dir: 'down' };
      d.siteColor = saved.siteGradient.to;
    }
    return d;
  }

  async function load(uid) {
    userId = uid;
    view = null; viewUid = null; paused = false;
    data = normalize(await Db.get('kv', `settings:${uid}`));
    apply();
  }

  // ---------- Layout do perfil visitado ----------
  // O layout (cenário, papel de parede, cores, opacidades e Pokémon do topo) é de cada perfil: quem visita vê o do dono.
  // "Esconder layout dos perfis" (hideOthersLayout) mostra todos os perfis, menos o meu, com o layout padrão do site.
  const VIEW_KEYS = [...Object.keys(LOOK_DEFAULTS), 'customWallpaper', 'customScene', 'pets'];
  let view = null, viewUid = null, viewToken = 0, paused = false;
  const pickView = (d) => Object.fromEntries(VIEW_KEYS.map((k) => [k, d[k]]));
  const shown = () => (view && !paused ? { ...data, ...view } : data);
  // Avisa quem desenha o layout; devolve uma promessa (a cor de destaque é calculada de forma assíncrona).
  const notify = () => Promise.all([...listeners].map((fn) => fn(shown())));
  // Troca de layout (abrir/sair de um perfil) com o antigo se dissolvendo no novo, em vez de um corte seco.
  function swapLook(change) {
    const run = async () => {
      change();
      apply();
      await Promise.race([notify(), new Promise((r) => setTimeout(r, 700))]); // cores incluídas na transição
    };
    if (!document.startViewTransition || document.hidden) return run();
    return document.startViewTransition(run).finished.catch(() => {});
  }
  // uid de outro usuário: mostra o layout dele; null: volta para o meu.
  // plain: mostra o layout padrão do site (perfil bloqueado, de qualquer um dos lados).
  let viewPlain = false;
  async function viewProfile(uid, { plain = false } = {}) {
    const my = ++viewToken;
    viewUid = uid && uid !== userId ? uid : null;
    viewPlain = !!viewUid && plain;
    let next = null;
    if (viewUid) {
      next = data.hideOthersLayout || viewPlain
        ? pickView({ ...structuredClone(LOOK_DEFAULTS), customWallpaper: null, customScene: null, pets: DEFAULTS.pets })
        : pickView(normalize(await Db.get('kv', `settings:${viewUid}`)));
    }
    if (my !== viewToken) return;
    if (JSON.stringify(next) === JSON.stringify(view)) return;
    await swapLook(() => { view = next; });
  }
  const viewing = () => !!view && !paused;
  // Enquanto eu edito o meu layout (Configurações), o perfil visitado mostra o meu; ao fechar, volta o dele.
  function pauseView(on) {
    paused = on;
    if (!on && viewUid) { const uid = viewUid; view = null; viewProfile(uid, { plain: viewPlain }); return; }
    apply();
    notify();
  }

  const get = (key) => shown()[key];
  const own = (key) => data[key]; // sempre o meu (mesmo vendo outro perfil)

  // Rascunho (janela de Configurações aberta): as mudanças aparecem na hora, mas só vão para o banco
  // ao salvar (commit); descartar (revert) volta tudo como estava.
  let draftBase = null;
  const persist = () => Db.put('kv', data, `settings:${userId}`).catch(() => UI.toast('Não foi possível salvar as configurações.', { type: 'error' }));

  function set(patch) {
    data = { ...data, ...patch };
    if (!draftBase) persist();
    apply();
    notify();
    // "Esconder layout dos perfis" mudou enquanto vejo outro perfil: troca na hora (dele ↔ padrão).
    if ('hideOthersLayout' in patch && viewUid) viewProfile(viewUid, { plain: viewPlain });
  }

  const beginDraft = () => { draftBase = structuredClone(data); };
  const isDirty = () => !!draftBase && JSON.stringify(draftBase) !== JSON.stringify(data);
  function commit() {
    if (!draftBase) return;
    persist();
    draftBase = structuredClone(data);
  }
  function revert() {
    if (!draftBase) return;
    const base = draftBase;
    draftBase = null;
    set(base);
  }
  const endDraft = () => { draftBase = null; };

  // Volta a aparência (cenário, papel de parede, cores e opacidades) para o padrão inicial.
  const resetLook = () => set(structuredClone(LOOK_DEFAULTS));

  const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

  function wallpaperUrl() {
    const d = shown();
    if (d.wallpaper === 'custom') return d.customWallpaper;
    return WALLPAPERS[d.wallpaper]?.url || null;
  }

  // Aplica o papel de parede no <body>. Com papel de parede, os painéis ficam translúcidos (css/pixel.css).
  function apply() {
    const data = shown();
    const url = wallpaperUrl();
    const body = document.body;
    body.classList.toggle('has-wallpaper', !!url);
    // Endereço absoluto: um url() relativo dentro de variável CSS seria resolvido a partir da pasta css/.
    const abs = url ? new URL(url, document.baseURI).href : null;
    // A imagem vai direto no estilo do <body> (não numa variável de CSS): o Firefox ignora url() longas
    // (imagens enviadas, em data:) dentro de variáveis, e o papel de parede sumia.
    body.style.backgroundImage = abs ? `url("${abs.replace(/"/g, '%22')}")` : '';
    body.style.removeProperty('--wallpaper');
    body.style.setProperty('--wallpaper-color', WALLPAPERS[data.wallpaper]?.color || '#101018');
    body.style.setProperty('--wallpaper-dim', String(data.wallpaperDim));
    // Papel de parede "Cor": fundo do site na cor escolhida.
    const sc = data.wallpaper === 'color' && /^#[0-9a-f]{6}$/i.test(data.siteColor || '') ? data.siteColor : null;
    body.classList.toggle('wall-color', !!sc); // card do topo "Sem cenário" também usa a cor
    body.classList.toggle('wall-light', !!sc && UI.inkFor(sc) !== '#ffffff'); // cor clara: texto escuro no topo
    const g = sc && data.siteGradient && /^#[0-9a-f]{6}$/i.test(data.siteGradient.to || '') ? data.siteGradient : null;
    if (g) body.style.setProperty('--site-bg', `linear-gradient(to ${g.dir === 'up' ? 'top' : 'bottom'}, ${sc}, ${g.to})`);
    else body.style.removeProperty('--site-bg');
    body.classList.toggle('wall-gradient', !!g); // card do topo acompanha o degradê
    if (sc) {
      body.style.setProperty('--bg', sc);
      body.style.setProperty('--site-color', sc);
      body.style.setProperty('--site-ink', UI.inkFor(sc));
    } else {
      ['--bg', '--site-color', '--site-ink'].forEach((v) => body.style.removeProperty(v));
    }
    if (data.cardOpacity == null) body.style.removeProperty('--panel-a');
    else body.style.setProperty('--panel-a', String(data.cardOpacity));
  }

  // Opacidade efetiva dos cards (para mostrar no controle).
  const cardOpacity = () => shown().cardOpacity ?? 0.6;

  return { DEFAULT_SITE_COLOR, DEFAULT_SITE_TO, resetLook, WALLPAPERS, SCENES, PETS, PET_IDS, load, get, own, set, viewProfile, viewing, pauseView, beginDraft, isDirty, commit, revert, endDraft, onChange, wallpaperUrl, cardOpacity };
})();

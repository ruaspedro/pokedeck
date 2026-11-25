// Preferências do usuário logado (banco local, kv "settings:<userId>").
const Settings = (() => {
  // Papéis de parede prontos. "custom" usa a imagem enviada pelo usuário.
  const WALLPAPERS = {
    field: { label: 'Campo do Pikachu', url: 'assets/login-bg.gif' },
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
  };

  let userId = null;
  let data = { ...DEFAULTS };
  const listeners = new Set();

  async function load(uid) {
    userId = uid;
    const saved = await Db.get('kv', `settings:${uid}`);
    data = { ...DEFAULTS, ...(saved || {}) };
    // Cenário que deixou de existir (ex.: castelo) volta para a floresta.
    if (data.scene === 'color') { data.scene = 'none'; data.wallpaper = 'color'; } // "Cor" saiu dos cenários e foi para o papel de parede
    if (!SCENES[data.scene] && !(data.scene === 'custom' && data.customScene)) data.scene = 'forest';
    // Sem papel de parede (o antigo "Tema escuro") ou um que deixou de existir: vira o "Cor" padrão.
    if (!data.wallpaper || (!['custom', 'color'].includes(data.wallpaper) && !WALLPAPERS[data.wallpaper])
      || (data.wallpaper === 'custom' && !data.customWallpaper)) data.wallpaper = 'color';
    if (!/^#[0-9a-f]{6}$/i.test(data.siteColor || '')) { data.siteColor = DEFAULT_SITE_COLOR; data.siteGradient = { to: DEFAULT_SITE_TO, dir: 'down' }; }
    // Formato antigo: lista de ids (strings).
    data.pets = (data.pets || []).map((p) => (typeof p === 'string' ? { id: p } : p)).filter((p) => PET_IDS.has(p.id));
    data.petHistory = (data.petHistory || []).filter((p) => PET_IDS.has(p.id));
    if (data.siteGradient?.dir === 'up' && data.siteColor) {
      data.siteGradient = { to: data.siteColor, dir: 'down' };
      data.siteColor = saved.siteGradient.to;
    }
    apply();
  }

  const get = (key) => data[key];

  function set(patch) {
    data = { ...data, ...patch };
    Db.put('kv', data, `settings:${userId}`).catch(() => UI.toast('Não foi possível salvar as configurações.', { type: 'error' }));
    apply();
    listeners.forEach((fn) => fn(data));
  }

  // Volta a aparência (cenário, papel de parede, cores e opacidades) para o padrão inicial.
  const resetLook = () => set(structuredClone(LOOK_DEFAULTS));

  const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

  function wallpaperUrl() {
    if (data.wallpaper === 'custom') return data.customWallpaper;
    return WALLPAPERS[data.wallpaper]?.url || null;
  }

  // Aplica o papel de parede no <body>. Com papel de parede, os painéis ficam translúcidos (css/pixel.css).
  function apply() {
    const url = wallpaperUrl();
    const body = document.body;
    body.classList.toggle('has-wallpaper', !!url);
    // Endereço absoluto: um url() relativo dentro de variável CSS seria resolvido a partir da pasta css/.
    const abs = url ? new URL(url, document.baseURI).href : null;
    body.style.setProperty('--wallpaper', abs ? `url("${abs.replace(/"/g, '%22')}")` : 'none');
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
  const cardOpacity = () => data.cardOpacity ?? 0.6;

  return { DEFAULT_SITE_COLOR, DEFAULT_SITE_TO, resetLook, WALLPAPERS, SCENES, PETS, PET_IDS, load, get, set, onChange, wallpaperUrl, cardOpacity };
})();

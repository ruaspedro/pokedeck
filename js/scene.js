// Card do topo: cenário em pixel art com Pokémon andando pelo chão (ideia do vscode-pokemon),
// logo e busca à esquerda, configurações e suporte à direita. Os Pokémon passam POR TRÁS da busca e dos botões.
// Tamanho de cada Pokémon: proporcional à altura real (PokéAPI), medido pela parte visível do sprite.
const Scene = (() => {
  const SPEED = [26, 42]; // px/s
  const GROUND = 14; // faixa do chão (px) onde os pés podem ficar
  const FLOOR_PAD = 4; // distância do chão até a borda de baixo do card
  let bar, petsLayer, pets = [], raf = 0, last = 0, lastKey = '';

  const byId = new Map(PETS_DATA.map((p) => [p.id, p]));
  const rand = (a, b) => a + Math.random() * (b - a);

  // Altura visível na tela (px) a partir da altura real (decímetros): cresce devagar para caber no card.
  function targetHeight(h) {
    return Math.min(84, Math.max(20, 30 * Math.pow(h / 4, 0.45)));
  }

  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  // ---------- Pokémon ----------
  // Limites dos PÉS (fy) e da posição horizontal (x), para um Pokémon de largura w.
  function bounds(w) {
    const floor = bar.clientHeight - FLOOR_PAD;
    return { w: Math.max(0, bar.clientWidth - w), bottom: floor, top: floor - GROUND };
  }

  const src = (pet, kind) => `assets/pets/${pet.id}/${pet.shiny ? 'shiny_' : ''}${kind}.gif`;

  function makePet({ id, shiny }) {
    const d = byId.get(id);
    const k = targetHeight(d.h) / d.b; // px de tela por px do sprite
    const size = Math.round(d.z * k);
    const feet = (d.z - d.o) * k; // do topo do sprite até os pés
    const node = el(`<div class="pet" data-pet="${id}" style="width:${size}px;height:${size}px"><img alt="" draggable="false"></div>`);
    const pet = { id, shiny: !!(shiny && d.s), node, img: node.firstElementChild, size, feet, speed: rand(...SPEED) * Math.min(1.6, Math.max(.7, k / 2)), state: 'idle', until: 0, facing: Math.random() < 0.5 ? -1 : 1 };
    const b = bounds(size);
    pet.x = rand(0, b.w);
    pet.fy = rand(b.top, b.bottom);
    petsLayer.append(node);
    rest(pet, performance.now());
    place(pet);
    return pet;
  }

  function rest(pet, now) {
    pet.state = 'idle';
    pet.until = now + rand(1200, 4200);
    pet.img.src = src(pet, 'idle');
  }

  function walk(pet) {
    const b = bounds(pet.size);
    // Anda para os lados pelo chão (passos médios, para parecer natural), variando pouco na profundidade.
    let dx = rand(80, Math.max(120, b.w * 0.5)) * (Math.random() < 0.5 ? -1 : 1);
    if (pet.x + dx < 0 || pet.x + dx > b.w) dx = -dx;
    pet.tx = Math.min(b.w, Math.max(0, pet.x + dx));
    pet.tfy = rand(b.top, b.bottom);
    pet.state = 'walk';
    pet.facing = pet.tx >= pet.x ? 1 : -1;
    pet.img.src = src(pet, 'walk');
  }

  function place(pet) {
    // Os sprites olham para a direita: espelha quando anda para a esquerda.
    pet.node.style.transform = `translate3d(${Math.round(pet.x)}px, ${Math.round(pet.fy - pet.feet)}px, 0)`;
    pet.img.style.transform = pet.facing < 0 ? 'scaleX(-1)' : '';
    pet.node.style.zIndex = String(Math.round(pet.fy)); // quem está mais embaixo fica na frente
  }

  function tick(now) {
    if (!pets.length || document.hidden) {
      raf = 0;
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    pets.forEach((pet) => {
      if (pet.state === 'idle') {
        if (now >= pet.until) walk(pet);
        return;
      }
      const dx = pet.tx - pet.x, dy = pet.tfy - pet.fy;
      const dist = Math.hypot(dx, dy);
      const step = pet.speed * dt;
      if (dist <= step) {
        pet.x = pet.tx;
        pet.fy = pet.tfy;
        rest(pet, now);
      } else {
        pet.x += (dx / dist) * step;
        pet.fy += (dy / dist) * step;
      }
      place(pet);
    });
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function start() {
    stop();
    if (!pets.length || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function setPets(list) {
    const key = JSON.stringify(list);
    if (key === lastKey) return; // não recria quem já está andando
    lastKey = key;
    pets.forEach((p) => p.node.remove());
    pets = list.filter((p) => byId.has(p.id)).slice(0, 6).map(makePet);
    start();
  }

  // ---------- Card ----------
  // Aba do perfil no topo do menu lateral (avatar + nome).
  function renderUser() {
    const user = Auth.current();
    const tab = document.querySelector('.float-profile');
    if (!user || !tab) return;
    const name = user.displayName || user.username;
    tab.innerHTML = `<span class="float-ico">${ProfileUI.avatar(user, 'avatar-sm')}</span><span class="float-label">${UI.esc(name)}</span>`;
    tab.setAttribute('aria-label', `Meu perfil (${name})`);
  }

  function applyScene() {
    const scene = Settings.get('scene');
    const custom = Settings.get('customScene');
    bar.dataset.scene = scene;
    document.body.classList.toggle('scene-none', scene === 'none' || scene === 'color'); // card justo aos botões, sem Pokémon
    // Imagem enviada direto no estilo do fundo (o Firefox ignora url() longas dentro de variáveis de CSS).
    bar.querySelector('.scene-bg').style.backgroundImage = scene === 'custom' && custom ? `url("${custom.replace(/"/g, '%22')}")` : '';
    bar.style.setProperty('--scene-a', String(Settings.get('sceneOpacity')));
    setPets(scene === 'none' || scene === 'color' ? [] : Settings.get('pets'));
  }

  function init() {
    bar = document.querySelector('.scene-bar');
    petsLayer = bar.querySelector('.scene-pets');
    bar.querySelector('.scene-search-icon').innerHTML = PixelIcons.icon('search');
    bar.querySelector('[data-action="settings"]').insertAdjacentHTML('afterbegin', PixelIcons.icon('gear'));
    bar.querySelector('[data-action="support"]').insertAdjacentHTML('afterbegin', PixelIcons.icon('help'));

    bar.querySelector('.scene-search').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = e.target.elements.q.value.trim();
      location.hash = q ? `#/busca?q=${encodeURIComponent(q)}` : '#/busca'; // busca geral: cartas, decks, listas e usuários
    });
    // Saiu da busca (ex.: foi para o perfil): a busca do topo volta a ficar vazia.
    window.addEventListener('hashchange', () => {
      if (!/^#\/(?:busca|tcg|explorar)(?:\?|$)/.test(location.hash)) bar.querySelector('.scene-search input').value = '';
    });
    bar.querySelector('[data-action="settings"]').addEventListener('click', () => ProfileEdit.open('look')); // Layout: Editar perfil > Layout
    bar.querySelector('[data-action="support"]').addEventListener('click', () => SettingsModal.support());

    applyScene();
    renderUser();
    Settings.onChange(applyScene);

    // Mantém os Pokémon dentro do card se a janela mudar de tamanho.
    new ResizeObserver(() => {
      pets.forEach((p) => {
        const b = bounds(p.size);
        p.x = Math.min(p.x, b.w); p.fy = Math.min(Math.max(p.fy, b.top), b.bottom);
        if (p.state === 'walk') { p.tx = Math.min(p.tx, b.w); p.tfy = Math.min(Math.max(p.tfy, b.top), b.bottom); }
        place(p);
      });
    }).observe(bar);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });
    start();
  }

  return { init, renderUser };
})();

// Janelas de Configurações (cenário do topo, papel de parede, Pokémon do topo) e Suporte.
const SettingsModal = (() => {
  const { esc } = UI;
  const MAX_PETS = 6;
  const byId = new Map(Settings.PETS.map((p) => [p.id, p]));
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Busca por nome, número da Pokédex ou tipo (ex.: "fogo", "dragao").
  function searchPets(q) {
    const n = norm(q);
    return Settings.PETS.filter((p) => norm(p.name).includes(n) || String(p.dex) === n || p.t.some((t) => norm(t).startsWith(n))).slice(0, 30);
  }

  function wallpaperOptions() {
    const current = Settings.own('wallpaper');
    const custom = Settings.own('customWallpaper');
    const opt = (id, label, thumb) => `
      <button type="button" class="pick ${current === id ? 'is-on' : ''}" data-wallpaper="${id ?? ''}" aria-pressed="${current === id}">
        <span class="pick-thumb" style="${thumb ? `background-image:url('${esc(thumb)}')` : ''}">${!thumb ? '<span class="pick-none">Sem papel</span>' : ''}</span>
        <span class="pick-label">${esc(label)}</span>
      </button>`;
    return [
      `<div class="pick-color-wrap">
        <button type="button" class="pick ${current === 'color' ? 'is-on' : ''}" data-wallpaper="color" aria-pressed="${current === 'color'}">
          <span class="pick-thumb scene-thumb" data-scene="color" style="--c:${esc(Settings.own('siteColor') || Settings.DEFAULT_SITE_COLOR)};${Settings.own('siteGradient') ? `background:${ColorPicker.gradientCss(Settings.own('siteColor') || Settings.DEFAULT_SITE_COLOR, Settings.own('siteGradient').to, Settings.own('siteGradient').dir)}` : ''}"></span>
          <span class="pick-label">Cor</span>
        </button>
        <button type="button" class="pick-none pick-color-tag" data-pick-color title="Escolher outra cor" aria-label="Escolher cor do papel de parede">Escolher cor</button>
      </div>`,
      ...Object.entries(Settings.WALLPAPERS).map(([id, w]) => opt(id, w.label, w.url)),
      custom ? opt('custom', 'Minha imagem', custom) : '',
    ].join('');
  }

  function sceneOptions() {
    const current = Settings.own('scene');
    const custom = Settings.own('customScene');
    const opts = Object.entries(Settings.SCENES).map(([id, s]) => `
      <button type="button" class="pick pick-scene ${current === id ? 'is-on' : ''}" data-scene-pick="${id}" aria-pressed="${current === id}">
        <span class="pick-thumb scene-thumb" data-scene="${id}" ${id === 'color' ? `style="--c:${esc(Settings.own('siteColor') || Settings.DEFAULT_SITE_COLOR)}"` : ''}>${id === 'none' ? '<span class="pick-none">Sem cenário</span>' : id === 'color' ? '<span class="pick-none pick-color-tag">Escolher cor</span>' : ''}</span>
        <span class="pick-label">${esc(s.label)}</span>
      </button>`).join('');
    const mine = custom ? `
      <button type="button" class="pick pick-scene ${current === 'custom' ? 'is-on' : ''}" data-scene-pick="custom" aria-pressed="${current === 'custom'}">
        <span class="pick-thumb" style="background-image:url('${esc(custom)}')"></span>
        <span class="pick-label">Minha imagem</span>
      </button>` : '';
    return opts + mine;
  }

  const petSrc = (id, shiny) => `assets/pets/${id}/${shiny ? 'shiny_' : ''}idle.gif`;

  // Botão de um Pokémon (escolhidos: clique tira; histórico: clique põe).
  function petButton({ id, shiny }, action) {
    const p = byId.get(id);
    if (!p) return '';
    const label = `${action === 'remove' ? 'Remover' : 'Adicionar'} ${p.name}${shiny ? ' brilhante' : ''} ${action === 'remove' ? 'do' : 'ao'} topo`;
    return `
      <button type="button" class="pet-pick ${action === 'remove' ? 'is-on' : ''}" data-pet-${action}="${id}" data-shiny="${shiny ? 1 : ''}" title="${esc(p.name)}${shiny ? ' (brilhante)' : ''}" aria-label="${esc(label)}">
        <img src="${petSrc(id, shiny)}" alt="" loading="lazy"><span>${esc(p.name)}${shiny ? ' <span aria-hidden="true">✦</span>' : ''}</span>
      </button>`;
  }

  function petRow(p) {
    return `
      <span class="dd-name"><strong>${esc(p.name)}</strong><span class="muted small">#${p.dex} · ${esc(p.t.join(' / '))}</span></span>
      <img class="dd-sprite" src="assets/pets/${p.id}/idle.gif" alt="" loading="lazy">
      ${p.s ? '<label class="dd-shiny"><input type="checkbox" data-shiny-check> brilhante</label>' : '<span class="dd-shiny is-off">—</span>'}`;
  }

  // Linhas "Botões / Cards / Janelas": cor (degradê) e opacidade.
  const OP_KEY = { btn: 'btnOpacity', card: 'cardOpacity', modal: 'modalOpacity' };
  const COLOR_KEY = { btn: 'btnColor', card: 'cardColor', modal: 'modalColor' };
  const opOf = (k) => Settings.own(OP_KEY[k]) ?? 0.6; // sempre o MEU layout (mesmo vendo o perfil de outro)
  // Cor escolhida (ou o degradê padrão) do meu layout — não a que está aplicada na tela, que pode ser a de outro perfil.
  const myColors = (k) => { const v = Settings.own(COLOR_KEY[k]); return v && /^#[0-9a-f]{6}$/i.test(v.color || '') ? [v.color, /^#[0-9a-f]{6}$/i.test(v.to || '') ? v.to : v.color] : [Settings.DEFAULT_SITE_COLOR, Settings.DEFAULT_SITE_TO]; };
  function colorRows() {
    return [['btn', 'Botões', 'dos'], ['card', 'Painéis', 'dos'], ['modal', 'Janelas', 'das']].map(([k, label, de]) => {
      const [c1, c2] = myColors(k);
      const val = opOf(k);
      const pct = Math.round(val * 100);
      return `
        <div class="sr-row">
          <button type="button" class="sr-swatch" data-color-pick="${k}" style="background:${ColorPicker.gradientCss(c1, c2)}" title="Escolher a cor ${de} ${label.toLowerCase()}" aria-label="Escolher a cor ${de} ${label.toLowerCase()}"></button>
          <span class="sr-label">${label}${Settings.own(COLOR_KEY[k]) ? '' : ' <span class="muted small">(padrão)</span>'}</span>
          <label class="field field-inline settings-dim sr-slider"><span>Opacidade</span>
            <input type="range" min="0.2" max="1" step="0.05" value="${val}" data-op="${k}" aria-label="Opacidade ${de} ${label.toLowerCase()}" aria-valuetext="${pct}%">
            <output data-op-out="${k}">${pct}%</output>
          </label>
        </div>`;
    }).join('');
  }

  function body({ account = true } = {}) {
    const sceneOp = Settings.own('sceneOpacity');
    const scenePct = Math.round(sceneOp * 100);
    const dimVal = Settings.own('wallpaperDim');
    const dimPct = Math.round(dimVal * 100);
    return `
      <div class="settings">
        <section class="settings-privacy">
          <p class="muted small">Este é o layout do <strong>seu perfil</strong>: quem visitar o seu perfil vê o site com ele.</p>
          <label class="px-check"><input type="checkbox" data-hide-others ${Settings.own('hideOthersLayout') ? 'checked' : ''}> Esconder layout dos perfis</label>
          <p class="muted small">Mostra o perfil dos outros usuários com o layout padrão do site.</p>
        </section>
        <section>
          <h3 class="px-title">Cenário do topo</h3>
          <div class="pick-grid" data-group="scene">${sceneOptions()}</div>
          <div class="settings-row">
            <button type="button" class="btn btn-ghost btn-sm" data-upload-scene>Enviar cenário</button>
            <label class="field field-inline settings-dim"><span>Opacidade</span>
              <input type="range" min="0.2" max="1" step="0.05" value="${sceneOp}" data-scene-opacity aria-label="Opacidade do cenário do topo" aria-valuetext="${scenePct}%">
              <output data-scene-opacity-out>${scenePct}%</output>
            </label>
          </div>
          <p class="muted small">Imagem larga e baixa funciona melhor (ex.: 1500×200); GIF até 3 MB continua animado.</p>
        </section>
        <section>
          <h3 class="px-title">Papel de parede</h3>
          <div class="pick-grid" data-group="wallpaper">${wallpaperOptions()}</div>
          <div class="settings-row">
            <button type="button" class="btn btn-ghost btn-sm" data-upload>Enviar imagem</button>
            <label class="field field-inline settings-dim"><span>Escurecer</span>
              <input type="range" min="0" max="0.85" step="0.05" value="${dimVal}" data-dim aria-label="Escurecer papel de parede" aria-valuetext="${dimPct}%">
              <output data-dim-out>${dimPct}%</output>
            </label>
          </div>
        </section>
        <section>
          <h3 class="px-title">Cores e opacidade</h3>
          <div class="sr-list" data-colors>${colorRows()}</div>
        </section>
        <section>
          <h3 class="px-title">Pokémon no topo <span class="muted small" data-pet-count aria-live="polite"></span></h3>
          <input type="search" class="px-input pet-search" data-pet-q placeholder="Buscar por nome, número ou tipo (${Settings.PETS.length} disponíveis)" aria-label="Buscar Pokémon">
          <div class="pet-row" data-pets-chosen></div>
          <h4 class="pet-sub">Histórico</h4>
          <div class="pet-row pet-history" data-pet-history></div>
        </section>
        ${account ? `<section class="settings-account">
          <h3 class="px-title">Conta</h3>
          <button type="button" class="btn btn-ghost btn-danger-text" data-logout>${Icons.logout} Sair da conta</button>
        </section>` : ''}
      </div>`;
  }

  function askDiscard() {
    return new Promise((resolve) => {
      let choice = 'stay';
      const d = UI.openModal({
        title: 'Sair sem salvar?',
        size: '',
        body: '<p>Você fez alterações nas configurações que ainda não foram salvas.</p>',
        footer: `
          <button type="button" class="btn btn-ghost" data-close>Continuar editando</button>
          <button type="button" class="btn btn-danger" data-choice="discard">Descartar</button>
          <button type="button" class="btn btn-primary btn-save" data-choice="save">Salvar e sair</button>`,
        onClose: () => resolve(choice),
      });
      d.foot.addEventListener('click', (e) => {
        const b = e.target.closest('[data-choice]');
        if (!b) return;
        choice = b.dataset.choice;
        d.close();
      });
    });
  }

  function open() {
    // As mudanças aparecem na hora (prévia), mas só ficam gravadas ao clicar em Salvar.
    // Fechar com mudanças pendentes pergunta: continuar editando, descartar (volta como estava) ou salvar e sair.
    Settings.beginDraft();
    const onUnload = (e) => { if (Settings.isDirty()) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', onUnload);
    const m = UI.openModal({
      title: 'Configurações',
      size: 'lg',
      body: '<div class="st-host"></div>',
      footer: '<button type="button" class="btn btn-ghost" data-close>Fechar</button><button type="button" class="btn btn-primary btn-save" data-save>Salvar</button>',
      beforeClose: async () => {
        if (!Settings.isDirty()) return true;
        const choice = await askDiscard();
        if (choice === 'discard') { Settings.revert(); return true; }
        if (choice === 'save') { save(); return true; }
        return false;
      },
      onClose: () => {
        window.removeEventListener('beforeunload', onUnload);
        if (Settings.isDirty()) Settings.revert(); else Settings.endDraft();
      },
    });
    function save() {
      const had = Settings.isDirty();
      Settings.commit();
      UI.toast(had ? 'Configurações salvas.' : 'Nada para salvar.', { type: had ? 'success' : 'info', timeout: 1800 });
    }
    m.foot.querySelector('[data-save]').addEventListener('click', save);
    // "Padrão" no topo: volta toda a aparência ao padrão inicial.
    m.el.querySelector('.modal-head h2').insertAdjacentHTML('afterend', '<button type="button" class="btn btn-ghost btn-sm st-reset" data-look-reset title="Volta cenário, papel de parede, cores e opacidades para o padrão inicial">Padrão</button>');
    const resetBtn = m.el.querySelector('[data-look-reset]');
    mount(m.body.querySelector('.st-host'), { resetBtn, onUnload });
  }

  // Conteúdo das Configurações (layout do perfil) dentro de host: usado na janela Configurações e na aba
  // Layout do Editar perfil. As mudanças vão para o rascunho do Settings (Salvar grava; descartar volta).
  function mount(host, { resetBtn = null, onUnload = null, account = true } = {}) {
    host.innerHTML = body({ account });
    const $ = (sel) => host.querySelector(sel);
    const redrawColors = () => { UI.keepFocus($('[data-colors]'), () => { $('[data-colors]').innerHTML = colorRows(); }); };
    // As cores "do fundo" mudam junto com o papel de parede (sem refazer o controle que está sendo arrastado).
    const onLook = () => {
      if (!host.isConnected) return document.removeEventListener('look-change', onLook);
      if (!document.activeElement?.matches?.('[data-op]')) redrawColors();
    };
    document.addEventListener('look-change', onLook);
    if (resetBtn) resetBtn.onclick = async () => {
      const ok = await UI.confirm({
        title: 'Voltar ao padrão?',
        message: 'O cenário do topo, o papel de parede, as cores e as opacidades voltam para o padrão inicial. Os Pokémon do topo e as imagens enviadas continuam salvos.',
        confirmLabel: 'Voltar ao padrão',
      });
      if (!ok) return;
      Settings.resetLook();
      $('[data-group="scene"]').innerHTML = sceneOptions();
      $('[data-group="wallpaper"]').innerHTML = wallpaperOptions();
      const sceneOp = Settings.own('sceneOpacity');
      const scenePct = `${Math.round(sceneOp * 100)}%`;
      $('[data-scene-opacity]').value = sceneOp;
      $('[data-scene-opacity]').setAttribute('aria-valuetext', scenePct);
      $('[data-scene-opacity-out]').textContent = scenePct;
      const dimVal = Settings.own('wallpaperDim');
      const dimPct = `${Math.round(dimVal * 100)}%`;
      $('[data-dim]').value = dimVal;
      $('[data-dim]').setAttribute('aria-valuetext', dimPct);
      $('[data-dim-out]').textContent = dimPct;
      redrawColors();
      UI.toast('Aparência de volta ao padrão. Clique em Salvar para manter.', { type: 'success', timeout: 2500 });
    };
    host.addEventListener('change', (e) => {
      if (e.target.matches('[data-hide-others]')) Settings.set({ hideOthersLayout: e.target.checked });
    });
    const drawPets = () => {
      const chosen = Settings.own('pets');
      const hist = Settings.own('petHistory');
      const sig = UI.captureFocus(host);
      $('[data-pet-count]').textContent = `(${chosen.length}/${MAX_PETS})`;
      $('[data-pets-chosen]').innerHTML = chosen.length ? chosen.map((p) => petButton(p, 'remove')).join('') : '<p class="muted small">Nenhum escolhido.</p>';
      $('[data-pet-history]').innerHTML = hist.length ? hist.map((p) => petButton(p, 'add')).join('') : '<p class="muted small">Os Pokémon que você puser no topo aparecem aqui.</p>';
      if (sig && !UI.restoreFocus(host, sig)) $('[data-pet-q]')?.focus({ preventScroll: true });
    };
    drawPets();

    function addPet(id, shiny) {
      const list = Settings.own('pets');
      if (list.length >= MAX_PETS) return UI.toast(`Máximo de ${MAX_PETS} Pokémon no topo. Tire um primeiro.`, { type: 'warn' });
      const entry = shiny ? { id, shiny: true } : { id };
      const hist = [entry, ...Settings.own('petHistory').filter((h) => !(h.id === id && !!h.shiny === !!shiny))].slice(0, 30);
      Settings.set({ pets: [...list, entry], petHistory: hist });
      drawPets();
      UI.toast(`${byId.get(id)?.name || id}${shiny ? ' brilhante' : ''} adicionado ao topo.`, { type: 'success' });
    }

    createSearchDropdown($('[data-pet-q]'), {
      search: searchPets,
      render: petRow,
      empty: 'Nenhum Pokémon encontrado.',
      delay: 80,
      onPick: (p, row) => addPet(p.id, !!row.querySelector('[data-shiny-check]')?.checked),
    });
    // Marcar "shiny" troca o sprite da linha para a versão shiny.
    host.addEventListener('change', (e) => {
      if (!e.target.matches('[data-shiny-check]')) return;
      const row = e.target.closest('.dd-row');
      const id = byId.get(row.querySelector('.dd-sprite').src.match(/pets\/([^/]+)\//)[1])?.id;
      if (id) row.querySelector('.dd-sprite').src = petSrc(id, e.target.checked);
    });

    host.addEventListener('click', async (e) => {
      const pickColor = e.target.closest('[data-pick-color]');
      if (pickColor) {
        // Botão "Escolher cor": abre o seletor de cor do site.
        const res = await ColorPicker.open(Settings.own('siteColor') || Settings.DEFAULT_SITE_COLOR, {
          extra: [Settings.DEFAULT_SITE_COLOR, Settings.DEFAULT_SITE_TO], gradient: Settings.own('siteGradient'), canReset: true,
        });
        if (!res) return;
        if (res.reset) Settings.set({ wallpaper: 'color', siteColor: Settings.DEFAULT_SITE_COLOR, siteGradient: { to: Settings.DEFAULT_SITE_TO, dir: 'down' } });
        else Settings.set({ wallpaper: 'color', siteColor: res.color, siteGradient: res.gradient });
        $('[data-group="wallpaper"]').innerHTML = wallpaperOptions();
        $('[data-pick-color]')?.focus();
        return;
      }
      const wp = e.target.closest('[data-wallpaper]');
      if (wp) {
        if (wp.dataset.wallpaper === 'color') {
          // Clique na área pintada: usa a cor (ou degradê) já escolhida, sem abrir o seletor.
          Settings.set({ wallpaper: 'color' });
        } else {
          Settings.set({ wallpaper: wp.dataset.wallpaper || null });
        }
        UI.keepFocus($('[data-group="wallpaper"]'), () => { $('[data-group="wallpaper"]').innerHTML = wallpaperOptions(); });
      }
      const cp = e.target.closest('[data-color-pick]');
      if (cp) {
        const k = cp.dataset.colorPick;
        const [c1, c2] = myColors(k);
        const res = await ColorPicker.open(c1, { extra: [Settings.DEFAULT_SITE_COLOR, Settings.DEFAULT_SITE_TO], gradient: c2 !== c1 ? { to: c2 } : null, canReset: true });
        if (!res) return;
        Settings.set({ [COLOR_KEY[k]]: res.reset ? null : { color: res.color, to: res.gradient?.to || res.color } });
        redrawColors();
      }
      const sc = e.target.closest('[data-scene-pick]');
      if (sc) {
        // "Cor": abre o seletor de cor do site; a cor vale para o card do topo e para o fundo.
        if (sc.dataset.scenePick === 'color') {
          const res = await ColorPicker.open(Settings.own('siteColor') || Settings.DEFAULT_SITE_COLOR, { extra: [Settings.DEFAULT_SITE_COLOR], canReset: true });
          if (!res) return;
          const hex = res.reset ? null : (res.color?.toLowerCase() === Settings.DEFAULT_SITE_COLOR ? null : res.color);
          Settings.set({ scene: 'color', siteColor: hex });
        } else {
          Settings.set({ scene: sc.dataset.scenePick });
        }
        UI.keepFocus($('[data-group="scene"]'), () => { $('[data-group="scene"]').innerHTML = sceneOptions(); });
      }
      const rem = e.target.closest('[data-pet-remove]');
      if (rem) {
        const i = [...$('[data-pets-chosen]').children].indexOf(rem);
        const removed = Settings.own('pets')[i];
        const list = Settings.own('pets').filter((_, j) => j !== i);
        // Quem sai do topo vai para o começo do histórico (para pôr de volta com um clique).
        const hist = removed ? [removed, ...Settings.own('petHistory').filter((h) => !(h.id === removed.id && !!h.shiny === !!removed.shiny))].slice(0, 30) : Settings.own('petHistory');
        Settings.set({ pets: list, petHistory: hist });
        drawPets();
        if (removed) UI.toast(`${byId.get(removed.id)?.name || removed.id} saiu do topo.`, { type: 'info' });
      }
      const add = e.target.closest('[data-pet-add]');
      if (add) addPet(add.dataset.petAdd, !!add.dataset.shiny);
      if (e.target.closest('[data-upload-scene]')) {
        try {
          const url = await Images.pick({ w: 1600, h: 400, fit: 'contain' });
          if (!url) return;
          Settings.set({ customScene: url, scene: 'custom' });
          $('[data-group="scene"]').innerHTML = sceneOptions();
        } catch (err) {
          UI.toast(err.message, { type: 'error' });
        }
      }
      if (e.target.closest('[data-upload]')) {
        try {
          const url = await Images.pick({ w: 1920, h: 1080, fit: 'contain' });
          if (!url) return;
          Settings.set({ customWallpaper: url, wallpaper: 'custom' });
          $('[data-group="wallpaper"]').innerHTML = wallpaperOptions();
        } catch (err) {
          UI.toast(err.message, { type: 'error' });
        }
      }
      if (e.target.closest('[data-logout]')) {
        if (onUnload) window.removeEventListener('beforeunload', onUnload); // sair da conta descarta o que não foi salvo, sem o aviso do navegador
        Settings.endDraft();
        await Auth.logout();
        history.replaceState(null, '', '#/');
        location.reload();
      }
    });
    host.addEventListener('input', (e) => {
      if (e.target.matches('[data-dim]')) {
        Settings.set({ wallpaperDim: +e.target.value });
        const pct = `${Math.round(+e.target.value * 100)}%`;
        e.target.setAttribute('aria-valuetext', pct);
        $('[data-dim-out]').textContent = pct;
      }
      if (e.target.matches('[data-scene-opacity]')) {
        Settings.set({ sceneOpacity: +e.target.value });
        const pct = `${Math.round(+e.target.value * 100)}%`;
        e.target.setAttribute('aria-valuetext', pct);
        $('[data-scene-opacity-out]').textContent = pct;
      }
      if (e.target.matches('[data-op]')) {
        const k = e.target.dataset.op;
        Settings.set({ [OP_KEY[k]]: +e.target.value });
        const pct = `${Math.round(+e.target.value * 100)}%`;
        e.target.setAttribute('aria-valuetext', pct);
        $(`[data-op-out="${k}"]`).textContent = pct;
      }
    });
  }

  function support() {
    UI.openModal({
      title: 'Suporte',
      body: `
        <div class="support">
          <a class="support-item" href="#/regras" data-close>${PixelIcons.icon('rules')}<span><strong>Regras e ajuda</strong><br><span class="muted small">Como montar decks e usar o site.</span></span></a>
          <a class="support-item" href="#/contato" data-close>${PixelIcons.icon('mail')}<span><strong>Fale conosco</strong><br><span class="muted small">Envie uma dúvida, problema ou sugestão para contato@pokedeck.</span></span></a>
          <div class="support-item">${PixelIcons.icon('tcg')}<span><strong>Dados das cartas</strong><br><span class="muted small">Cartas, imagens e preços vêm da <a href="https://tcgdex.dev/" target="_blank" rel="noopener">TCGdex</a>; a Pokédex usa a <a href="https://pokeapi.co/" target="_blank" rel="noopener">PokéAPI</a>.</span></span></div>
          <div class="support-item">${PixelIcons.icon('help')}<span><strong>Seus dados</strong><br><span class="muted small">Conta, perfil, decks, listas e coleção ficam no banco local deste navegador. Limpar os dados do site apaga tudo.</span></span></div>
        </div>`,
    });
  }

  return { open, support, mount };
})();

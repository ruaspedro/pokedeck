// Edição do perfil: informações, imagens (avatar e capa, com histórico), layout (cor, ordem e blocos visíveis),
// "Sobre mim" em BBCode e destaques (cartas em destaque e Pokémon favoritos, com busca e reordenação).
const ProfileEdit = (() => {
  const { esc } = UI;
  // Blocos junta a disposição dos blocos (em cima) e o "Sobre mim" (embaixo).
  // Layout: cenário, papel de parede, cores e Pokémon do topo (o mesmo das Configurações), visto por quem visita o perfil.
  const TABS = [['info', 'Informações'], ['images', 'Imagens'], ['look', 'Layout'], ['highlights', 'Destaques'], ['layout', 'Blocos']];
  const MAX_SHOWCASE = 8, MAX_FAV = 10, MAX_HISTORY = 6;
  const PRONOUNS = ['ele/dele', 'ela/dela', 'elu/delu', 'ele/ela', 'he/him', 'she/her', 'they/them'];
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const typesByDex = new Map(PETS_DATA.map((p) => [p.dex, p.t]));
  const DEFAULT_ABOUT_BG = '#161620'; // cor padrão dos painéis

  const arrow = (dir) => PixelIcons.icon(dir, 'px-arrow');

  // Anima a mudança de altura da janela (fromH → altura atual). Mede a janela inteira, e não o conteúdo:
  // assim abas mais altas que a tela crescem só até o limite visível, sem "pulo".
  function animateHeight(el, fromH) {
    const toH = el.offsetHeight;
    if (Math.abs(toH - fromH) < 2) return;
    el.getAnimations().forEach((a) => a.cancel());
    el.style.overflow = 'hidden';
    el.animate([{ height: `${fromH}px` }, { height: `${toH}px` }], { duration: 320, easing: 'cubic-bezier(.2, .8, .25, 1)' })
      .finished.catch(() => {}).finally(() => { el.style.overflow = ''; });
  }
  // Conteúdo novo entra com um leve deslize e esmaecer (troca de aba sem corte seco).
  const fadeIn = (el) => el?.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2, .8, .25, 1)' });

  function open(startTab = 'info') {
    const u = Auth.current();
    // Rascunho: só vai para o banco ao clicar em "Salvar".
    const draft = {
      displayName: u.displayName || '', pronouns: u.pronouns || '', location: u.location || '', website: u.website || '',
      birthday: u.birthday || '', avatar: u.avatar || null, banner: u.banner || null, accent: u.accent || '#a3160b',
      accentTo: u.accentTo || null, // Cor 2 do degradê da cor de destaque (null = cor sólida)
      about: u.about || '', aboutTitle: u.aboutTitle || '', aboutHideTitle: !!u.aboutHideTitle, aboutBg: u.aboutBg || null, aboutBgTo: u.aboutBgTo || null, aboutOpacity: Number.isFinite(u.aboutOpacity) ? u.aboutOpacity : 60,
      sections: ProfileUI.sections(u).map((s) => ({ ...s })),
      showcase: [...(u.showcase || [])], favPokemon: (u.favPokemon || []).slice(0, MAX_FAV), // máximo de 10
      avatarHistory: [...(u.avatarHistory || [])], bannerHistory: [...(u.bannerHistory || [])],
      bannerFit: u.bannerFit || null, avatarFit: u.avatarFit || null,
      showcaseSpin: u.showcaseSpin !== false, favoritesSpin: u.favoritesSpin !== false, aboutSpin: u.aboutSpin !== false,
    };
    const hlOpen = { showcase: true, favorites: true }; // seções recolhíveis da aba Destaques
    let tab = startTab === 'about' ? 'layout' : startTab;
    let tagsOpen = false;
    let aboutPreview = false; // aba Sobre mim: mostrando a prévia no lugar do editor
    let dexList = null; // lista da Pokédex (carregada sob demanda)

    let initial = JSON.stringify(draft); // o que está salvo (muda a cada "Salvar")
    // Aba Layout: as mudanças vão para o rascunho do Settings (prévia na hora; grava junto com o perfil no Salvar).
    Settings.beginDraft();
    const dirty = () => JSON.stringify(draft) !== initial || Settings.isDirty();
    let saveRef = null; // função de salvar (definida abaixo)

    // Caixa do site perguntando o que fazer com alterações não salvas.
    function askDiscard() {
      return new Promise((resolve) => {
        let choice = 'stay';
        const d = UI.openModal({
          title: 'Sair sem salvar?',
          size: '',
          body: '<p>Você fez alterações no seu perfil que ainda não foram salvas.</p>',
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

    const m = UI.openModal({
      title: 'Editar perfil',
      size: 'lg',
      beforeClose: async () => {
        if (!dirty()) return true;
        const choice = await askDiscard();
        if (choice === 'discard') { Settings.revert(); return true; }
        if (choice === 'save') return saveRef(); // "Salvar e sair": fecha só se salvou
        return false;
      },
      onClose: () => {
        if (Settings.isDirty()) Settings.revert(); else Settings.endDraft();
      },
      body: '<div class="pe"></div>',
      footer: `<button type="button" class="btn btn-ghost" data-close>Fechar</button><button type="button" class="btn btn-primary btn-save" data-save>Salvar</button>`,
    });
    const root = m.body.querySelector('.pe');
    // "Padrão" ao lado do título (como era nas Configurações): volta o layout ao padrão inicial.
    m.el.querySelector('.modal-head h2').insertAdjacentHTML('afterend', '<button type="button" class="btn btn-ghost btn-sm st-reset" data-look-reset hidden title="Volta cenário, papel de parede, cores e opacidades para o padrão inicial">Padrão</button>');
    const resetBtn = m.el.querySelector('[data-look-reset]');

    const field = (key, label, attrs = '') => `
      <label class="field field-block"><span>${label}</span><input name="${key}" value="${esc(draft[key])}" ${attrs}></label>`;

    function tabInfo() {
      return `
        <div class="pe-2col">
          ${field('displayName', 'Nome de exibição', `maxlength="30" placeholder="${esc(u.username)}"`)}
          ${field('pronouns', 'Pronomes', 'maxlength="20" list="pe-pronouns" placeholder="ex.: ele/dele"')}
        </div>
        <datalist id="pe-pronouns">${PRONOUNS.map((p) => `<option value="${p}">`).join('')}</datalist>
        ${field('location', 'Localização', 'maxlength="40" placeholder="Cidade, estado"')}
        ${field('website', 'Site', 'type="url" maxlength="120" placeholder="https://" aria-describedby="pe-website-err"')}
        <span id="pe-website-err" class="field-error" aria-live="polite"></span>`;
    }

    // ---------- Imagens ----------
    const history = (kind) => draft[`${kind}History`];
    // Primeiro a imagem padrão (capa xadrez / letra na cor de destaque), depois as enviadas.
    function thumbs(kind) {
      const def = kind === 'banner'
        ? `<button type="button" class="pe-hist pe-hist-banner pf-banner-default ${draft.banner == null ? 'is-on' : ''}" data-hist="banner:default" title="Capa padrão" aria-label="Usar a capa padrão" aria-pressed="${draft.banner == null}" style="--accent:${esc(draft.accent)}"></button>`
        : `<button type="button" class="pe-hist pe-hist-avatar pe-hist-def ${draft.avatar == null ? 'is-on' : ''}" data-hist="avatar:default" title="Foto padrão" aria-label="Usar a foto padrão" aria-pressed="${draft.avatar == null}">${ProfileUI.avatar({ ...u, ...draft, avatar: null }, 'avatar-hist')}</button>`;
      return def + history(kind).map((url, i) => `
        <button type="button" class="pe-hist pe-hist-${kind} ${draft[kind] === url ? 'is-on' : ''}" data-hist="${kind}:${i}" title="Usar esta imagem" aria-label="Usar ${kind === 'banner' ? 'a capa enviada' : 'a foto enviada'} ${i + 1} de ${history(kind).length}" aria-pressed="${draft[kind] === url}" style="background-image:url('${esc(url)}')"></button>`).join('');
    }

    function tabImages() {
      const hasBanner = draft.banner && draft.banner !== 'none';
      const bannerCls = draft.banner === 'none' ? 'pf-banner-empty' : hasBanner ? 'pf-banner-img' : 'pf-banner-default';
      const hasAvatar = draft.avatar && draft.avatar !== 'none';
      return `
        <div class="pe-images">
          <h3 class="px-title">Capa</h3>
          <div class="pe-img-row">
            <div class="pe-banner-prev ${bannerCls}" style="--accent:${esc(draft.accent)}">${hasBanner ? `<img src="${esc(draft.banner)}" alt="" style="${ImageFit.style(draft.bannerFit)}">` : ''}</div>
            <div class="pe-hist-col">${thumbs('banner')}</div>
          </div>
          <div class="pe-row">
            <button type="button" class="btn btn-ghost btn-sm" data-img="banner">Enviar capa</button>
            ${hasBanner ? '<button type="button" class="btn btn-ghost btn-sm" data-img-fit="banner">Ajustar</button>' : ''}
            ${draft.banner !== 'none' ? '<button type="button" class="btn btn-ghost btn-sm btn-danger-text" data-img-clear="banner">Remover capa</button>' : ''}
            <span class="muted small">Imagem larga funciona melhor. GIF até 3 MB continua animado.</span>
          </div>
          <h3 class="px-title">Foto</h3>
          <div class="pe-img-row">
            ${ProfileUI.avatar({ ...u, ...draft }, 'avatar-xl')}
            <div class="pe-av-side">
              <div class="pe-row">
                <button type="button" class="btn btn-ghost btn-sm" data-img="avatar">Enviar foto</button>
                ${hasAvatar ? '<button type="button" class="btn btn-ghost btn-sm" data-img-fit="avatar">Ajustar</button>' : ''}
                ${draft.avatar !== 'none' ? '<button type="button" class="btn btn-ghost btn-sm btn-danger-text" data-img-clear="avatar">Remover foto</button>' : ''}
              </div>
              <div class="pe-hist-row">${thumbs('avatar')}</div>
            </div>
          </div>
        </div>`;
    }

    // ---------- Layout ----------
    // Miniatura de como os blocos ficam na aba Profile (mesma regra de profile.js).
    function layoutPreview() {
      const secs = draft.sections.filter((s) => s.visible);
      const about = secs.find((s) => s.id === 'about');
      const others = secs.filter((s) => s.id !== 'about');
      const box = (s) => `<span class="lp-box lp-${s.id}">${esc(ProfileUI.SECTIONS[s.id])}</span>`;
      if (!secs.length) return '<div class="lp"><span class="muted small">Nenhum bloco visível.</span></div>';
      if (about && others.length) {
        const stack = `<span class="lp-col">${others.map(box).join('')}</span>`;
        return `<div class="lp lp-split">${secs.indexOf(about) === 0 ? box(about) + stack : stack + box(about)}</div>`;
      }
      return `<div class="lp"><span class="lp-col">${secs.map(box).join('')}</span></div>`;
    }

    // Blocos empilhados sobem/descem entre si (setas ↑↓); o "Sobre mim" fica sempre por último na lista e troca de lado (setas ←→).
    const stacked = () => draft.sections.filter((s) => s.id !== 'about');
    const aboutLeft = () => draft.sections[0]?.id === 'about';

    function sectionRows() {
      const others = stacked();
      const about = draft.sections.find((s) => s.id === 'about');
      const check = (s) => `<label><input type="checkbox" data-sec-visible="${s.id}" ${s.visible ? 'checked' : ''}> ${esc(ProfileUI.SECTIONS[s.id])}</label>`;
      return others.map((s, j) => {
        const name = ProfileUI.SECTIONS[s.id];
        return `<li>${check(s)}<span>
          <button type="button" class="icon-btn" data-sec-move="${j}:-1" aria-label="Subir ${esc(name)}" ${j === 0 ? 'disabled' : ''}>${arrow('up')}</button>
          <button type="button" class="icon-btn" data-sec-move="${j}:1" aria-label="Descer ${esc(name)}" ${j === others.length - 1 ? 'disabled' : ''}>${arrow('down')}</button>
        </span></li>`;
      }).join('') + `<li class="pe-sec-about">${check(about)}<span>
          <button type="button" class="icon-btn" data-about-side="left" aria-label="Sobre mim à esquerda" ${aboutLeft() ? 'disabled' : ''}>${arrow('left')}</button>
          <button type="button" class="icon-btn" data-about-side="right" aria-label="Sobre mim à direita" ${aboutLeft() ? '' : 'disabled'}>${arrow('right')}</button>
        </span></li>`;
    }

    function rebuild(others, left) {
      const about = draft.sections.find((s) => s.id === 'about');
      draft.sections = left ? [about, ...others] : [...others, about];
    }

    function tabLayout() {
      return `
        <h3 class="px-title">Blocos da aba Profile</h3>
        <div class="pe-layout">
          <ol class="pe-sections">${sectionRows()}</ol>
          ${layoutPreview()}
        </div>
        <div class="pe-layout-about">${tabAbout()}</div>`;
    }

    // ---------- Sobre mim ----------
    // [showcase] e [favorites]: tamanho de cada item (opção size= da tag), ajustado pelos controles abaixo do texto.
    const SIZE_KINDS = [['showcase', 'Tamanho das cartas', 80, 400, 170], ['favorites', 'Tamanho dos Pokémon', 40, 300, 100]];
    const tagRe = (kind) => new RegExp(`\\[${kind}((?:\\s+\\w+=[^\\s\\]]+)*)\\]`, 'gi');
    const hasTag = (kind) => tagRe(kind).test(draft.about);
    function tagSize(kind) {
      const [, , min, max, def] = SIZE_KINDS.find((k) => k[0] === kind);
      const m = tagRe(kind).exec(draft.about);
      const v = +(/\bsize=(\d+)/i.exec(m?.[1] || '')?.[1] || def);
      return Math.min(max, Math.max(min, v));
    }
    function setTagSize(kind, px) {
      draft.about = draft.about.replace(tagRe(kind), (_, attrs) => {
        const rest = (attrs || '').trim().split(/\s+/).filter((a) => a && !/^(size|per)=/i.test(a)); // per= mandaria no tamanho
        return `[${kind} ${[...rest, `size=${px}`].join(' ')}]`;
      });
      const ta = root.querySelector('[name="about"]');
      if (ta) { const { scrollTop } = ta; ta.value = draft.about; ta.scrollTop = scrollTop; }
    }
    function syncSizes() {
      SIZE_KINDS.forEach(([kind]) => {
        const row = root.querySelector(`[data-size-row="${kind}"]`);
        if (!row) return;
        row.hidden = !hasTag(kind);
        if (row.hidden || row.querySelector('input') === document.activeElement) return;
        const val = tagSize(kind);
        const input = row.querySelector('input');
        input.value = val;
        input.setAttribute('aria-valuetext', `${val}px`);
        row.querySelector('output').textContent = `${val}px`;
      });
    }

    function tabAbout() {
      return `
        <div class="pe-about-head">
          <div class="pe-title-edit">
            <input name="aboutTitle" class="pe-about-title" maxlength="40" value="${esc(draft.aboutHideTitle ? '' : draft.aboutTitle || 'Sobre mim')}" placeholder="Sem título" title="Clique para mudar o título; apague tudo para não mostrar título" aria-label="Título do bloco Sobre mim (vazio = sem título)">
          </div>
          <label class="field field-inline pe-opacity"><span>Opacidade</span>
            <input type="range" name="aboutOpacity" min="0" max="100" step="5" value="${draft.aboutOpacity}" aria-label="Opacidade do fundo do Sobre mim" aria-valuetext="${draft.aboutOpacity}%">
            <output data-opacity-out>${draft.aboutOpacity}%</output>
          </label>
          <button type="button" class="pe-bg-btn" data-about-bg title="Cor do fundo" aria-label="Cor do fundo do Sobre mim" style="--c:${esc(draft.aboutBg || DEFAULT_ABOUT_BG)};--c2:${esc(draft.aboutBgTo || draft.aboutBg || DEFAULT_ABOUT_BG)}"></button>
          <button type="button" class="btn btn-ghost btn-sm pe-prev-btn ${aboutPreview ? 'is-on' : ''}" data-about-preview aria-pressed="${aboutPreview}">${aboutPreview ? 'Editar' : 'Prévia'}</button>
        </div>
        <div class="pe-about-area">
          <textarea name="about" class="pe-about-text" maxlength="20000" spellcheck="false" aria-label="Sobre mim (BBCode)" placeholder="[center][size=150][b]Bem-vindo ao meu perfil![/b][/size][/center]" ${aboutPreview ? 'hidden' : ''}>${esc(draft.about)}</textarea>
          <div class="pe-preview-wrap" ${aboutPreview ? '' : 'hidden'}><div class="bb pe-preview has-alpha" style="--accent:${esc(draft.accent)};--about-a:${draft.aboutOpacity / 100};--about-bg:${esc(draft.aboutBg || DEFAULT_ABOUT_BG)};--about-bg2:${esc(draft.aboutBgTo || draft.aboutBg || DEFAULT_ABOUT_BG)}"></div></div>
        </div>
        <div class="pe-sizes">${SIZE_KINDS.map(([kind, label, min, max]) => `
          <label class="field field-inline settings-dim pe-size" data-size-row="${kind}" ${hasTag(kind) ? '' : 'hidden'}><span>${label}</span>
            <input type="range" min="${min}" max="${max}" step="5" value="${tagSize(kind)}" data-size-for="${kind}" aria-label="${label}" aria-valuetext="${tagSize(kind)}px">
            <output data-size-out="${kind}">${tagSize(kind)}px</output>
          </label>`).join('')}</div>
        <p class="muted small pe-about-tip">Usa BBCode. Dica: <code>[showcase]</code> e <code>[favorites]</code> colocam suas cartas em destaque e seus Pokémon favoritos dentro do texto.</p>
        <label class="px-check pe-spin"><input type="checkbox" data-spin="about" ${draft.aboutSpin ? 'checked' : ''}> Carrosséis do Sobre mim girando sozinhos</label>
        <button type="button" class="pe-tags-toggle" data-tags-toggle aria-expanded="${tagsOpen}">${arrow(tagsOpen ? 'down' : 'right')} Tags disponíveis</button>
        <div class="pe-tags" ${tagsOpen ? '' : 'hidden'}>
          <table class="px-table"><thead><tr><th scope="col">Tag</th><th scope="col">Descrição</th></tr></thead><tbody>${BBCode.TAGS_HELP.map(([code, desc]) => `<tr><td><code>${esc(code)}</code></td><td>${esc(desc)}</td></tr>`).join('')}</tbody></table>
        </div>`;
    }

    // ---------- Destaques ----------
    function chips(kind) {
      const list = kind === 'showcase' ? draft.showcase : draft.favPokemon;
      if (!list.length) return `<p class="muted small">${kind === 'showcase' ? 'Nenhuma carta. Busque acima para adicionar.' : 'Nenhum Pokémon. Busque acima para adicionar.'}</p>`;
      return list.map((it, i) => `
        <div class="pe-chip pe-chip-${kind}" draggable="true" data-chip="${kind}:${i}" title="Arraste para reordenar">
          <span class="pe-grip" aria-hidden="true"></span>
          <span class="pe-chip-pos">${i + 1}</span>
          ${kind === 'showcase'
            ? `<img src="${esc(Api.image(it.image))}" alt="" loading="lazy" draggable="false"><span>${esc(it.name)} <span class="lang-chip">${esc(it.lang || 'pt')}</span></span>`
            : `<img class="pe-chip-mon" src="${ProfileUI.sprite(it.id, it.shiny)}" alt="" loading="lazy" draggable="false"><span>${esc(it.name)}</span>
               <button type="button" class="pe-shiny ${it.shiny ? 'is-on' : ''}" data-chip-shiny="${i}" aria-pressed="${!!it.shiny}" aria-label="Versão brilhante de ${esc(it.name)}" title="Versão brilhante"><span aria-hidden="true">✦</span> brilhante</button>`}
          <span class="pe-chip-tools">
            <button type="button" class="icon-btn" data-chip-move="${kind}:${i}:-1" aria-label="Mover ${esc(it.name)} para trás" ${i === 0 ? 'disabled' : ''}>${arrow('left')}</button>
            <button type="button" class="icon-btn" data-chip-move="${kind}:${i}:1" aria-label="Mover ${esc(it.name)} para frente" ${i === list.length - 1 ? 'disabled' : ''}>${arrow('right')}</button>
            <button type="button" class="icon-btn pe-chip-x" data-chip-remove="${kind}:${i}" aria-label="Tirar ${esc(it.name)}">✕</button>
          </span>
        </div>`).join('');
    }

    function hlSection(kind, title, count, max, inner) {
      const open = hlOpen[kind];
      return `
        <section class="pe-hl ${open ? '' : 'is-closed'}" data-hl="${kind}">
          <button type="button" class="pe-hl-head" data-hl-toggle="${kind}" aria-expanded="${open}">
            <span class="pe-hl-arrow">${arrow(open ? 'down' : 'right')}</span> ${title} <span class="pe-count" data-count="${kind}">${count}/${max}</span>
          </button>
          <div class="pe-hl-body" ${open ? '' : 'hidden'}>
            ${inner}
            <label class="px-check pe-spin"><input type="checkbox" data-spin="${kind}" ${draft[`${kind}Spin`] ? 'checked' : ''}> Carrossel girando sozinho</label>
            <div class="pe-chips pe-chips-${kind}" data-chips="${kind}">${chips(kind)}</div>
          </div>
        </section>`;
    }

    function tabHighlights() {
      return hlSection('showcase', 'Cartas em destaque', draft.showcase.length, MAX_SHOWCASE, `
          <div class="pe-search-row">
            <input type="search" class="px-input" data-sc-q placeholder="Buscar qualquer carta pelo nome" aria-label="Buscar carta">
            <select class="px-input" data-sc-lang aria-label="Idioma">${Object.entries(Api.LANGS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>
          </div>`)
        + hlSection('favorites', 'Pokémon favoritos', draft.favPokemon.length, MAX_FAV, `
          <input type="search" class="px-input pe-fav-q" data-fav-q placeholder="Buscar por nome, número ou tipo" aria-label="Buscar Pokémon">`);
    }

    function bindHighlights() {
      const langSel = root.querySelector('[data-sc-lang]');
      createSearchDropdown(root.querySelector('[data-sc-q]'), {
        search: (q) => Api.searchCards({ name: q, perPage: 30, lang: langSel.value }),
        render: (c) => `<span class="dd-name"><strong>${esc(c.name)}</strong><span class="muted small">${esc(c.id)}</span></span><img class="dd-card" src="${esc(Api.image(c.image))}" alt="" loading="lazy">`,
        empty: 'Nenhuma carta com esse nome neste idioma.',
        onPick: (c) => {
          const lang = langSel.value;
          if (draft.showcase.some((x) => x.id === c.id && (x.lang || 'pt') === lang)) return UI.toast('Essa carta já está em destaque.', { type: 'info' });
          if (draft.showcase.length >= MAX_SHOWCASE) return UI.toast(`Máximo de ${MAX_SHOWCASE} cartas.`, { type: 'warn' });
          draft.showcase.push({ id: c.id, lang, name: c.name, image: c.image });
          redrawChips();
          UI.toast(`${c.name} adicionada às cartas em destaque.`, { type: 'success' });
        },
      });
      createSearchDropdown(root.querySelector('[data-fav-q]'), {
        search: async (q) => {
          dexList ||= await PokeApi.list();
          const n = norm(q);
          return dexList.filter((p) => norm(p.name).includes(n) || String(p.id) === n || (typesByDex.get(p.id) || []).some((t) => norm(t).startsWith(n))).slice(0, 60);
        },
        render: (p) => `<span class="dd-name"><strong>${esc(p.name)}</strong><span class="muted small">#${p.id}${typesByDex.get(p.id) ? ` · ${esc(typesByDex.get(p.id).join(' / '))}` : ''}</span></span><img class="dd-sprite" src="${ProfileUI.sprite(p.id)}" alt="" loading="lazy" data-dex="${p.id}"><label class="dd-shiny"><input type="checkbox" data-shiny-check> shiny</label>`,
        empty: 'Nenhum Pokémon encontrado.',
        onPick: (p, row) => {
          if (draft.favPokemon.some((x) => x.id === p.id)) return UI.toast('Esse já está nos favoritos.', { type: 'info' });
          if (draft.favPokemon.length >= MAX_FAV) return UI.toast(`Máximo de ${MAX_FAV} favoritos.`, { type: 'warn' });
          const shiny = !!row?.querySelector('[data-shiny-check]')?.checked;
          draft.favPokemon.push(shiny ? { id: p.id, name: p.name, shiny } : { id: p.id, name: p.name });
          redrawChips();
          UI.toast(`${p.name}${shiny ? ' brilhante' : ''} adicionado aos favoritos.`, { type: 'success' });
        },
      });
    }

    // Redesenha só as listas (sem recriar os campos de busca, que mantêm o texto e a lista aberta).
    function redrawChips(only) {
      // O foco do teclado (mover, tirar, brilhante) continua no mesmo botão depois de redesenhar.
      for (const kind of only ? [only] : ['showcase', 'favorites']) {
        const el = root.querySelector(`[data-chips="${kind}"]`);
        UI.keepFocus(el, () => { el.innerHTML = chips(kind); });
      }
      root.querySelector('[data-count="showcase"]').textContent = `${draft.showcase.length}/${MAX_SHOWCASE}`;
      root.querySelector('[data-count="favorites"]').textContent = `${draft.favPokemon.length}/${MAX_FAV}`;
    }

    const listOf = (kind) => (kind === 'showcase' ? draft.showcase : draft.favPokemon);

    // ---------- Render ----------
    let opened = false; // a janela terminou de abrir (o Layout pesado só monta depois disso)
    m.opened.then(() => { opened = true; });
    let lookToken = 0;
    // Aba Layout: muitas imagens (GIFs dos Pokémon, miniaturas) — montar no meio de uma animação trava os quadros.
    // Abrindo a janela ou trocando de aba, mostra a pokébola, monta depois e anima a entrada.
    function mountLook(defer, fromH) {
      const host = root.querySelector('.pe-look');
      const my = ++lookToken;
      const go = () => {
        if (my !== lookToken || !host.isConnected) return;
        const h0 = fromH ?? m.el.offsetHeight;
        host.classList.remove('is-loading');
        SettingsModal.mount(host, { resetBtn, account: false });
        animateHeight(m.el, h0);
        fadeIn(host);
      };
      if (!defer) { host.classList.remove('is-loading'); SettingsModal.mount(host, { resetBtn, account: false }); return; }
      host.innerHTML = Loader.html();
      if (!opened) m.opened.then(() => requestAnimationFrame(go));
      else requestAnimationFrame(() => setTimeout(go, 30)); // deixa o botão da aba pintar antes
    }

    function render(animate = false) {
      const fromH = m.el.offsetHeight;
      const focused = UI.captureFocus(root);
      root.innerHTML = `
        <nav class="pe-tabs" aria-label="Seções de edição do perfil">${TABS.map(([id, label]) => `<button type="button" data-tab="${id}" aria-pressed="${id === tab}">${label}</button>`).join('')}<button type="button" class="pe-logout" data-logout aria-label="Sair da conta">${Icons.logout} Sair</button></nav>
        <div class="pe-body">${{ info: tabInfo, images: tabImages, layout: tabLayout, about: tabAbout, highlights: tabHighlights, look: tabLook }[tab]()}</div>`;
      resetBtn.hidden = tab !== 'look'; // "Padrão" (ao lado do título) só vale para o Layout
      if (tab === 'look') mountLook(animate || !opened, animate ? fromH : null);
      UI.restoreFocus(root, focused);
      if (tab === 'layout') preview();
      if (tab === 'highlights') bindHighlights();
      if (animate && tab !== 'look') { animateHeight(m.el, fromH); fadeIn(root.querySelector('.pe-body')); }
    }

    function tabLook() {
      return '<div class="pe-look is-loading"></div>';
    }

    let timer;
    function preview() {
      const el = root.querySelector('.pe-preview');
      el.innerHTML = draft.about ? BBCode.render(draft.about) : '<p class="muted">Nada ainda.</p>';
      BBCode.hydrate(el, { ...u, ...draft });
    }

    root.addEventListener('input', (e) => {
      const { name } = e.target;
      if (name && name in draft && name !== 'aboutOpacity') draft[name] = e.target.value;
      if (name === 'website') {
        e.target.removeAttribute('aria-invalid');
        const err = root.querySelector('#pe-website-err');
        if (err) err.textContent = '';
      }
      if (name === 'about') { clearTimeout(timer); timer = setTimeout(preview, 200); syncSizes(); }
      if (name === 'aboutTitle') draft.aboutHideTitle = !e.target.value.trim(); // título apagado = sem título no perfil
      if (e.target.matches('[data-size-for]')) {
        const kind = e.target.dataset.sizeFor;
        setTagSize(kind, +e.target.value);
        e.target.setAttribute('aria-valuetext', `${e.target.value}px`);
        root.querySelector(`[data-size-out="${kind}"]`).textContent = `${e.target.value}px`;
        clearTimeout(timer); timer = setTimeout(preview, 120);
      }
      if (name === 'aboutOpacity') {
        draft.aboutOpacity = +e.target.value;
        e.target.setAttribute('aria-valuetext', `${draft.aboutOpacity}%`);
        root.querySelector('[data-opacity-out]').textContent = `${draft.aboutOpacity}%`;
        root.querySelector('.pe-preview').style.setProperty('--about-a', draft.aboutOpacity / 100);
      }
    });
    root.addEventListener('change', (e) => {
      if (e.target.matches('[data-sec-visible]')) {
        draft.sections.find((s) => s.id === e.target.dataset.secVisible).visible = e.target.checked;
        render();
      }
      // Caixinha "shiny" na busca de favoritos: troca o sprite da linha.
      if (e.target.matches('[data-shiny-check]')) {
        const img = e.target.closest('.dd-row')?.querySelector('[data-dex]');
        if (img) img.src = ProfileUI.sprite(img.dataset.dex, e.target.checked);
      }
      if (e.target.matches('[data-spin]')) {
        draft[`${e.target.dataset.spin}Spin`] = e.target.checked;
        if (e.target.dataset.spin === 'about') preview();
      }
    });

    root.addEventListener('click', async (e) => {
      if (e.target.closest('[data-logout]')) {
        // Sair da conta (ao lado das abas). Com alterações pendentes, confirma antes (elas se perdem).
        if (dirty() && !(await UI.confirm({ title: 'Sair da conta?', message: 'Você tem alterações no perfil que ainda não foram salvas. Elas serão perdidas.', confirmLabel: 'Sair', danger: true }))) return;
        Settings.endDraft();
        await Auth.logout();
        window.history.replaceState(null, '', '#/'); // ("history" aqui é a função do histórico de imagens)
        location.reload();
        return;
      }
      const t = e.target.closest('[data-tab]');
      if (t) { if (t.dataset.tab !== tab) { tab = t.dataset.tab; render(true); } return; }
      // Outra cor: seletor do próprio site (janela por cima do Editar perfil).
      if (e.target.closest('[data-accent-custom]')) {
        const res = await ColorPicker.open(draft.accent, { gradient: draft.accentTo ? { to: draft.accentTo } : null });
        if (res) { draft.accent = res.color; draft.accentTo = res.gradient?.to || null; render(); }
        return;
      }
      const ac = e.target.closest('[data-accent]');
      if (ac) { draft.accent = ac.dataset.accent; draft.accentTo = null; return render(); }
      const mv = e.target.closest('[data-sec-move]');
      if (mv) {
        const [j, d] = mv.dataset.secMove.split(':').map(Number);
        const others = stacked();
        const moved = others[j];
        [others[j], others[j + d]] = [others[j + d], others[j]];
        rebuild(others, aboutLeft());
        render();
        (root.querySelector(`[data-sec-move="${j + d}:${d}"]:not([disabled])`) || root.querySelector(`[data-sec-move="${j + d}:${-d}"]:not([disabled])`))?.focus();
        UI.announce(`${ProfileUI.SECTIONS[moved.id]} movido para a posição ${j + d + 1} de ${others.length}.`);
        return;
      }
      const side = e.target.closest('[data-about-side]');
      if (side) {
        const toLeft = side.dataset.aboutSide === 'left';
        rebuild(stacked(), toLeft);
        render();
        root.querySelector(`[data-about-side="${toLeft ? 'right' : 'left'}"]`)?.focus();
        return;
      }

      // Sobre mim: cor do fundo (seletor do site; a cor padrão vem primeiro nas sugestões).
      const bgBtn = e.target.closest('[data-about-bg]');
      if (bgBtn) {
        let res = await ColorPicker.open(draft.aboutBg || DEFAULT_ABOUT_BG, { extra: [DEFAULT_ABOUT_BG], gradient: draft.aboutBgTo ? { to: draft.aboutBgTo } : null, canReset: true });
        if (res?.reset) res = { color: DEFAULT_ABOUT_BG, gradient: null };
        if (res) {
          const c = res.color, c2 = res.gradient?.to || res.color;
          draft.aboutBg = c.toLowerCase() === DEFAULT_ABOUT_BG && !res.gradient ? null : c;
          draft.aboutBgTo = res.gradient?.to || null;
          bgBtn.style.setProperty('--c', c);
          bgBtn.style.setProperty('--c2', c2);
          const pv = root.querySelector('.pe-preview');
          pv?.style.setProperty('--about-bg', c);
          pv?.style.setProperty('--about-bg2', c2);
        }
        return;
      }

      // Sobre mim: alterna entre editor e prévia (mesmo espaço).
      const pv = e.target.closest('[data-about-preview]');
      if (pv) {
        aboutPreview = !aboutPreview;
        const ta = root.querySelector('.pe-about-text'), wrap = root.querySelector('.pe-preview-wrap');
        ta.hidden = aboutPreview;
        wrap.hidden = !aboutPreview;
        pv.textContent = aboutPreview ? 'Editar' : 'Prévia';
        pv.classList.toggle('is-on', aboutPreview);
        pv.setAttribute('aria-pressed', String(aboutPreview));
        (aboutPreview ? wrap : ta).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
        if (aboutPreview) preview(); else ta.focus();
        return;
      }

      // Tags disponíveis: abre/fecha com animação.
      const tg = e.target.closest('[data-tags-toggle]');
      if (tg) {
        const box = root.querySelector('.pe-tags');
        tagsOpen = !tagsOpen;
        tg.setAttribute('aria-expanded', String(tagsOpen));
        tg.innerHTML = `${arrow(tagsOpen ? 'down' : 'right')} Tags disponíveis`;
        if (tagsOpen) {
          box.hidden = false;
          const h = box.scrollHeight;
          box.style.overflow = 'hidden';
          box.animate([{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.25, .8, .3, 1)' })
            .finished.then(() => { box.style.overflow = ''; });
          setTimeout(() => box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 250);
        } else {
          const h = box.offsetHeight;
          box.style.overflow = 'hidden';
          box.animate([{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 200, easing: 'ease-in' })
            .finished.then(() => { box.hidden = true; box.style.overflow = ''; });
        }
        return;
      }

      // Destaques: recolher/expandir cada seção.
      const hl = e.target.closest('[data-hl-toggle]');
      if (hl) {
        const kind = hl.dataset.hlToggle;
        const sec = root.querySelector(`[data-hl="${kind}"]`);
        const body = sec.querySelector('.pe-hl-body');
        hlOpen[kind] = !hlOpen[kind];
        hl.setAttribute('aria-expanded', String(hlOpen[kind]));
        hl.querySelector('.pe-hl-arrow').innerHTML = arrow(hlOpen[kind] ? 'down' : 'right');
        sec.classList.toggle('is-closed', !hlOpen[kind]);
        if (hlOpen[kind]) {
          body.hidden = false;
          body.style.overflow = 'hidden';
          body.animate([{ height: '0px', opacity: 0 }, { height: `${body.scrollHeight}px`, opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.25, .8, .3, 1)' })
            .finished.then(() => { body.style.overflow = ''; });
        } else {
          body.style.overflow = 'hidden';
          body.animate([{ height: `${body.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 200, easing: 'ease-in' })
            .finished.then(() => { body.hidden = true; body.style.overflow = ''; });
        }
        return;
      }

      // Favoritos: liga/desliga a versão shiny.
      const sh = e.target.closest('[data-chip-shiny]');
      if (sh) {
        const p = draft.favPokemon[+sh.dataset.chipShiny];
        p.shiny = !p.shiny;
        return redrawChips('favorites');
      }

      // Destaques: mover e tirar.
      const cm = e.target.closest('[data-chip-move]');
      if (cm) {
        const [kind, i, d] = cm.dataset.chipMove.split(':');
        const list = listOf(kind), a = +i, b = a + +d;
        [list[a], list[b]] = [list[b], list[a]];
        redrawChips(kind);
        // O foco acompanha o item movido (no mesmo sentido, ou no oposto se ele chegou ao limite).
        (root.querySelector(`[data-chip-move="${kind}:${b}:${d}"]:not([disabled])`) || root.querySelector(`[data-chip-move="${kind}:${b}:${-d}"]:not([disabled])`))?.focus();
        UI.announce(`${list[b].name} movido para a posição ${b + 1} de ${list.length}.`);
        return;
      }
      const cr = e.target.closest('[data-chip-remove]');
      if (cr) {
        const [kind, i] = cr.dataset.chipRemove.split(':');
        const [gone] = listOf(kind).splice(+i, 1);
        redrawChips(kind);
        // Sem mais itens para receber o foco: volta para a busca da mesma lista.
        if (!document.activeElement || document.activeElement === document.body) root.querySelector(kind === 'showcase' ? '[data-sc-q]' : '[data-fav-q]')?.focus();
        UI.announce(`${gone?.name || 'Item'} removido. ${listOf(kind).length} ${listOf(kind).length === 1 ? 'restante' : 'restantes'}.`);
        return;
      }

      // Imagens: enviar, remover, escolher do histórico.
      const img = e.target.closest('[data-img]');
      if (img) {
        try {
          const kind = img.dataset.img;
          // Reduz sem recortar (o recorte é o ajuste, guardado à parte) e abre a janela de ajuste.
          const url = await Images.pick(kind === 'avatar' ? { w: 640, h: 640, fit: 'contain' } : { w: 2000, h: 1200, fit: 'contain' });
          if (url) {
            const fit = await ImageFit.open(url, kind, null);
            if (!fit) return; // cancelou o ajuste: não usa a imagem
            draft[kind] = url;
            draft[`${kind}Fit`] = fit;
            draft[`${kind}History`] = [url, ...history(kind).filter((x) => x !== url)].slice(0, MAX_HISTORY);
            render();
          }
        } catch (err) { UI.toast(err.message, { type: 'error' }); }
      }
      // Reajustar a imagem atual.
      const fitBtn = e.target.closest('[data-img-fit]');
      if (fitBtn) {
        const kind = fitBtn.dataset.imgFit;
        const fit = await ImageFit.open(draft[kind], kind, draft[`${kind}Fit`]);
        if (fit) { draft[`${kind}Fit`] = fit; render(); }
        return;
      }
      const clr = e.target.closest('[data-img-clear]');
      if (clr) { draft[clr.dataset.imgClear] = 'none'; render(); }
      const hist = e.target.closest('[data-hist]');
      if (hist) {
        const [kind, i] = hist.dataset.hist.split(':');
        draft[kind] = i === 'default' ? null : history(kind)[+i];
        draft[`${kind}Fit`] = null;
        render();
      }
    });

    // Arrastar para reordenar destaques.
    let dragFrom = null;
    root.addEventListener('dragstart', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (!chip) return;
      dragFrom = chip.dataset.chip;
      chip.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    root.addEventListener('dragover', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (!(chip && dragFrom && chip.dataset.chip.split(':')[0] === dragFrom.split(':')[0])) return;
      e.preventDefault();
      if (chip.dataset.chip === dragFrom) return;
      root.querySelectorAll('.is-over').forEach((c) => c !== chip && c.classList.remove('is-over'));
      chip.classList.add('is-over');
    });
    root.addEventListener('dragleave', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (chip && !chip.contains(e.relatedTarget)) chip.classList.remove('is-over');
    });
    root.addEventListener('drop', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (!chip || !dragFrom) return;
      e.preventDefault();
      const [kind, from] = dragFrom.split(':');
      const to = +chip.dataset.chip.split(':')[1];
      const list = listOf(kind);
      list.splice(to, 0, list.splice(+from, 1)[0]);
      dragFrom = null;
      redrawChips();
    });
    root.addEventListener('dragend', () => { dragFrom = null; root.querySelectorAll('.is-dragging, .is-over').forEach((c) => c.classList.remove('is-dragging', 'is-over')); });

    // Salvar grava e mantém a janela aberta (o perfil atrás já se atualiza). Devolve true se salvou.
    const saveBtn = m.foot.querySelector('[data-save]');
    saveRef = async () => {
      if (draft.website && !/^https?:\/\//i.test(draft.website)) {
        tab = 'info'; render(true);
        const site = root.querySelector('[name="website"]'), err = root.querySelector('#pe-website-err');
        if (err) err.textContent = 'O site precisa começar com http:// ou https:// (ex.: https://meusite.com.br).';
        site?.setAttribute('aria-invalid', 'true');
        site?.setAttribute('aria-describedby', 'pe-website-err');
        site?.focus();
        return false;
      }
      saveBtn.disabled = true;
      try {
        const { accent: _a, accentTo: _t, ...rest } = draft; // a cor de destaque vem do papel de parede (Configurações)
        await Auth.updateProfile({ ...rest, displayName: draft.displayName.trim(), pronouns: draft.pronouns.trim() });
        Settings.commit(); // layout do perfil (aba Layout)
        initial = JSON.stringify(draft);
        UI.toast('Perfil salvo.', { type: 'success', timeout: 1800 });
        return true;
      } catch {
        UI.toast('Não foi possível salvar (imagem grande demais?).', { type: 'error' });
        return false;
      } finally {
        saveBtn.disabled = false;
      }
    };
    saveBtn.addEventListener('click', () => saveRef());

    render();
  }

  return { open };
})();

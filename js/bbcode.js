// BBCode do "Sobre mim" do perfil, no estilo do MyAnimeList.
// Segurança: todo o texto é escapado antes; só as tags abaixo viram HTML, e links/imagens aceitam
// apenas http(s). Nunca há HTML ou CSS livre vindo do usuário.
const BBCode = (() => {
  const TAGS_HELP = [
    ['[b]negrito[/b]', 'Negrito'], ['[i]itálico[/i]', 'Itálico'], ['[u]sublinhado[/u]', 'Sublinhado'], ['[s]riscado[/s]', 'Riscado'],
    ['[size=150]texto[/size]', 'Tamanho (50 a 300%)'], ['[color=#e3350d]texto[/color]', 'Cor (nome ou #hex)'],
    ['[center]texto[/center]', 'Centralizar'], ['[right]texto[/right]', 'Alinhar à direita'], ['[justify]…[/justify]', 'Justificar'],
    ['[url=https://…]link[/url]', 'Link'], ['[img]https://…png[/img]', 'Imagem'], ['[img=200x100]https://…[/img]', 'Imagem com tamanho'],
    ['[img align=left]https://…[/img]', 'Imagem flutuando'], ['[img alt="descrição"]https://…[/img]', 'Imagem com texto alternativo'], ['[yt]ID_DO_VIDEO[/yt]', 'Vídeo do YouTube'],
    ['[quote=nome]citação[/quote]', 'Citação'], ['[spoiler=título]oculto[/spoiler]', 'Spoiler'],
    ['[list][*]item[*]item[/list]', 'Lista'], ['[list=1][*]um[*]dois[/list]', 'Lista numerada'],
    ['[table][tr][th]a[/th][td]b[/td][/tr][/table]', 'Tabela'], ['[hr]', 'Linha'], ['[code]código[/code]', 'Código'],
    ['[sub]x[/sub] [sup]y[/sup]', 'Subscrito / sobrescrito'], ['[card]sv1-25[/card]', 'Carta do TCG (id da TCGdex)'],
    ['[pokemon]25[/pokemon]', 'Sprite de Pokémon (nº da Pokédex)'],
    ['[showcase]', 'Carrossel com suas cartas em destaque'], ['[favorites]', 'Carrossel com seus Pokémon favoritos'],
    ['[favorites]609, 93*, 792[/favorites]', 'Carrossel com outros Pokémon (nº da Pokédex; * = brilhante)'],
    ['[showcase]sv03.5-025, swsh3-20:en[/showcase]', 'Carrossel com outras cartas (id da TCGdex; :en = idioma)'],
    ['[favorites spin=off]', 'Carrossel parado (spin=on gira)'],
    ['[favorites per=3]', 'Quantos itens aparecem por vez (1 a 12)'],
    ['[showcase size=220]', 'Largura de cada item em px (40 a 400)'],
    ['[favorites shiny=all]', 'Todos em versão brilhante'],
    ['[stats=chart]', 'Card de estatística (chart, kpis, value, decks, unique, langs, by-lang, by-rarity, by-set, top)'],
  ];

  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Recebe texto já escapado; devolve URL segura (escapada) ou null.
  function safeUrl(u) {
    const raw = u.trim().replace(/&amp;/g, '&');
    if (!/^https?:\/\/[^\s"'<>]+$/i.test(raw)) return null;
    return esc(raw);
  }
  const safeColor = (c) => (/^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i.test(c.trim()) ? c.trim() : null);
  let petNames = null;
  function pokemonName(n) {
    if (!petNames && typeof PETS_DATA !== 'undefined') {
      petNames = new Map();
      PETS_DATA.forEach((p) => { if (!petNames.has(p.dex)) petNames.set(p.dex, p.name); });
    }
    return petNames?.get(n) || null;
  }

  function render(source) {
    let s = esc(String(source || '').slice(0, 20000));

    // Blocos de código primeiro: o conteúdo não é interpretado.
    const codes = [];
    s = s.replace(/\[(code|pre)\]([\s\S]*?)\[\/\1\]/gi, (_, tag, body) => {
      codes.push(`<pre class="bb-code">${body}</pre>`);
      return `\u0000${codes.length - 1}\u0000`;
    });

    const simple = { b: 'strong', i: 'em', u: 'u', s: 's', sub: 'sub', sup: 'sup' };
    const rules = [
      [/\[(b|i|u|s|sub|sup)\]([\s\S]*?)\[\/\1\]/gi, (_, t, b) => `<${simple[t.toLowerCase()]}>${b}</${simple[t.toLowerCase()]}>`],
      [/\[size=(\d{2,3})\]([\s\S]*?)\[\/size\]/gi, (_, n, b) => `<span style="font-size:${Math.min(300, Math.max(50, +n))}%">${b}</span>`],
      [/\[color=([^\]]{1,20})\]([\s\S]*?)\[\/color\]/gi, (m, c, b) => (safeColor(c) ? `<span style="color:${safeColor(c)}">${b}</span>` : b)],
      [/\[(center|right|justify)\]([\s\S]*?)\[\/\1\]/gi, (_, a, b) => `<div class="bb-${a.toLowerCase()}">${b}</div>`],
      [/\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi, (m, u, b) => {
        const url = safeUrl(u);
        return url ? `<a href="${url}" target="_blank" rel="noopener nofollow ugc">${b.trim() ? b : url}</a>` : b;
      }],
      [/\[url\]([\s\S]*?)\[\/url\]/gi, (m, u) => (safeUrl(u) ? `<a href="${safeUrl(u)}" target="_blank" rel="noopener nofollow ugc">${u}</a>` : u)],
      [/\[img(?:=(\d{1,4})x(\d{1,4}))?((?:\s+(?:align|width|height|alt|title)=(?:&quot;[^\]\n]*?&quot;|[^\s\]]+))*)\]([\s\S]*?)\[\/img\]/gi, (m, w, h, attrs, u) => {
        const url = safeUrl(u);
        if (!url) return '';
        const a = Object.fromEntries(
          [...attrs.matchAll(/(\w+)=(?:&quot;([^\]\n]*?)&quot;|([^\s\]]+))/g)]
            .map(([, k, qv, uv]) => [k.toLowerCase(), qv !== undefined ? qv : uv]),
        );
        const width = w || (/^\d{1,4}$/.test(a.width || '') ? a.width : '');
        const height = h || (/^\d{1,4}$/.test(a.height || '') ? a.height : '');
        const align = a.align === 'left' || a.align === 'right' ? ` bb-img-${a.align}` : '';
        return `<img class="bb-img${align}" src="${url}" alt="${a.alt || ''}" loading="lazy"${width ? ` width="${width}"` : ''}${height ? ` height="${height}"` : ''} referrerpolicy="no-referrer">`;
      }],
      [/\[yt\]([\w-]{11})\[\/yt\]/gi, (_, id) => `<div class="bb-yt"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Vídeo do YouTube" loading="lazy" allowfullscreen></iframe></div>`],
      [/\[quote(?:=([^\]]{1,40}))?\]([\s\S]*?)\[\/quote\]/gi, (_, who, b) => `<blockquote class="bb-quote">${who ? `<cite>${who} disse:</cite>` : ''}${b}</blockquote>`],
      [/\[spoiler(?:=([^\]]{1,60}))?\]([\s\S]*?)\[\/spoiler\]/gi, (_, t, b) => `<details class="bb-spoiler"><summary>${t ? t.replace(/^&quot;|&quot;$/g, '') : 'Spoiler'}</summary>${b}</details>`],
      [/\[list(=1)?\]([\s\S]*?)\[\/list\]/gi, (_, num, b) => {
        const items = b.split(/\[\*\]/).slice(1).map((it) => `<li>${it.trim()}</li>`).join('');
        return num ? `<ol class="bb-list">${items}</ol>` : `<ul class="bb-list">${items}</ul>`;
      }],
      [/\[th\]([\s\S]*?)\[\/th\]/gi, (_, b) => `<th>${b}</th>`],
      [/\[td\]([\s\S]*?)\[\/td\]/gi, (_, b) => `<td>${b}</td>`],
      [/\[tr\]([\s\S]*?)\[\/tr\]/gi, (_, b) => `<tr>${b.replace(/<\/(td|th)>\s+<(td|th)>/g, '</$1><$2>').trim()}</tr>`],
      [/\[table\]([\s\S]*?)\[\/table\]/gi, (_, b) => `<div class="bb-table-wrap" tabindex="0"><table class="bb-table"><tbody>${b.replace(/>\s+</g, '><').trim()}</tbody></table></div>`],
      [/\[card\]([\w.-]{2,40})\[\/card\]/gi, (_, id) => `<button type="button" class="bb-card" data-card="${id}" aria-label="Abrir carta ${id}"></button>`],
      [/\[pokemon\](\d{1,4})\[\/pokemon\]/gi, (_, n) => {
        const id = +n;
        const name = pokemonName(id);
        const alt = name ? esc(name) : `Pokémon nº ${id}`;
        return `<img class="bb-pokemon" src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png" alt="${alt}" loading="lazy">`;
      }],
    ];

    // Aplica de dentro para fora até não mudar mais (tags aninhadas).
    for (let pass = 0; pass < 8; pass++) {
      const before = s;
      rules.forEach(([re, fn]) => { s = s.replace(re, fn); });
      if (s === before) break;
    }
    s = s.replace(/\[hr\]/gi, '<hr class="bb-hr">');
    // Blocos do perfil (preenchidos em hydrate com os dados do dono do perfil).
    // Opções: spin=on|off, per=N, size=px, shiny=all. Conteúdo (opcional): lista própria de Pokémon/cartas.
    const block = (k, attrs, list) => {
      const a = Object.fromEntries([...(attrs || '').matchAll(/(\w+)=([^\s\]]+)/g)].map(([, n, v]) => [n.toLowerCase(), v.toLowerCase()]));
      const data = [`data-block="${k.toLowerCase()}"`];
      if (a.spin === 'on' || a.spin === 'off') data.push(`data-spin="${a.spin}"`);
      if (/^\d{1,2}$/.test(a.per || '')) data.push(`data-per="${Math.min(12, Math.max(1, +a.per))}"`);
      if (/^\d{2,3}$/.test(a.size || '')) data.push(`data-size="${Math.min(400, Math.max(40, +a.size))}"`);
      if (a.shiny === 'all') data.push('data-shiny="all"');
      if (list && list.trim()) data.push(`data-list="${list.replace(/<br>/g, ' ').replace(/[^\w.,:*\s-]/g, '').trim()}"`);
      return `<div class="bb-block" ${data.join(' ')}></div>`;
    };
    s = s.replace(/\[(showcase|favorites)((?:\s+\w+=[^\s\]]+)*)\]([^\[]*?)\[\/\1\]/gi, (_, k, attrs, list) => block(k, attrs, list));
    s = s.replace(/\[(showcase|favorites)((?:\s+\w+=[^\s\]]+)*)\]/gi, (_, k, attrs) => block(k, attrs, ''));
    // Cards de estatísticas: [stats=chart], [stats=kpis]…
    s = s.replace(/\[stats=([\w-]+)\]/gi, (_, id) => `<div class="bb-block bb-stats" data-block="stats" data-stat="${id.toLowerCase()}"></div>`);
    s = s.replace(/\n/g, '<br>');
    // Quebras de linha logo depois de blocos não precisam de <br> extra.
    s = s.replace(/(<\/(div|blockquote|ul|ol|table|details|pre)>|<hr class="bb-hr">)<br>/g, '$1');
    s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[+i]);
    return s;
  }

  // Dados das estatísticas do dono do perfil (uma busca por perfil, reaproveitada pelos cards).
  const statsCache = new Map();
  function statsData(user) {
    if (!statsCache.has(user.id)) {
      statsCache.set(user.id, Promise.all([Collection.ofUser(user.id), Store.ofUser(user.id), Prices.rates()])
        .then(([collection, decks, rates]) => ({ collection, decks, rates, owner: user.id, isMe: user.id === Auth.current()?.id })));
      setTimeout(() => statsCache.delete(user.id), 4000); // dados frescos na próxima vez
    }
    return statsCache.get(user.id);
  }

  // Cartas citadas com [card]: busca a imagem na TCGdex depois de renderizar.
  // user: dono do perfil, para preencher [showcase] e [favorites].
  function hydrate(root, user) {
    if (user) {
      const pets = new Map(PETS_DATA.map((p) => [p.dex, p.name]));
      root.querySelectorAll('.bb-block[data-block]').forEach(async (el) => {
        const d = el.dataset;
        if (d.block === 'stats') {
          const data = await statsData(user);
          el.innerHTML = StatsUI.card(d.stat, data) || `<p class="muted small">[stats=${UI.esc(d.stat)}] não existe.</p>`;
          StatsUI.mount(el, data);
          return;
        }
        // spin: opção do bloco ou, se não tiver, a opção "carrosséis girando" do Sobre mim.
        const spin = d.spin ? d.spin === 'on' : user.aboutSpin !== false;
        const gap = d.block === 'showcase' ? 16 : 14;
        if (d.per) el.style.setProperty(d.block === 'showcase' ? '--card-w' : '--mon-w', `calc((100cqw - ${(d.per - 1) * gap}px) / ${d.per})`);
        else if (d.size) el.style.setProperty(d.block === 'showcase' ? '--card-w' : '--mon-w', `${d.size}px`);
        const tokens = (d.list || '').split(/[\s,]+/).filter(Boolean);
        let src = user;
        if (d.block === 'favorites') {
          let fav = tokens.length
            ? tokens.map((t) => /^(\d{1,4})(\*)?$/.exec(t)).filter(Boolean).map(([, n, star]) => ({ id: +n, name: pets.get(+n) || `#${n}`, shiny: !!star }))
            : (user.favPokemon || []);
          if (d.shiny === 'all') fav = fav.map((p) => ({ ...p, shiny: true }));
          src = { ...user, favPokemon: fav };
          el.innerHTML = ProfileUI.favoritesHtml(src, spin, 40);
        } else {
          if (tokens.length) {
            el.innerHTML = '<p class="muted small">Carregando cartas…</p>';
            const cards = await Promise.all(tokens.slice(0, 30).map(async (t) => {
              const [id, lang = 'pt'] = t.split(':');
              try { const c = await Api.card(id, Api.LANGS[lang] ? lang : 'pt'); return { id: c.id, lang, name: c.name, image: c.image }; } catch { return null; }
            }));
            src = { ...user, showcase: cards.filter(Boolean) };
          }
          el.innerHTML = ProfileUI.showcaseHtml(src, spin);
        }
        Carousel.mountAll(el);
      });
    }
    root.querySelectorAll('.bb-card[data-card]').forEach(async (el) => {
      try {
        const card = await Api.card(el.dataset.card);
        el.setAttribute('aria-label', `Ver detalhes da carta ${card.name}`);
        el.innerHTML = `<img src="${UI.esc(Api.image(card.image))}" alt="" title="${UI.esc(card.name)}" loading="lazy">`;
        el.addEventListener('click', () => CardDetail.open(card.id, { name: card.name, mode: 'explore' }));
      } catch {
        el.disabled = true;
        el.textContent = `[carta ${el.dataset.card} não encontrada]`;
      }
    });
  }

  return { render, hydrate, TAGS_HELP };
})();

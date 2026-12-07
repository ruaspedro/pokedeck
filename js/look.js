// Cores dos botões, dos cards e das janelas (Configurações → Cores e opacidade).
// Sem cor escolhida, os três usam o degradê padrão: Cor 1 #38383b (em cima) e Cor 2 #09090f (embaixo).
const Look = (() => {
  let current = { btn: ['#a3160b', '#a3160b'], card: ['#1d1d28', '#1d1d28'], modal: ['#1d1d28', '#1d1d28'] };

  const rgb = (hex) => ColorPicker.hexToRgb(hex) || [29, 29, 40];
  const hex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
  const mixW = (a, b, w) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v * w + y[i] * (1 - w))); };
  const tint = (base) => mixW(base, '#191922', 0.16); // tom escuro da cor do fundo
  const alpha = (c, a) => { const [r, g, b] = rgb(c); return `rgb(${r} ${g} ${b} / ${a})`; };

  // base/baseTo: cor do papel de parede (Cor 1/Cor 2 ou a cor da imagem); accent/accentTo: cor dos botões.
  function apply({ base, baseTo, accent, accentTo }) {
    const S = Settings;
    const pick = (key, def) => {
      const v = S.get(key);
      return v && /^#[0-9a-f]{6}$/i.test(v.color || '') ? [v.color, /^#[0-9a-f]{6}$/i.test(v.to || '') ? v.to : v.color] : def;
    };
    const defCard = [Settings.DEFAULT_SITE_COLOR, Settings.DEFAULT_SITE_TO];
    current = {
      btn: [accent, accentTo || accent],
      card: pick('cardColor', defCard),
      modal: pick('modalColor', defCard),
    };
    const rawCa = S.cardOpacity(), rawMa = S.get('modalOpacity') ?? 0.6, ba = S.get('btnOpacity') ?? 0.6;
    // Garante piso mínimo de opacidade para manter leitura segura (WCAG 2.1 AA) mesmo em opacidades baixas.
    const ca = Math.max(0.55, rawCa);
    const ma = Math.max(0.72, rawMa);
    const body = document.body;
    const st = body.style;
    const [c1, c2] = current.card, [m1, m2] = current.modal;

    // Calcula cor efetiva de cards e modais sobre o fundo para definir tokens de texto legíveis.
    const bgBase = /^#[0-9a-f]{6}$/i.test(base || '') ? base : '#14141c';
    const bgMid = /^#[0-9a-f]{6}$/i.test(baseTo || '') ? mixW(bgBase, baseTo, 0.5) : bgBase;
    const cMid = mixW(c1, c2, 0.5);
    const mMid = mixW(m1, m2, 0.5);
    const cEff = mixW(cMid, bgMid, ca);
    const mEff = mixW(mMid, '#101018', ma);
    const cardInk = UI.inkFor(cEff);
    const modalInk = UI.inkFor(mEff);
    const cardLight = cardInk === '#000000';
    const modalLight = modalInk === '#000000';

    body.classList.toggle('card-light', cardLight);
    body.classList.toggle('modal-light', modalLight);

    st.setProperty('--surface', alpha(c1, ca));
    st.setProperty('--surface-2', alpha(mixW(c1, cardLight ? '#000000' : '#ffffff', 0.92), Math.min(1, ca * 0.95 + 0.05)));
    st.setProperty('--surface-bg', `linear-gradient(to bottom, ${alpha(c1, ca)}, ${alpha(c2, ca)})`);
    st.setProperty('--surface-ink', cardLight ? '#000000' : '#ecebf2');
    st.setProperty('--surface-muted', cardLight ? '#2b2b36' : '#bdbbcf');
    st.setProperty('--modal-bg', `linear-gradient(to bottom, ${alpha(m1, ma)}, ${alpha(m2, ma)})`);
    st.setProperty('--modal-head', alpha(mixW(m1, modalLight ? '#000000' : '#ffffff', 0.92), Math.min(1, ma + 0.08)));
    st.setProperty('--modal-ink', modalLight ? '#000000' : '#ecebf2');
    st.setProperty('--modal-muted', modalLight ? '#2b2b36' : '#bdbbcf');
    // Campos, tabelas, listas e opções dentro de cards/janelas seguem a cor deles:
    // claros = véu branco sobre a cor (texto preto); escuros = o fundo escuro de sempre.
    const fields = (prefix, light, mid) => {
      st.setProperty(`--${prefix}-field`, light ? 'rgb(255 255 255 / 48%)' : 'rgb(8 8 14 / 70%)');
      st.setProperty(`--${prefix}-field-hover`, light ? 'rgb(255 255 255 / 66%)' : 'rgb(30 30 44 / 85%)');
      st.setProperty(`--${prefix}-field-ink`, light ? '#000000' : '#ecebf2');
      st.setProperty(`--${prefix}-field-muted`, light ? '#45434f' : '#9e9cb2');
      st.setProperty(`--${prefix}-line`, light ? 'rgb(0 0 0 / 22%)' : '#2a2a3a');
      st.setProperty(`--${prefix}-pop`, light ? mixW(mid, '#ffffff', 0.55) : '#1d1d28'); // listas abertas: opacas
      st.setProperty(`--${prefix}-code`, light ? '#7a3f00' : '#ffd27a');
      st.setProperty(`--${prefix}-danger`, light ? '#a3160b' : '#ff6b5e');
      st.setProperty(`--${prefix}-ok`, light ? '#17702f' : '#8fd99a');
      st.setProperty(`--${prefix}-chart`, light ? '#1f8a3a' : '#7fd38a');
      st.setProperty(`--${prefix}-grid`, light ? 'rgb(0 0 0 / 14%)' : 'rgb(255 255 255 / 8%)');
      st.setProperty(`--${prefix}-veil`, light ? 'rgb(255 255 255 / 22%)' : 'rgb(255 255 255 / 7%)'); // hover: mesmo tom, só mais aceso
    };
    fields('surface', cardLight, cMid);
    fields('modal', modalLight, mMid);
    // Controles soltos na página (barras de filtro, nome do deck…): com cards claros, usam o degradê dos cards,
    // mais firme (sobre o papel de parede o véu branco não daria leitura).
    const fa = Math.max(0.85, ca);
    const pageGrad = `linear-gradient(to bottom, ${alpha(c1, fa)}, ${alpha(c2, fa)})`;
    st.setProperty('--page-field', cardLight ? pageGrad : 'rgb(8 8 14 / 72%)');
    st.setProperty('--page-field-hover', cardLight ? `linear-gradient(rgb(255 255 255 / 22%), rgb(255 255 255 / 22%)), ${pageGrad}` : 'rgb(30 30 44 / 85%)');
    document.documentElement.style.setProperty('--btn-a', String(ba));
    document.dispatchEvent(new Event('look-change'));
  }

  return { apply, current: (kind) => current[kind] };
})();

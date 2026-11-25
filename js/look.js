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
    const ca = S.cardOpacity(), ma = S.get('modalOpacity') ?? 0.6, ba = S.get('btnOpacity') ?? 0.6;
    const st = document.body.style;
    const [c1, c2] = current.card, [m1, m2] = current.modal;
    st.setProperty('--surface', alpha(c1, ca));
    st.setProperty('--surface-2', alpha(mixW(c1, '#ffffff', 0.94), Math.min(1, ca * 0.95 + 0.05)));
    st.setProperty('--surface-bg', `linear-gradient(to bottom, ${alpha(c1, ca)}, ${alpha(c2, ca)})`);
    st.setProperty('--modal-bg', `linear-gradient(to bottom, ${alpha(m1, ma)}, ${alpha(m2, ma)})`);
    st.setProperty('--modal-head', alpha(mixW(m1, '#ffffff', 0.92), Math.min(1, ma + 0.08)));
    document.documentElement.style.setProperty('--btn-a', String(ba));
    document.dispatchEvent(new Event('look-change'));
  }

  return { apply, current: (kind) => current[kind] };
})();

// Histórico de preço (em reais). A TCGdex só traz médias do Cardmarket (30 dias, 7 dias, 1 dia) e a tendência
// atual; elas viram pontos no tempo. Cada vez que um preço é visto, ele também fica registrado no banco local
// (kv "ph:<chave>"), e o histórico vai crescendo com os dias.
const PriceHistory = (() => {
  const DAY = 864e5;
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fromKey = (k) => new Date(`${k}T12:00`).getTime();
  const AVGS = [['avg30', 30, 'Média de 30 dias'], ['avg7', 7, 'Média de 7 dias'], ['avg1', 1, 'Média de 1 dia'], ['trend', 0, 'Tendência atual']];

  // Carta completa (com preços), uma busca por carta enquanto o site estiver aberto.
  const cards = new Map();
  function card(id, lang = 'pt') {
    const k = `${lang}|${id}`;
    if (!cards.has(k)) cards.set(k, Api.card(id, lang).catch(() => { cards.delete(k); return null; }));
    return cards.get(k);
  }

  // Preço por dia de uma carta a partir das médias do Cardmarket: { 'AAAA-MM-DD': { v, note } }.
  function fromAverages(full, rates) {
    const cm = Prices.pricingOf(full)?.cardmarket;
    if (!cm || !rates) return {};
    const now = Date.now(), out = {};
    AVGS.forEach(([k, d, note]) => { if (cm[k] > 0) out[dayKey(now - d * DAY)] = { v: cm[k] * rates.eurBrl, note }; });
    return out;
  }

  async function stored(key) { return (await Db.get('kv', `ph:${key}`)) || {}; }
  // Registra o valor de hoje e devolve o histórico guardado.
  async function record(key, value) {
    const h = await stored(key);
    if (value != null && Number.isFinite(value)) {
      h[dayKey(Date.now())] = Math.round(value * 100) / 100;
      Db.put('kv', h, `ph:${key}`).catch(() => {});
    }
    return h;
  }

  // Junta médias e registros e corta no período (dias; Infinity = tudo). Devolve pontos para o PxChart.
  function points(avgMap, storedMap, days = Infinity) {
    const all = { ...Object.fromEntries(Object.entries(storedMap).map(([k, v]) => [k, { v, note: 'Valor registrado' }])), ...avgMap };
    const min = Number.isFinite(days) ? Date.now() - days * DAY - DAY / 2 : -Infinity;
    const short = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
    const long = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    return Object.entries(all).map(([k, o]) => ({ t: fromKey(k), ...o })).filter((p) => p.t >= min).sort((a, b) => a.t - b.t)
      .map((p) => ({ label: short.format(p.t), tip: `${long.format(p.t)} · ${p.note}`, value: p.v }));
  }

  // Botões de período (abaixo dos gráficos).
  const PERIODS = [[7, '7 dias'], [30, '30 dias'], [Infinity, 'Tudo']];
  const periodButtons = (cur) => `<div class="pxc-periods" role="group" aria-label="Período">${PERIODS.map(([d, label]) => `<button type="button" class="pxc-period ${d === cur ? 'is-on' : ''}" data-period="${d}" aria-pressed="${d === cur}">${label}</button>`).join('')}</div>`;

  return { DAY, dayKey, card, fromAverages, stored, record, points, PERIODS, periodButtons };
})();

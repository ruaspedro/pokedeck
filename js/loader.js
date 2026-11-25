// Carregamento padrão do site: a pokébola em pixel art girando, no meio da área que está carregando.
const Loader = (() => {
  const BALL = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#0e0e15" d="M5 0h6v1h2v1h1v2h1v2h1v4h-1v2h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1v-2H0V6h1V4h1V2h1V1h2z"/><path fill="#c9170a" d="M5 1h6v1h2v2h1v2h1v1H10V6H6v1H1V6h1V4h1V2h2z"/><path fill="#d4d4d8" d="M1 9h5v1h4V9h5v1h-1v2h-1v2h-2v1H5v-1H3v-2H2v-2H1z"/><path fill="#f3f1ea" d="M7 7h2v2H7z"/></svg>';
  const html = (label = 'Carregando') => `<div class="pf-loader" role="status" aria-label="${UI.esc(label)}"><span class="pf-loader-ball">${BALL}</span></div>`;
  return { BALL, html };
})();

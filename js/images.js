// Imagens enviadas pelo usuário (avatar, capa, papel de parede): lidas no navegador e
// reduzidas antes de ir para o banco local. GIFs pequenos são mantidos como estão (para continuar animados).
const Images = (() => {
  const MAX_GIF = 3 * 1024 * 1024;

  const readAsDataURL = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    r.readAsDataURL(file);
  });

  const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
    img.src = src;
  });

  // fit: 'cover' recorta para exatamente w×h; 'contain' só reduz mantendo a proporção.
  async function process(file, { w, h, fit = 'cover' }) {
    if (!file || !file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
    const src = await readAsDataURL(file);
    if (file.type === 'image/gif') {
      if (file.size > MAX_GIF) throw new Error('GIF muito grande (máx. 3 MB).');
      return src;
    }
    const img = await loadImage(src);
    let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0, dw, dh;
    if (fit === 'cover') {
      const ratio = w / h;
      if (sw / sh > ratio) { sx = (sw - sh * ratio) / 2; sw = sh * ratio; } else { sy = (sh - sw / ratio) / 2; sh = sw / ratio; }
      dw = Math.min(w, sw); dh = Math.round(dw / ratio);
    } else {
      const k = Math.min(1, w / sw, h / sh);
      dw = Math.round(sw * k); dh = Math.round(sh * k);
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(dw);
    canvas.height = Math.round(dh);
    const ctx = canvas.getContext('2d');
    // Imagens pequenas (pixel art) são ampliadas sem borrar.
    ctx.imageSmoothingEnabled = img.naturalWidth > dw;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.88);
  }

  // Abre o seletor de arquivo e devolve a imagem processada (ou null se cancelar).
  function pick(opts) {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp,image/gif';
      input.addEventListener('change', () => {
        const file = input.files[0];
        if (!file) return resolve(null);
        process(file, opts).then(resolve, reject);
      });
      input.click();
    });
  }

  return { pick };
})();

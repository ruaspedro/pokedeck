// Cartas curtidas (♥): ficam na lista padrão "Curtidas" de cada usuário (js/lists.js), que funciona como a Buylist.
const Likes = (() => {
  const list = () => Lists.likes();

  // Curtidas antigas (guardadas só como "idioma|id" no kv) passam para a lista "Curtidas".
  async function init(uid) {
    const old = (await Db.get('kv', `likes:${uid}`)) || [];
    if (!old.length) return;
    let failed = false;
    for (const k of old) {
      const [lang, id] = [k.slice(0, k.indexOf('|')), k.slice(k.indexOf('|') + 1)];
      if (has(id, lang)) continue;
      try { Lists.toggleCard(list().id, CardDetail.toEntry(await Api.card(id, lang)), lang); } catch { failed = true; } // tenta de novo no próximo login
    }
    if (!failed) Db.remove('kv', `likes:${uid}`).catch(() => {});
  }

  const has = (id, lang = 'pt') => { const l = list(); return !!l && Lists.has(l.id, id, lang); };

  // entry: resumo da carta (CardDetail.toEntry ou uma linha da coleção).
  function toggle(entry, lang = 'pt') {
    const l = list();
    return l ? Lists.toggleCard(l.id, entry, lang) : false;
  }

  // Curtidas de outro usuário (perfil visitado): Set com "idioma|id".
  async function ofUser(uid) {
    const all = await Lists.ofUser(uid);
    const l = all.find((x) => x.system === 'likes');
    return new Set((l?.cards || []).map((c) => `${c.lang || 'pt'}|${c.id}`));
  }

  const onChange = (fn) => Lists.onChange(fn);

  return { init, has, toggle, ofUser, onChange };
})();

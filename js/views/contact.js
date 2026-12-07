// Tela "Fale conosco" (#/contato): formulário de solicitação no modelo das centrais de ajuda
// (caminho, título, e-mail, assunto, descrição, anexos e Enviar). Sem servidor: ao enviar, abre o
// aplicativo de e-mail com a mensagem pronta para CONTACT_EMAIL (e oferece copiar o texto).
function ContactView(root) {
  const CONTACT_EMAIL = 'contato@pokedeck';
  const MAX_FILES = 5;
  const MAX_SIZE = 20 * 1024 * 1024; // 20 MB por arquivo
  const me = Auth.current();
  const esc = UI.esc;
  let files = [];

  root.innerHTML = `
    <section class="page page-narrow contact-page">
      <nav class="contact-crumbs" aria-label="Caminho">
        <ol>
          <li><a href="#/perfil">PokeDeck</a></li>
          <li><button type="button" class="link-btn" data-open-support>Suporte</button></li>
          <li aria-current="page">Enviar uma solicitação</li>
        </ol>
      </nav>

      <div class="page-head"><div>
        <h1>Enviar uma solicitação</h1>
        <p class="muted">Dúvida, problema ou sugestão? Conte para a gente. A mensagem vai para <strong>${CONTACT_EMAIL}</strong>.</p>
      </div></div>

      <form class="contact-card" novalidate>
        <label class="field field-block">
          <span>Seu endereço de e-mail <abbr title="obrigatório" aria-hidden="true">*</abbr></span>
          <input type="email" name="email" required autocomplete="email" value="${esc(me?.email || '')}" aria-describedby="ct-email-err">
          <span id="ct-email-err" class="field-error" aria-live="polite"></span>
        </label>

        <label class="field field-block">
          <span>Assunto <abbr title="obrigatório" aria-hidden="true">*</abbr></span>
          <input type="text" name="subject" required maxlength="120" aria-describedby="ct-subject-err">
          <span id="ct-subject-err" class="field-error" aria-live="polite"></span>
        </label>

        <label class="field field-block">
          <span>Descrição <abbr title="obrigatório" aria-hidden="true">*</abbr></span>
          <textarea name="description" rows="8" required maxlength="4000" aria-describedby="ct-desc-hint ct-desc-err"></textarea>
          <span id="ct-desc-hint" class="contact-hint">Conte os detalhes da sua solicitação. Alguém da nossa equipe vai responder assim que possível.</span>
          <span id="ct-desc-err" class="field-error" aria-live="polite"></span>
        </label>

        <div class="field field-block">
          <span id="ct-files-label">Anexos (opcional)</span>
          <label class="contact-drop" aria-labelledby="ct-files-label ct-drop-text">
            <input type="file" name="files" multiple class="sr-only">
            ${PixelIcons.icon('link')}
            <span id="ct-drop-text"><u>Adicionar arquivo</u> ou solte os arquivos aqui</span>
          </label>
          <ul class="contact-files" aria-label="Arquivos anexados"></ul>
        </div>

        <div class="contact-actions">
          <button type="submit" class="btn btn-primary">Enviar</button>
        </div>
      </form>

      <div class="contact-card contact-done" hidden tabindex="-1">
        <h2>Solicitação pronta!</h2>
        <p>Abrimos o seu aplicativo de e-mail com a mensagem para <strong>${CONTACT_EMAIL}</strong>. É só conferir e enviar por lá.</p>
        <p class="muted small contact-done-files" hidden>Não esqueça de anexar os arquivos no e-mail: <span></span>.</p>
        <p class="muted small">O aplicativo de e-mail não abriu? Copie a mensagem e envie para ${CONTACT_EMAIL}.</p>
        <div class="contact-actions">
          <button type="button" class="btn btn-ghost" data-copy>Copiar mensagem</button>
          <button type="button" class="btn btn-primary" data-new>Nova solicitação</button>
        </div>
      </div>
    </section>`;

  const form = root.querySelector('form');
  const done = root.querySelector('.contact-done');
  const drop = root.querySelector('.contact-drop');
  const fileInput = form.elements.files;
  const list = root.querySelector('.contact-files');
  let lastMessage = '';

  root.querySelector('[data-open-support]').addEventListener('click', () => SettingsModal.support());

  // ---------- Anexos ----------
  const sizeText = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);
  function renderFiles() {
    list.innerHTML = files.map((f, i) => `
      <li><span class="contact-file-name">${esc(f.name)}</span><span class="muted small">${sizeText(f.size)}</span>
        <button type="button" class="icon-btn" data-remove="${i}" aria-label="Remover ${esc(f.name)}" title="Remover">${Icons.x}</button></li>`).join('');
  }
  function addFiles(picked) {
    for (const f of picked) {
      if (files.length >= MAX_FILES) { UI.toast(`No máximo ${MAX_FILES} arquivos.`, { type: 'warn' }); break; }
      if (f.size > MAX_SIZE) { UI.toast(`"${f.name}" passa de 20 MB.`, { type: 'warn' }); continue; }
      if (!files.some((x) => x.name === f.name && x.size === f.size)) files.push(f);
    }
    renderFiles();
  }
  fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-remove]');
    if (!b) return;
    files.splice(+b.dataset.remove, 1);
    renderFiles();
    fileInput.focus();
  });
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('is-over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); addFiles(e.dataTransfer.files); });

  // ---------- Validação e envio ----------
  const EMAIL_RE = /^[^\s@]+@[^\s@]+$/;
  const checks = {
    email: (v) => (!v ? 'Informe seu e-mail.' : EMAIL_RE.test(v) ? '' : 'Digite um e-mail válido, como nome@exemplo.com.'),
    subject: (v) => (v ? '' : 'Escreva um assunto.'),
    description: (v) => (v.length >= 10 ? '' : v ? 'Conte um pouco mais (pelo menos 10 caracteres).' : 'Descreva sua solicitação.'),
  };
  const errId = { email: 'ct-email-err', subject: 'ct-subject-err', description: 'ct-desc-err' };
  function validate(name) {
    const el = form.elements[name];
    const msg = checks[name](el.value.trim());
    el.setAttribute('aria-invalid', String(!!msg));
    root.querySelector(`#${errId[name]}`).textContent = msg;
    return !msg;
  }
  Object.keys(checks).forEach((n) => form.elements[n].addEventListener('blur', () => { if (form.elements[n].value) validate(n); }));
  Object.keys(checks).forEach((n) => form.elements[n].addEventListener('input', () => { if (form.elements[n].getAttribute('aria-invalid') === 'true') validate(n); }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = Object.keys(checks).filter((n) => !validate(n));
    if (bad.length) { form.elements[bad[0]].focus(); return; }
    const v = (n) => form.elements[n].value.trim();
    const subject = `[PokeDeck] ${v('subject')}`;
    lastMessage = [
      v('description'),
      '',
      '---',
      `E-mail para resposta: ${v('email')}`,
      me ? `Usuário: @${me.username}` : '',
      files.length ? `Anexos: ${files.map((f) => f.name).join(', ')}` : '',
    ].filter((l, i, a) => l || a[i - 1] !== '').join('\n');
    location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lastMessage)}`;
    lastMessage = `Para: ${CONTACT_EMAIL}\nAssunto: ${subject}\n\n${lastMessage}`;
    const filesNote = done.querySelector('.contact-done-files');
    filesNote.hidden = !files.length;
    filesNote.querySelector('span').textContent = files.map((f) => f.name).join(', ');
    form.hidden = true;
    done.hidden = false;
    done.focus();
    UI.toast('Solicitação pronta para enviar.', { type: 'success' });
  });

  done.addEventListener('click', async (e) => {
    if (e.target.closest('[data-copy]')) {
      const ok = await UI.copyText(lastMessage);
      UI.toast(ok ? 'Mensagem copiada.' : 'Não foi possível copiar.', { type: ok ? 'success' : 'error' });
    }
    if (e.target.closest('[data-new]')) {
      form.reset();
      form.elements.email.value = me?.email || '';
      form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
      files = [];
      renderFiles();
      done.hidden = true;
      form.hidden = false;
      form.elements.subject.focus();
    }
  });

  return {};
}

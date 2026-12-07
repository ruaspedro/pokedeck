// Janela "Reportar este usuário" (perfil de outro usuário): motivo, mensagem e Enviar.
// A denúncia fica guardada no banco local (Auth.report) para a moderação.
const ReportModal = (() => {
  const { esc } = UI;
  const REASONS = [
    'Publica comentários indesejados, agressivos ou abusivos direcionados a outro usuário',
    'Publica opiniões racistas, sexistas, homofóbicas ou outras visões discriminatórias',
    'Copia o conteúdo de outras pessoas (inclua links para o conteúdo original)',
    'Promove pirataria, cartas falsificadas ou outra atividade ilegal',
    'Tenta manipular preços ou popularidade (por exemplo, adicionando amigos em excesso)',
    'Publica links não solicitados para conteúdos, produtos ou serviços, inclusive autopromoção',
    'Se passa por outra pessoa, ou é uma conta de sátira ou paródia',
    'Tentou pedir informações pessoais de um usuário (inclua um link, se tiver)',
    'Tem nome de usuário, avatar ou "Sobre mim" ofensivo',
    'Outro motivo',
  ];

  function open(user) {
    const name = ProfileUI.name(user);
    const m = UI.openModal({
      title: 'Reportar este usuário',
      body: `
        <form class="report" novalidate>
          <p>Use este formulário para denunciar usuários que desrespeitam as regras da comunidade. Isso ajuda a nossa moderação a resolver a sua denúncia o mais rápido possível. Se ${esc(name)} está interagindo com você de um jeito indesejado, você também pode bloquear pelo botão "Bloquear" do perfil.</p>
          <label class="field field-block">
            <span>Por que você está denunciando este usuário?</span>
            <select name="reason" aria-describedby="rp-reason-err" data-float data-search="off">
              <option value="">Selecione um motivo…</option>
              ${REASONS.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join('')}
            </select>
            <span id="rp-reason-err" class="field-error" aria-live="polite"></span>
          </label>
          <label class="field field-block">
            <span>Mensagem (inclua links para as violações, se for o caso)</span>
            <textarea name="message" rows="5" maxlength="2000"></textarea>
          </label>
        </form>`,
      footer: '<button type="button" class="btn btn-primary btn-save" data-send>Enviar</button>',
    });
    const form = m.body.querySelector('form');
    const err = m.body.querySelector('#rp-reason-err');
    const send = async () => {
      const reason = form.elements.reason.value;
      if (!reason) {
        err.textContent = 'Escolha um motivo.';
        form.elements.reason.setAttribute('aria-invalid', 'true');
        (form.querySelector('.pxs-btn') || form.elements.reason).focus();
        return;
      }
      await Auth.report({ targetId: user.id, reason, message: form.elements.message.value.trim() });
      m.close();
      UI.toast('Denúncia enviada. Obrigado por ajudar a manter a comunidade segura.', { type: 'success' });
    };
    form.addEventListener('change', () => { if (form.elements.reason.value) { err.textContent = ''; form.elements.reason.removeAttribute('aria-invalid'); } });
    form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
    m.foot.querySelector('[data-send]').addEventListener('click', send);
  }

  return { open };
})();

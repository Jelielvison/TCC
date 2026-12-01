function configurarModal(id, bloqueado) {
  const dialogo = document.getElementById(id);
  let focoAnterior;
  function fecharPeloUsuario() {
    if (!bloqueado()) dialogo.close();
  }
  dialogo.addEventListener("cancel", (evento) => {
    evento.preventDefault();
    fecharPeloUsuario();
  });
  dialogo.querySelectorAll("[data-fechar]").forEach((botao) => {
    botao.addEventListener("click", fecharPeloUsuario);
  });
  dialogo.addEventListener("close", () => {
    if (focoAnterior?.isConnected && !focoAnterior.disabled) focoAnterior.focus();
  });
  return {
    abrir() {
      if (dialogo.open) return;
      focoAnterior = document.activeElement;
      dialogo.showModal();
      const corpo = dialogo.querySelector(".modal-body");
      corpo.scrollTop = 0;
      const primeiroCampo = corpo.querySelector("input:not([disabled]), select:not([disabled]), textarea:not([disabled])");
      const titulo = dialogo.querySelector("h2");
      const foco = primeiroCampo && primeiroCampo.getBoundingClientRect().bottom <= corpo.getBoundingClientRect().bottom
        ? primeiroCampo : titulo;
      foco.focus({ preventScroll: true });
    },
    fechar() { if (dialogo.open) dialogo.close(); }
  };
}

// Aparência compartilhada dos pop-ups de consulta, sem alterar os formulários.
(function prepararPopupsInformativos() {
  const consultas = [
    ['modalDetalhesCarro', 'conteudoDetalhesCarro'],
    ['modalDetalhesManutencao', 'conteudoDetalhesManutencao'],
    ['detalhes', 'conteudoDetalhes'],
    ['modalPrevisao', 'detalhesPrevisao'],
    ['modalContato', 'dadosContato'],
    ['modalQuilometragem', null]
  ];
  for (const [id, conteudoId] of consultas) {
    const dialogo = document.getElementById(id);
    if (!dialogo) continue;
    dialogo.classList.add('popup-informativo');
    const conteudo = conteudoId && document.getElementById(conteudoId);
    if (!conteudo) continue;
    conteudo.classList.add('popup-informacoes');
    const organizar = () => {
      for (const p of conteudo.querySelectorAll(':scope > p')) {
        if (p.childElementCount || p.classList.contains('popup-campo')) continue;
        const texto = p.textContent;
        const separador = texto.indexOf(':');
        if (separador < 1 || separador > 65) continue;
        const rotulo = document.createElement('span');
        const valor = document.createElement('span');
        rotulo.className = 'popup-rotulo';
        valor.className = 'popup-valor';
        rotulo.textContent = texto.slice(0, separador);
        valor.textContent = texto.slice(separador + 1).trim() || 'Não informado';
        p.classList.add('popup-campo');
        p.replaceChildren(rotulo, valor);
      }
    };
    // O conteúdo chega depois da consulta à API. Apenas textos são reorganizados.
    const observador = new MutationObserver(organizar);
    observador.observe(conteudo, { childList: true, subtree: true });
    organizar();
  }
})();

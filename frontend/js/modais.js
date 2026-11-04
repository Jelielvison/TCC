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
      dialogo.scrollTop = 0;
      const campo = dialogo.querySelector("input:not([disabled]), select:not([disabled])");
      if (campo) campo.focus();
    },
    fechar() { if (dialogo.open) dialogo.close(); }
  };
}

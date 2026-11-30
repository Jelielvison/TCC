(() => {
  const botao = document.getElementById('menu-toggle');
  function abrirMenu(aberto) {
    botao.setAttribute('aria-expanded', String(aberto));
  }
  botao.addEventListener('click', () => abrirMenu(botao.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', evento => {
    if (evento.key === 'Escape' && botao.getAttribute('aria-expanded') === 'true') {
      abrirMenu(false);
      botao.focus();
    }
  });
  const data = new Date();
  const hoje = document.getElementById('hoje');
  hoje.textContent = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric', month: 'long', year: 'numeric'
  }).format(data);
})();

const statusElemento = document.getElementById("status");
const botao = document.getElementById("verificar");

async function verificarConexao() {
  statusElemento.textContent = "Verificando conexão...";
  botao.disabled = true;

  try {
    const resposta = await fetch("/api/status");
    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(
        dados.mensagem || "Falha na verificação do sistema."
      );
    }

    statusElemento.textContent =
      `API: ${dados.api} | Banco: ${dados.banco}`;
  } catch (error) {
    statusElemento.textContent = `Erro: ${error.message}`;
  } finally {
    botao.disabled = false;
  }
}

botao.addEventListener("click", verificarConexao);

verificarConexao();
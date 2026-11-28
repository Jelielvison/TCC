const el = (id) => document.getElementById(id);
const camposIntervalos = ["intervaloKmCidade", "intervaloKmRural", "intervaloKmRodovia", "intervaloMeses"];
const numeroIntervalo = v => v == null || Number(v) <= 0 ? "Pendente" : Number(v).toLocaleString("pt-BR");
const form = el("formServico");
let idEmEdicao = null;
let salvando = false;
let numeroConsulta = 0;
const modal = configurarModal("modalServico", () => salvando);

async function requisicao(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.mensagem || "Não foi possível realizar a operação.");
  return dados;
}

function definirSalvando(valor) {
  salvando = valor;
  for (const campo of form.elements) campo.disabled = valor;
  el("novoServico").disabled = valor;
  document.querySelectorAll("#listaServicos button, #modalServico [data-fechar]").forEach(b => b.disabled = valor);
}

function abrirFormulario(servico = null) {
  if (salvando) return;
  form.reset();
  idEmEdicao = servico?.idServico ?? null;
  el("nome").value = servico?.nome ?? "";
  el("descricao").value = servico?.descricao ?? "";
  for (const campo of camposIntervalos) el(campo).value = servico?.[campo] ?? "";
  el("fonteIntervalos").value = servico?.fonteIntervalos ?? "";
  el("tituloServico").textContent = servico ? "Editar serviço" : "Cadastrar serviço";
  el("salvarServico").textContent = servico ? "Salvar alterações" : "Cadastrar";
  el("mensagemServico").textContent = "";
  modal.abrir();
}

async function carregarServicos() {
  const consulta = ++numeroConsulta;
  const lista = el("listaServicos");
  lista.replaceChildren();
  el("statusLista").textContent = "Carregando serviços...";
  try {
    const servicos = await requisicao(`/api/servicos?busca=${encodeURIComponent(el("busca").value.trim())}`);
    if (consulta !== numeroConsulta) return;
    el("statusLista").textContent = servicos.length
      ? `${servicos.length} serviço(s) encontrado(s).`
      : "Nenhum serviço encontrado. Clique em Novo serviço para cadastrar.";
    for (const servico of servicos) {
      const linha = document.createElement("tr");
      for (const valor of [servico.idServico, servico.nome, servico.descricao || "Não informada", ...camposIntervalos.map(c => numeroIntervalo(servico[c]))]) {
        const celula = document.createElement("td");
        celula.textContent = valor;
        celula.style.whiteSpace = "pre-wrap";
        linha.appendChild(celula);
      }
      const acoes = document.createElement("td");
      const editar = document.createElement("button");
      editar.type = "button";
      editar.textContent = "Editar";
      editar.disabled = salvando;
      editar.setAttribute("aria-label", `Editar serviço ${servico.nome}`);
      editar.addEventListener("click", () => abrirFormulario(servico));
      acoes.appendChild(editar);
      const excluir = document.createElement("button");
      excluir.type = "button";
      excluir.textContent = "Excluir";
      excluir.style.backgroundColor = "#b91c1c";
      excluir.disabled = salvando;
      excluir.setAttribute("aria-label", "Excluir " + servico.nome);
      excluir.addEventListener("click", () => excluirRegistro(servico.idServico, servico.nome));
      acoes.appendChild(excluir);
      linha.appendChild(acoes);
      lista.appendChild(linha);
    }
  } catch (error) {
    if (consulta === numeroConsulta) el("statusLista").textContent = error.message;
  }
}

form.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (salvando) return;
  const dados = { nome: el("nome").value.trim(), descricao: el("descricao").value.trim() };
  for (const campo of camposIntervalos) dados[campo] = Number(el(campo).value);
  dados.fonteIntervalos = el("fonteIntervalos").value.trim();
  if (!dados.nome) {
    el("mensagemServico").textContent = "Informe o nome do serviço.";
    el("nome").focus();
    return;
  }
  definirSalvando(true);
  el("mensagemServico").textContent = "Salvando...";
  try {
    const resultado = await requisicao(idEmEdicao ? `/api/servicos/${idEmEdicao}` : "/api/servicos", {
      method: idEmEdicao ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados)
    });
    modal.fechar();
    form.reset();
    idEmEdicao = null;
    el("avisoPagina").textContent = resultado.mensagem;
    el("busca").value = "";
    await carregarServicos();
  } catch (error) {
    el("mensagemServico").textContent = error.message;
  } finally {
    definirSalvando(false);
    if (!el("modalServico").open) el("novoServico").focus();
  }
});

el("novoServico").addEventListener("click", () => abrirFormulario());
el("formBusca").addEventListener("submit", (evento) => {
  evento.preventDefault();
  carregarServicos();
});
el("limparBusca").addEventListener("click", () => {
  el("busca").value = "";
  carregarServicos();
});
carregarServicos();

async function excluirRegistro(id, identificacao) {
  if (salvando) return;
  const confirmou = window.confirm(`Excluir ${identificacao}?

A exclusão será bloqueada se o serviço estiver vinculado a manutenções, planos ou notificações.

Esta operação não pode ser desfeita.`);
  if (!confirmou) return;
  definirSalvando(true);
  document.getElementById("avisoPagina").textContent = "Excluindo...";
  try {
    const resultado = await requisicao(`/api/servicos/${id}`, { method: "DELETE" });
    await carregarServicos();
    document.getElementById("avisoPagina").textContent = resultado.mensagem;
  } catch (error) {
    document.getElementById("avisoPagina").textContent = error.message;
  } finally {
    definirSalvando(false);
  }
}

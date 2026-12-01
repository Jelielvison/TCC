const formCliente = document.getElementById("formCliente");
const formBusca = document.getElementById("formBusca");
const lista = document.getElementById("listaClientes");
const mensagem = document.getElementById("mensagem");
const statusLista = document.getElementById("statusLista");
const titulo = document.getElementById("tituloFormulario");
const salvar = document.getElementById("salvar");
const cancelar = document.getElementById("cancelar");
const busca = document.getElementById("busca");

const camposCliente = ["nome", "email", "telefone", "cpf"];

const camposEndereco = [
  "cep", "logradouro", "numero",
  "complemento", "bairro", "cidade", "uf"
];

let idEmEdicao = null;
let numeroConsulta = 0;
let salvando = false;

async function requisicao(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  const dados = await resposta.json();

  if (!resposta.ok) {
    throw new Error(
      dados.mensagem || "Não foi possível realizar a operação."
    );
  }

  return dados;
}

function encerrarEdicao() {
  idEmEdicao = null;
  formCliente.reset();
  titulo.textContent = "Cadastrar cliente";
  salvar.textContent = "Cadastrar";
  cancelar.hidden = true;
}

function iniciarEdicao(cliente) {
  if (salvando) return;

  idEmEdicao = cliente.idCliente;

  for (const campo of camposCliente) {
    formCliente.elements[campo].value = cliente[campo] || "";
  }

  for (const campo of camposEndereco) {
    formCliente.elements[campo].value =
      cliente.endereco?.[campo] || "";
  }

  titulo.textContent = "Editar cliente";
  salvar.textContent = "Salvar alterações";
  cancelar.hidden = false;
  mensagem.textContent = "";

  modalCadastro.abrir();
  formCliente.elements.nome.focus();
  formCliente.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function formatarEndereco(endereco) {
  if (!endereco) return "Não informado";

  return [
    `${endereco.logradouro}, ${endereco.numero}`,
    endereco.complemento,
    endereco.bairro,
    `${endereco.cidade}/${endereco.uf}`,
    endereco.cep ? `CEP: ${endereco.cep}` : ""
  ].filter(Boolean).join(" - ");
}

async function carregarClientes() {
  const consultaAtual = ++numeroConsulta;
  statusLista.textContent = "Carregando clientes...";
  lista.replaceChildren();

  try {
    const filtro = encodeURIComponent(busca.value.trim());
    const clientes = await requisicao(
      `/api/clientes?busca=${filtro}`
    );

    if (consultaAtual !== numeroConsulta) return;

    statusLista.textContent = clientes.length
      ? `${clientes.length} cliente(s) encontrado(s).`
      : "Nenhum cliente encontrado.";

    for (const cliente of clientes) {
      const linha = document.createElement("tr");

      const valores = [
        cliente.nome,
        cliente.cpf,
        cliente.telefone,
        cliente.email,
        formatarEndereco(cliente.endereco)
      ];

      for (const valor of valores) {
        const celula = document.createElement("td");
        celula.textContent = valor;
        linha.appendChild(celula);
      }

      const acoes = document.createElement("td");
      const editar = document.createElement("button");

      editar.type = "button";
      editar.textContent = "Editar";
      editar.disabled = salvando;
      editar.addEventListener(
        "click",
        () => iniciarEdicao(cliente)
      );

      acoes.appendChild(editar);
      const excluir = document.createElement("button");
      excluir.type = "button";
      excluir.textContent = "Excluir";
      excluir.style.backgroundColor = "#b91c1c";
      excluir.disabled = salvando;
      excluir.setAttribute("aria-label", "Excluir " + cliente.nome);
      excluir.addEventListener("click", () => excluirRegistro(cliente.idCliente, cliente.nome));
      acoes.appendChild(excluir);
      linha.appendChild(acoes);
      lista.appendChild(linha);
    }
  } catch (error) {
    if (consultaAtual === numeroConsulta) {
      statusLista.textContent = error.message;
    }
  }
}

function definirSalvando(ativo) {
  salvando = ativo;

  for (const elemento of formCliente.elements) {
    elemento.disabled = ativo;
  }

  for (const botao of lista.querySelectorAll("button")) {
    botao.disabled = ativo;
  }
}

formCliente.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (salvando) return;

  const dados = {};

  for (const campo of camposCliente) {
    dados[campo] = formCliente.elements[campo].value.trim();
  }

  const endereco = {};

  for (const campo of camposEndereco) {
    endereco[campo] =
      formCliente.elements[campo].value.trim();
  }

  dados.endereco = Object.values(endereco).some(Boolean)
    ? endereco
    : null;

  const url = idEmEdicao
    ? `/api/clientes/${idEmEdicao}`
    : "/api/clientes";

  const metodo = idEmEdicao ? "PUT" : "POST";

  definirSalvando(true);
  mensagem.textContent = "Salvando...";

  try {
    const resultado = await requisicao(url, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados)
    });

    encerrarEdicao();
    document.getElementById("avisoPagina").textContent = resultado.mensagem;
    modalCadastro.fechar();

    busca.value = "";
    await carregarClientes();
  } catch (error) {
    mensagem.textContent = error.message;
  } finally {
    definirSalvando(false);
  }
});

cancelar.addEventListener("click", () => {
  encerrarEdicao();
  mensagem.textContent = "";
});

formBusca.addEventListener("submit", (event) => {
  event.preventDefault();
  carregarClientes();
});

carregarClientes();
const modalCadastro = configurarModal("modalCadastro", () => salvando);
document.getElementById("novoCadastro").addEventListener("click", () => {
  if (salvando) return;
  encerrarEdicao();
  mensagem.textContent = "";
  cancelar.hidden = false;
  cancelar.textContent = "Cancelar";
  modalCadastro.abrir();
});
cancelar.addEventListener("click", () => modalCadastro.fechar());

async function excluirRegistro(id, identificacao) {
  if (salvando) return;
  const confirmou = window.confirm(`Excluir ${identificacao}?

O endereço desse cliente também será removido. A exclusão será bloqueada se houver veículos ou notificações vinculados.

Esta operação não pode ser desfeita.`);
  if (!confirmou) return;
  definirSalvando(true);
  document.getElementById("avisoPagina").textContent = "Excluindo...";
  try {
    const resultado = await requisicao(`/api/clientes/${id}`, { method: "DELETE" });
    await carregarClientes();
    document.getElementById("avisoPagina").textContent = resultado.mensagem;
  } catch (error) {
    document.getElementById("avisoPagina").textContent = error.message;
  } finally {
    definirSalvando(false);
  }
}

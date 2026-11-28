const formulario = document.getElementById("formCarro");
const formBusca = document.getElementById("formBusca");
const lista = document.getElementById("listaCarros");
const mensagem = document.getElementById("mensagem");
const statusLista = document.getElementById("statusLista");
const titulo = document.getElementById("tituloFormulario");
const salvar = document.getElementById("salvar");
const cancelar = document.getElementById("cancelar");
const busca = document.getElementById("busca");
const selectCliente = document.getElementById("Cliente_idCliente");

const campos = [
  "Cliente_idCliente",
  "marca",
  "modelo",
  "ano",
  "placa",
  "combustivel",
  "quilometragem",
  "tipoTrajeto",
  "frequenciaUsoDiasSemana",
  "mediaKmMensal"
];

const camposNumericos = [
  "Cliente_idCliente",
  "ano",
  "quilometragem",
  "frequenciaUsoDiasSemana",
  "mediaKmMensal"
];

let idEmEdicao = null;
let salvando = false;
let clientesDisponiveis = false;
let numeroConsulta = 0;

formulario.elements.ano.max = new Date().getFullYear() + 1;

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

function definirSalvando(ativo) {
  salvando = ativo;

  for (const elemento of formulario.elements) {
    elemento.disabled = ativo;
  }

  salvar.disabled = ativo || !clientesDisponiveis;

  for (const botao of lista.querySelectorAll("button")) {
    botao.disabled = ativo || !clientesDisponiveis;
  }
}

async function carregarClientes() {
  try {
    const clientes = await requisicao("/api/clientes");

    selectCliente.replaceChildren(
      new Option("Selecione um cliente", "")
    );

    for (const cliente of clientes) {
      selectCliente.add(
        new Option(
          `${cliente.nome} — CPF: ${cliente.cpf}`,
          cliente.idCliente
        )
      );
    }

    clientesDisponiveis = clientes.length > 0;
    salvar.disabled = !clientesDisponiveis;

    if (!clientesDisponiveis) {
      mensagem.textContent =
        "Cadastre um cliente antes de cadastrar veículos.";
      document.getElementById("avisoPagina").textContent = mensagem.textContent;
    }
  } catch (error) {
    selectCliente.replaceChildren(
      new Option("Não foi possível carregar os clientes", "")
    );
    mensagem.textContent = error.message;
    document.getElementById("avisoPagina").textContent = error.message;
  }
}

function encerrarEdicao() {
  idEmEdicao = null;
  formulario.reset();
  formulario.elements.quilometragem.min = "0";
  titulo.textContent = "Cadastrar veículo";
  salvar.textContent = "Cadastrar";
  cancelar.hidden = true;
}

function iniciarEdicao(carro) {
  if (salvando || !clientesDisponiveis) return;

  idEmEdicao = carro.idCarro;

  for (const campo of campos) {
    const elemento = formulario.elements[campo];
    const valor = String(carro[campo] ?? "");

    // Preserva valores cadastrados pela API que não estejam
    // nas opções iniciais dos selects.
    if (
      elemento.tagName === "SELECT" &&
      valor &&
      !Array.from(elemento.options).some(
        (opcao) => opcao.value === valor
      )
    ) {
      const rotulo = campo === "Cliente_idCliente"
        ? carro.nomeCliente
        : valor;

      elemento.add(new Option(rotulo, valor));
    }

    elemento.value = valor;
  }

  formulario.elements.quilometragem.min = carro.quilometragem;
  titulo.textContent = "Editar veículo";
  salvar.textContent = "Salvar alterações";
  cancelar.hidden = false;
  mensagem.textContent = "";

  modalCadastro.abrir();
  if (!["urbano", "rural", "rodoviario"].includes(carro.tipoTrajeto)) {
    formulario.elements.tipoTrajeto.value = "";
    mensagem.textContent = "Selecione cidade, rural ou rodovia como uso predominante deste veículo.";
  }
  selectCliente.focus();
  formulario.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

async function carregarCarros() {
  const consultaAtual = ++numeroConsulta;

  lista.replaceChildren();
  statusLista.textContent = "Carregando veículos...";

  try {
    const filtro = encodeURIComponent(busca.value.trim());
    const carros = await requisicao(`/api/carros?busca=${filtro}`);

    if (consultaAtual !== numeroConsulta) return;

    statusLista.textContent = carros.length
      ? `${carros.length} veículo(s) encontrado(s).`
      : "Nenhum veículo encontrado.";

    for (const carro of carros) {
      const linha = document.createElement("tr");

      const valores = [
        carro.placa,
        `${carro.marca} ${carro.modelo}`,
        carro.ano,
        carro.nomeCliente,
        `${Number(carro.quilometragem).toLocaleString("pt-BR")} km`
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
      editar.disabled = salvando || !clientesDisponiveis;
      editar.addEventListener("click", () => iniciarEdicao(carro));

      const detalhes = document.createElement("button");
      detalhes.type = "button";
      detalhes.textContent = "Detalhes";
      detalhes.disabled = salvando;
      detalhes.setAttribute("aria-label", `Ver detalhes do veículo ${carro.placa}`);
      detalhes.addEventListener("click", () => abrirDetalhesCarro(carro.idCarro));
      const quilometragem = document.createElement("button");
      quilometragem.type = "button";
      quilometragem.textContent = "Quilometragem";
      quilometragem.disabled = salvando;
      quilometragem.addEventListener("click", () => abrirQuilometragem(carro.idCarro));
      acoes.append(detalhes, editar, quilometragem);
      const excluir = document.createElement("button");
      excluir.type = "button";
      excluir.textContent = "Excluir";
      excluir.style.backgroundColor = "#b91c1c";
      excluir.disabled = salvando;
      excluir.setAttribute("aria-label", "Excluir " + carro.placa);
      excluir.addEventListener("click", () => excluirRegistro(carro.idCarro, carro.placa));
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

formulario.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (salvando || !clientesDisponiveis) return;

  const dados = {};

  for (const campo of campos) {
    const valor = formulario.elements[campo].value.trim();

    dados[campo] = camposNumericos.includes(campo)
      ? Number(valor)
      : valor;
  }

  const url = idEmEdicao
    ? `/api/carros/${idEmEdicao}`
    : "/api/carros";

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

    await carregarCarros();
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
  carregarCarros();
});

async function iniciar() {
  await carregarClientes();
  await carregarCarros();
}

iniciar();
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

const modalDetalhesCarro = configurarModal("modalDetalhesCarro", () => false);
let consultaDetalhesCarro = 0;
document.getElementById("modalDetalhesCarro").addEventListener("close", () => {
  consultaDetalhesCarro++;
});

async function abrirDetalhesCarro(id) {
  const consulta = ++consultaDetalhesCarro;
  const conteudo = document.getElementById("conteudoDetalhesCarro");
  conteudo.textContent = "Carregando informações do veículo...";
  modalDetalhesCarro.abrir();

  try {
    const carro = await requisicao(`/api/carros/${id}`);
    if (consulta !== consultaDetalhesCarro) return;

    const numero = (valor) => valor == null
      ? "Não informado"
      : Number(valor).toLocaleString("pt-BR");
    const trajetos = {
      urbano: "Cidade", rural: "Rural / estrada de chão", rodoviario: "Rodovia / BR", misto: "Misto — definir uso predominante"
    };
    const combustiveis = { Eletrico: "Elétrico", Hibrido: "Híbrido" };
    const campos = [
      ["Código do veículo", carro.idCarro],
      ["Cliente responsável", carro.nomeCliente],
      ["Código do cliente", carro.Cliente_idCliente],
      ["Marca", carro.marca],
      ["Modelo", carro.modelo],
      ["Ano", carro.ano],
      ["Placa", carro.placa],
      ["Combustível", combustiveis[carro.combustivel] || carro.combustivel],
      ["Quilometragem atual (km)", numero(carro.quilometragem)],
      ["Tipo de trajeto", trajetos[carro.tipoTrajeto] || carro.tipoTrajeto],
      ["Frequência de uso (dias por semana)", numero(carro.frequenciaUsoDiasSemana)],
      ["Média de quilômetros por mês", numero(carro.mediaKmMensal)]
    ];

    const listaDados = document.createElement("dl");
    for (const [rotulo, valor] of campos) {
      const termo = document.createElement("dt");
      const descricao = document.createElement("dd");
      termo.textContent = rotulo;
      termo.style.fontWeight = "bold";
      descricao.textContent = valor == null || valor === ""
        ? "Não informado" : String(valor);
      descricao.style.margin = "4px 0 16px";
      descricao.style.overflowWrap = "anywhere";
      listaDados.append(termo, descricao);
    }
    conteudo.replaceChildren(listaDados);
  } catch (error) {
    if (consulta === consultaDetalhesCarro) {
      conteudo.textContent = error.message;
    }
  }
}

async function excluirRegistro(id, identificacao) {
  if (salvando) return;
  const confirmou = window.confirm(`Excluir ${identificacao}?

As leituras de quilometragem desse veículo também serão removidas. A exclusão será bloqueada se houver manutenções, planos ou notificações vinculados.

Esta operação não pode ser desfeita.`);
  if (!confirmou) return;
  definirSalvando(true);
  document.getElementById("avisoPagina").textContent = "Excluindo...";
  try {
    const resultado = await requisicao(`/api/carros/${id}`, { method: "DELETE" });
    await carregarCarros();
    document.getElementById("avisoPagina").textContent = resultado.mensagem;
  } catch (error) {
    document.getElementById("avisoPagina").textContent = error.message;
  } finally {
    definirSalvando(false);
  }
}

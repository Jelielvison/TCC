const elemento = (id) => document.getElementById(id);

const form = elemento("formManutencao");
const lista = elemento("listaManutencoes");
const mensagem = elemento("mensagem");
const statusLista = elemento("statusLista");
const salvar = elemento("salvar");
const adicionar = elemento("adicionarServico");
const painelConclusao = elemento("painelConclusao");
const formConclusao = elemento("formConclusao");

const nomesStatus = {
  esperando_iniciar: "Esperando iniciar",
  em_andamento: "Em andamento",
  finalizado: "Finalizado"
};

let carros = [];
let servicos = [];
let selecionados = [];
let manutencaoConclusao = null;
let ocupado = false;
let idEmEdicao = null;
let numeroConsulta = 0;

function hojeLocal() {
  const data = new Date();

  return [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, "0"),
    String(data.getDate()).padStart(2, "0")
  ].join("-");
}

function moeda(valor) {
  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function formatarData(valor) {
  if (!valor) return "";

  const [ano, mes, dia] = valor.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

async function requisicao(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  const dados = await resposta.json();

  if (!resposta.ok) {
    throw new Error(dados.mensagem || "Falha na operação.");
  }

  return dados;
}

function opcoesJson(method, dados) {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados)
  };
}

function definirOcupado(valor) {
  ocupado = valor;

  for (const campo of form.elements) {
    campo.disabled = valor;
  }

  for (const campo of formConclusao.elements) {
    campo.disabled = valor;
  }

  salvar.disabled = valor || !carros.length || !servicos.length;
  adicionar.disabled = valor || !servicos.length;

  for (const botao of document.querySelectorAll(
    "#listaManutencoes button, #servicosSelecionados button"
  )) {
    botao.disabled = valor;
  }
}

async function carregarOpcoes() {
  const [novosCarros, novosServicos] = await Promise.all([
    requisicao("/api/carros"),
    requisicao("/api/servicos")
  ]);

  carros = novosCarros;
  servicos = novosServicos;

  elemento("idCarro").replaceChildren(
    new Option("Selecione o veículo", "")
  );

  for (const carro of carros) {
    elemento("idCarro").add(
      new Option(
        `${carro.placa} — ${carro.modelo} — ${carro.nomeCliente}`,
        carro.idCarro
      )
    );
  }

  elemento("idServico").replaceChildren(
    new Option("Selecione o serviço", "")
  );

  for (const servico of servicos) {
    elemento("idServico").add(
      new Option(servico.nome, servico.idServico)
    );
  }

  definirOcupado(ocupado);
}

function mostrarSelecionados() {
  const listaServicos = elemento("servicosSelecionados");
  listaServicos.replaceChildren();

  for (const servico of selecionados) {
    const item = document.createElement("li");
    const texto = document.createElement("span");
    const remover = document.createElement("button");

    texto.textContent =
      `${servico.nome} — ${moeda(servico.valorMaoObra)}`;

    remover.type = "button";
    remover.textContent = "Remover";
    remover.disabled = ocupado;

    remover.addEventListener("click", () => {
      selecionados = selecionados.filter(
        (s) => s.idServico !== servico.idServico
      );
      mostrarSelecionados();
    });

    item.append(texto, remover);
    listaServicos.appendChild(item);
  }

  // Soma em centavos para evitar imprecisões na exibição.
  const totalCentavos = selecionados.reduce(
    (soma, servico) =>
      soma + Math.round(Number(servico.valorMaoObra) * 100),
    0
  );

  elemento("total").textContent =
    `Total de mão de obra: ${moeda(totalCentavos / 100)}`;
}

adicionar.addEventListener("click", () => {
  if (ocupado) return;

  const id = Number(elemento("idServico").value);
  const servico = servicos.find((s) => s.idServico === id);
  const campoValor = elemento("valorMaoObra");
  const valor = campoValor.value;

  if (!servico) {
    mensagem.textContent = "Selecione um serviço.";
    return;
  }

  if (
    !valor ||
    !campoValor.checkValidity() ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(valor)
  ) {
    mensagem.textContent = "Informe um valor de mão de obra válido.";
    campoValor.reportValidity();
    return;
  }

  if (selecionados.some((s) => s.idServico === id)) {
    mensagem.textContent = "Esse serviço já foi adicionado.";
    return;
  }

  selecionados.push({
    idServico: id,
    nome: servico.nome,
    valorMaoObra: Number(valor).toFixed(2)
  });

  elemento("idServico").value = "";
  campoValor.value = "";
  mensagem.textContent = "";

  mostrarSelecionados();
});

elemento("idCarro").addEventListener("change", () => {
  const carro = carros.find(
    (c) => c.idCarro === Number(elemento("idCarro").value)
  );

  elemento("kmAtual").value = carro ? carro.quilometragem : "";
  elemento("kmAtual").min = carro ? carro.quilometragem : 0;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (ocupado) return;

  if (!selecionados.length) {
    mensagem.textContent = "Adicione pelo menos um serviço.";
    return;
  }

  const dados = {
    idCarro: Number(elemento("idCarro").value),
    dataManutencao: elemento("dataManutencao").value,
    kmAtual: Number(elemento("kmAtual").value),
    observacoes: elemento("observacoes").value.trim(),
    servicos: selecionados.map((s) => ({
      idServico: s.idServico,
      valorMaoObra: s.valorMaoObra
    }))
  };

  definirOcupado(true);
  mensagem.textContent = "Salvando...";

  try {
    const resultado = await requisicao(
      idEmEdicao ? `/api/manutencoes/${idEmEdicao}` : "/api/manutencoes",
      opcoesJson(idEmEdicao ? "PUT" : "POST", dados)
    );

    idEmEdicao = null;
    form.reset();
    elemento("dataManutencao").value = hojeLocal();
    elemento("kmAtual").min = 0;
    selecionados = [];
    mostrarSelecionados();

    elemento("avisoPagina").textContent = resultado.mensagem;
    modalCadastro.fechar();
    await carregarManutencoes();
  } catch (error) {
    mensagem.textContent = error.message;
    elemento("avisoPagina").textContent = error.message;
  } finally {
    definirOcupado(false);
  }
});

async function iniciarTrabalho(manutencao) {
  if (ocupado) return;

  definirOcupado(true);

  try {
    const resultado = await requisicao(
      `/api/manutencoes/${manutencao.idManutencao}/status`,
      opcoesJson("PATCH", { status: "em_andamento" })
    );

    elemento("avisoPagina").textContent = resultado.mensagem;
    await carregarManutencoes();
  } catch (error) {
    mensagem.textContent = error.message;
    elemento("avisoPagina").textContent = error.message;
  } finally {
    definirOcupado(false);
  }
}

async function abrirConclusao(manutencao) {
  if (ocupado) return;

  definirOcupado(true);

  try {
    const carro = await requisicao(
      `/api/carros/${manutencao.idCarro}`
    );

    manutencaoConclusao = manutencao;
    formConclusao.reset();

    const kmMinima = Math.max(
      Number(carro.quilometragem),
      Number(manutencao.kmAtual)
    );

    elemento("idConclusao").textContent =
      `#${manutencao.idManutencao}`;

    elemento("dataConclusao").value = hojeLocal();
    elemento("dataConclusao").max = hojeLocal();
    elemento("kmConclusao").value = kmMinima;
    elemento("kmConclusao").min = kmMinima;
    elemento("mensagemConclusao").textContent = "";

    modalConclusao.abrir();
    painelConclusao.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  } catch (error) {
    mensagem.textContent = error.message;
    elemento("avisoPagina").textContent = error.message;
  } finally {
    definirOcupado(false);
  }
}

formConclusao.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (ocupado || !manutencaoConclusao) return;

  definirOcupado(true);
  elemento("mensagemConclusao").textContent = "Finalizando...";

  try {
    const resultado = await requisicao(
      `/api/manutencoes/${manutencaoConclusao.idManutencao}/status`,
      opcoesJson("PATCH", {
        status: "finalizado",
        dataManutencao: elemento("dataConclusao").value,
        kmAtual: Number(elemento("kmConclusao").value),
        tempoMinutos: Number(elemento("tempoMinutos").value)
      })
    );

    modalConclusao.fechar();
    manutencaoConclusao = null;
    elemento("avisoPagina").textContent = resultado.mensagem;

    await carregarManutencoes();

    // Atualiza os valores locais sem trocar a seleção do formulário.
    try {
      carros = await requisicao("/api/carros");
    } catch {
      mensagem.textContent +=
        " Atualize a página para recarregar os veículos.";
    }
  } catch (error) {
    elemento("mensagemConclusao").textContent = error.message;
  } finally {
    definirOcupado(false);
  }
});

elemento("cancelarConclusao").addEventListener("click", () => {
  modalConclusao.fechar();
  manutencaoConclusao = null;
});

async function carregarManutencoes() {
  const consultaAtual = ++numeroConsulta;
  const filtro = elemento("filtroStatus").value;

  statusLista.textContent = "Carregando...";
  lista.replaceChildren();

  try {
    const registros = await requisicao(
      `/api/manutencoes${filtro ? `?status=${encodeURIComponent(filtro)}` : ""}`
    );

    if (consultaAtual !== numeroConsulta) return;

    statusLista.textContent =
      `${registros.length} manutenção(ões) encontrada(s).`;

    for (const manutencao of registros) {
      const linha = document.createElement("tr");

      const valores = [
        manutencao.idManutencao,
        `${manutencao.placa} — ${manutencao.modelo}`,
        manutencao.nomeCliente,
        formatarData(manutencao.dataManutencao),
        nomesStatus[manutencao.status] || manutencao.status,
        moeda(manutencao.totalMaoObra)
      ];

      for (const valor of valores) {
        const celula = document.createElement("td");
        celula.textContent = valor;
        linha.appendChild(celula);
      }

      const acoes = document.createElement("td");
      const detalhes = document.createElement("button");
      detalhes.type = "button";
      detalhes.textContent = "Detalhes";
      detalhes.disabled = ocupado;
      detalhes.setAttribute("aria-label", `Ver detalhes da manutenção ${manutencao.idManutencao}`);
      detalhes.addEventListener("click", () => abrirDetalhesManutencao(manutencao.idManutencao));
      acoes.appendChild(detalhes);
      if (["esperando_iniciar", "em_andamento"].includes(manutencao.status)) {
        const editar = document.createElement("button");
        editar.type = "button";
        editar.textContent = "Editar";
        editar.disabled = ocupado;
        editar.addEventListener("click", () => abrirEdicaoManutencao(manutencao.idManutencao));
        acoes.appendChild(editar);
      }

      if (manutencao.status !== "finalizado") {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.disabled = ocupado;

        if (manutencao.status === "esperando_iniciar") {
          botao.textContent = "Iniciar";
          botao.addEventListener(
            "click", () => iniciarTrabalho(manutencao)
          );
        } else if (manutencao.status === "em_andamento") {
          botao.textContent = "Finalizar";
          botao.addEventListener(
            "click", () => abrirConclusao(manutencao)
          );
        }

        acoes.appendChild(botao);
      } else {
        const concluido = document.createElement("span");
        concluido.textContent = "Concluído";
        acoes.appendChild(concluido);
      }

      linha.appendChild(acoes);
      lista.appendChild(linha);
    }
  } catch (error) {
    if (consultaAtual === numeroConsulta) {
      statusLista.textContent = error.message;
    }
  }
}

elemento("formFiltro").addEventListener("submit", (event) => {
  event.preventDefault();
  carregarManutencoes();
});

async function iniciar() {
  elemento("dataManutencao").value = hojeLocal();

  try {
    await carregarOpcoes();

    if (!carros.length || !servicos.length) {
      elemento("avisoPagina").textContent =
        "Cadastre pelo menos um veículo e um serviço para continuar.";
    }
  } catch (error) {
    mensagem.textContent = error.message;
    elemento("avisoPagina").textContent = error.message;
  }

  await carregarManutencoes();
}

iniciar();
const modalCadastro = configurarModal("modalCadastro", () => ocupado);
const modalConclusao = configurarModal("painelConclusao", () => ocupado);
elemento("novoCadastro").addEventListener("click", async () => {
  if (ocupado) return;
  idEmEdicao = null;
  elemento("tituloCadastro").textContent = "Registrar trabalho";
  salvar.textContent = "Registrar manutenção";
  form.reset();
  elemento("dataManutencao").value = hojeLocal();
  elemento("kmAtual").min = 0;
  selecionados = [];
  mostrarSelecionados();
  mensagem.textContent = "";
  modalCadastro.abrir();
  definirOcupado(true);
  try {
    await carregarOpcoes();
    if (!carros.length || !servicos.length) {
      mensagem.textContent = "Cadastre pelo menos um veículo e um serviço para continuar.";
    }
  } catch (error) {
    mensagem.textContent = error.message;
  } finally {
    definirOcupado(false);
  }
});

const modalDetalhesManutencao = configurarModal("modalDetalhesManutencao", () => false);
let consultaDetalhesManutencao = 0;
elemento("modalDetalhesManutencao").addEventListener("close", () => {
  consultaDetalhesManutencao++;
});

async function abrirDetalhesManutencao(id) {
  const consulta = ++consultaDetalhesManutencao;
  const conteudo = elemento("conteudoDetalhesManutencao");
  conteudo.textContent = "Carregando informações da manutenção...";
  modalDetalhesManutencao.abrir();
  try {
    const registro = await requisicao(`/api/manutencoes/${id}`);
    if (consulta !== consultaDetalhesManutencao) return;

    const finalizado = registro.status === "finalizado";
    const dados = [
      ["Código da manutenção", registro.idManutencao],
      ["Veículo", [registro.placa, registro.marca, registro.modelo].filter(Boolean).join(" — ")],
      ["Cliente responsável atual", registro.nomeCliente],
      ["Status", nomesStatus[registro.status] || registro.status],
      [finalizado ? "Data de conclusão" : "Data prevista", formatarData(registro.dataManutencao)],
      ["Quilometragem informada (km)", registro.kmAtual == null ? null : Number(registro.kmAtual).toLocaleString("pt-BR")],
      ["Duração do trabalho (minutos)", finalizado ? registro.tempoMinutos : "Disponível após a finalização"],
      ["Observações", registro.observacoes]
    ];
    const dl = document.createElement("dl");
    for (const [rotulo, valor] of dados) {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = rotulo;
      dt.style.fontWeight = "bold";
      dd.textContent = valor == null || valor === "" ? "Não informado" : String(valor);
      dd.style.cssText = "margin:4px 0 16px;overflow-wrap:anywhere;white-space:pre-wrap";
      dl.append(dt, dd);
    }
    const titulo = document.createElement("h3");
    titulo.textContent = "Serviços e mão de obra";
    const listaServicos = document.createElement("ul");
    let centavos = 0;
    for (const servico of registro.servicos || []) {
      const item = document.createElement("li");
      item.textContent = `${servico.nome} — ${moeda(servico.valorMaoObra)}`;
      listaServicos.appendChild(item);
      centavos += Math.round(Number(servico.valorMaoObra) * 100);
    }
    if (!listaServicos.childElementCount) {
      const item = document.createElement("li");
      item.textContent = "Nenhum serviço registrado.";
      listaServicos.appendChild(item);
    }
    const total = document.createElement("p");
    total.textContent = `Total de mão de obra: ${moeda(centavos / 100)}`;
    conteudo.replaceChildren(dl, titulo, listaServicos, total);
  } catch (error) {
    if (consulta === consultaDetalhesManutencao) conteudo.textContent = error.message;
  }
}

async function abrirEdicaoManutencao(id) {
  if (ocupado) return;
  definirOcupado(true);
  elemento("avisoPagina").textContent = "Carregando manutenção...";
  try {
    await carregarOpcoes();
    const registro = await requisicao(`/api/manutencoes/${id}`);
    if (!["esperando_iniciar", "em_andamento"].includes(registro.status)) {
      throw new Error("Esta manutenção já foi finalizada e não pode ser editada.");
    }
    idEmEdicao = id;
    form.reset();
    elemento("idCarro").value = registro.idCarro;
    elemento("dataManutencao").value = registro.dataManutencao.slice(0, 10);
    const carro = carros.find(c => c.idCarro === registro.idCarro);
    elemento("kmAtual").min = carro ? carro.quilometragem : 0;
    elemento("kmAtual").value = registro.kmAtual;
    elemento("observacoes").value = registro.observacoes || "";
    selecionados = registro.servicos.map(s => ({
      idServico: s.idServico, nome: s.nome,
      valorMaoObra: Number(s.valorMaoObra).toFixed(2)
    }));
    mostrarSelecionados();
    elemento("tituloCadastro").textContent = `Editar manutenção #${id}`;
    salvar.textContent = "Salvar alterações";
    mensagem.textContent = "Para alterar o valor de um serviço, remova-o da lista e adicione novamente com o novo valor.";
    elemento("avisoPagina").textContent = "";
    modalCadastro.abrir();
  } catch (error) {
    elemento("avisoPagina").textContent = error.message;
  } finally {
    definirOcupado(false);
  }
}

const elemento = (id) => document.getElementById(id);

const nomesStatus = {
  esperando_iniciar: "Esperando iniciar",
  em_andamento: "Em andamento",
  finalizado: "Finalizado"
};

let consultaAtual = 0;
let detalheAtual = 0;
const modalDetalhes = configurarModal("detalhes", () => false);
elemento("detalhes").addEventListener("close", () => { detalheAtual++; });

function moeda(valor) {
  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function dataFormatada(valor) {
  if (!valor) return "";

  const [ano, mes, dia] = valor.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

async function requisicao(url) {
  const resposta = await fetch(url);
  if (!(resposta.headers.get("content-type") || "").includes("application/json")) throw new Error("A API não foi carregada. Confira o backend e reinicie o servidor.");
  const dados = await resposta.json();

  if (!resposta.ok) {
    throw new Error(dados.mensagem || "Não foi possível consultar.");
  }

  return dados;
}

function adicionarParagrafo(destino, texto) {
  const paragrafo = document.createElement("p");
  paragrafo.textContent = texto;
  destino.appendChild(paragrafo);
}

function limparDetalhes() {
  detalheAtual++;
  modalDetalhes.fechar();
  elemento("conteudoDetalhes").replaceChildren();
}

async function mostrarDetalhes(id) {
  const numero = ++detalheAtual;
  const conteudo = elemento("conteudoDetalhes");

  elemento("tituloDetalhes").textContent = `Detalhes do atendimento #${id}`;
  modalDetalhes.abrir();
  conteudo.textContent = "Carregando detalhes...";

  try {
    const registro = await requisicao(`/api/manutencoes/${id}`);

    if (numero !== detalheAtual) return;

    conteudo.replaceChildren();

    adicionarParagrafo(
      conteudo,
      `Veículo: ${registro.placa} — ${registro.marca} ${registro.modelo}`
    );

    adicionarParagrafo(
      conteudo,
      `Cliente responsável atual: ${registro.nomeCliente}`
    );

    adicionarParagrafo(
      conteudo,
      `Status: ${nomesStatus[registro.status] || registro.status}`
    );

    const rotuloData = registro.status === "finalizado"
      ? "Conclusão"
      : "Data prevista";

    adicionarParagrafo(
      conteudo,
      `${rotuloData}: ${dataFormatada(registro.dataManutencao)}`
    );

    adicionarParagrafo(
      conteudo,
      `Quilometragem: ${Number(registro.kmAtual).toLocaleString("pt-BR")} km`
    );

    if (registro.status === "finalizado") {
      adicionarParagrafo(
        conteudo,
        `Duração: ${registro.tempoMinutos} minutos`
      );
    }

    adicionarParagrafo(
      conteudo,
      `Observações: ${registro.observacoes || "Não informadas"}`
    );

    const titulo = document.createElement("h3");
    titulo.textContent = "Serviços";
    conteudo.appendChild(titulo);

    const lista = document.createElement("ul");
    let totalCentavos = 0;

    for (const servico of registro.servicos) {
      const item = document.createElement("li");
      item.textContent =
        `${servico.nome} — Mão de obra: ${moeda(servico.valorMaoObra)}`;

      lista.appendChild(item);

      totalCentavos += Math.round(
        Number(servico.valorMaoObra) * 100
      );
    }

    conteudo.appendChild(lista);

    adicionarParagrafo(
      conteudo,
      `Total de mão de obra: ${moeda(totalCentavos / 100)}`
    );


  } catch (error) {
    if (numero === detalheAtual) {
      conteudo.textContent = error.message;
    }
  }
}

elemento("formConsulta").addEventListener("submit", async (event) => {
  event.preventDefault();

  const numero = ++consultaAtual;
  const idCarro = elemento("veiculo").value;
  const somenteFinalizadas = elemento("somenteFinalizadas").checked;
  const lista = elemento("listaHistorico");

  limparDetalhes();
  lista.replaceChildren();
  elemento("mensagem").textContent = "Consultando...";

  try {
    const registros = await requisicao(
      `/api/manutencoes/carro/${idCarro}`
    );

    if (numero !== consultaAtual) return;

    const filtrados = somenteFinalizadas
      ? registros.filter((item) => item.status === "finalizado")
      : registros;

    elemento("mensagem").textContent =
      `${filtrados.length} atendimento(s) encontrado(s).`;

    for (const registro of filtrados) {
      const linha = document.createElement("tr");

      const valores = [
        registro.idManutencao,
        dataFormatada(registro.dataManutencao),
        `${Number(registro.kmAtual).toLocaleString("pt-BR")} km`,
        nomesStatus[registro.status] || registro.status,
        moeda(registro.totalMaoObra)
      ];

      for (const valor of valores) {
        const celula = document.createElement("td");
        celula.textContent = valor;
        linha.appendChild(celula);
      }

      const acoes = document.createElement("td");
      const botao = document.createElement("button");

      botao.type = "button";
      botao.textContent = "Detalhes";
      botao.addEventListener(
        "click",
        () => mostrarDetalhes(registro.idManutencao)
      );

      acoes.appendChild(botao);
      linha.appendChild(acoes);
      lista.appendChild(linha);
    }
  } catch (error) {
    if (numero === consultaAtual) {
      elemento("mensagem").textContent = error.message;
    }
  }
});

function invalidarConsulta() {
  consultaAtual++;
  limparDetalhes();
  elemento("listaHistorico").replaceChildren();
  elemento("mensagem").textContent =
    "Clique em Consultar histórico para aplicar a seleção.";
}

elemento("veiculo").addEventListener("change", invalidarConsulta);
elemento("somenteFinalizadas").addEventListener(
  "change",
  invalidarConsulta
);

async function iniciar() {
  try {
    const carros = await requisicao("/api/carros");
    const select = elemento("veiculo");

    select.replaceChildren(
      new Option("Selecione o veículo", "")
    );

    for (const carro of carros) {
      select.add(
        new Option(
          `${carro.placa} — ${carro.modelo}`,
          carro.idCarro
        )
      );
    }

    elemento("consultar").disabled = !carros.length;

    if (!carros.length) {
      elemento("mensagem").textContent =
        "Cadastre um veículo para consultar seu histórico.";
    }
  } catch (error) {
    elemento("mensagem").textContent = error.message;
  }
}

let gerandoPdf = false;
function atualizarBotaoPdf() {
  elemento("gerarPdf").disabled = gerandoPdf || !elemento("veiculo").value;
}
elemento("veiculo").addEventListener("change", atualizarBotaoPdf);
elemento("gerarPdf").addEventListener("click", async () => {
  const idCarro = elemento("veiculo").value;
  if (!idCarro || gerandoPdf) return;
  // Abre na ação do usuário, antes das consultas, para evitar bloqueio de pop-up.
  const janela = window.open("about:blank", "_blank");
  if (!janela) {
    elemento("mensagem").textContent = "Permita pop-ups para este site e clique novamente em Gerar PDF."; return;
  }
  janela.opener = null;
  janela.document.title = "Preparando relatório";
  janela.document.body.textContent = "Carregando o histórico completo do veículo...";
  gerandoPdf = true; atualizarBotaoPdf();
  elemento("veiculo").disabled = true;
  elemento("mensagem").textContent = "Preparando o relatório...";
  try {
    const [carro, registros] = await Promise.all([
      requisicao(`/api/carros/${idCarro}`),
      requisicao(`/api/manutencoes/carro/${idCarro}`)
    ]);
    const finalizadas = registros.filter(r => r.status === "finalizado");
    if (!finalizadas.length) throw new Error("Este veículo não possui manutenções finalizadas para o relatório.");
    const detalhes = [];
    // Limita as consultas simultâneas para não sobrecarregar o banco.
    for (let i = 0; i < finalizadas.length; i += 4) {
      if (janela.closed) throw new Error("A janela do relatório foi fechada. Gere novamente quando desejar.");
      detalhes.push(...await Promise.all(finalizadas.slice(i, i + 4).map(r => requisicao(`/api/manutencoes/${r.idManutencao}`))));
    }
    if (detalhes.some(r => r.status !== "finalizado")) throw new Error("O histórico mudou durante a consulta. Atualize e gere novamente.");
    if (janela.closed) throw new Error("A janela do relatório foi fechada.");
    const html = RelatorioManutencao.gerarHtml(carro, detalhes);
    janela.document.open(); janela.document.write(html); janela.document.close();
    janela.document.getElementById("imprimirRelatorio").addEventListener("click", () => janela.print());
    janela.document.getElementById("fecharRelatorio").addEventListener("click", () => janela.close());
    janela.focus();
    elemento("mensagem").textContent = "Relatório aberto. Clique em Imprimir / Salvar PDF e escolha Salvar como PDF.";
  } catch (error) {
    elemento("mensagem").textContent = error.message;
    if (!janela.closed) janela.document.body.textContent = `Não foi possível gerar o relatório: ${error.message}. Feche esta aba e tente novamente.`;
  } finally {
    gerandoPdf = false; elemento("veiculo").disabled = false; atualizarBotaoPdf();
  }
});
iniciar();
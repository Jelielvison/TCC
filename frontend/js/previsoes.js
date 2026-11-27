const el = id => document.getElementById(id);
const rotulos = { tipo_uso_pendente: "Definir uso do veículo", servico_pendente: "Configurar serviço", atrasada: "Atrasada", limite: "No limite", em_dia: "Em dia", proxima: "Próxima — até 30 dias", limite_atingido: "Limite atingido", confirmar_quilometragem: "Confirmar quilometragem", sem_historico: "Sem histórico finalizado", dados_inconsistentes: "Conferir dados" };



let consultaAtual = 0;

const modalPrevisao = configurarModal("modalPrevisao", () => false);
const numero = n => n == null ? "—" : Number(n).toLocaleString("pt-BR");
const data = s => s ? s.slice(0, 10).split("-").reverse().join("/") : "—";
async function api(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  if (!(resposta.headers.get("content-type") || "").includes("application/json")) throw new Error("A API de previsões não foi encontrada. Confira os arquivos do backend e reinicie o servidor.");
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.mensagem || "Não foi possível concluir a operação.");
  return dados;
}
function mostrarDetalhes(p) {
  const dl = document.createElement("dl");
  const campos = [
    ["Veículo", `${p.placa} — ${p.modelo}`], ["Cliente responsável atual", p.nomeCliente], ["Serviço", p.nomeServico],
    ["Situação", rotulos[p.situacaoExibida] || rotulos[p.situacao]], ["Explicação", p.pendencia?.motivo || p.motivo],
    ["Dias de atraso por tempo", numero(p.pendencia?.diasAtraso ?? 0)], ["Km excedidos pela leitura", numero(p.pendencia?.kmExcedidos ?? 0)],
    ["Última realização finalizada", data(p.dataUltimaManutencao)], ["Quilometragem da última realização", numero(p.kmUltimaManutencao)],
    ["Quilometragem atual registrada", numero(p.quilometragem)], ["Data da leitura considerada", data(p.dataLeitura)],
    ["Média mensal informada (km)", numero(p.mediaKmMensalConsiderada)],
    ["Tipo de uso considerado", p.tipoUsoConsiderado],
    ["Intervalos de referência", `${numero(p.intervaloKmAplicado)} km ou ${numero(p.intervaloMesesAplicado)} meses`],
    ["Intervalo cidade (km)", numero(p.intervaloKmCidade)], ["Intervalo rural (km)", numero(p.intervaloKmRural)], ["Intervalo rodovia (km)", numero(p.intervaloKmRodovia)], ["Fonte", p.fonteReferencia || "Não informada"], ["Quilometragem limite", numero(p.kmLimite)],
    ["Quilômetros restantes pela leitura", numero(p.kmRestantes)], ["Prazo por tempo", data(p.dataLimiteTempo)],
    ["Data estimada pelo uso", data(p.dataEstimadaKm)], ["Primeira data prevista", data(p.dataEstimada)], ["Regra aplicada", p.regraAplicada]
  ];
  for (const [rotulo, valor] of campos) {
    const dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = rotulo; dt.style.fontWeight = "bold";
    dd.textContent = valor ?? "—"; dd.style.cssText = "margin:4px 0 14px;overflow-wrap:anywhere";
    dl.append(dt, dd);
  }
  el("detalhesPrevisao").replaceChildren(dl); modalPrevisao.abrir();
}
async function carregar() {
  const consulta = ++consultaAtual;
  el("resumoSituacoes").textContent = "Atualizando resumo...";
  el("statusLista").textContent = "Calculando previsões..."; el("listaPrevisoes").replaceChildren();
  try {
    const id = el("filtroCarro").value;
    const resultado = await api(`/api/previsoes${id ? `?idCarro=${encodeURIComponent(id)}` : ""}`);
    if (consulta !== consultaAtual) return;
    const filtro = el("filtroSituacao").value;
    const calculadas = resultado.previsoes.map(p => {
      const pendencia = classificarPendencia(p, resultado.dataCalculo);
      const situacaoExibida = pendencia?.grupo === "confirmar" ? "confirmar_quilometragem" : pendencia?.grupo || p.situacao;
      return { ...p, pendencia, situacaoExibida };
    });
    const contar = situacao => calculadas.filter(p => p.situacaoExibida === situacao).length;
    el("resumoSituacoes").textContent = `${contar("atrasada")} serviço(s) atrasado(s) • ${contar("limite")} no limite • ${contar("proxima")} próximo(s) em até 30 dias • ${contar("confirmar_quilometragem")} para confirmar quilometragem. Resumo do veículo selecionado.`;
    const previsoes = calculadas.filter(p => !filtro || p.situacaoExibida === filtro);
    el("statusLista").textContent = `${previsoes.length} previsão(ões). Cálculo em ${data(resultado.dataCalculo)}.`;
    if (!resultado.previsoes.length) el("statusLista").textContent += " Finalize um serviço para este veículo e configure os intervalos no cadastro de serviços.";
    for (const p of previsoes) {
      const linha = document.createElement("tr");
      for (const valor of [`${p.placa} — ${p.modelo}`, p.nomeServico, numero(p.kmLimite), data(p.dataEstimada), rotulos[p.situacaoExibida] || rotulos[p.situacao], `${numero(p.pendencia?.diasAtraso ?? 0)} dia(s)`, `${numero(p.pendencia?.kmExcedidos ?? 0)} km`]) {
        const td = document.createElement("td"); td.textContent = valor; linha.appendChild(td);
      }
      const acoes = document.createElement("td");
      for (const [nome, acao] of [["Detalhes", () => mostrarDetalhes(p)]]) {
        const b = document.createElement("button"); b.type = "button"; b.textContent = nome; b.addEventListener("click", acao); acoes.appendChild(b);
      }
      linha.appendChild(acoes); el("listaPrevisoes").appendChild(linha);
    }
  } catch (error) { if (consulta === consultaAtual) { el("statusLista").textContent = error.message; el("resumoSituacoes").textContent = "Resumo indisponível."; } }
}
el("formFiltro").addEventListener("submit", e => { e.preventDefault(); carregar(); });
async function iniciar() {
  const filtroInicial = new URLSearchParams(window.location.search).get("situacao");
  if (Array.from(el("filtroSituacao").options).some(o => o.value === filtroInicial)) el("filtroSituacao").value = filtroInicial;
  try {
    const carros = await api("/api/carros");
    for (const carro of carros) el("filtroCarro").add(new Option(`${carro.placa} — ${carro.modelo}`, carro.idCarro));
  } catch (error) { el("avisoPagina").textContent = error.message; }
  await carregar();
}
iniciar();

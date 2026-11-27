const DIA = 86400000;
function lerData(texto) {
  if (typeof texto !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null;
  const valor = new Date(`${texto}T00:00:00Z`);
  return Number.isFinite(valor.getTime()) && valor.toISOString().slice(0, 10) === texto ? valor : null;
}
function formatarData(data) {
  return data && data.getUTCFullYear() <= 9999 ? data.toISOString().slice(0, 10) : null;
}
function somarMeses(texto, meses) {
  const origem = lerData(texto);
  if (!origem) return null;
  const destino = new Date(origem);
  destino.setUTCDate(1);
  destino.setUTCMonth(destino.getUTCMonth() + meses);
  const ultimoDia = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate();
  destino.setUTCDate(Math.min(origem.getUTCDate(), ultimoDia));
  return formatarData(destino);
}
function calcularPrevisao(plano, hoje) {
  const camposPorUso = { urbano: "intervaloKmCidade", rural: "intervaloKmRural", rodoviario: "intervaloKmRodovia" };
  const rotulos = { urbano: "Cidade", rural: "Rural / estrada de chão", rodoviario: "Rodovia / BR" };
  const campoIntervalo = camposPorUso[plano.tipoTrajeto];
  const intervaloKm = campoIntervalo ? Number(plano[campoIntervalo]) : null;
  const meses = Number(plano.intervaloMeses);
  const resultado = {
    ...plano,
    intervaloKmAplicado: intervaloKm,
    intervaloMesesAplicado: meses,
    tipoUsoConsiderado: rotulos[plano.tipoTrajeto] || "Uso predominante não definido",
    fonteReferencia: plano.fonteIntervalos || null,
    kmLimite: null, kmRestantes: null, dataLimiteTempo: null,
    dataEstimadaKm: null, dataEstimada: null,
    situacao: "sem_historico", motivo: "Registre uma realização finalizada deste serviço para calcular a previsão.",
    mediaKmMensalConsiderada: Number(plano.mediaKmMensal),
    regraAplicada: "Intervalo do serviço conforme o uso predominante; prazo comum em meses; primeiro limite atingido."
  };
  if (!lerData(hoje)) throw new Error("Data de cálculo inválida.");
  if (!campoIntervalo) {
    resultado.situacao = "tipo_uso_pendente";
    resultado.motivo = "Edite o veículo e selecione cidade, rural ou rodovia. O uso misto antigo não é convertido automaticamente.";
    return resultado;
  }
  const kmConfigurados = Object.values(camposPorUso).every(c => Number.isInteger(Number(plano[c])) && Number(plano[c]) > 0 && Number(plano[c]) <= 10000000);
  if (!kmConfigurados || !Number.isInteger(meses) || meses < 1 || meses > 1200) {
    resultado.situacao = "servico_pendente";
    resultado.motivo = "Edite o serviço e preencha os três intervalos em km e o prazo comum em meses.";
    return resultado;
  }
  if (!plano.idManutencaoServico || !lerData(plano.dataUltimaManutencao)) return resultado;
  if (plano.dataUltimaManutencao > hoje || Number(plano.kmUltimaManutencao) > Number(plano.quilometragem)) {
    resultado.situacao = "dados_inconsistentes";
    resultado.motivo = "Confira a data e a quilometragem da última manutenção.";
    return resultado;
  }
  resultado.kmLimite = Number(plano.kmUltimaManutencao) + intervaloKm;
  resultado.kmRestantes = resultado.kmLimite - Number(plano.quilometragem);
  resultado.dataLimiteTempo = somarMeses(plano.dataUltimaManutencao, meses);
  const media = Number(plano.mediaKmMensal);
  if (media > 0 && lerData(plano.dataLeitura) && plano.dataLeitura >= plano.dataUltimaManutencao && plano.dataLeitura <= hoje && resultado.kmRestantes > 0) {
    const dias = Math.ceil(resultado.kmRestantes / media * (365.2425 / 12));
    const estimada = new Date(lerData(plano.dataLeitura).getTime() + dias * DIA);
    resultado.dataEstimadaKm = formatarData(estimada);
  }
  if (resultado.kmRestantes <= 0) {
    resultado.dataEstimadaKm = lerData(plano.dataLeitura) && plano.dataLeitura <= hoje
      ? plano.dataLeitura : hoje;
  }
  const datas = [resultado.dataLimiteTempo, resultado.dataEstimadaKm].filter(Boolean).sort();
  resultado.dataEstimada = datas[0] || null;
  const venceuKm = resultado.kmRestantes <= 0;
  const venceuTempo = resultado.dataLimiteTempo && resultado.dataLimiteTempo <= hoje;
  if (venceuKm || venceuTempo) {
    resultado.situacao = "limite_atingido";
    resultado.motivo = venceuKm && venceuTempo ? "Limites de tempo e quilometragem atingidos." : venceuKm ? "Limite de quilometragem atingido pela leitura registrada." : "Prazo por tempo atingido.";
  } else if (resultado.dataEstimadaKm && resultado.dataEstimadaKm <= hoje) {
    resultado.situacao = "confirmar_quilometragem";
    resultado.motivo = "A estimativa de uso aponta vencimento; atualize a leitura para confirmar a quilometragem real.";
  } else if (resultado.dataEstimada) {
    const dias = Math.ceil((lerData(resultado.dataEstimada) - lerData(hoje)) / DIA);
    resultado.situacao = dias <= 30 ? "proxima" : "em_dia";
    resultado.motivo = resultado.dataEstimadaKm
      ? "Projeção pela média mensal informada, usando o intervalo do tipo de uso e comparando com o prazo comum por tempo."
      : "Previsão por tempo. Faltam média mensal positiva ou leitura compatível para estimar por uso.";
  } else {
    resultado.situacao = "dados_inconsistentes";
    resultado.motivo = "Não foi possível calcular uma data dentro do intervalo suportado.";
  }
  return resultado;
}
module.exports = { calcularPrevisao, somarMeses };

const { classificarPendencia } = require("./situacaoManutencao");
function resumirPrevisoes(previsoes, hoje) {
  const totais = { proximas: 0, atrasadas: 0, noLimite: 0, confirmarKm: 0, emDia: 0, dadosPendentes: 0 };
  const prioridades = [];
  for (const p of previsoes) {
    const pendencia = classificarPendencia(p, hoje);
    let situacao = p.situacao, prioridade = 9;
    if (pendencia?.grupo === 'atrasada') { totais.atrasadas++; situacao = 'atrasada'; prioridade = 1; }
    else if (pendencia?.grupo === 'limite') { totais.noLimite++; situacao = 'limite'; prioridade = 2; }
    else if (pendencia?.grupo === 'confirmar') { totais.confirmarKm++; situacao = 'confirmar_quilometragem'; prioridade = 3; }
    else if (p.situacao === 'proxima') { totais.proximas++; prioridade = 4; }
    else if (p.situacao === 'em_dia') { totais.emDia++; }
    else { totais.dadosPendentes++; }
    if (prioridade < 9) prioridades.push({
      placa: p.placa, modelo: p.modelo, nomeCliente: p.nomeCliente, nomeServico: p.nomeServico,
      situacao, prioridade, dataEstimada: p.dataEstimada,
      diasAtraso: pendencia?.diasAtraso || 0, kmExcedidos: pendencia?.kmExcedidos || 0
    });
  }
  prioridades.sort((a, b) => a.prioridade - b.prioridade || b.diasAtraso - a.diasAtraso || b.kmExcedidos - a.kmExcedidos || (a.dataEstimada || '9999').localeCompare(b.dataEstimada || '9999'));
  return { totais, prioridades: prioridades.slice(0, 8), totalPrioridades: prioridades.length };
}
module.exports = { resumirPrevisoes };

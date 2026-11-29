const { classificarPendencia } = require("./situacaoManutencao");
function prepararAlerta(p, hoje) {
  if (!p.idManutencaoServico || !p.idCliente) return null;
  const pendencia = classificarPendencia(p, hoje);
  const tipo = pendencia?.grupo || (p.situacao === "proxima" ? "proxima" : null);
  if (!tipo) return null;
  const data = p.dataEstimada ? p.dataEstimada.split("-").reverse().join("/") : null;
  const partes = {
    atrasada: `Identificamos que o serviço ${p.nomeServico} do veículo ${p.placa} ultrapassou o prazo por tempo ou a quilometragem registrada. Podemos combinar uma avaliação e o agendamento?`,
    limite: `O serviço ${p.nomeServico} do veículo ${p.placa} atingiu o prazo ou a quilometragem limite. Podemos combinar o agendamento?`,
    confirmar: `A previsão de ${p.nomeServico} do veículo ${p.placa} indica que é hora de confirmar o uso atual. Você pode informar a quilometragem para atualizarmos a recomendação?`,
    proxima: `A próxima manutenção de ${p.nomeServico} do veículo ${p.placa} está estimada${data ? ` para ${data}` : " para os próximos 30 dias"}, considerando tempo e uso informado. Podemos confirmar a quilometragem e combinar o atendimento?`
  };
  return {
    tipo, chave: [p.idCarro, p.idServico, p.idManutencaoServico, p.idCliente].join(":"),
    mensagem: `Olá, ${p.nomeCliente}! Aqui é da JM Moura Mecânica Automotiva. ${partes[tipo]}`,
    dados: { ...p, dataCalculo: hoje, motivoNotificacao: pendencia?.motivo || p.motivo }
  };
}
module.exports = { prepararAlerta };

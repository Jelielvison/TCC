// Utiliza apenas os limites calculados a partir de um serviço finalizado.
function classificarPendencia(previsao, hoje) {
  const ignorar = ["sem_historico", "servico_pendente", "tipo_uso_pendente", "dados_inconsistentes"];
  if (ignorar.includes(previsao.situacao)) return null;
  const kmValidos = previsao.kmRestantes != null && Number.isFinite(Number(previsao.kmRestantes));
  const kmExcedidos = kmValidos ? Math.max(0, -Number(previsao.kmRestantes)) : 0;
  const prazo = previsao.dataLimiteTempo;
  const dias = prazo && /^\d{4}-\d{2}-\d{2}$/.test(prazo)
    ? Math.max(0, Math.floor((Date.parse(hoje + "T00:00:00Z") - Date.parse(prazo + "T00:00:00Z")) / 86400000)) : 0;
  const diasAtraso = Number.isFinite(dias) ? dias : 0;
  if (diasAtraso > 0 || kmExcedidos > 0) return {
    grupo: "atrasada", rotulo: "Atrasada", diasAtraso, kmExcedidos,
    motivo: diasAtraso > 0 && kmExcedidos > 0 ? "Prazo por tempo e quilometragem registrados ultrapassados."
      : diasAtraso > 0 ? "Prazo por tempo ultrapassado." : "Quilometragem registrada ultrapassou o limite."
  };
  if (prazo === hoje || (kmValidos && Number(previsao.kmRestantes) === 0)) return {
    grupo: "limite", rotulo: "No limite", diasAtraso: 0, kmExcedidos: 0,
    motivo: "O prazo vence hoje ou a leitura atingiu exatamente a quilometragem limite."
  };
  if (previsao.situacao === "confirmar_quilometragem") return {
    grupo: "confirmar", rotulo: "Confirmar quilometragem", diasAtraso: 0, kmExcedidos: 0,
    motivo: "A projeção de uso atingiu a data estimada. Atualize a leitura para verificar os quilômetros reais."
  };
  return null;
}
if (typeof module !== "undefined" && module.exports) module.exports = { classificarPendencia };

const { agruparPendencias, validarIds } = require("../services/agrupamentoNotificacaoService");
const pool = require("../config/database");
const service = require("../services/notificacaoService");
function tratar(error, res) {
  console.error("Erro nas notificações:", error.code || error.message);
  return res.status(error.status || 500).json({
    mensagem: error.status ? error.message
      : ["ER_BAD_FIELD_ERROR", "ER_NO_SUCH_TABLE"].includes(error.code)
        ? "Execute o script de atualização de notificações no banco."
        : "Não foi possível realizar a operação de notificações."
  });
}
async function sincronizar(req, res) {
  try { return res.json(await service.sincronizar()); } catch (error) { return tratar(error, res); }
}
async function listar(req, res) {
  const status = req.query.status || "pendente";
  if (!["pendente", "contatado", "encerrada", "todas"].includes(status)) return res.status(400).json({ mensagem: "Status inválido." });
  try {
    const [linhas] = await pool.execute(`SELECT n.idNotificacao, n.dataGeracao, n.status, n.dataContato,
      n.mensagem, n.tipo, n.dadosCalculo, n.observacaoContato, n.dataEncerramento,
      n.Carro_idCarro AS idCarro, n.Cliente_idCliente AS idCliente, ca.placa, ca.modelo, cl.nome AS nomeCliente, cl.telefone, cl.email, s.nome AS nomeServico
      FROM Notificacao n INNER JOIN Carro ca ON ca.idCarro = n.Carro_idCarro
      INNER JOIN Cliente cl ON cl.idCliente = n.Cliente_idCliente
      INNER JOIN Servico s ON s.idServico = n.Servico_idServico
      WHERE n.Manutencao_Servico_idManutencaoServico IS NOT NULL ${status === "todas" ? "" : "AND n.status = ?"}
      ORDER BY CASE n.tipo WHEN 'atrasada' THEN 1 WHEN 'limite' THEN 2 WHEN 'confirmar' THEN 3 ELSE 4 END,
        n.dataGeracao DESC, n.idNotificacao DESC`, status === "todas" ? [] : [status]);
    return res.json(agruparPendencias(linhas.map(l => ({ ...l, dadosCalculo: typeof l.dadosCalculo === "string" ? JSON.parse(l.dadosCalculo) : l.dadosCalculo }))));
  } catch (error) { return tratar(error, res); }
}
async function contato(req, res) {
  const id = Number(req.params.id), body = req.body || {};
  const mensagem = typeof body.mensagem === "string" ? body.mensagem.trim() : "";
  const observacao = typeof body.observacao === "string" ? body.observacao.trim() : "";
  if (!Number.isSafeInteger(id) || id < 1 || !mensagem || mensagem.length > 5000 || observacao.length > 1000) {
    return res.status(400).json({ mensagem: "Informe uma mensagem de até 5.000 caracteres e observação de até 1.000." });
  }
  try { return res.json(await service.registrarContato(id, mensagem, observacao)); } catch (error) { return tratar(error, res); }
}
async function contatoGrupo(req, res) {
  const body = req.body || {};
  const mensagem = typeof body.mensagem === 'string' ? body.mensagem.trim() : '';
  const observacao = typeof body.observacao === 'string' ? body.observacao.trim() : '';
  if (!mensagem || mensagem.length > 5000 || observacao.length > 1000) return res.status(400).json({ mensagem: 'Informe mensagem de até 5.000 caracteres e observação de até 1.000.' });
  try {
    const ids = validarIds(body.idsNotificacoes);
    return res.json(await service.registrarContatoGrupo(ids, mensagem, observacao));
  } catch (error) { return tratar(error, res); }
}
module.exports = { listar, sincronizar, contato, contatoGrupo };

const { registrarGrupoNaConexao } = require("./agrupamentoNotificacaoService");
const pool = require("../config/database");
const { consultarPrevisoes } = require("./consultaPrevisaoService");
const { prepararAlerta } = require("./regraNotificacaoService");
async function comTransacaoSerializada(operacao) {
  const conexao = await pool.getConnection();
  let trava = false;
  try {
    const [linhas] = await conexao.query("SELECT GET_LOCK(SHA2(CONCAT(DATABASE(), ':notificacoes'), 256), 10) AS adquirido");
    if (Number(linhas[0].adquirido) !== 1) { const e = new Error("Outra atualização está em andamento. Tente novamente."); e.status = 409; throw e; }
    trava = true;
    await conexao.beginTransaction();
    const resultado = await operacao(conexao);
    await conexao.commit();
    return resultado;
  } catch (error) {
    await conexao.rollback().catch(console.error);
    throw error;
  } finally {
    if (trava) await conexao.query("SELECT RELEASE_LOCK(SHA2(CONCAT(DATABASE(), ':notificacoes'), 256))").catch(console.error);
    conexao.release();
  }
}
async function sincronizarNaConexao(conexao) {
  const { previsoes, dataCalculo } = await consultarPrevisoes(conexao);
  const alertas = previsoes.map(p => ({ p, alerta: prepararAlerta(p, dataCalculo) })).filter(x => x.alerta);
  // Dentro da transação, encerra pendências antigas e reativa somente os ciclos atuais.
  await conexao.execute(`UPDATE Notificacao SET status = 'encerrada', dataEncerramento = NOW(), dataAtualizacao = NOW()
    WHERE Manutencao_Servico_idManutencaoServico IS NOT NULL AND status = 'pendente'`);
  for (const { p, alerta } of alertas) {
    await conexao.execute(`INSERT INTO Notificacao
      (dataGeracao, status, dataContato, mensagem, Previsao_Manutencao_idPrevisao,
       Carro_idCarro, Servico_idServico, Manutencao_Servico_idManutencaoServico, Cliente_idCliente,
       tipo, dadosCalculo, dataAtualizacao)
      VALUES (NOW(), 'pendente', NULL, ?, NULL, ?, ?, ?, ?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
       mensagem = IF(status = 'contatado', mensagem, VALUES(mensagem)),
       tipo = IF(status = 'contatado', tipo, VALUES(tipo)),
       dadosCalculo = IF(status = 'contatado', dadosCalculo, VALUES(dadosCalculo)),
       dataEncerramento = IF(status = 'contatado', dataEncerramento, NULL),
       dataAtualizacao = NOW(), status = IF(status = 'contatado', status, 'pendente')`,
      [alerta.mensagem, p.idCarro, p.idServico, p.idManutencaoServico, p.idCliente, alerta.tipo, JSON.stringify(alerta.dados)]);
  }
  return { mensagem: "Notificações atualizadas.", ciclosElegiveis: alertas.length };
}
async function sincronizar() {
  return comTransacaoSerializada(sincronizarNaConexao);
}
async function registrarContato(id, mensagem, observacao) {
  return comTransacaoSerializada(async conexao => {
    await sincronizarNaConexao(conexao);
    const [linhas] = await conexao.execute(`SELECT idNotificacao, status FROM Notificacao
      WHERE idNotificacao = ? AND Manutencao_Servico_idManutencaoServico IS NOT NULL FOR UPDATE`, [id]);
    if (!linhas.length) { const e = new Error("Notificação não encontrada."); e.status = 404; throw e; }
    if (linhas[0].status !== "pendente") { const e = new Error("A notificação já foi atendida ou deixou de ser uma pendência atual. Atualize a lista."); e.status = 409; throw e; }
    await conexao.execute(`UPDATE Notificacao SET status = 'contatado', dataContato = NOW(), mensagem = ?,
      observacaoContato = ?, dataAtualizacao = NOW() WHERE idNotificacao = ?`, [mensagem, observacao || null, id]);
    return { mensagem: "Contato registrado com sucesso." };
  });
}
async function registrarContatoGrupo(ids, mensagem, observacao) {
  return comTransacaoSerializada(async conexao => {
    await sincronizarNaConexao(conexao);
    return registrarGrupoNaConexao(conexao, ids, mensagem, observacao);
  });
}
module.exports = { sincronizar, registrarContato, registrarContatoGrupo };

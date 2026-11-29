const pool = require("../config/database");
const { consultarPrevisoes } = require("../services/consultaPrevisaoService");
const { resumirPrevisoes } = require("../services/dashboardService");
async function consultar(req, res) {
  let conexao;
  try {
    conexao = await pool.getConnection(); await conexao.beginTransaction();
    const [cadastros] = await conexao.query(`SELECT
      (SELECT COUNT(*) FROM Cliente) AS clientes,
      (SELECT COUNT(*) FROM Carro) AS veiculos,
      (SELECT COUNT(*) FROM Servico) AS servicos`);
    const [trabalhos] = await conexao.query(`SELECT COUNT(*) AS total,
      COALESCE(SUM(status = 'esperando_iniciar'),0) AS esperando,
      COALESCE(SUM(status = 'em_andamento'),0) AS andamento,
      COALESCE(SUM(status = 'finalizado'),0) AS finalizados FROM Manutencao`);
    const [notificacoes] = await conexao.query(`SELECT
      COUNT(DISTINCT CASE WHEN status = 'pendente' THEN CONCAT(Cliente_idCliente, ':', Carro_idCarro) END) AS pendentes,
      COALESCE(SUM(status = 'contatado'),0) AS contatos
      FROM Notificacao WHERE Manutencao_Servico_idManutencaoServico IS NOT NULL`);
    const previsoes = await consultarPrevisoes(conexao);
    const resumo = resumirPrevisoes(previsoes.previsoes, previsoes.dataCalculo);
    await conexao.commit();
    const numericos = obj => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, Number(v) || 0]));
    return res.json({
      atualizadoEm: new Date().toISOString(), dataCalculo: previsoes.dataCalculo,
      cadastros: numericos(cadastros[0]), trabalhos: numericos(trabalhos[0]),
      notificacoes: numericos(notificacoes[0]), ...resumo
    });
  } catch (error) {
    if (conexao) await conexao.rollback().catch(console.error);
    console.error("Erro no dashboard:", error.code || error.message);
    return res.status(500).json({ mensagem: "Não foi possível carregar o painel. Confira a conexão e as atualizações anteriores do banco." });
  } finally { if (conexao) conexao.release(); }
}
module.exports = { consultar };

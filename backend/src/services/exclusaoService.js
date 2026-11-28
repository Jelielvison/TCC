const pool = require("../config/database");
const entidades = {
  clientes: {
    tabela: "Cliente", chave: "idCliente", nome: "Cliente",
    dependentes: ["DELETE FROM Endereco WHERE Cliente_idCliente = ?"],
    vinculo: "Este cliente possui veículos ou notificações vinculados. Remova ou ajuste esses vínculos antes de excluir."
  },
  carros: {
    tabela: "Carro", chave: "idCarro", nome: "Veículo",
    dependentes: ["DELETE FROM Historico_Quilometragem WHERE Carro_idCarro = ?"],
    vinculo: "Este veículo possui manutenções, planos ou notificações vinculados e não pode ser excluído."
  },
  manutencoes: {
    tabela: "Manutencao", chave: "idManutencao", nome: "Manutenção",
    dependentes: [
      `DELETE FROM Manutencao_Peca WHERE Manutencao_Servico_idManutencaoServico IN
       (SELECT idManutencaoServico FROM Manutencao_Servico WHERE Manutencao_idManutencao = ?)`,
      "DELETE FROM Mecanico_has_Manutencao WHERE Manutencao_idManutencao = ?",
      "DELETE FROM Manutencao_Servico WHERE Manutencao_idManutencao = ?"
    ],
    vinculo: "Esta manutenção é referência de previsões ou notificações e não pode ser excluída. Nenhum dado foi removido."
  },
  servicos: {
    tabela: "Servico", chave: "idServico", nome: "Serviço", dependentes: [],
    vinculo: "Este serviço é utilizado em manutenções, planos ou notificações e não pode ser excluído."
  }
};
function criarExclusao(tipo) {
  const entidade = entidades[tipo];
  if (!entidade) throw new Error("Entidade de exclusão inválida.");
  return async function excluir(req, res) {
    const valor = req.params.id;
    const id = Number(valor);
    if (!/^\d+$/.test(String(valor)) || !Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ mensagem: "ID inválido." });
    }
    let conexao;
    try {
      conexao = await pool.getConnection();
      await conexao.beginTransaction();
      const [registros] = await conexao.execute(
        `SELECT ${entidade.chave} FROM ${entidade.tabela} WHERE ${entidade.chave} = ? FOR UPDATE`, [id]
      );
      if (!registros.length) {
        await conexao.rollback();
        return res.status(404).json({ mensagem: `${entidade.nome}: registro não encontrado.` });
      }
      for (const sql of entidade.dependentes) await conexao.execute(sql, [id]);
      await conexao.execute(`DELETE FROM ${entidade.tabela} WHERE ${entidade.chave} = ?`, [id]);
      await conexao.commit();
      return res.json({ mensagem: `${entidade.nome}: exclusão realizada com sucesso.` });
    } catch (error) {
      if (conexao) await conexao.rollback().catch(console.error);
      if (["ER_ROW_IS_REFERENCED_2", "ER_ROW_IS_REFERENCED"].includes(error.code)) {
        return res.status(409).json({ mensagem: entidade.vinculo });
      }
      console.error(`Erro ao excluir ${tipo}:`, error.code || error.message);
      return res.status(500).json({ mensagem: "Não foi possível excluir o registro. Os dados foram preservados." });
    } finally {
      if (conexao) conexao.release();
    }
  };
}
module.exports = { criarExclusao };

const { consultarPrevisoes } = require("../services/consultaPrevisaoService");
async function listar(req, res) {
  const id = req.query.idCarro;
  if (id !== undefined && (!/^\d+$/.test(String(id)) || !Number.isSafeInteger(Number(id)) || Number(id) < 1)) {
    return res.status(400).json({ mensagem: "ID do veículo inválido." });
  }
  try { return res.json(await consultarPrevisoes(undefined, id)); }
  catch (error) {
    console.error("Erro nas previsões:", error.code || error.message);
    return res.status(500).json({ mensagem: "Não foi possível calcular as previsões. Confira as atualizações do banco." });
  }
}
function planoAntigo(req, res) {
  return res.status(410).json({ mensagem: "Os intervalos agora são definidos no cadastro de serviços, conforme o tipo de uso." });
}
module.exports = { listar, planoAntigo };

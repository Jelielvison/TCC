const { criarExclusao } = require("../services/exclusaoService");
const excluir = criarExclusao("servicos");
const pool = require("../config/database");
const camposKm = ["intervaloKmCidade", "intervaloKmRural", "intervaloKmRodovia"];
function inteiroPositivo(valor, maximo) {
  return ["number", "string"].includes(typeof valor) && String(valor).trim() !== "" &&
    Number.isInteger(Number(valor)) && Number(valor) > 0 && Number(valor) <= maximo;
}
function validar(body) {
  const nome = typeof body.nome === "string" ? body.nome.trim() : "";
  const descricao = typeof body.descricao === "string" ? body.descricao.trim() : "";
  const fonte = typeof body.fonteIntervalos === "string" ? body.fonteIntervalos.trim() : "";
  if (!nome || nome.length > 100) return { erro: "Informe o nome com até 100 caracteres." };
  if (descricao.length > 5000 || fonte.length > 255) return { erro: "Descrição: até 5.000 caracteres. Fonte: até 255." };
  for (const campo of camposKm) {
    if (!inteiroPositivo(body[campo], 10000000)) return { erro: "Informe os três intervalos em quilômetros como inteiros entre 1 e 10.000.000." };
  }
  if (!inteiroPositivo(body.intervaloMeses, 1200)) return { erro: "Informe o prazo comum em meses, entre 1 e 1.200." };
  return { valores: [nome, descricao || null, ...camposKm.map(c => Number(body[c])), Number(body.intervaloMeses), fonte || null] };
}
function tratarErro(error, res) {
  console.error("Erro nos serviços:", error.code || error.message);
  return res.status(500).json({
    mensagem: error.code === "ER_BAD_FIELD_ERROR"
      ? "Execute o script SQL de intervalos por uso antes de utilizar este cadastro."
      : "Não foi possível realizar a operação de serviços."
  });
}
async function cadastrar(req, res) {
  const { erro, valores } = validar(req.body || {});
  if (erro) return res.status(400).json({ mensagem: erro });
  try {
    const [resultado] = await pool.execute(`INSERT INTO Servico
      (nome, descricao, intervaloKmCidade, intervaloKmRural, intervaloKmRodovia, intervaloMeses, fonteIntervalos)
      VALUES (?, ?, ?, ?, ?, ?, ?)`, valores);
    return res.status(201).json({ mensagem: "Serviço cadastrado com sucesso.", idServico: resultado.insertId });
  } catch (error) { return tratarErro(error, res); }
}
async function listar(req, res) {
  const busca = typeof req.query.busca === "string" ? req.query.busca.trim() : "";
  try {
    const [servicos] = await pool.execute(`SELECT idServico, nome, descricao,
      intervaloKmCidade, intervaloKmRural, intervaloKmRodovia, intervaloMeses, fonteIntervalos
      FROM Servico WHERE nome LIKE ? ORDER BY nome, idServico`, [`%${busca}%`]);
    return res.json(servicos);
  } catch (error) { return tratarErro(error, res); }
}
async function editar(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ mensagem: "ID inválido." });
  const { erro, valores } = validar(req.body || {});
  if (erro) return res.status(400).json({ mensagem: erro });
  try {
    const [existentes] = await pool.execute("SELECT idServico FROM Servico WHERE idServico = ?", [id]);
    if (!existentes.length) return res.status(404).json({ mensagem: "Serviço não encontrado." });
    await pool.execute(`UPDATE Servico SET nome = ?, descricao = ?, intervaloKmCidade = ?,
      intervaloKmRural = ?, intervaloKmRodovia = ?, intervaloMeses = ?, fonteIntervalos = ? WHERE idServico = ?`, [...valores, id]);
    return res.json({ mensagem: "Serviço atualizado. As próximas consultas usarão os novos intervalos." });
  } catch (error) { return tratarErro(error, res); }
}
module.exports = { excluir, cadastrar, listar, editar };

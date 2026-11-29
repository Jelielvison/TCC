const pool = require('../config/database');
const { decimal } = require('../services/pecasManutencaoService');
function id(valor) { return /^\d+$/.test(String(valor)) && Number.isSafeInteger(Number(valor)) && Number(valor) > 0; }
function validar(body = {}) {
  const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
  if (!nome || nome.length > 100) {
    const e = new Error('Informe o nome com até 100 caracteres.'); e.status = 400; throw e;
  }
  return [nome];
}
function tratar(e, res) {
  if (e.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ mensagem: 'Esta peça está vinculada a uma manutenção e não pode ser excluída.' });
  if (!e.status) console.error('Erro nas peças:', e.code || e.message);
  return res.status(e.status || 500).json({ mensagem: e.status ? e.message : 'Não foi possível realizar a operação de peças.' });
}
async function listar(req, res) {
  try {
    const busca = typeof req.query.busca === 'string' ? req.query.busca.trim().slice(0, 100) : '';
    const [rows] = await pool.execute('SELECT * FROM Pecas WHERE nome LIKE ? ORDER BY nome, idPecas', [`%${busca}%`]); return res.json(rows);
  } catch (e) { return tratar(e, res); }
}
async function cadastrar(req, res) {
  try {
    const dados = validar(req.body); const [r] = await pool.execute('INSERT INTO Pecas (nome) VALUES (?)', dados);
    return res.status(201).json({ mensagem: 'Peça cadastrada com sucesso.', idPecas: r.insertId });
  } catch (e) { return tratar(e, res); }
}
async function editar(req, res) {
  if (!id(req.params.id)) return res.status(400).json({ mensagem: 'ID inválido.' });
  try {
    const dados = validar(req.body); const [r] = await pool.execute('UPDATE Pecas SET nome = ? WHERE idPecas = ?', [...dados, Number(req.params.id)]);
    if (!r.affectedRows) return res.status(404).json({ mensagem: 'Peça não encontrada.' });
    return res.json({ mensagem: 'Peça atualizada com sucesso.' });
  } catch (e) { return tratar(e, res); }
}
async function excluir(req, res) {
  if (!id(req.params.id)) return res.status(400).json({ mensagem: 'ID inválido.' });
  try {
    const [r] = await pool.execute('DELETE FROM Pecas WHERE idPecas = ?', [Number(req.params.id)]);
    return res.status(r.affectedRows ? 200 : 404).json({ mensagem: r.affectedRows ? 'Peça excluída.' : 'Peça não encontrada.' });
  } catch (e) { return tratar(e, res); }
}
module.exports = { listar, cadastrar, editar, excluir };

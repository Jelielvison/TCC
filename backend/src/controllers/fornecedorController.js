const pool = require('../config/database');

function id(valor) { return /^\d+$/.test(String(valor)) && Number.isSafeInteger(Number(valor)) && Number(valor) > 0; }
function validar(body = {}) {
  const nome = typeof body.nomeLoja === 'string' ? body.nomeLoja.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const telefone = typeof body.telefone === 'string' ? body.telefone.trim() : '';
  if (!nome || nome.length > 100 || email.length > 100 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || telefone.length > 20) {
    const e = new Error('Informe nome da loja (até 100 caracteres), e-mail válido e telefone (até 20 caracteres).'); e.status = 400; throw e;
  }
  return [nome, email || null, telefone || null];
}
function tratar(e, res) {
  if (e.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ mensagem: 'Este fornecedor está vinculado a uma manutenção e não pode ser excluído.' });
  if (!e.status) console.error('Erro nas fornecedores:', e.code || e.message);
  return res.status(e.status || 500).json({ mensagem: e.status ? e.message : 'Não foi possível realizar a operação de fornecedores.' });
}
async function listar(req, res) {
  try {
    const busca = typeof req.query.busca === 'string' ? req.query.busca.trim().slice(0, 100) : '';
    const [rows] = await pool.execute('SELECT * FROM Fornecedor WHERE nomeLoja LIKE ? ORDER BY nomeLoja, idFornecedor', [`%${busca}%`]); return res.json(rows);
  } catch (e) { return tratar(e, res); }
}
async function cadastrar(req, res) {
  try {
    const dados = validar(req.body); const [r] = await pool.execute('INSERT INTO Fornecedor (nomeLoja, email, telefone) VALUES (?, ?, ?)', dados);
    return res.status(201).json({ mensagem: 'Fornecedor cadastrado com sucesso.', idFornecedor: r.insertId });
  } catch (e) { return tratar(e, res); }
}
async function editar(req, res) {
  if (!id(req.params.id)) return res.status(400).json({ mensagem: 'ID inválido.' });
  try {
    const dados = validar(req.body); const [r] = await pool.execute('UPDATE Fornecedor SET nomeLoja = ?, email = ?, telefone = ? WHERE idFornecedor = ?', [...dados, Number(req.params.id)]);
    if (!r.affectedRows) return res.status(404).json({ mensagem: 'Fornecedor não encontrado.' });
    return res.json({ mensagem: 'Fornecedor atualizado com sucesso.' });
  } catch (e) { return tratar(e, res); }
}
async function excluir(req, res) {
  if (!id(req.params.id)) return res.status(400).json({ mensagem: 'ID inválido.' });
  try {
    const [r] = await pool.execute('DELETE FROM Fornecedor WHERE idFornecedor = ?', [Number(req.params.id)]);
    return res.status(r.affectedRows ? 200 : 404).json({ mensagem: r.affectedRows ? 'Fornecedor excluído.' : 'Fornecedor não encontrado.' });
  } catch (e) { return tratar(e, res); }
}
module.exports = { listar, cadastrar, editar, excluir };

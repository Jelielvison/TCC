function erro(mensagem) { const e = new Error(mensagem); e.status = 400; throw e; }
function decimal(valor, casas, inteiros, campo, positivo = false) {
  if (!['string', 'number'].includes(typeof valor) ||
    !new RegExp(`^\\d{1,${inteiros}}(\\.\\d{1,${casas}})?$`).test(String(valor)) ||
    (positivo && Number(valor) <= 0)) erro(`${campo}: informe um valor ${positivo ? 'positivo' : 'não negativo'} com até ${casas} casas decimais.`);
  return Number(valor).toFixed(casas);
}
function validarPecas(pecas) {
  if (pecas === undefined) return undefined;
  if (!Array.isArray(pecas) || pecas.length > 100) erro('Informe uma lista de até 100 peças por serviço.');
  const ids = new Set();
  return pecas.map(p => {
    if (!p || typeof p.idPecas === 'boolean' || !Number.isSafeInteger(Number(p.idPecas)) || Number(p.idPecas) <= 0) erro('Selecione uma peça válida.');
    const idPecas = Number(p.idPecas);
    if (ids.has(idPecas)) erro('A peça está repetida no mesmo serviço. Ajuste a quantidade.');
    ids.add(idPecas);
    const fornecedorId = p.Fornecedor_idFornecedor == null || p.Fornecedor_idFornecedor === '' ? null : Number(p.Fornecedor_idFornecedor);
    if (fornecedorId !== null && (typeof p.Fornecedor_idFornecedor === 'boolean' || !Number.isSafeInteger(fornecedorId) || fornecedorId <= 0)) erro('Fornecedor inválido.');
    return {
      Fornecedor_idFornecedor: fornecedorId, idPecas, quantidade: decimal(p.quantidade, 3, 7, 'Quantidade', true),
      custoUnitario: decimal(p.custoUnitario, 2, 8, 'Custo unitário'),
      valorUnitario: decimal(p.valorUnitario, 2, 8, 'Preço unitário')
    };
  });
}
async function salvarPecas(conexao, idServicoManutencao, pecas) {
  if (pecas === undefined) return; // Clientes antigos da API preservam as peças na edição.
  for (const p of pecas) {
    const [rows] = await conexao.execute('SELECT idPecas FROM Pecas WHERE idPecas = ?', [p.idPecas]);
    if (!rows.length) erro(`Peça ${p.idPecas} não encontrada.`);
    if (p.Fornecedor_idFornecedor != null) {
      const [fornecedores] = await conexao.execute('SELECT idFornecedor FROM Fornecedor WHERE idFornecedor = ?', [p.Fornecedor_idFornecedor]);
      if (!fornecedores.length) erro('Fornecedor não encontrado.');
    }
  }
  await conexao.execute('DELETE FROM Manutencao_Peca WHERE Manutencao_Servico_idManutencaoServico = ?', [idServicoManutencao]);
  for (const p of pecas) await conexao.execute(
    `INSERT INTO Manutencao_Peca (Manutencao_Servico_idManutencaoServico, Pecas_idPecas, quantidade, custoUnitario, valorUnitario, Fornecedor_idFornecedor) VALUES (?, ?, ?, ?, ?, ?)`,
    [idServicoManutencao, p.idPecas, p.quantidade, p.custoUnitario, p.valorUnitario, p.Fornecedor_idFornecedor ?? null]);
}
module.exports = { decimal, validarPecas, salvarPecas };

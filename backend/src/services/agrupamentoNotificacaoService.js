const rotulos = { atrasada: 'atrasada', limite: 'limite atingido', confirmar: 'confirmar quilometragem', proxima: 'prevista para os próximos 30 dias' };
function agruparPendencias(linhas) {
  const grupos = new Map(), historico = [];
  for (const n of linhas) {
    if (n.status !== 'pendente') { historico.push(n); continue; }
    const chave = `${n.idCliente}:${n.idCarro}`;
    if (!grupos.has(chave)) grupos.set(chave, { ...n, idsNotificacoes: [], servicos: [] });
    const g = grupos.get(chave); g.idsNotificacoes.push(n.idNotificacao);
    g.servicos.push({ idNotificacao: n.idNotificacao, nomeServico: n.nomeServico, tipo: n.tipo, dadosCalculo: n.dadosCalculo });
  }
  for (const g of grupos.values()) {
    g.nomeServico = g.servicos.map(s => s.nomeServico).join('; ');
    g.motivos = [...new Set(g.servicos.map(s => rotulos[s.tipo] || s.tipo))].join('; ');
    g.mensagem = `Olá, ${g.nomeCliente}! Aqui é da JM Moura Mecânica Automotiva.\n\nAs seguintes pendências foram identificadas para o veículo ${g.placa} — ${g.modelo}:\n` +
      g.servicos.map(s => `• ${s.nomeServico}: ${rotulos[s.tipo] || s.tipo}.`).join('\n') +
      '\n\nPodemos confirmar a quilometragem atual e combinar uma avaliação para os serviços indicados?';
  }
  return [...grupos.values(), ...historico];
}
function validarIds(ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 || ids.some(id => typeof id === 'boolean' || !Number.isSafeInteger(Number(id)) || Number(id) <= 0) || new Set(ids.map(Number)).size !== ids.length) {
    const e = new Error('Informe uma lista de até 200 notificações válidas, sem repetição.'); e.status = 400; throw e;
  }
  return ids.map(Number).sort((a, b) => a - b);
}
async function registrarGrupoNaConexao(conexao, ids, mensagem, observacao) {
  ids = validarIds(ids);
  const [base] = await conexao.execute('SELECT Cliente_idCliente, Carro_idCarro FROM Notificacao WHERE idNotificacao = ? AND Manutencao_Servico_idManutencaoServico IS NOT NULL', [ids[0]]);
  if (!base.length) { const e = new Error('Notificação não encontrada.'); e.status = 404; throw e; }
  const [atuais] = await conexao.execute(`SELECT idNotificacao FROM Notificacao WHERE Cliente_idCliente = ? AND Carro_idCarro = ?
    AND status = 'pendente' AND Manutencao_Servico_idManutencaoServico IS NOT NULL ORDER BY idNotificacao FOR UPDATE`, [base[0].Cliente_idCliente, base[0].Carro_idCarro]);
  if (atuais.length !== ids.length || atuais.some((n, i) => Number(n.idNotificacao) !== ids[i])) {
    const e = new Error('As pendências deste veículo mudaram. Atualize a lista e gere a mensagem novamente.'); e.status = 409; throw e;
  }
  await conexao.execute(`UPDATE Notificacao SET status = 'contatado', dataContato = NOW(), mensagem = ?,
    observacaoContato = ?, dataAtualizacao = NOW() WHERE idNotificacao IN (${ids.map(() => '?').join(',')})`, [mensagem, observacao || null, ...ids]);
  return { mensagem: 'Contato registrado para todos os serviços da mensagem.', servicosAtendidos: ids.length };
}
module.exports = { agruparPendencias, validarIds, registrarGrupoNaConexao };

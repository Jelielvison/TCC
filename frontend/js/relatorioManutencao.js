/* Gera o documento de impressão sem bibliotecas externas. */
(function (raiz) {
  const escapar = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function unidades(v, casas) {
    const s = String(v ?? '');
    if (!/^\d+(\.\d+)?$/.test(s)) throw new Error('Há valores ausentes ou inválidos em uma manutenção. Confira os detalhes antes de gerar o PDF.');
    const [a, b = ''] = s.split('.');
    if (b.length > casas && /[1-9]/.test(b.slice(casas))) throw new Error('Valor com precisão inválida no relatório.');
    return BigInt(a) * 10n ** BigInt(casas) + BigInt(b.padEnd(casas, '0').slice(0, casas) || '0');
  }
  function dinheiro(centavos) {
    const reais = centavos / 100n, c = String(centavos % 100n).padStart(2, '0');
    return `R$ ${String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${c}`;
  }
  const data = v => { const s = String(v ?? '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : 'Não informada'; };
  function resumir(registro) {
    if (!Array.isArray(registro.servicos) || !registro.servicos.length) throw new Error('Uma manutenção está sem serviços. Confira o cadastro antes de gerar o PDF.');
    let mao = 0n, pecas = 0n;
    const servicos = registro.servicos.map(s => {
      const valor = unidades(s.valorMaoObra, 2); mao += valor;
      if (s.pecas != null && !Array.isArray(s.pecas)) throw new Error('Lista de peças inválida.');
      const itens = (s.pecas || []).map(p => {
        const quantidade = unidades(p.quantidade, 3), unitario = unidades(p.valorUnitario, 2);
        if (quantidade <= 0n) throw new Error('Uma peça está com quantidade inválida.');
        const subtotal = (quantidade * unitario + 500n) / 1000n; pecas += subtotal;
        return { nome: p.nome, descricao: p.descricao, quantidade: p.quantidade, unitario, subtotal };
      });
      return { nome: s.nome, valor, pecas: itens };
    });
    return { mao, pecas, total: mao + pecas, servicos };
  }
  function gerarHtml(carro, registros, emitidoEm = new Date()) {
    const finalizados = registros.filter(r => r.status === 'finalizado').sort((a, b) => String(a.dataManutencao).localeCompare(String(b.dataManutencao)) || a.idManutencao - b.idManutencao);
    if (!finalizados.length) throw new Error('Este veículo não possui manutenções finalizadas para o relatório.');
    if (finalizados.some(r => Number(r.idCarro) !== Number(carro.idCarro))) throw new Error('O histórico contém atendimento de outro veículo.');
    let total = 0n;
    const atendimentos = finalizados.map(r => {
      const resumo = resumir(r); total += resumo.total;
      const servicos = resumo.servicos.map(s => `<section class="servico"><h3>${escapar(s.nome)} <span>Mão de obra: ${dinheiro(s.valor)}</span></h3>${s.pecas.length ? `<table><thead><tr><th>Peça / descrição</th><th>Quantidade</th><th>Valor unitário</th><th>Subtotal</th></tr></thead><tbody>${s.pecas.map(p => `<tr><td>${escapar(p.nome)}${p.descricao ? `<small>${escapar(p.descricao)}</small>` : ''}</td><td class="numero">${escapar(String(p.quantidade).replace('.', ','))}</td><td class="numero">${dinheiro(p.unitario)}</td><td class="numero">${dinheiro(p.subtotal)}</td></tr>`).join('')}</tbody></table>` : '<p class="discreto">Sem peças registradas neste serviço.</p>'}</section>`).join('');
      return `<article><h2>Manutenção #${escapar(r.idManutencao)} <span>${data(r.dataManutencao)}</span></h2><p class="meta">Quilometragem na realização: ${escapar(Number(r.kmAtual).toLocaleString('pt-BR'))} km</p>${servicos}<div class="totais"><p>Mão de obra: <strong>${dinheiro(resumo.mao)}</strong></p><p>Peças: <strong>${dinheiro(resumo.pecas)}</strong></p><p>Total do atendimento: <strong>${dinheiro(resumo.total)}</strong></p></div></article>`;
    }).join('');
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Historico_${escapar(carro.placa)}_${emitidoEm.getFullYear()}-${String(emitidoEm.getMonth() + 1).padStart(2, '0')}-${String(emitidoEm.getDate()).padStart(2, '0')}</title><style>
*{box-sizing:border-box}body{font:14px/1.5 Arial,sans-serif;color:#1f2937;background:#eef2f7;margin:0}.acoes{max-width:900px;margin:20px auto;padding:16px;background:#dbeafe;border-radius:8px}.acoes p{margin:0 0 12px}.acoes button{padding:10px 16px;border:0;border-radius:6px;background:#1d4ed8;color:white;cursor:pointer;margin-right:8px}main{max-width:900px;margin:20px auto;background:white;padding:36px}header{border-bottom:3px solid #1e40af;padding-bottom:16px}header strong{font-size:23px;color:#1e40af}h1{font-size:21px;margin:14px 0 6px}h2{font-size:17px;display:flex;justify-content:space-between;gap:16px;border-bottom:1px solid #cbd5e1;padding-bottom:8px;break-after:avoid}h2 span{font-weight:400;font-size:14px}h3{font-size:14px;break-after:avoid}h3 span{display:block;font-weight:400;color:#475569}.veiculo{background:#f8fafc;border:1px solid #dce3ed;padding:14px;margin:20px 0}.veiculo p{margin:4px 0}article{margin-top:28px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px}th,td{padding:9px 7px;border-bottom:1px solid #e2e8f0;vertical-align:top;overflow-wrap:anywhere}th{text-align:left;background:#f1f5f9}th:first-child{width:43%}td.numero{text-align:right}small{display:block;white-space:pre-wrap;color:#475569;margin-top:4px}thead{display:table-header-group}tr{break-inside:avoid}.meta,.discreto,footer{color:#64748b;font-size:12px}.totais{margin:12px 0 20px;padding:10px 14px;border:1px solid #dce3ed;break-inside:avoid}.totais p{display:flex;justify-content:space-between;margin:4px 0}.geral{border-top:2px solid #1e40af;padding-top:14px;font-size:16px;break-inside:avoid}footer{border-top:1px solid #cbd5e1;margin-top:30px;padding-top:12px}@page{size:A4;margin:16mm}@media print{body{background:white}.acoes{display:none}main{max-width:none;margin:0;padding:0}a{color:inherit;text-decoration:none}header,.veiculo,.totais{break-inside:avoid}}@media(max-width:600px){main{padding:18px}.acoes{margin:12px}h2{display:block}}
</style></head><body><div class="acoes"><p>Para gerar o PDF, clique em “Imprimir / Salvar PDF” e escolha o destino “Salvar como PDF” ou “Microsoft Print to PDF”. Papel A4; desative cabeçalhos e rodapés do navegador.</p><button type="button" id="imprimirRelatorio">Imprimir / Salvar PDF</button><button type="button" id="fecharRelatorio">Fechar</button></div><main><header><strong>JM Moura</strong><div>Mecânica Automotiva</div><h1>Histórico de manutenções realizadas</h1><div class="meta">Emitido em ${escapar(emitidoEm.toLocaleString('pt-BR'))}</div></header><div class="veiculo"><p><strong>Cliente responsável atual:</strong> ${escapar(carro.nomeCliente || finalizados[0].nomeCliente || 'Não informado')}</p><p><strong>Veículo:</strong> ${escapar(carro.marca)} ${escapar(carro.modelo)}${carro.ano ? ` - ${escapar(carro.ano)}` : ''}</p><p><strong>Placa:</strong> ${escapar(carro.placa)}</p><p><strong>Atendimentos finalizados:</strong> ${finalizados.length} | <strong>Período:</strong> ${data(finalizados[0].dataManutencao)} a ${data(finalizados.at(-1).dataManutencao)}</p></div>${atendimentos}<p class="geral"><strong>Total dos atendimentos apresentados: ${dinheiro(total)}</strong></p><footer>Relatório baseado nos atendimentos finalizados registrados no sistema. Não substitui nota fiscal e não comprova quitação. A identificação do responsável corresponde ao cadastro atual do veículo.</footer></main></body></html>`;
  }
  const api = { gerarHtml, resumir, dinheiro };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.RelatorioManutencao = api;
})(typeof window !== 'undefined' ? window : globalThis);

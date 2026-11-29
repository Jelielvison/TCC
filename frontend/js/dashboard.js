const el = id => document.getElementById(id);
const numeros = ['clientes', 'veiculos', 'servicos', 'esperando', 'andamento', 'finalizados', 'atrasadas', 'noLimite', 'proximas', 'confirmarKm', 'pendentes', 'contatos'];
const rotulos = { atrasada: 'Atrasada', limite: 'No limite', confirmar_quilometragem: 'Confirmar quilometragem', proxima: 'Próxima revisão' };
let carregando = false;
async function api(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  if (!(resposta.headers.get('content-type') || '').includes('application/json')) throw new Error('A API do painel não foi carregada. Confira os arquivos do backend e reinicie o servidor.');
  const dados = await resposta.json(); if (!resposta.ok) throw new Error(dados.mensagem || 'Não foi possível carregar os dados.'); return dados;
}
function renderizar(dados) {
  const valores = { ...dados.cadastros, ...dados.trabalhos, ...dados.totais, ...dados.notificacoes };
  for (const id of numeros) el(id).textContent = Number(valores[id] || 0).toLocaleString('pt-BR');
  el('atualizacao').textContent = `Atualizado em ${new Date(dados.atualizadoEm).toLocaleString('pt-BR')}.`;
  el('dadosPendentes').textContent = dados.totais.dadosPendentes
    ? `${dados.totais.dadosPendentes} serviço(s) com dados ou configurações pendentes. Confira em Próximas manutenções.`
    : 'Não há pendências de configuração nas previsões consultadas.';
  const lista = el('prioridades'); lista.replaceChildren();
  for (const p of dados.prioridades) {
    const linha = document.createElement('tr');
    const prazo = p.dataEstimada ? p.dataEstimada.slice(0, 10).split('-').reverse().join('/') : '—';
    const atraso = p.diasAtraso || p.kmExcedidos
      ? `${Number(p.diasAtraso).toLocaleString('pt-BR')} dia(s) / ${Number(p.kmExcedidos).toLocaleString('pt-BR')} km`
      : '—';
    for (const [indice, valor] of [`${p.placa} — ${p.modelo}`, p.nomeCliente, p.nomeServico, rotulos[p.situacao] || p.situacao, prazo, atraso].entries()) {
      const td = document.createElement('td');
      if (indice === 3) { const etiqueta = document.createElement('span'); etiqueta.className = `etiqueta ${p.situacao}`; etiqueta.textContent = valor; td.appendChild(etiqueta); }
      else td.textContent = valor;
      linha.appendChild(td);
    }
    lista.appendChild(linha);
  }
  el('resumoPrioridades').textContent = dados.totalPrioridades
    ? `Exibindo ${dados.prioridades.length} de ${dados.totalPrioridades} serviço(s) que precisam de acompanhamento.`
    : 'Nenhuma pendência preventiva encontrada nas previsões disponíveis.';
}
async function atualizar() {
  if (carregando) return; carregando = true; el('atualizar').disabled = true; el('mensagem').textContent = 'Atualizando indicadores...';
  let aviso = '';
  try {
    // Gera alertas atuais, sem enviar mensagens nem registrar contatos.
    try { await api('/api/notificacoes/sincronizar', { method: 'POST' }); }
    catch (error) { aviso = `Não foi possível sincronizar alertas: ${error.message} As contagens de notificações refletem os registros já salvos.`; }
    const dados = await api('/api/dashboard'); renderizar(dados); el('mensagem').textContent = aviso;
  } catch (error) {
    el('mensagem').textContent = error.message;
    el('atualizacao').textContent = 'Atualização indisponível. Indicadores anteriores, se exibidos, não foram recalculados.';
  } finally { carregando = false; el('atualizar').disabled = false; }
}
el('atualizar').addEventListener('click', atualizar);
atualizar();

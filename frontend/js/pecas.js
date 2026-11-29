const el = id => document.getElementById(id);
let ocupado = false, idEdicao = null, consulta = 0;
const modal = configurarModal('modalPeca', () => ocupado);
const moeda = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
async function api(url, method = 'GET', body) {
  const r = await fetch(url, { method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  if (!(r.headers.get('content-type') || '').includes('application/json')) throw new Error('A API de peças não foi carregada. Confira os arquivos do backend e reinicie o servidor.');
  const d = await r.json(); if (!r.ok) throw new Error(d.mensagem || 'Falha na operação.'); return d;
}
function bloquear(valor) {
  ocupado = valor;
  document.querySelectorAll('button, input').forEach(e => e.disabled = valor);
}
async function carregar() {
  const atual = ++consulta;
  try {
    const pecas = await api('/api/pecas?busca=' + encodeURIComponent(el('busca').value.trim()));
    if (atual !== consulta) return;
    el('listaPecas').replaceChildren();
    for (const p of pecas) {
      const tr = document.createElement('tr');
      for (const v of [p.nome]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
      const td = document.createElement('td');
      for (const [nome, acao] of [['Editar', () => abrir(p)], ['Excluir', () => excluir(p)]]) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = nome; b.disabled = ocupado; b.addEventListener('click', acao); td.append(b);
      }
      tr.append(td); el('listaPecas').append(tr);
    }
    el('aviso').textContent = `${pecas.length} peça(s) encontrada(s).`;
  } catch (e) { el('aviso').textContent = e.message; }
}
function abrir(p) {
  if (ocupado) return; idEdicao = p?.idPecas || null; el('formPeca').reset();
  el('tituloPeca').textContent = idEdicao ? 'Editar peça' : 'Cadastrar peça';
  for (const campo of ['nome']) el(campo).value = p?.[campo] ?? '';
  el('mensagemPeca').textContent = ''; modal.abrir();
}
el('novaPeca').addEventListener('click', () => abrir());
el('formBusca').addEventListener('submit', e => { e.preventDefault(); carregar(); });
el('formPeca').addEventListener('submit', async e => {
  e.preventDefault(); if (ocupado) return;
  const body = Object.fromEntries(['nome'].map(c => [c, el(c).value.trim()]));
  bloquear(true);
  try { const d = await api('/api/pecas' + (idEdicao ? '/' + idEdicao : ''), idEdicao ? 'PUT' : 'POST', body); modal.fechar(); await carregar(); el('aviso').textContent = d.mensagem; }
  catch (e) { el('mensagemPeca').textContent = e.message; } finally { bloquear(false); }
});
async function excluir(p) {
  if (ocupado || !confirm(`Excluir a peça ${p.nome}? Peças utilizadas em manutenções não podem ser excluídas.`)) return;
  bloquear(true); try { const d = await api('/api/pecas/' + p.idPecas, 'DELETE'); await carregar(); el('aviso').textContent = d.mensagem; }
  catch (e) { el('aviso').textContent = e.message; } finally { bloquear(false); }
}
carregar();

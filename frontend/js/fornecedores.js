const el = id => document.getElementById(id);
let ocupado = false, idEdicao = null, consulta = 0;
const modal = configurarModal('modalFornecedor', () => ocupado);
const moeda = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
async function api(url, method = 'GET', body) {
  const r = await fetch(url, { method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  if (!(r.headers.get('content-type') || '').includes('application/json')) throw new Error('A API de fornecedores não foi carregada. Confira os arquivos do backend e reinicie o servidor.');
  const d = await r.json(); if (!r.ok) throw new Error(d.mensagem || 'Falha na operação.'); return d;
}
function bloquear(valor) {
  ocupado = valor;
  document.querySelectorAll('button, input').forEach(e => e.disabled = valor);
}
async function carregar() {
  const atual = ++consulta;
  try {
    const fornecedores = await api('/api/fornecedores?busca=' + encodeURIComponent(el('busca').value.trim()));
    if (atual !== consulta) return;
    el('listaFornecedores').replaceChildren();
    for (const p of fornecedores) {
      const tr = document.createElement('tr');
      for (const v of [p.nomeLoja, p.email || "Não informado", p.telefone || "Não informado"]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
      const td = document.createElement('td');
      for (const [nome, acao] of [['Editar', () => abrir(p)], ['Excluir', () => excluir(p)]]) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = nome; b.disabled = ocupado; b.addEventListener('click', acao); td.append(b);
      }
      tr.append(td); el('listaFornecedores').append(tr);
    }
    el('aviso').textContent = `${fornecedores.length} fornecedor(s) encontrada(s).`;
  } catch (e) { el('aviso').textContent = e.message; }
}
function abrir(p) {
  if (ocupado) return; idEdicao = p?.idFornecedor || null; el('formFornecedor').reset();
  el('tituloFornecedor').textContent = idEdicao ? 'Editar fornecedor' : 'Cadastrar fornecedor';
  for (const campo of ['nomeLoja', 'email', 'telefone']) el(campo).value = p?.[campo] ?? '';
  el('mensagemFornecedor').textContent = ''; modal.abrir();
}
el('novaFornecedor').addEventListener('click', () => abrir());
el('formBusca').addEventListener('submit', e => { e.preventDefault(); carregar(); });
el('formFornecedor').addEventListener('submit', async e => {
  e.preventDefault(); if (ocupado) return;
  const body = Object.fromEntries(['nomeLoja', 'email', 'telefone'].map(c => [c, el(c).value.trim()]));
  bloquear(true);
  try { const d = await api('/api/fornecedores' + (idEdicao ? '/' + idEdicao : ''), idEdicao ? 'PUT' : 'POST', body); modal.fechar(); await carregar(); el('aviso').textContent = d.mensagem; }
  catch (e) { el('mensagemFornecedor').textContent = e.message; } finally { bloquear(false); }
});
async function excluir(p) {
  if (ocupado || !confirm(`Excluir o fornecedor ${p.nomeLoja}? Fornecedores utilizados em manutenções não podem ser excluídos.`)) return;
  bloquear(true); try { const d = await api('/api/fornecedores/' + p.idFornecedor, 'DELETE'); await carregar(); el('aviso').textContent = d.mensagem; }
  catch (e) { el('aviso').textContent = e.message; } finally { bloquear(false); }
}
carregar();

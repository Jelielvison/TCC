const el = id => document.getElementById(id);
const tipos = { atrasada: "Manutenção atrasada", limite: "Limite atingido", confirmar: "Confirmar quilometragem", proxima: "Próxima — até 30 dias" };
const statusNomes = { pendente: "Pendente", contatado: "Contato realizado", encerrada: "Encerrada" };
let ocupada = false, selecionada = null, consulta = 0;
const modal = configurarModal("modalContato", () => ocupada);
const dataHora = v => v ? new Date(v).toLocaleString("pt-BR") : "—";
async function api(url, opcoes = {}) {
  const res = await fetch(url, opcoes);
  if (!(res.headers.get("content-type") || "").includes("application/json")) throw new Error("A API de notificações não foi carregada. Atualize o backend e reinicie o servidor.");
  const dados = await res.json(); if (!res.ok) throw new Error(dados.mensagem || "Não foi possível realizar a operação."); return dados;
}
function bloquear(valor) {
  ocupada = valor;
  document.querySelectorAll("#formFiltro button, #formFiltro select, #formContato button, #formContato input, #formContato textarea, #modalContato [data-fechar], #listaNotificacoes button").forEach(e => e.disabled = valor);
  if (selecionada) { const pendente = selecionada.status === "pendente"; el("registrarContato").disabled = valor || !pendente; el("confirmarContato").disabled = valor || !pendente; }
}
function abrir(n) {
  if (ocupada) return;
  selecionada = n; el("formContato").reset(); el("mensagemContato").textContent = "";
  el("textoMensagem").value = n.mensagem; el("observacaoContato").value = n.observacaoContato || "";
  const pendente = n.status === "pendente";
  el("textoMensagem").readOnly = !pendente; el("observacaoContato").readOnly = !pendente;
  el("registrarContato").hidden = !pendente; el("rotuloConfirmacao").hidden = !pendente;
  const dados = el("dadosContato"); dados.replaceChildren();
  const informacoes = [`Cliente: ${n.nomeCliente}`, `Veículo: ${n.placa} — ${n.modelo}`, `Serviços: ${n.nomeServico}`, `Telefone: ${n.telefone || "Não informado"}`, `E-mail: ${n.email || "Não informado"}`, `Motivo: ${n.motivos || tipos[n.tipo] || n.tipo}`, `Situação: ${statusNomes[n.status] || n.status}`, `Gerada em: ${dataHora(n.dataGeracao)}`];
  if (n.dataContato) informacoes.push(`Contato registrado em: ${dataHora(n.dataContato)}`);
  if (n.dataEncerramento) informacoes.push(`Encerrada em: ${dataHora(n.dataEncerramento)}`);
  if (n.servicos) for (const s of n.servicos) informacoes.push(`${s.nomeServico}: ${tipos[s.tipo] || s.tipo}. ${s.dadosCalculo?.motivoNotificacao || s.dadosCalculo?.motivo || ""}`);
  const snapshot = n.servicos ? null : n.dadosCalculo;
  if (snapshot) { informacoes.push(`Uso considerado: ${snapshot.tipoUsoConsiderado || "—"}`); informacoes.push(`Justificativa: ${snapshot.motivoNotificacao || snapshot.motivo || "—"}`); }
  for (const texto of informacoes) { const p = document.createElement("p"); p.textContent = texto; dados.appendChild(p); }
  bloquear(false); modal.abrir();
}
async function carregar() {
  const atual = ++consulta; el("listaNotificacoes").replaceChildren(); el("mensagemPagina").textContent = "Consultando...";
  const linhas = await api(`/api/notificacoes?status=${encodeURIComponent(el("statusFiltro").value)}`);
  if (atual !== consulta) return;
  el("mensagemPagina").textContent = `${linhas.length} notificação(ões) encontrada(s).`;
  for (const n of linhas) {
    const tr = document.createElement("tr");
    for (const valor of [n.nomeCliente, `${n.placa} — ${n.modelo}`, n.nomeServico, n.motivos || tipos[n.tipo] || n.tipo, statusNomes[n.status] || n.status, dataHora(n.dataContato)]) { const td = document.createElement("td"); td.textContent = valor; tr.appendChild(td); }
    const td = document.createElement("td"), b = document.createElement("button"); b.type = "button"; b.textContent = n.status === "pendente" ? "Mensagem / contato" : "Detalhes"; b.disabled = ocupada; b.addEventListener("click", () => abrir(n)); td.appendChild(b); tr.appendChild(td); el("listaNotificacoes").appendChild(tr);
  }
}
async function atualizar(sincronizar) {
  if (ocupada) return; bloquear(true);
  try { if (sincronizar) { el("mensagemPagina").textContent = "Atualizando alertas..."; await api("/api/notificacoes/sincronizar", { method: "POST" }); } await carregar(); }
  catch (error) { el("mensagemPagina").textContent = error.message; }
  finally { bloquear(false); }
}
el("formFiltro").addEventListener("submit", e => { e.preventDefault(); atualizar(false); });
el("sincronizar").addEventListener("click", () => atualizar(true));
el("copiar").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(el("textoMensagem").value); el("mensagemContato").textContent = "Mensagem copiada. Após realizar o contato, registre abaixo."; }
  catch { el("textoMensagem").focus(); el("textoMensagem").select(); el("mensagemContato").textContent = "Selecionei o texto. Use Ctrl + C para copiar."; }
});
el("formContato").addEventListener("submit", async e => {
  e.preventDefault(); if (ocupada || !selecionada || selecionada.status !== "pendente") return;
  const corpo = { idsNotificacoes: selecionada.idsNotificacoes, mensagem: el("textoMensagem").value.trim(), observacao: el("observacaoContato").value.trim() };
  if (!corpo.mensagem) { el("mensagemContato").textContent = "Informe a mensagem utilizada no contato."; return; }
  bloquear(true); el("mensagemContato").textContent = "Registrando...";
  try {
    await api(selecionada.idsNotificacoes ? "/api/notificacoes/contato-grupo" : `/api/notificacoes/${selecionada.idNotificacao}/contato`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    modal.fechar(); selecionada = null; await carregar(); el("mensagemPagina").textContent += " Contato registrado com sucesso.";
  } catch (error) { el("mensagemContato").textContent = error.message; }
  finally { bloquear(false); }
});
atualizar(true);

let veiculoLeitura = null;
let salvandoLeitura = false;
let consultaLeitura = 0;
const campoKm = document.getElementById("novaQuilometragem");
const campoData = document.getElementById("dataLeitura");
const mensagemKm = document.getElementById("mensagemQuilometragem");
const modalKm = configurarModal("modalQuilometragem", () => salvandoLeitura);
function dataLocalLeitura() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function bloquearLeitura(ativo) {
  document.querySelectorAll("#formQuilometragem input, #modalQuilometragem button").forEach(e => e.disabled = ativo);
}
document.getElementById("modalQuilometragem").addEventListener("close", () => { consultaLeitura++; veiculoLeitura = null; });
async function abrirQuilometragem(id) {
  if (salvandoLeitura) return;
  const consulta = ++consultaLeitura;
  veiculoLeitura = null;
  document.getElementById("formQuilometragem").reset();
  document.getElementById("veiculoQuilometragem").textContent = "";
  document.getElementById("ultimaQuilometragem").textContent = "";
  document.getElementById("historicoQuilometragem").replaceChildren();
  mensagemKm.textContent = "Carregando...";
  modalKm.abrir();
  bloquearLeitura(true);
  try {
    const [carro, leituras] = await Promise.all([
      requisicao(`/api/carros/${id}`), requisicao(`/api/carros/${id}/quilometragem`)
    ]);
    if (consulta !== consultaLeitura) return;
    veiculoLeitura = id;
    document.getElementById("veiculoQuilometragem").textContent = `${carro.placa} — ${carro.marca} ${carro.modelo}`;
    document.getElementById("ultimaQuilometragem").textContent = `Quilometragem atual: ${Number(carro.quilometragem).toLocaleString("pt-BR")} km`;
    campoKm.min = carro.quilometragem;
    campoKm.value = carro.quilometragem;
    campoData.value = dataLocalLeitura();
    const lista = document.getElementById("historicoQuilometragem");
    for (const leitura of leituras) {
      const linha = document.createElement("tr");
      for (const valor of [new Date(leitura.dataRegistro).toLocaleString("pt-BR"), Number(leitura.quilometragem).toLocaleString("pt-BR")]) {
        const celula = document.createElement("td"); celula.textContent = valor; linha.appendChild(celula);
      }
      lista.appendChild(linha);
    }
    mensagemKm.textContent = leituras.length ? "" : "Nenhuma leitura registrada.";
  } catch (error) {
    if (consulta === consultaLeitura) mensagemKm.textContent = error.message;
  } finally {
    if (consulta === consultaLeitura) {
      bloquearLeitura(false);
      document.querySelector("#formQuilometragem button[type=submit]").disabled = veiculoLeitura === null;
    }
  }
}
document.getElementById("formQuilometragem").addEventListener("submit", async e => {
  e.preventDefault();
  if (salvandoLeitura || veiculoLeitura === null) return;
  const data = new Date(campoData.value);
  if (!Number.isFinite(data.getTime()) || data > new Date()) {
    mensagemKm.textContent = "Informe uma data válida, sem horário futuro."; return;
  }
  const dados = { quilometragem: Number(campoKm.value), dataRegistro: data.toISOString() };
  salvandoLeitura = true; bloquearLeitura(true); mensagemKm.textContent = "Salvando...";
  try {
    const resultado = await requisicao(`/api/carros/${veiculoLeitura}/quilometragem`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados)
    });
    modalKm.fechar();
    document.getElementById("avisoPagina").textContent = resultado.mensagem;
    await carregarCarros();
  } catch (error) { mensagemKm.textContent = error.message; }
  finally { salvandoLeitura = false; bloquearLeitura(false); }
});

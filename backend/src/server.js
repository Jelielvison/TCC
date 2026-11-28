const path = require("path");

require("dotenv").config({
  path: path.resolve(__dirname, "../.env")
});

const express = require("express");
const pool = require("./config/database");

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(express.json());

const dashboardRoutes = require("./routes/dashboardRoutes");
app.use("/api/dashboard", dashboardRoutes);

const notificacaoRoutes = require("./routes/notificacaoRoutes");
app.use("/api/notificacoes", notificacaoRoutes);

const previsaoRoutes = require("./routes/previsaoRoutes");
app.use("/api/previsoes", previsaoRoutes);

const clienteRoutes = require("./routes/clienteRoutes");
app.use("/api/clientes", clienteRoutes);

const carroRoutes = require("./routes/carroRoutes");
app.use("/api/carros", carroRoutes);

const servicoRoutes = require("./routes/servicoRoutes");
app.use("/api/servicos", servicoRoutes);

app.use("/api/fornecedores", require("./routes/fornecedorRoutes"));
app.use("/api/pecas", require("./routes/pecaRoutes"));

const manutencaoRoutes = require("./routes/manutencaoRoutes");
app.use("/api/manutencoes", manutencaoRoutes);

app.use(
  express.static(path.resolve(__dirname, "../../frontend"))
);

app.get("/api/status", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      api: "online",
      banco: "conectado"
    });
  } catch (error) {
    console.error("Erro de conexão com o MySQL:", error.code);

    res.status(503).json({
      api: "online",
      banco: "indisponivel",
      mensagem: "Não foi possível conectar ao banco de dados."
    });
  }
});

app.listen(port, "127.0.0.1", () => {
  console.log(`Sistema disponível em http://localhost:${port}`);
});
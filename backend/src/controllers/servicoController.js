const pool = require("../config/database");

function validar(body) {
  const nome = typeof body.nome === "string"
    ? body.nome.trim()
    : "";

  const descricao = typeof body.descricao === "string"
    ? body.descricao.trim()
    : "";

  if (!nome || nome.length > 100) {
    return {
      erro: "Informe o nome do serviço com até 100 caracteres."
    };
  }

  return { nome, descricao };
}

function tratarErro(error, res) {
  console.error("Erro na operação de serviços:", error);

  return res.status(500).json({
    mensagem: "Não foi possível realizar a operação."
  });
}

async function cadastrar(req, res) {
  const { erro, nome, descricao } = validar(req.body || {});

  if (erro) {
    return res.status(400).json({ mensagem: erro });
  }

  try {
    const [resultado] = await pool.execute(
      "INSERT INTO Servico (nome, descricao) VALUES (?, ?)",
      [nome, descricao || null]
    );

    return res.status(201).json({
      mensagem: "Serviço cadastrado com sucesso.",
      idServico: resultado.insertId
    });
  } catch (error) {
    return tratarErro(error, res);
  }
}

async function listar(req, res) {
  const busca = typeof req.query.busca === "string"
    ? req.query.busca.trim()
    : "";

  try {
    const [servicos] = await pool.execute(
      `SELECT idServico, nome, descricao
       FROM Servico
       WHERE nome LIKE ?
       ORDER BY nome, idServico`,
      [`%${busca}%`]
    );

    return res.json(servicos);
  } catch (error) {
    return tratarErro(error, res);
  }
}

async function editar(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      mensagem: "ID inválido."
    });
  }

  const { erro, nome, descricao } = validar(req.body || {});

  if (erro) {
    return res.status(400).json({ mensagem: erro });
  }

  try {
    const [existentes] = await pool.execute(
      "SELECT idServico FROM Servico WHERE idServico = ?",
      [id]
    );

    if (!existentes.length) {
      return res.status(404).json({
        mensagem: "Serviço não encontrado."
      });
    }

    await pool.execute(
      "UPDATE Servico SET nome = ?, descricao = ? WHERE idServico = ?",
      [nome, descricao || null, id]
    );

    return res.json({
      mensagem: "Serviço atualizado com sucesso."
    });
  } catch (error) {
    return tratarErro(error, res);
  }
}

module.exports = { cadastrar, listar, editar };
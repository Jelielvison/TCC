const { criarExclusao } = require("../services/exclusaoService");
const excluir = criarExclusao("carros");
const pool = require("../config/database");

function obterId(valor) {
  const id = Number(valor);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validar(body) {
  const texto = (valor) =>
    typeof valor === "string" ? valor.trim() : "";

  const inteiro = (valor) => {
    if (valor === "" || valor == null || typeof valor === "boolean") {
      return NaN;
    }

    return Number(valor);
  };

  const dados = {
    marca: texto(body.marca),
    modelo: texto(body.modelo),
    ano: inteiro(body.ano),
    placa: texto(body.placa).replace(/[-\s]/g, "").toUpperCase(),
    combustivel: texto(body.combustivel),
    quilometragem: inteiro(body.quilometragem),
    tipoTrajeto: texto(body.tipoTrajeto).toLowerCase(),
    frequenciaUsoDiasSemana: inteiro(body.frequenciaUsoDiasSemana),
    mediaKmMensal: inteiro(body.mediaKmMensal),
    Cliente_idCliente: obterId(body.Cliente_idCliente)
  };

  if (!dados.Cliente_idCliente) {
    return { erro: "Selecione um cliente válido." };
  }

  if (!dados.marca || dados.marca.length > 20) {
    return { erro: "Informe a marca com até 20 caracteres." };
  }

  if (!dados.modelo || dados.modelo.length > 70) {
    return { erro: "Informe o modelo com até 70 caracteres." };
  }

  if (
    !Number.isInteger(dados.ano) ||
    dados.ano < 1900 ||
    dados.ano > new Date().getFullYear() + 1
  ) {
    return { erro: "Informe um ano válido." };
  }

  if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(dados.placa)) {
    return { erro: "Informe uma placa válida, como ABC1234 ou ABC1D23." };
  }

  if (!dados.combustivel || dados.combustivel.length > 20) {
    return { erro: "Informe o combustível com até 20 caracteres." };
  }

  for (const campo of ["quilometragem", "mediaKmMensal"]) {
    if (
      !Number.isInteger(dados[campo]) ||
      dados[campo] < 0 ||
      dados[campo] > 2147483647
    ) {
      return { erro: `${campo} deve ser um número inteiro não negativo.` };
    }
  }

  if (!["urbano", "rural", "rodoviario"].includes(dados.tipoTrajeto)) {
    return { erro: "Selecione o uso predominante: cidade, rural (estrada de chão) ou rodovia (BR)." };
  }

  if (
    !Number.isInteger(dados.frequenciaUsoDiasSemana) ||
    dados.frequenciaUsoDiasSemana < 0 ||
    dados.frequenciaUsoDiasSemana > 7
  ) {
    return { erro: "A frequência de uso deve ser de 0 a 7 dias por semana." };
  }

  return { dados };
}

function tratarErro(error, res) {
  console.error("Erro na operação de veículos:", error);

  if (error.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      mensagem: "Já existe um veículo com essa placa."
    });
  }

  if (error.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(400).json({
      mensagem: "O cliente informado não existe."
    });
  }

  return res.status(500).json({
    mensagem: "Não foi possível realizar a operação."
  });
}

async function cadastrar(req, res) {
  const { erro, dados } = validar(req.body || {});

  if (erro) {
    return res.status(400).json({ mensagem: erro });
  }

  let conexao;

  try {
    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    const [resultado] = await conexao.execute(
      `INSERT INTO Carro
       (marca, modelo, ano, placa, combustivel, quilometragem,
        tipoTrajeto, frequenciaUsoDiasSemana, mediaKmMensal,
        Cliente_idCliente)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dados.marca, dados.modelo, dados.ano, dados.placa,
        dados.combustivel, dados.quilometragem, dados.tipoTrajeto,
        dados.frequenciaUsoDiasSemana, dados.mediaKmMensal,
        dados.Cliente_idCliente
      ]
    );

    await conexao.execute(
      `INSERT INTO Historico_Quilometragem
       (Carro_idCarro, dataRegistro, quilometragem)
       VALUES (?, NOW(), ?)`,
      [resultado.insertId, dados.quilometragem]
    );

    await conexao.commit();

    return res.status(201).json({
      mensagem: "Veículo cadastrado com sucesso.",
      idCarro: resultado.insertId
    });
  } catch (error) {
    if (conexao) await conexao.rollback().catch(console.error);
    return tratarErro(error, res);
  } finally {
    if (conexao) conexao.release();
  }
}

const consultaCarros = `
  SELECT ca.*, cl.nome AS nomeCliente
  FROM Carro ca
  INNER JOIN Cliente cl ON cl.idCliente = ca.Cliente_idCliente
`;

async function listar(req, res) {
  const busca = typeof req.query.busca === "string"
    ? req.query.busca.trim().replace(/[-\s]/g, "")
    : "";

  try {
    const [carros] = await pool.execute(
      `${consultaCarros}
       WHERE ca.placa LIKE ?
       ORDER BY ca.placa`,
      [`%${busca}%`]
    );

    return res.json(carros);
  } catch (error) {
    return tratarErro(error, res);
  }
}

async function buscarPorId(req, res) {
  const id = obterId(req.params.id);

  if (!id) {
    return res.status(400).json({ mensagem: "ID inválido." });
  }

  try {
    const [carros] = await pool.execute(
      `${consultaCarros} WHERE ca.idCarro = ?`,
      [id]
    );

    if (!carros.length) {
      return res.status(404).json({
        mensagem: "Veículo não encontrado."
      });
    }

    return res.json(carros[0]);
  } catch (error) {
    return tratarErro(error, res);
  }
}

async function editar(req, res) {
  const id = obterId(req.params.id);

  if (!id) {
    return res.status(400).json({ mensagem: "ID inválido." });
  }

  const { erro, dados } = validar(req.body || {});

  if (erro) {
    return res.status(400).json({ mensagem: erro });
  }

  let conexao;

  try {
    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    const [carros] = await conexao.execute(
      "SELECT quilometragem FROM Carro WHERE idCarro = ? FOR UPDATE",
      [id]
    );

    if (!carros.length) {
      await conexao.rollback();
      return res.status(404).json({
        mensagem: "Veículo não encontrado."
      });
    }

    if (dados.quilometragem < carros[0].quilometragem) {
      await conexao.rollback();
      return res.status(400).json({
        mensagem: "A quilometragem não pode ser menor que a atual."
      });
    }

    await conexao.execute(
      `UPDATE Carro
       SET marca = ?, modelo = ?, ano = ?, placa = ?,
           combustivel = ?, quilometragem = ?, tipoTrajeto = ?,
           frequenciaUsoDiasSemana = ?, mediaKmMensal = ?,
           Cliente_idCliente = ?
       WHERE idCarro = ?`,
      [
        dados.marca, dados.modelo, dados.ano, dados.placa,
        dados.combustivel, dados.quilometragem, dados.tipoTrajeto,
        dados.frequenciaUsoDiasSemana, dados.mediaKmMensal,
        dados.Cliente_idCliente, id
      ]
    );

    if (dados.quilometragem !== carros[0].quilometragem) {
      await conexao.execute(
        `INSERT INTO Historico_Quilometragem
         (Carro_idCarro, dataRegistro, quilometragem)
         VALUES (?, NOW(), ?)`,
        [id, dados.quilometragem]
      );
    }

    await conexao.commit();

    return res.json({
      mensagem: "Veículo atualizado com sucesso."
    });
  } catch (error) {
    if (conexao) await conexao.rollback().catch(console.error);
    return tratarErro(error, res);
  } finally {
    if (conexao) conexao.release();
  }
}

async function registrarQuilometragem(req, res) {
  const id = obterId(req.params.id);
  const body = req.body || {};

  const valorKm = body.quilometragem;
  const km = Number(valorKm);

  const data = typeof body.dataRegistro === "string"
    ? new Date(body.dataRegistro)
    : new Date(NaN);

  if (!id) {
    return res.status(400).json({
      mensagem: "ID do veículo inválido."
    });
  }

  if (
    !["number", "string"].includes(typeof valorKm) ||
    String(valorKm).trim() === "" ||
    !Number.isInteger(km) ||
    km < 0 ||
    km > 2147483647
  ) {
    return res.status(400).json({
      mensagem: "Informe uma quilometragem inteira e não negativa."
    });
  }

  if (!Number.isFinite(data.getTime())) {
    return res.status(400).json({
      mensagem: "Informe uma data de leitura válida."
    });
  }

  if (data.getTime() > Date.now()) {
    return res.status(400).json({
      mensagem: "A leitura não pode ter data futura."
    });
  }

  let conexao;

  try {
    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    const [carros] = await conexao.execute(
      `SELECT quilometragem
       FROM Carro
       WHERE idCarro = ?
       FOR UPDATE`,
      [id]
    );

    if (!carros.length) {
      await conexao.rollback();

      return res.status(404).json({
        mensagem: "Veículo não encontrado."
      });
    }

    if (km < carros[0].quilometragem) {
      await conexao.rollback();

      return res.status(409).json({
        mensagem: "A quilometragem não pode ser menor que a atual."
      });
    }

    const [ultimasLeituras] = await conexao.execute(
      `SELECT dataRegistro
       FROM Historico_Quilometragem
       WHERE Carro_idCarro = ?
       ORDER BY dataRegistro DESC, idHistorico DESC
       LIMIT 1`,
      [id]
    );

    if (
      ultimasLeituras.length &&
      data < new Date(ultimasLeituras[0].dataRegistro)
    ) {
      await conexao.rollback();

      return res.status(409).json({
        mensagem:
          "A data da leitura não pode ser anterior à última registrada."
      });
    }

    await conexao.execute(
      `UPDATE Carro
       SET quilometragem = ?
       WHERE idCarro = ?`,
      [km, id]
    );

    await conexao.execute(
      `INSERT INTO Historico_Quilometragem
       (Carro_idCarro, dataRegistro, quilometragem)
       VALUES (?, ?, ?)`,
      [id, data, km]
    );

    await conexao.commit();

    return res.status(201).json({
      mensagem: "Quilometragem registrada com sucesso."
    });
  } catch (error) {
    if (conexao) {
      await conexao.rollback().catch(console.error);
    }

    return tratarErro(error, res);
  } finally {
    if (conexao) {
      conexao.release();
    }
  }
}

async function historicoQuilometragem(req, res) {
  const id = obterId(req.params.id);

  if (!id) {
    return res.status(400).json({
      mensagem: "ID do veículo inválido."
    });
  }

  try {
    const [carros] = await pool.execute(
      "SELECT idCarro FROM Carro WHERE idCarro = ?",
      [id]
    );

    if (!carros.length) {
      return res.status(404).json({
        mensagem: "Veículo não encontrado."
      });
    }

    const [leituras] = await pool.execute(
      `SELECT idHistorico, dataRegistro, quilometragem
       FROM Historico_Quilometragem
       WHERE Carro_idCarro = ?
       ORDER BY dataRegistro DESC, idHistorico DESC`,
      [id]
    );

    return res.json(leituras);
  } catch (error) {
    return tratarErro(error, res);
  }
}

module.exports = {
  excluir,
  cadastrar,
  listar,
  buscarPorId,
  editar,
  registrarQuilometragem,
  historicoQuilometragem
};
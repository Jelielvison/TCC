const { validarPecas, salvarPecas } = require("../services/pecasManutencaoService");
const { criarExclusao } = require("../services/exclusaoService");
const excluir = criarExclusao("manutencoes");
const pool = require("../config/database");

function idValido(valor) {
  const numero = Number(valor);
  return Number.isSafeInteger(numero) && numero > 0;
}

function inteiroNaoNegativo(valor) {
  return (
    valor !== "" &&
    valor != null &&
    typeof valor !== "boolean" &&
    Number.isInteger(Number(valor)) &&
    Number(valor) >= 0 &&
    Number(valor) <= 2147483647
  );
}

function dataValida(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return false;
  }

  const data = new Date(`${valor}T12:00:00Z`);

  return (
    !Number.isNaN(data.getTime()) &&
    data.toISOString().slice(0, 10) === valor &&
    Number(valor.slice(0, 4)) >= 1000
  );
}

function falha(mensagem, status = 400) {
  const erro = new Error(mensagem);
  erro.status = status;
  throw erro;
}

function tratarErro(error, res) {
  if (error.status) {
    return res.status(error.status).json({
      mensagem: error.message
    });
  }

  console.error("Erro na manutenção:", error);

  return res.status(500).json({
    mensagem: "Não foi possível realizar a operação."
  });
}

async function cadastrar(req, res) {
  const body = req.body || {};
  let conexao;

  try {
    if (!idValido(body.idCarro)) {
      falha("Selecione um veículo válido.");
    }

    if (!dataValida(body.dataManutencao)) {
      falha("Informe a data prevista no formato AAAA-MM-DD.");
    }

    if (!inteiroNaoNegativo(body.kmAtual)) {
      falha("Informe uma quilometragem válida.");
    }

    if (!Array.isArray(body.servicos) || !body.servicos.length) {
      falha("Adicione pelo menos um serviço.");
    }

    const ids = new Set();

    const servicos = body.servicos.map((servico) => {
      if (!servico || !idValido(servico.idServico)) {
        falha("Informe um serviço válido.");
      }

      const valor = servico.valorMaoObra;

      // Aceita números ou textos com até duas casas decimais.
      if (
        !["number", "string"].includes(typeof valor) ||
        !/^\d{1,8}(\.\d{1,2})?$/.test(String(valor))
      ) {
        falha("Informe a mão de obra com até duas casas decimais.");
      }

      const id = Number(servico.idServico);

      if (ids.has(id)) {
        falha("O mesmo serviço não pode ser adicionado duas vezes.");
      }

      ids.add(id);

      return { idServico: id, valorMaoObra: String(valor), pecas: validarPecas(servico.pecas) };
    });

    const observacoes = typeof body.observacoes === "string"
      ? body.observacoes.trim()
      : "";

    if (observacoes.length > 5000) {
      falha("As observações devem ter até 5.000 caracteres.");
    }

    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    const [carros] = await conexao.execute(
      "SELECT idCarro, quilometragem FROM Carro WHERE idCarro = ? FOR UPDATE",
      [Number(body.idCarro)]
    );

    if (!carros.length) {
      falha("Veículo não encontrado.", 404);
    }

    if (Number(body.kmAtual) < carros[0].quilometragem) {
      falha("A quilometragem não pode ser menor que a atual do veículo.");
    }

    for (const servico of servicos) {
      const [existentes] = await conexao.execute(
        "SELECT idServico FROM Servico WHERE idServico = ?",
        [servico.idServico]
      );

      if (!existentes.length) {
        falha(`Serviço ${servico.idServico} não encontrado.`);
      }
    }

    const [resultado] = await conexao.execute(
      `INSERT INTO Manutencao
       (Carro_idCarro, dataManutencao, kmAtual,
        tempoMinutos, observacoes, status)
       VALUES (?, ?, ?, 0, ?, 'esperando_iniciar')`,
      [
        Number(body.idCarro),
        body.dataManutencao,
        Number(body.kmAtual),
        observacoes || null
      ]
    );

    for (const servico of servicos) {
      const [novoServico] = await conexao.execute(
        `INSERT INTO Manutencao_Servico
         (Manutencao_idManutencao, Servico_idServico, valorMaoObra)
         VALUES (?, ?, ?)`,
        [
          resultado.insertId,
          servico.idServico,
          servico.valorMaoObra
        ]
      );
      await salvarPecas(conexao, novoServico.insertId, servico.pecas || []);
    }

    await conexao.commit();

    return res.status(201).json({
      mensagem: "Manutenção cadastrada com sucesso.",
      idManutencao: resultado.insertId,
      status: "esperando_iniciar"
    });
  } catch (error) {
    if (conexao) await conexao.rollback().catch(console.error);
    return tratarErro(error, res);
  } finally {
    if (conexao) conexao.release();
  }
}

async function listar(req, res) {
  const status = req.query.status;
  const permitidos = [
    "esperando_iniciar", "em_andamento", "finalizado"
  ];

  if (status !== undefined && !permitidos.includes(status)) {
    return res.status(400).json({
      mensagem: "Status inválido."
    });
  }

  try {
    const [manutencoes] = await pool.execute(
      `SELECT
         m.idManutencao, m.dataManutencao,
         m.kmAtual, m.tempoMinutos, m.observacoes, m.status,
         ca.idCarro, ca.placa, ca.marca, ca.modelo,
         cl.nome AS nomeCliente,
         (
           SELECT COALESCE(SUM(ms.valorMaoObra), 0)
           FROM Manutencao_Servico ms
           WHERE ms.Manutencao_idManutencao = m.idManutencao
         ) AS totalMaoObra,
         (SELECT COALESCE(SUM(ROUND(mp.quantidade * mp.valorUnitario, 2)), 0)
          FROM Manutencao_Peca mp JOIN Manutencao_Servico ms
          ON ms.idManutencaoServico = mp.Manutencao_Servico_idManutencaoServico
          WHERE ms.Manutencao_idManutencao = m.idManutencao) AS totalPecas
       FROM Manutencao m
       INNER JOIN Carro ca ON ca.idCarro = m.Carro_idCarro
       INNER JOIN Cliente cl ON cl.idCliente = ca.Cliente_idCliente
       ${status ? "WHERE m.status = ?" : ""}
       ORDER BY m.idManutencao DESC`,
      status ? [status] : []
    );

    return res.json(manutencoes);
  } catch (error) {
    return tratarErro(error, res);
  }
}

async function atualizarStatus(req, res) {
  const body = req.body || {};
  let conexao;

  try {
    if (!idValido(req.params.id)) {
      falha("ID de manutenção inválido.");
    }

    const permitidos = [
      "esperando_iniciar", "em_andamento", "finalizado"
    ];

    if (!permitidos.includes(body.status)) {
      falha("Status inválido.");
    }

    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    const [registros] = await conexao.execute(
      "SELECT * FROM Manutencao WHERE idManutencao = ? FOR UPDATE",
      [Number(req.params.id)]
    );

    if (!registros.length) {
      falha("Manutenção não encontrada.", 404);
    }

    const manutencao = registros[0];

    const proximoStatus = {
      esperando_iniciar: "em_andamento",
      em_andamento: "finalizado"
    };

    if (proximoStatus[manutencao.status] !== body.status) {
      falha(
        "Transição inválida. Siga: esperando iniciar, em andamento e finalizado.",
        409
      );
    }

    if (body.status === "finalizado") {
      if (
        !dataValida(body.dataManutencao) ||
        !inteiroNaoNegativo(body.kmAtual) ||
        !inteiroNaoNegativo(body.tempoMinutos)
      ) {
        falha("Informe data de conclusão, quilometragem e duração válidas.");
      }

      const [hoje] = await conexao.query(
        "SELECT DATE_FORMAT(CURRENT_DATE(), '%Y-%m-%d') AS data"
      );

      if (body.dataManutencao > hoje[0].data) {
        falha("A conclusão não pode ter data futura.");
      }

      const [carros] = await conexao.execute(
        "SELECT quilometragem FROM Carro WHERE idCarro = ? FOR UPDATE",
        [manutencao.Carro_idCarro]
      );

      const km = Number(body.kmAtual);

      if (
        km < carros[0].quilometragem ||
        km < manutencao.kmAtual
      ) {
        falha("A quilometragem de conclusão não pode diminuir.");
      }

      await conexao.execute(
        `UPDATE Manutencao
         SET status = 'finalizado', dataManutencao = ?,
             kmAtual = ?, tempoMinutos = ?
         WHERE idManutencao = ?`,
        [
          body.dataManutencao,
          km,
          Number(body.tempoMinutos),
          manutencao.idManutencao
        ]
      );

      await conexao.execute(
        "UPDATE Carro SET quilometragem = ? WHERE idCarro = ?",
        [km, manutencao.Carro_idCarro]
      );

      await conexao.execute(
        `INSERT INTO Historico_Quilometragem
         (Carro_idCarro, dataRegistro, quilometragem)
         VALUES (?, ?, ?)`,
        [
          manutencao.Carro_idCarro,
          `${body.dataManutencao} 00:00:00`,
          km
        ]
      );
    } else {
      await conexao.execute(
        "UPDATE Manutencao SET status = ? WHERE idManutencao = ?",
        [body.status, manutencao.idManutencao]
      );
    }

    await conexao.commit();

    return res.json({
      mensagem: "Status atualizado com sucesso.",
      status: body.status
    });
  } catch (error) {
    if (conexao) await conexao.rollback().catch(console.error);
    return tratarErro(error, res);
  } finally {
    if (conexao) conexao.release();
  }
}

async function historicoPorCarro(req, res) {
  const idCarro = Number(req.params.idCarro);

  if (!idValido(idCarro)) {
    return res.status(400).json({
      mensagem: "ID do veículo inválido."
    });
  }

  try {
    const [carros] = await pool.execute(
      "SELECT idCarro FROM Carro WHERE idCarro = ?",
      [idCarro]
    );

    if (!carros.length) {
      return res.status(404).json({
        mensagem: "Veículo não encontrado."
      });
    }

    const [registros] = await pool.execute(
      `SELECT
         m.idManutencao, m.dataManutencao, m.kmAtual,
         m.tempoMinutos, m.observacoes, m.status,
         (
           SELECT COALESCE(SUM(ms.valorMaoObra), 0)
           FROM Manutencao_Servico ms
           WHERE ms.Manutencao_idManutencao = m.idManutencao
         ) AS totalMaoObra,
         (SELECT COALESCE(SUM(ROUND(mp.quantidade * mp.valorUnitario, 2)), 0)
          FROM Manutencao_Peca mp JOIN Manutencao_Servico ms
          ON ms.idManutencaoServico = mp.Manutencao_Servico_idManutencaoServico
          WHERE ms.Manutencao_idManutencao = m.idManutencao) AS totalPecas
       FROM Manutencao m
       WHERE m.Carro_idCarro = ?
       ORDER BY m.dataManutencao DESC, m.idManutencao DESC`,
      [idCarro]
    );

    return res.json(registros);
  } catch (error) {
    return tratarErro(error, res);
  }
}

async function detalhar(req, res) {
  const id = Number(req.params.id);

  if (!idValido(id)) {
    return res.status(400).json({
      mensagem: "ID da manutenção inválido."
    });
  }

  try {
    const [registros] = await pool.execute(
      `SELECT
         m.idManutencao, m.dataManutencao, m.kmAtual,
         m.tempoMinutos, m.observacoes, m.status,
         ca.idCarro, ca.placa, ca.marca, ca.modelo,
         cl.nome AS nomeCliente
       FROM Manutencao m
       INNER JOIN Carro ca ON ca.idCarro = m.Carro_idCarro
       INNER JOIN Cliente cl ON cl.idCliente = ca.Cliente_idCliente
       WHERE m.idManutencao = ?`,
      [id]
    );

    if (!registros.length) {
      return res.status(404).json({
        mensagem: "Manutenção não encontrada."
      });
    }

    const [servicos] = await pool.execute(
      `SELECT
         ms.idManutencaoServico, ms.Servico_idServico AS idServico,
         s.nome,
         ms.valorMaoObra
       FROM Manutencao_Servico ms
       INNER JOIN Servico s ON s.idServico = ms.Servico_idServico
       WHERE ms.Manutencao_idManutencao = ?
       ORDER BY s.nome`,
      [id]
    );

    const [pecas] = await pool.execute(
      `SELECT mp.*, mp.Pecas_idPecas AS idPecas, p.nome, f.nomeLoja AS fornecedor
       FROM Manutencao_Peca mp JOIN Pecas p ON p.idPecas = mp.Pecas_idPecas
       LEFT JOIN Fornecedor f ON f.idFornecedor = mp.Fornecedor_idFornecedor
       JOIN Manutencao_Servico ms ON ms.idManutencaoServico = mp.Manutencao_Servico_idManutencaoServico
       WHERE ms.Manutencao_idManutencao = ? ORDER BY mp.idManutencaoPeca`, [id]);
    for (const servico of servicos) servico.pecas = pecas.filter(p => p.Manutencao_Servico_idManutencaoServico === servico.idManutencaoServico);
    return res.json({
      ...registros[0],
      servicos
    });
  } catch (error) {
    return tratarErro(error, res);
  }
}

async function editar(req, res) {
  const body = req.body || {};
  let conexao;

  try {
    if (!idValido(req.params.id)) falha("ID de manutenção inválido.");
    if (!idValido(body.idCarro)) {
      falha("Selecione um veículo válido.");
    }

    if (!dataValida(body.dataManutencao)) {
      falha("Informe a data prevista no formato AAAA-MM-DD.");
    }

    if (!inteiroNaoNegativo(body.kmAtual)) {
      falha("Informe uma quilometragem válida.");
    }

    if (!Array.isArray(body.servicos) || !body.servicos.length) {
      falha("Adicione pelo menos um serviço.");
    }

    const ids = new Set();

    const servicos = body.servicos.map((servico) => {
      if (!servico || !idValido(servico.idServico)) {
        falha("Informe um serviço válido.");
      }

      const valor = servico.valorMaoObra;

      // Aceita números ou textos com até duas casas decimais.
      if (
        !["number", "string"].includes(typeof valor) ||
        !/^\d{1,8}(\.\d{1,2})?$/.test(String(valor))
      ) {
        falha("Informe a mão de obra com até duas casas decimais.");
      }

      const id = Number(servico.idServico);

      if (ids.has(id)) {
        falha("O mesmo serviço não pode ser adicionado duas vezes.");
      }

      ids.add(id);

      return { idServico: id, valorMaoObra: String(valor), pecas: validarPecas(servico.pecas) };
    });

    const observacoes = typeof body.observacoes === "string"
      ? body.observacoes.trim()
      : "";

    if (observacoes.length > 5000) {
      falha("As observações devem ter até 5.000 caracteres.");
    }

    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    const [atuais] = await conexao.execute(
      "SELECT * FROM Manutencao WHERE idManutencao = ? FOR UPDATE",
      [Number(req.params.id)]
    );
    if (!atuais.length) falha("Manutenção não encontrada.", 404);
    if (!["esperando_iniciar", "em_andamento"].includes(atuais[0].status)) {
      falha("Manutenções finalizadas não podem ser editadas.", 409);
    }
    const [carros] = await conexao.execute(
      "SELECT idCarro, quilometragem FROM Carro WHERE idCarro = ? FOR UPDATE",
      [Number(body.idCarro)]
    );

    if (!carros.length) {
      falha("Veículo não encontrado.", 404);
    }

    if (Number(body.kmAtual) < carros[0].quilometragem) {
      falha("A quilometragem não pode ser menor que a atual do veículo.");
    }

    for (const servico of servicos) {
      const [existentes] = await conexao.execute(
        "SELECT idServico FROM Servico WHERE idServico = ?",
        [servico.idServico]
      );

      if (!existentes.length) {
        falha(`Serviço ${servico.idServico} não encontrado.`);
      }
    }

    const id = Number(req.params.id);
    await conexao.execute(
      `UPDATE Manutencao SET Carro_idCarro = ?, dataManutencao = ?,
       kmAtual = ?, observacoes = ? WHERE idManutencao = ?`,
      [Number(body.idCarro), body.dataManutencao, Number(body.kmAtual), observacoes || null, id]
    );
    const [existentes] = await conexao.execute(
      "SELECT idManutencaoServico, Servico_idServico FROM Manutencao_Servico WHERE Manutencao_idManutencao = ? FOR UPDATE",
      [id]
    );
    for (const antigo of existentes) {
      if (!ids.has(antigo.Servico_idServico)) {
        await conexao.execute("DELETE FROM Manutencao_Peca WHERE Manutencao_Servico_idManutencaoServico = ?", [antigo.idManutencaoServico]);
        await conexao.execute(
          "DELETE FROM Manutencao_Servico WHERE idManutencaoServico = ?",
          [antigo.idManutencaoServico]
        );
      }
    }
    for (const servico of servicos) {
      const antigo = existentes.find(item => item.Servico_idServico === servico.idServico);
      if (antigo) {
        await conexao.execute(
          "UPDATE Manutencao_Servico SET valorMaoObra = ? WHERE idManutencaoServico = ?",
          [servico.valorMaoObra, antigo.idManutencaoServico]
        );
        await salvarPecas(conexao, antigo.idManutencaoServico, servico.pecas);
      } else {
        const [novoServico] = await conexao.execute(
          `INSERT INTO Manutencao_Servico (Manutencao_idManutencao, Servico_idServico, valorMaoObra)
           VALUES (?, ?, ?)`, [id, servico.idServico, servico.valorMaoObra]
        );
        await salvarPecas(conexao, novoServico.insertId, servico.pecas || []);
      }
    }

    await conexao.commit();

    return res.status(200).json({
      mensagem: "Manutenção atualizada com sucesso.",
      idManutencao: Number(req.params.id),
      status: atuais[0].status
    });
  } catch (error) {
    if (conexao) await conexao.rollback().catch(console.error);
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({ mensagem: "Não é possível remover um serviço vinculado a peças ou previsões. Os dados foram preservados." });
    }
    return tratarErro(error, res);
  } finally {
    if (conexao) conexao.release();
  }
}

module.exports = { excluir, editar, cadastrar, listar, atualizarStatus, historicoPorCarro, detalhar };
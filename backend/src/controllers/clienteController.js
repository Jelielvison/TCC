const { criarExclusao } = require("../services/exclusaoService");
const excluir = criarExclusao("clientes");
const pool = require("../config/database");

function validarCliente(body) {
  const texto = (valor) =>
    typeof valor === "string" ? valor.trim() : "";

  const dados = {
    nome: texto(body.nome),
    email: texto(body.email).toLowerCase(),
    telefone: texto(body.telefone).replace(/\D/g, ""),
    cpf: texto(body.cpf).replace(/\D/g, "")
  };

  if (!dados.nome || !dados.email || !dados.telefone || !dados.cpf) {
    return { erro: "Preencha nome, e-mail, telefone e CPF." };
  }

  if (dados.nome.length > 100 || dados.email.length > 100) {
    return { erro: "Nome e e-mail devem ter até 100 caracteres." };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email)) {
    return { erro: "Informe um e-mail válido." };
  }

  if (!/^\d{10,11}$/.test(dados.telefone)) {
    return { erro: "Informe um telefone com DDD, com 10 ou 11 dígitos." };
  }

  if (!/^\d{11}$/.test(dados.cpf)) {
    return { erro: "O CPF deve conter 11 dígitos." };
  }

  const entrada = body.endereco;

  if (
    entrada != null &&
    (typeof entrada !== "object" || Array.isArray(entrada))
  ) {
    return { erro: "Endereço inválido." };
  }

  const origem = entrada || {};

  const endereco = {
    cep: texto(origem.cep).replace(/\D/g, ""),
    logradouro: texto(origem.logradouro),
    numero: texto(origem.numero),
    complemento: texto(origem.complemento),
    bairro: texto(origem.bairro),
    cidade: texto(origem.cidade),
    uf: texto(origem.uf).toUpperCase()
  };

  const temEndereco = Object.values(endereco).some(Boolean);

  // O cliente pode ser cadastrado sem endereço.
  if (!temEndereco) {
    return { dados, endereco: null };
  }

  if (
    !endereco.logradouro ||
    !endereco.numero ||
    !endereco.bairro ||
    !endereco.cidade ||
    !endereco.uf
  ) {
    return {
      erro: "Preencha logradouro, número, bairro, cidade e UF do endereço."
    };
  }

  if (endereco.cep && !/^\d{8}$/.test(endereco.cep)) {
    return { erro: "O CEP deve conter 8 dígitos." };
  }

  const ufs = [
    "AC", "AL", "AP", "AM", "BA", "CE", "DF",
    "ES", "GO", "MA", "MT", "MS", "MG", "PA",
    "PB", "PR", "PE", "PI", "RJ", "RN", "RS",
    "RO", "RR", "SC", "SP", "SE", "TO"
  ];

  if (!ufs.includes(endereco.uf)) {
    return { erro: "Informe uma UF válida, como SC." };
  }

  const limites = {
    logradouro: 150,
    numero: 10,
    complemento: 100,
    bairro: 100,
    cidade: 100
  };

  for (const [campo, limite] of Object.entries(limites)) {
    if (endereco[campo].length > limite) {
      return { erro: `${campo}: limite de ${limite} caracteres.` };
    }
  }

  return { dados, endereco };
}

function obterId(valor) {
  const id = Number(valor);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function tratarErro(error, res) {
  if (error.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      mensagem: "Já existe um cliente com esse CPF ou e-mail."
    });
  }

  console.error("Erro na operação de clientes:", error);

  return res.status(500).json({
    mensagem: "Não foi possível realizar a operação."
  });
}

async function salvarEndereco(conexao, idCliente, endereco) {
  if (!endereco) {
    // Ao editar, limpar todos os campos remove o endereço.
    await conexao.execute(
      "DELETE FROM Endereco WHERE Cliente_idCliente = ?",
      [idCliente]
    );
    return;
  }

  const valores = [
    endereco.cep || null,
    endereco.logradouro,
    endereco.numero,
    endereco.complemento || null,
    endereco.bairro,
    endereco.cidade,
    endereco.uf
  ];

  const [existentes] = await conexao.execute(
    "SELECT idEndereco FROM Endereco WHERE Cliente_idCliente = ?",
    [idCliente]
  );

  if (existentes.length) {
    await conexao.execute(
      `UPDATE Endereco
       SET cep = ?, logradouro = ?, numero = ?,
           complemento = ?, bairro = ?, cidade = ?, uf = ?
       WHERE Cliente_idCliente = ?`,
      [...valores, idCliente]
    );
  } else {
    await conexao.execute(
      `INSERT INTO Endereco
       (cep, logradouro, numero, complemento,
        bairro, cidade, uf, Cliente_idCliente)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [...valores, idCliente]
    );
  }
}

const consultaClientes = `
  SELECT
    c.idCliente, c.nome, c.email, c.telefone,
    c.cpf, c.data_cadastro,
    e.idEndereco, e.cep, e.logradouro, e.numero,
    e.complemento, e.bairro, e.cidade, e.uf
  FROM Cliente c
  LEFT JOIN Endereco e ON e.Cliente_idCliente = c.idCliente
`;

function formatarCliente(linha) {
  return {
    idCliente: linha.idCliente,
    nome: linha.nome,
    email: linha.email,
    telefone: linha.telefone,
    cpf: linha.cpf,
    data_cadastro: linha.data_cadastro,
    endereco: linha.idEndereco == null ? null : {
      idEndereco: linha.idEndereco,
      cep: linha.cep,
      logradouro: linha.logradouro,
      numero: linha.numero,
      complemento: linha.complemento,
      bairro: linha.bairro,
      cidade: linha.cidade,
      uf: linha.uf
    }
  };
}

async function cadastrar(req, res) {
  const { erro, dados, endereco } = validarCliente(req.body || {});

  if (erro) {
    return res.status(400).json({ mensagem: erro });
  }

  let conexao;

  try {
    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    const [resultado] = await conexao.execute(
      `INSERT INTO Cliente
       (nome, email, telefone, cpf, data_cadastro)
       VALUES (?, ?, ?, ?, NOW())`,
      [dados.nome, dados.email, dados.telefone, dados.cpf]
    );

    await salvarEndereco(conexao, resultado.insertId, endereco);
    await conexao.commit();

    return res.status(201).json({
      mensagem: "Cliente cadastrado com sucesso.",
      idCliente: resultado.insertId
    });
  } catch (error) {
    if (conexao) {
      await conexao.rollback().catch(console.error);
    }
    return tratarErro(error, res);
  } finally {
    if (conexao) conexao.release();
  }
}

async function listar(req, res) {
  const busca =
    typeof req.query.busca === "string" ? req.query.busca.trim() : "";

  const cpfBusca = busca.replace(/\D/g, "");

  try {
    const [clientes] = await pool.execute(
      `${consultaClientes}
       WHERE c.nome LIKE ? OR c.cpf LIKE ?
       ORDER BY c.nome, c.idCliente`,
      [`%${busca}%`, `%${cpfBusca || busca}%`]
    );

    return res.json(clientes.map(formatarCliente));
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
    const [clientes] = await pool.execute(
      `${consultaClientes} WHERE c.idCliente = ?`,
      [id]
    );

    if (!clientes.length) {
      return res.status(404).json({
        mensagem: "Cliente não encontrado."
      });
    }

    return res.json(formatarCliente(clientes[0]));
  } catch (error) {
    return tratarErro(error, res);
  }
}

async function editar(req, res) {
  const id = obterId(req.params.id);

  if (!id) {
    return res.status(400).json({ mensagem: "ID inválido." });
  }

  const { erro, dados, endereco } = validarCliente(req.body || {});

  if (erro) {
    return res.status(400).json({ mensagem: erro });
  }

  let conexao;

  try {
    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    const [existentes] = await conexao.execute(
      "SELECT idCliente FROM Cliente WHERE idCliente = ? FOR UPDATE",
      [id]
    );

    if (!existentes.length) {
      await conexao.rollback();
      return res.status(404).json({
        mensagem: "Cliente não encontrado."
      });
    }

    await conexao.execute(
      `UPDATE Cliente
       SET nome = ?, email = ?, telefone = ?, cpf = ?
       WHERE idCliente = ?`,
      [dados.nome, dados.email, dados.telefone, dados.cpf, id]
    );

    // Se a API receber uma edição sem o campo endereco,
    // mantém o endereço existente.
    if (Object.prototype.hasOwnProperty.call(req.body, "endereco")) {
      await salvarEndereco(conexao, id, endereco);
    }

    await conexao.commit();

    return res.json({
      mensagem: "Cliente atualizado com sucesso."
    });
  } catch (error) {
    if (conexao) {
      await conexao.rollback().catch(console.error);
    }
    return tratarErro(error, res);
  } finally {
    if (conexao) conexao.release();
  }
}

module.exports = { excluir, cadastrar, listar, buscarPorId, editar };
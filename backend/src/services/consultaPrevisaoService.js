const pool = require("../config/database");
const { calcularPrevisao } = require("./previsaoService");
async function consultarPrevisoes(executor = pool, id) {
    const [relogio] = await executor.query("SELECT DATE_FORMAT(CURRENT_DATE(), '%Y-%m-%d') AS hoje");
    // Seleciona os serviços já realizados ou associados a planos antigos.
    // Os intervalos antigos dos planos não participam do novo cálculo.
    const [registros] = await executor.execute(`SELECT pares.idCarro, pares.idServico,
      ca.placa, ca.modelo, ca.quilometragem, ca.mediaKmMensal, ca.tipoTrajeto,
      ca.frequenciaUsoDiasSemana, ca.Cliente_idCliente AS idCliente, cl.telefone, cl.email, cl.nome AS nomeCliente, s.nome AS nomeServico,
      s.intervaloKmCidade, s.intervaloKmRural, s.intervaloKmRodovia,
      s.intervaloMeses, s.fonteIntervalos,
      ms.idManutencaoServico, m.kmAtual AS kmUltimaManutencao,
      DATE_FORMAT(m.dataManutencao, '%Y-%m-%d') AS dataUltimaManutencao,
      (SELECT DATE_FORMAT(h.dataRegistro, '%Y-%m-%d') FROM Historico_Quilometragem h
       WHERE h.Carro_idCarro = ca.idCarro AND h.quilometragem = ca.quilometragem
       ORDER BY h.dataRegistro DESC, h.idHistorico DESC LIMIT 1) AS dataLeitura
      FROM (
        SELECT m0.Carro_idCarro AS idCarro, ms0.Servico_idServico AS idServico
        FROM Manutencao m0 INNER JOIN Manutencao_Servico ms0 ON ms0.Manutencao_idManutencao = m0.idManutencao
        WHERE m0.status = 'finalizado'
        UNION
        SELECT p.Carro_idCarro, p.Servico_idServico FROM Plano_Manutencao p WHERE p.ativo = 1
      ) pares
      INNER JOIN Carro ca ON ca.idCarro = pares.idCarro
      INNER JOIN Cliente cl ON cl.idCliente = ca.Cliente_idCliente
      INNER JOIN Servico s ON s.idServico = pares.idServico
      LEFT JOIN Manutencao_Servico ms ON ms.idManutencaoServico = (
        SELECT x.idManutencaoServico FROM Manutencao_Servico x
        INNER JOIN Manutencao y ON y.idManutencao = x.Manutencao_idManutencao
        WHERE y.Carro_idCarro = pares.idCarro AND x.Servico_idServico = pares.idServico AND y.status = 'finalizado'
        ORDER BY y.dataManutencao DESC, y.idManutencao DESC, x.idManutencaoServico DESC LIMIT 1
      )
      LEFT JOIN Manutencao m ON m.idManutencao = ms.Manutencao_idManutencao
      ${id !== undefined ? "WHERE pares.idCarro = ?" : ""}
      ORDER BY ca.placa, s.nome`, id !== undefined ? [Number(id)] : []);
    return { dataCalculo: relogio[0].hoje, previsoes: registros.map(p => calcularPrevisao(p, relogio[0].hoje)) };
}
module.exports = { consultarPrevisoes };

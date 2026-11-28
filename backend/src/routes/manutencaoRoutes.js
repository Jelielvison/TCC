const express = require("express");
const controller = require("../controllers/manutencaoController");

const router = express.Router();

router.post("/", controller.cadastrar);
router.get("/", controller.listar);
router.get("/carro/:idCarro", controller.historicoPorCarro);
router.get("/:id", controller.detalhar);
router.put("/:id", controller.editar);
router.patch("/:id/status", controller.atualizarStatus);

router.delete("/:id", controller.excluir);

module.exports = router;
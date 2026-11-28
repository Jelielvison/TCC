const express = require("express");
const controller = require("../controllers/carroController");

const router = express.Router();

router.post("/", controller.cadastrar);
router.get("/", controller.listar);
router.get("/:id", controller.buscarPorId);
router.put("/:id", controller.editar);
router.post("/:id/quilometragem", controller.registrarQuilometragem);
router.get("/:id/quilometragem", controller.historicoQuilometragem);

router.delete("/:id", controller.excluir);

module.exports = router;
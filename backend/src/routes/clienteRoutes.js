const express = require("express");
const clienteController = require("../controllers/clienteController");

const router = express.Router();

router.post("/", clienteController.cadastrar);
router.get("/", clienteController.listar);
router.get("/:id", clienteController.buscarPorId);
router.put("/:id", clienteController.editar);
router.delete("/:id", clienteController.excluir);

module.exports = router;
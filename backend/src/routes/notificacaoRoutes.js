const express = require("express");
const controller = require("../controllers/notificacaoController");
const router = express.Router();
router.get("/", controller.listar);
router.post("/sincronizar", controller.sincronizar);
router.patch("/:id/contato", controller.contato);
module.exports = router;

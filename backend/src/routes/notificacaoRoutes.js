const express = require("express");
const controller = require("../controllers/notificacaoController");
const router = express.Router();
router.get("/", controller.listar);
router.post("/sincronizar", controller.sincronizar);
router.patch("/contato-grupo", controller.contatoGrupo);
router.patch("/:id/contato", controller.contato);
module.exports = router;

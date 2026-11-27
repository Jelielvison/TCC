const express = require("express");
const controller = require("../controllers/previsaoController");
const router = express.Router();
router.get("/", controller.listar);
router.post("/planos", controller.planoAntigo);
router.put("/planos/:id", controller.planoAntigo);
module.exports = router;

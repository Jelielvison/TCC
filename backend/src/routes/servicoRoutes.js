const express = require("express");
const controller = require("../controllers/servicoController");

const router = express.Router();

router.post("/", controller.cadastrar);
router.get("/", controller.listar);
router.put("/:id", controller.editar);

module.exports = router;
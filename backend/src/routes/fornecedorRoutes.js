const router = require('express').Router();
const controller = require('../controllers/fornecedorController');
router.get('/', controller.listar);
router.post('/', controller.cadastrar);
router.put('/:id', controller.editar);
router.delete('/:id', controller.excluir);
module.exports = router;

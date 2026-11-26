const router = require('express').Router()
const controller = require('../controllers/subjectController')

router.get('/', controller.index)
router.get('/uj', controller.newForm)
router.post('/uj', controller.create)
router.get('/:id/szerkesztes', controller.editForm)
router.post('/:id/szerkesztes', controller.update)
router.post('/:id/torol', controller.remove)

module.exports = router

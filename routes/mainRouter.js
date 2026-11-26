const router = require('express').Router()
const controller = require('../controllers/mainController')
const studentRoutes = require('./studentRoutes')
const { isLoggedIn, isAdmin } = require('../middleware/auth')

router.get('/', controller.home)
router.get('/adatbazis', controller.database)
router.get('/kapcsolat', controller.contactForm)
router.post('/kapcsolat', controller.sendContact)
router.get('/uzenetek', isLoggedIn, controller.messages)
router.get('/diagram', controller.chart)

router.get('/register', controller.registerGet)
router.post('/register', controller.registerPost)
router.get('/login', controller.loginGet)
router.post('/login', controller.loginPost)
router.post('/logout', controller.logout)
router.get('/user', isLoggedIn, controller.userPage)
router.get('/admin', isAdmin, controller.adminPage)

router.use('/crud', isAdmin, studentRoutes)

module.exports = router

const router = require('express').Router()
const controller = require('../controllers/mainController')
const studentRoutes = require('./studentRoutes')
const subjectRoutes = require('./subjectRoutes')
const gradeRoutes = require('./gradeRoutes')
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

router.use('/crud/targyak', isAdmin, subjectRoutes)
router.use('/crud/jegyek', isAdmin, gradeRoutes)
router.use('/crud', isAdmin, studentRoutes)

module.exports = router

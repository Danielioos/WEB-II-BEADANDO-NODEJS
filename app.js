require('dotenv').config()
const path = require('path')
const express = require('express')
const session = require('express-session')
const MongoStore = require('connect-mongo')
const connectDB = require('./config/db')
const mainRouter = require('./routes/mainRouter')

if (!process.env.MONGODB_URI) throw new Error('Állítsd be a MONGODB_URI környezeti változót.')
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) throw new Error('A SESSION_SECRET legyen legalább 32 karakter hosszú.')

const app = express()
app.set('view engine', 'ejs')
app.set('views', path.join(__dirname, 'views'))
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1)

app.use(express.urlencoded({ extended: false, limit: '20kb' }))
app.use(express.static(path.join(__dirname, 'public')))
app.use(session({
  name: 'naplo.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: 'sessions'
  }),
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24
  }
}))

app.use((req, res, next) => {
  res.locals.user = req.session.user || null
  res.locals.message = req.session.message || ''
  res.locals.messageType = req.session.messageType || 'success'
  res.locals.authors = [
    { name: process.env.AUTHOR_1_NAME || 'Gombár Dániel', neptun: process.env.AUTHOR_1_NEPTUN || 'ITCK81' },
    { name: process.env.AUTHOR_2_NAME || 'Dudás Vivien', neptun: process.env.AUTHOR_2_NEPTUN || 'BBSLXC' }
  ].filter(author => author.name)
  delete req.session.message
  delete req.session.messageType
  next()
})

app.use('/', mainRouter)

app.use((req, res) => {
  res.status(404).render('notFound', { title: 'Nem található oldal' })
})

app.use((error, req, res, next) => {
  console.error(error.message)
  res.status(500).render('error', { title: 'Hiba', message: 'Az oldal betöltése közben hiba történt.' })
})

connectDB().then(() => {
  const port = process.env.PORT || 3000
  app.listen(port, () => console.log(`A szerver elindult a ${port} porton.`))
}).catch(error => {
  console.error('Nem sikerült kapcsolódni a MongoDB-hez:', error.message)
  process.exit(1)
})

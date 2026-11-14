const bcrypt = require('bcrypt')
const Student = require('../models/Student')
const Subject = require('../models/Subject')
const Grade = require('../models/Grade')
const Message = require('../models/Message')
const User = require('../models/User')

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function searchText(value) {
  return new RegExp(escapeRegex(value), 'i')
}

exports.home = async (req, res) => {
  const [studentCount, subjectCount, gradeCount, latestGrades] = await Promise.all([
    Student.countDocuments(),
    Subject.countDocuments(),
    Grade.countDocuments(),
    Grade.find().sort({ date: -1, sourceId: -1 }).limit(5).populate('student').populate('subject').lean()
  ])
  res.render('home', {
    title: 'Főoldal',
    studentCount,
    subjectCount,
    gradeCount,
    latestGrades
  })
}

exports.database = async (req, res) => {
  const type = ['diak', 'targy', 'jegy'].includes(req.query.type) ? req.query.type : 'jegy'
  const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : ''
  const pageSize = 30
  const page = Math.max(1, parseInt(req.query.page, 10) || 1)
  const pattern = search ? searchText(search) : null
  let query = {}
  let Model

  if (type === 'diak') {
    Model = Student
    if (pattern) query = { $or: [{ name: pattern }, { className: pattern }] }
  } else if (type === 'targy') {
    Model = Subject
    if (pattern) query = { $or: [{ name: pattern }, { category: pattern }] }
  } else {
    Model = Grade
    if (pattern) {
      const [students, subjects] = await Promise.all([
        Student.find({ name: pattern }).select('_id').lean(),
        Subject.find({ name: pattern }).select('_id').lean()
      ])
      query = {
        $or: [
          { student: { $in: students.map(student => student._id) } },
          { subject: { $in: subjects.map(subject => subject._id) } },
          { type: pattern }
        ]
      }
    }
  }

  const total = await Model.countDocuments(query)
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(page, pageCount)
  let results = Model.find(query)
  if (type === 'jegy') results = results.sort({ date: -1, sourceId: -1 }).populate('student').populate('subject')
  else results = results.sort({ sourceId: 1 })
  const rows = await results.skip((currentPage - 1) * pageSize).limit(pageSize).lean()

  res.render('database', {
    title: 'Adatbázis',
    type,
    search,
    rows,
    currentPage,
    pageCount
  })
}

exports.contactForm = (req, res) => {
  res.render('contact', { title: 'Kapcsolat', formData: {}, error: '' })
}

exports.sendContact = async (req, res) => {
  const formData = {
    name: typeof req.body.name === 'string' ? req.body.name.trim() : '',
    email: typeof req.body.email === 'string' ? req.body.email.trim() : '',
    subject: typeof req.body.subject === 'string' ? req.body.subject.trim() : '',
    message: typeof req.body.message === 'string' ? req.body.message.trim() : ''
  }
  const validEmail = /^\S+@\S+\.\S+$/.test(formData.email)

  if (formData.name.length < 2 || formData.name.length > 100 || !validEmail || formData.email.length > 150 || formData.subject.length < 2 || formData.subject.length > 150 || formData.message.length < 10 || formData.message.length > 5000) {
    return res.status(400).render('contact', {
      title: 'Kapcsolat',
      formData,
      error: 'Ellenőrizd a mezőket. Az üzenet 10 és 5000 karakter közötti legyen.'
    })
  }

  await Message.create(formData)
  req.session.message = 'Az üzenetet elmentettük.'
  req.session.messageType = 'success'
  res.redirect('/kapcsolat')
}

exports.messages = async (req, res) => {
  const pageSize = 25
  const page = Math.max(1, parseInt(req.query.page, 10) || 1)
  const total = await Message.countDocuments()
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(page, pageCount)
  const rows = await Message.find().sort({ createdAt: -1, _id: -1 }).skip((currentPage - 1) * pageSize).limit(pageSize).lean()
  res.render('messages', { title: 'Üzenetek', rows, currentPage, pageCount })
}

exports.chart = async (req, res) => {
  const groups = await Grade.aggregate([
    { $group: { _id: '$subject', count: { $sum: 1 }, average: { $avg: '$value' } } },
    { $sort: { count: -1 } }
  ])
  const subjects = await Subject.find({ _id: { $in: groups.map(group => group._id) } }).select('_id name').lean()
  const subjectNames = new Map(subjects.map(subject => [String(subject._id), subject.name]))
  const chartRows = groups.filter(group => subjectNames.has(String(group._id)))
  res.render('chart', {
    title: 'Diagram',
    labels: chartRows.map(group => subjectNames.get(String(group._id))),
    counts: chartRows.map(group => group.count),
    averages: chartRows.map(group => Number(group.average.toFixed(2)))
  })
}

exports.userPage = (req, res) => {
  res.render('user', { title: 'Felhasználói oldal' })
}

exports.adminPage = (req, res) => {
  res.render('admin', { title: 'Admin oldal' })
}

exports.registerGet = (req, res) => {
  res.render('register', { title: 'Regisztráció' })
}

exports.registerPost = async (req, res) => {
  const username = typeof req.body.username === 'string' ? req.body.username.trim().toLowerCase() : ''
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  const passwordAgain = typeof req.body.passwordAgain === 'string' ? req.body.passwordAgain : ''

  if (!/^[a-z0-9._-]{3,30}$/.test(username) || password.length < 8 || password !== passwordAgain) {
    req.session.message = 'Adj meg 3-30 karakteres felhasználónevet, legalább 8 karakteres jelszót, és írd be újra ugyanazt a jelszót.'
    req.session.messageType = 'danger'
    return res.redirect('/register')
  }

  try {
    const existingUser = await User.findOne({ username })
    if (existingUser) {
      req.session.message = 'Már van ilyen felhasználó. Válassz másik felhasználónevet.'
      req.session.messageType = 'danger'
      return res.redirect('/register')
    }

    const hash = await bcrypt.hash(password, 10)
    await User.create({ username, password: hash, role: 'user' })
    req.session.message = 'Sikeres regisztráció. Most bejelentkezhetsz.'
    req.session.messageType = 'success'
    res.redirect('/login')
  } catch (error) {
    if (error.code === 11000) {
      req.session.message = 'Már van ilyen felhasználó. Válassz másik felhasználónevet.'
      req.session.messageType = 'danger'
      return res.redirect('/register')
    }
    throw error
  }
}

exports.loginGet = (req, res) => {
  res.render('login', { title: 'Bejelentkezés' })
}

exports.loginPost = async (req, res) => {
  const username = typeof req.body.username === 'string' ? req.body.username.trim().toLowerCase() : ''
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  const user = await User.findOne({ username })
  const ok = user && await bcrypt.compare(password, user.password)

  if (!ok) {
    req.session.message = 'Nem sikerült a bejelentkezés. Ellenőrizd az adatokat, majd próbáld újra.'
    req.session.messageType = 'danger'
    return res.redirect('/login')
  }

  await new Promise((resolve, reject) => {
    req.session.regenerate(error => error ? reject(error) : resolve())
  })
  req.session.user = { id: user._id, username: user.username, role: user.role }
  req.session.message = 'Sikeres bejelentkezés.'
  req.session.messageType = 'success'
  res.redirect(user.role === 'admin' ? '/admin' : '/user')
}

exports.logout = (req, res, next) => {
  req.session.destroy(error => {
    if (error) return next(error)
    res.clearCookie('naplo.sid')
    res.redirect('/')
  })
}

const Student = require('../models/Student')
const Grade = require('../models/Grade')

function pageData(page) {
  return {
    currentPage: Math.max(1, parseInt(page, 10) || 1),
    pageSize: 30
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

exports.index = async (req, res) => {
  const { currentPage, pageSize } = pageData(req.query.page)
  const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : ''
  const query = search ? { $or: [
    { name: new RegExp(escapeRegex(search), 'i') },
    { className: new RegExp(escapeRegex(search), 'i') }
  ] } : {}
  const total = await Student.countDocuments(query)
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(currentPage, pageCount)
  const rows = await Student.find(query).sort({ sourceId: 1 }).skip((safePage - 1) * pageSize).limit(pageSize).lean()
  res.render('crud/index', { title: 'Diákok kezelése', rows, search, currentPage: safePage, pageCount, activeCrud: 'diak' })
}

exports.newForm = (req, res) => {
  res.render('crud/new', { title: 'Új diák', error: '', student: {} })
}

exports.create = async (req, res) => {
  const student = {
    name: typeof req.body.name === 'string' ? req.body.name.trim() : '',
    className: typeof req.body.className === 'string' ? req.body.className.trim() : '',
    male: req.body.male === 'true'
  }
  if (student.name.length < 2 || student.name.length > 100 || student.className.length < 1 || student.className.length > 20) {
    return res.status(400).render('crud/new', { title: 'Új diák', error: 'Adj meg érvényes nevet és osztályt.', student })
  }
  const lastStudent = await Student.findOne().sort({ sourceId: -1 }).select('sourceId').lean()
  await Student.create({ ...student, sourceId: (lastStudent?.sourceId || 0) + 1 })
  req.session.message = 'A diákot felvettük.'
  req.session.messageType = 'success'
  res.redirect('/crud')
}

exports.editForm = async (req, res) => {
  const student = await Student.findById(req.params.id).lean()
  if (!student) return res.status(404).render('notFound', { title: 'Nem található oldal' })
  res.render('crud/edit', { title: 'Diák szerkesztése', error: '', student })
}

exports.update = async (req, res) => {
  const student = await Student.findById(req.params.id)
  if (!student) return res.status(404).render('notFound', { title: 'Nem található oldal' })
  const values = {
    name: typeof req.body.name === 'string' ? req.body.name.trim() : '',
    className: typeof req.body.className === 'string' ? req.body.className.trim() : '',
    male: req.body.male === 'true'
  }
  if (values.name.length < 2 || values.name.length > 100 || values.className.length < 1 || values.className.length > 20) {
    return res.status(400).render('crud/edit', { title: 'Diák szerkesztése', error: 'Adj meg érvényes nevet és osztályt.', student: { ...student.toObject(), ...values } })
  }
  Object.assign(student, values)
  await student.save()
  req.session.message = 'A diák adatait frissítettük.'
  req.session.messageType = 'success'
  res.redirect('/crud')
}

exports.remove = async (req, res) => {
  const student = await Student.findById(req.params.id)
  if (!student) return res.status(404).render('notFound', { title: 'Nem található oldal' })
  await Grade.deleteMany({ student: student._id })
  await student.deleteOne()
  req.session.message = 'A diákot és a hozzá tartozó jegyeket töröltük.'
  req.session.messageType = 'success'
  res.redirect('/crud')
}

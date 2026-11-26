const mongoose = require('mongoose')
const Grade = require('../models/Grade')
const Student = require('../models/Student')
const Subject = require('../models/Subject')

function pageData(page) {
  return {
    currentPage: Math.max(1, parseInt(page, 10) || 1),
    pageSize: 30
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function formValues(body) {
  return {
    student: typeof body.student === 'string' ? body.student : '',
    subject: typeof body.subject === 'string' ? body.subject : '',
    date: typeof body.date === 'string' ? body.date.trim() : '',
    value: typeof body.value === 'string' ? body.value : '',
    type: typeof body.type === 'string' ? body.type.trim() : ''
  }
}

function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T12:00:00.000Z`)
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date
}

function dateInputValue(date) {
  return date instanceof Date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : ''
}

function validGrade(values) {
  return mongoose.isValidObjectId(values.student) &&
    mongoose.isValidObjectId(values.subject) &&
    Boolean(parseDate(values.date)) &&
    /^[1-5]$/.test(values.value) &&
    values.type.length >= 2 && values.type.length <= 100
}

async function formOptions() {
  const [students, subjects] = await Promise.all([
    Student.find().select('name className').sort({ className: 1, name: 1 }).lean(),
    Subject.find().select('name').sort({ name: 1 }).lean()
  ])
  return { students, subjects }
}

async function renderGradeForm(res, view, status, title, error, grade) {
  const options = await formOptions()
  return res.status(status).render(view, { title, error, grade, ...options })
}

exports.index = async (req, res) => {
  const { currentPage, pageSize } = pageData(req.query.page)
  const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : ''
  let query = {}
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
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
  const total = await Grade.countDocuments(query)
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(currentPage, pageCount)
  const rows = await Grade.find(query).sort({ date: -1, sourceId: -1 }).populate('student').populate('subject').skip((safePage - 1) * pageSize).limit(pageSize).lean()
  res.render('crud/grades/index', { title: 'Jegyek kezelése', rows, search, currentPage: safePage, pageCount, activeCrud: 'jegy' })
}

exports.newForm = async (req, res) => {
  const grade = { student: '', subject: '', date: dateInputValue(new Date()), value: '5', type: '' }
  const options = await formOptions()
  res.render('crud/grades/new', { title: 'Új jegy', error: '', grade, ...options })
}

exports.create = async (req, res) => {
  const values = formValues(req.body)
  if (!validGrade(values)) {
    return renderGradeForm(res, 'crud/grades/new', 400, 'Új jegy', 'Ellenőrizd a diákot, a tantárgyat, a dátumot, az 1–5 közötti jegyet és a típust.', values)
  }
  const [studentExists, subjectExists] = await Promise.all([
    Student.exists({ _id: values.student }),
    Subject.exists({ _id: values.subject })
  ])
  if (!studentExists || !subjectExists) {
    return renderGradeForm(res, 'crud/grades/new', 400, 'Új jegy', 'Válassz létező diákot és tantárgyat.', values)
  }
  const lastGrade = await Grade.findOne().sort({ sourceId: -1 }).select('sourceId').lean()
  await Grade.create({
    sourceId: (lastGrade?.sourceId || 0) + 1,
    student: values.student,
    subject: values.subject,
    date: parseDate(values.date),
    value: Number(values.value),
    type: values.type
  })
  req.session.message = 'A jegyet felvettük.'
  req.session.messageType = 'success'
  res.redirect('/crud/jegyek')
}

exports.editForm = async (req, res) => {
  const grade = mongoose.isValidObjectId(req.params.id) ? await Grade.findById(req.params.id).lean() : null
  if (!grade) return res.status(404).render('notFound', { title: 'Nem található oldal' })
  grade.date = dateInputValue(grade.date)
  const options = await formOptions()
  res.render('crud/grades/edit', { title: 'Jegy szerkesztése', error: '', grade, ...options })
}

exports.update = async (req, res) => {
  const grade = mongoose.isValidObjectId(req.params.id) ? await Grade.findById(req.params.id) : null
  if (!grade) return res.status(404).render('notFound', { title: 'Nem található oldal' })
  const values = formValues(req.body)
  if (!validGrade(values)) {
    return renderGradeForm(res, 'crud/grades/edit', 400, 'Jegy szerkesztése', 'Ellenőrizd a diákot, a tantárgyat, a dátumot, az 1–5 közötti jegyet és a típust.', { ...values, _id: grade._id, sourceId: grade.sourceId })
  }
  const [studentExists, subjectExists] = await Promise.all([
    Student.exists({ _id: values.student }),
    Subject.exists({ _id: values.subject })
  ])
  if (!studentExists || !subjectExists) {
    return renderGradeForm(res, 'crud/grades/edit', 400, 'Jegy szerkesztése', 'Válassz létező diákot és tantárgyat.', { ...values, _id: grade._id, sourceId: grade.sourceId })
  }
  grade.student = values.student
  grade.subject = values.subject
  grade.date = parseDate(values.date)
  grade.value = Number(values.value)
  grade.type = values.type
  await grade.save()
  req.session.message = 'A jegy adatait frissítettük.'
  req.session.messageType = 'success'
  res.redirect('/crud/jegyek')
}

exports.remove = async (req, res) => {
  const grade = mongoose.isValidObjectId(req.params.id) ? await Grade.findById(req.params.id) : null
  if (!grade) return res.status(404).render('notFound', { title: 'Nem található oldal' })
  await grade.deleteOne()
  req.session.message = 'A jegyet töröltük.'
  req.session.messageType = 'success'
  res.redirect('/crud/jegyek')
}

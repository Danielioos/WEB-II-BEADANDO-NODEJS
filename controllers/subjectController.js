const mongoose = require('mongoose')
const Subject = require('../models/Subject')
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

function subjectValues(body) {
  return {
    name: typeof body.name === 'string' ? body.name.trim() : '',
    category: typeof body.category === 'string' ? body.category.trim() : ''
  }
}

function validSubject(subject) {
  return subject.name.length >= 2 && subject.name.length <= 100 && subject.category.length >= 1 && subject.category.length <= 60
}

exports.index = async (req, res) => {
  const { currentPage, pageSize } = pageData(req.query.page)
  const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : ''
  const pattern = search ? new RegExp(escapeRegex(search), 'i') : null
  const query = pattern ? { $or: [{ name: pattern }, { category: pattern }] } : {}
  const total = await Subject.countDocuments(query)
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(currentPage, pageCount)
  const rows = await Subject.find(query).sort({ sourceId: 1 }).skip((safePage - 1) * pageSize).limit(pageSize).lean()
  res.render('crud/subjects/index', { title: 'Tantárgyak kezelése', rows, search, currentPage: safePage, pageCount, activeCrud: 'targy' })
}

exports.newForm = (req, res) => {
  res.render('crud/subjects/new', { title: 'Új tantárgy', error: '', subject: {} })
}

exports.create = async (req, res) => {
  const subject = subjectValues(req.body)
  if (!validSubject(subject)) {
    return res.status(400).render('crud/subjects/new', { title: 'Új tantárgy', error: 'Adj meg érvényes tantárgynevet és kategóriát.', subject })
  }
  const lastSubject = await Subject.findOne().sort({ sourceId: -1 }).select('sourceId').lean()
  await Subject.create({ ...subject, sourceId: (lastSubject?.sourceId || 0) + 1 })
  req.session.message = 'A tantárgyat felvettük.'
  req.session.messageType = 'success'
  res.redirect('/crud/targyak')
}

exports.editForm = async (req, res) => {
  const subject = mongoose.isValidObjectId(req.params.id) ? await Subject.findById(req.params.id).lean() : null
  if (!subject) return res.status(404).render('notFound', { title: 'Nem található oldal' })
  res.render('crud/subjects/edit', { title: 'Tantárgy szerkesztése', error: '', subject })
}

exports.update = async (req, res) => {
  const subject = mongoose.isValidObjectId(req.params.id) ? await Subject.findById(req.params.id) : null
  if (!subject) return res.status(404).render('notFound', { title: 'Nem található oldal' })
  const values = subjectValues(req.body)
  if (!validSubject(values)) {
    return res.status(400).render('crud/subjects/edit', {
      title: 'Tantárgy szerkesztése',
      error: 'Adj meg érvényes tantárgynevet és kategóriát.',
      subject: { ...subject.toObject(), ...values }
    })
  }
  Object.assign(subject, values)
  await subject.save()
  req.session.message = 'A tantárgy adatait frissítettük.'
  req.session.messageType = 'success'
  res.redirect('/crud/targyak')
}

exports.remove = async (req, res) => {
  const subject = mongoose.isValidObjectId(req.params.id) ? await Subject.findById(req.params.id) : null
  if (!subject) return res.status(404).render('notFound', { title: 'Nem található oldal' })
  await Grade.deleteMany({ subject: subject._id })
  await subject.deleteOne()
  req.session.message = 'A tantárgyat és a hozzá tartozó jegyeket töröltük.'
  req.session.messageType = 'success'
  res.redirect('/crud/targyak')
}

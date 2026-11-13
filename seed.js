require('dotenv').config()
const mongoose = require('mongoose')
const Student = require('./models/Student')
const Subject = require('./models/Subject')
const Grade = require('./models/Grade')
const studentsSource = require('./data/diak.json')
const subjectsSource = require('./data/targy.json')
const gradesSource = require('./data/jegy.json')

async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('Állítsd be a MONGODB_URI környezeti változót.')
  await mongoose.connect(process.env.MONGODB_URI)
  await Promise.all([Student.deleteMany({}), Subject.deleteMany({}), Grade.deleteMany({})])

  const students = await Student.insertMany(studentsSource.map(row => ({
    sourceId: row.sourceId,
    name: row.nev,
    className: row.osztaly,
    male: row.fiu
  })))
  const subjects = await Subject.insertMany(subjectsSource.map(row => ({
    sourceId: row.sourceId,
    name: row.nev,
    category: row.kategoria
  })))
  const studentIds = new Map(students.map(student => [student.sourceId, student._id]))
  const subjectIds = new Map(subjects.map(subject => [subject.sourceId, subject._id]))
  const grades = gradesSource.map(row => ({
    sourceId: row.sourceId,
    student: studentIds.get(row.diakid),
    subject: subjectIds.get(row.targyid),
    date: new Date(`${row.datum.replaceAll('.', '-')}T00:00:00.000Z`),
    value: row.ertek,
    type: row.tipus
  })).filter(row => row.student && row.subject)

  await Grade.insertMany(grades)
  console.log(`${students.length} diák, ${subjects.length} tantárgy és ${grades.length} jegy feltöltve.`)
}

seed().catch(error => {
  console.error(error.message)
  process.exitCode = 1
}).finally(async () => {
  if (mongoose.connection.readyState) await mongoose.disconnect()
})

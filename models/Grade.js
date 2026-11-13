const mongoose = require('mongoose')

const gradeSchema = new mongoose.Schema({
  sourceId: { type: Number, required: true, unique: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  date: { type: Date, required: true },
  value: { type: Number, required: true, min: 1, max: 5 },
  type: { type: String, required: true }
})

module.exports = mongoose.model('Grade', gradeSchema)

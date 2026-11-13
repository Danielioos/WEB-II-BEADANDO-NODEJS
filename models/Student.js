const mongoose = require('mongoose')

const studentSchema = new mongoose.Schema({
  sourceId: { type: Number, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  className: { type: String, required: true, trim: true },
  male: { type: Boolean, default: false }
})

module.exports = mongoose.model('Student', studentSchema)

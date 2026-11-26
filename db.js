const mongoose = require('mongoose')

async function connectDB() {
  await mongoose.connect(process.env.MONGODB_URI)
  console.log('A MongoDB kapcsolat létrejött.')
}

module.exports = connectDB

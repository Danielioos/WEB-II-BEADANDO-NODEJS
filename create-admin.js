require('dotenv').config()
const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const User = require('./models/User')

async function createAdmin() {
  const username = (process.env.ADMIN_USERNAME || '').trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD || ''
  if (!process.env.MONGODB_URI || !/^[a-z0-9._-]{3,30}$/.test(username) || password.length < 12) {
    throw new Error('Állítsd be a MONGODB_URI, egy érvényes ADMIN_USERNAME és legalább 12 karakteres ADMIN_PASSWORD értékeket.')
  }

  await mongoose.connect(process.env.MONGODB_URI)
  const hash = await bcrypt.hash(password, 10)
  await User.findOneAndUpdate(
    { username },
    { username, password: hash, role: 'admin' },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  )
  console.log(`Az admin fiók készen áll: ${username}`)
}

createAdmin().catch(error => {
  console.error(error.message)
  process.exitCode = 1
}).finally(async () => {
  if (mongoose.connection.readyState) await mongoose.disconnect()
})

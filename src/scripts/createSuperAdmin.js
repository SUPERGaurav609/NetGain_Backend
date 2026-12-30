import 'dotenv/config'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import Admin from '../models/Admin.js'

const SEED_EMAIL = 'admin@gmail.com'
const SEED_PASSWORD = 'admin123'

async function createSuperAdmin() {
  try {
    await connectDB()

    const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10)
    const existing = await Admin.findOne({ email: SEED_EMAIL })

    if (existing) {
      existing.passwordHash = passwordHash
      existing.status = 'Active'
      await existing.save()
      console.log(`Super Admin updated: ${existing.email} (${existing.adminCode})`)
    } else {
      const count = await Admin.countDocuments()
      const adminCode = `NGA-ADMIN-${String(count + 1).padStart(2, '0')}`
      const created = await Admin.create({
        adminCode,
        fullName: 'Super Admin',
        role: 'Chief Administrator',
        email: SEED_EMAIL,
        passwordHash,
        location: 'New Delhi, India',
        status: 'Active',
      })
      console.log(`Super Admin created: ${created.email} (${created.adminCode})`)
    }
  } catch (error) {
    console.error('Failed to seed Super Admin:', error.message)
    process.exitCode = 1
  } finally {
    await mongoose.disconnect()
  }
}

createSuperAdmin()

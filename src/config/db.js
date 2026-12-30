import mongoose from 'mongoose'

export async function connectDB() {
  const uri = process.env.DATABASE_URL
  if (!uri) {
    throw new Error('DATABASE_URL is not defined in .env')
  }

  const conn = await mongoose.connect(uri, {
    dbName: 'netgain_affiliate',
  })

  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`)
  return conn
}

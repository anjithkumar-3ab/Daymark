import dotenv from 'dotenv'
import mongoose from 'mongoose'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { createApp } from './app.js'
import Task from './models/Task.js'

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '.env') })

const port = Number(process.env.PORT || 4000)
const mongoUri = process.env.MONGODB_URI

if (!mongoUri) {
  console.error('MONGODB_URI is required. Copy server/.env.example to server/.env and set the connection string.')
  process.exitCode = 1
} else if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be an integer between 1 and 65535.')
  process.exitCode = 1
} else {
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
    const app = createApp(Task)
    const server = app.listen(port, () => {
      console.log(`Daymark API listening on http://localhost:${port}`)
    })

    async function shutdown(signal) {
      console.log(`${signal} received; closing the API.`)
      server.close(async (error) => {
        await mongoose.disconnect()
        if (error) {
          console.error('API shutdown failed:', error)
          process.exitCode = 1
        }
      })
    }

    process.once('SIGINT', () => shutdown('SIGINT'))
    process.once('SIGTERM', () => shutdown('SIGTERM'))
  } catch (error) {
    console.error('Could not connect to MongoDB:', error.message)
    process.exitCode = 1
  }
}

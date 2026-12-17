import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createApp } from './app.js'
import Task from './models/Task.js'

function localDateAfter(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 10)
}

const port = Number(process.env.PORT || 4000)
const mongo = await MongoMemoryServer.create()

try {
  await mongoose.connect(mongo.getUri())
  await Task.insertMany([
    {
      title: 'Sketch the homepage refresh',
      description: 'Collect a few calm references before the kickoff.',
      category: 'Work',
      priority: 'high',
      dueDate: localDateAfter(0),
    },
    {
      title: 'Book a slow Sunday walk',
      category: 'Personal',
      priority: 'low',
      dueDate: localDateAfter(2),
    },
    {
      title: 'Read a chapter before bed',
      category: 'Learning',
      priority: 'medium',
      dueDate: localDateAfter(0),
    },
    {
      title: 'Finish the morning stretch',
      category: 'Health',
      priority: 'low',
      dueDate: localDateAfter(0),
      completed: true,
    },
  ])
} catch (error) {
  console.error('Could not start the in-memory demo database:', error.message)
  await mongoose.disconnect()
  await mongo.stop()
  process.exitCode = 1
}

if (mongoose.connection.readyState === 1) {
  const server = createApp(Task).listen(port, () => {
    console.log(`Daymark demo API listening on http://localhost:${port}`)
    console.log('Demo tasks are stored in memory and disappear when the process stops.')
  })

  async function shutdown(signal) {
    console.log(`${signal} received; closing the demo API.`)
    server.close(async (error) => {
      await mongoose.disconnect()
      await mongo.stop()
      if (error) {
        console.error('Demo API shutdown failed:', error)
        process.exitCode = 1
      }
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
}

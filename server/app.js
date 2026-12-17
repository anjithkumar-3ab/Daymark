import express from 'express'
import mongoose from 'mongoose'
import { validateTaskInput } from './lib/validateTask.js'

const objectIdPattern = /^[a-f\d]{24}$/i

export function createApp(Task) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '16kb' }))

  app.get('/api/health', (_request, response) => {
    const connected = mongoose.connection.readyState === 1
    response.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'database unavailable',
    })
  })

  app.get('/api/tasks', async (_request, response) => {
    const tasks = await Task.find().sort({ completed: 1, dueDate: 1, createdAt: -1 })
    response.json(tasks)
  })

  app.post('/api/tasks', async (request, response) => {
    const result = validateTaskInput(request.body)
    if (result.error) return response.status(400).json({ error: result.error })

    const task = await Task.create(result.value)
    response.status(201).json(task)
  })

  app.patch('/api/tasks/:id', async (request, response) => {
    if (!objectIdPattern.test(request.params.id)) {
      return response.status(400).json({ error: 'Task ID is not valid.' })
    }

    const result = validateTaskInput(request.body, { partial: true })
    if (result.error) return response.status(400).json({ error: result.error })

    const task = await Task.findById(request.params.id)
    if (!task) return response.status(404).json({ error: 'Task not found.' })

    Object.assign(task, result.value)
    await task.save()
    response.json(task)
  })

  app.delete('/api/tasks/:id', async (request, response) => {
    if (!objectIdPattern.test(request.params.id)) {
      return response.status(400).json({ error: 'Task ID is not valid.' })
    }

    const task = await Task.findByIdAndDelete(request.params.id)
    if (!task) return response.status(404).json({ error: 'Task not found.' })

    response.status(204).end()
  })

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API route not found.' })
  })

  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error)

    if (error.type === 'entity.too.large') {
      return response.status(413).json({ error: 'Request body must be 16 KB or smaller.' })
    }

    if (error.type === 'charset.unsupported') {
      return response.status(415).json({ error: 'Request body charset is not supported.' })
    }

    if (error.type === 'encoding.unsupported') {
      return response.status(415).json({ error: 'Request body encoding is not supported.' })
    }

    if (error instanceof SyntaxError && 'body' in error) {
      return response.status(400).json({ error: 'Request body must contain valid JSON.' })
    }

    if (error instanceof mongoose.Error.ValidationError) {
      const details = Object.values(error.errors).map((item) => item.message)
      return response.status(400).json({ error: details.join(' ') })
    }

    if (error instanceof mongoose.Error.CastError) {
      return response.status(400).json({ error: 'A task field has an invalid value.' })
    }

    if (error.code === 11000) {
      return response.status(409).json({ error: 'That task already exists.' })
    }

    console.error('Unhandled API error:', error)
    return response.status(500).json({ error: 'Something went wrong on the server.' })
  })

  return app
}

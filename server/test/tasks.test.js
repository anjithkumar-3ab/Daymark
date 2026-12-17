import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import request from 'supertest'
import { createApp } from '../app.js'
import Task from '../models/Task.js'

let mongo
const app = createApp(Task)

before(async () => {
  const uri = process.env.MONGODB_TEST_URI
  if (!uri) mongo = await MongoMemoryServer.create()
  await mongoose.connect(uri || mongo.getUri())
})

beforeEach(async () => {
  await Task.deleteMany({})
})

after(async () => {
  await mongoose.disconnect()
  if (mongo) await mongo.stop()
})

test('creates, lists, completes, and deletes a task', async () => {
  const created = await request(app)
    .post('/api/tasks')
    .send({
      title: 'Plan the week',
      description: 'Choose the top three priorities',
      category: 'Work',
      priority: 'high',
      dueDate: '2026-12-20',
    })
    .expect(201)

  assert.equal(created.body.title, 'Plan the week')
  assert.equal(created.body.completed, false)

  const listed = await request(app).get('/api/tasks').expect(200)
  assert.equal(listed.body.length, 1)
  assert.equal(listed.body[0]._id, created.body._id)

  const completed = await request(app)
    .patch(`/api/tasks/${created.body._id}`)
    .send({ completed: true })
    .expect(200)
  assert.equal(completed.body.completed, true)

  await request(app).delete(`/api/tasks/${created.body._id}`).expect(204)
  await request(app).get('/api/tasks').expect(200).expect([])
})

test('rejects invalid input and unknown fields without writing a task', async () => {
  await request(app)
    .post('/api/tasks')
    .send({ title: '  ', dueDate: '2026-02-30' })
    .expect(400)
    .expect(({ body }) => assert.match(body.error, /title/i))

  await request(app)
    .post('/api/tasks')
    .send({ title: 'Valid title', owner: 'someone-else' })
    .expect(400)
    .expect(({ body }) => assert.match(body.error, /unexpected field/i))

  await request(app)
    .post('/api/tasks')
    .send({ title: 'Valid title', dueDate: '2026-02-30' })
    .expect(400)
    .expect(({ body }) => assert.match(body.error, /valid due date/i))

  assert.equal(await Task.countDocuments(), 0)
})

test('returns client errors for oversized bodies and unsupported JSON charset or encoding', async () => {
  await request(app)
    .post('/api/tasks')
    .send({ title: 'x'.repeat(17_000) })
    .expect(413)
    .expect(({ body }) => assert.match(body.error, /16 KB/i))

  await request(app)
    .post('/api/tasks')
    .set('Content-Type', 'application/json; charset=iso-8859-1')
    .send('{"title":"Test"}')
    .expect(415)
    .expect(({ body }) => assert.match(body.error, /charset/i))

  await request(app)
    .post('/api/tasks')
    .set('Content-Type', 'application/json')
    .set('Content-Encoding', 'compress')
    .send(Buffer.from('{"title":"Test"}'))
    .expect(415)
    .expect(({ body }) => assert.match(body.error, /encoding/i))

  assert.equal(await Task.countDocuments(), 0)
})

test('rejects malformed IDs and reports missing tasks', async () => {
  await request(app).patch('/api/tasks/not-an-id').send({ completed: true }).expect(400)
  await request(app).delete('/api/tasks/0123456789abcdef01234567').expect(404)
  await request(app).get('/api/unknown').expect(404)
})

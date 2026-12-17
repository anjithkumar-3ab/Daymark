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

test('accepts title and description limits and trims accepted text', async () => {
  const created = await request(app)
    .post('/api/tasks')
    .send({
      title: ` ${'t'.repeat(120)} `,
      description: ` ${'d'.repeat(500)} `,
    })
    .expect(201)

  assert.equal(created.body.title, 't'.repeat(120))
  assert.equal(created.body.description, 'd'.repeat(500))

  for (const body of [
    { title: 't'.repeat(121) },
    { title: 'Valid title', description: 'd'.repeat(501) },
    { title: ' \t\n ' },
  ]) {
    await request(app).post('/api/tasks').send(body).expect(400)
    assert.equal(await Task.countDocuments(), 1)
  }
})

test('accepts leap days and empty due dates, and rejects invalid date values', async () => {
  const created = await request(app)
    .post('/api/tasks')
    .send({ title: 'Leap day', dueDate: '2024-02-29' })
    .expect(201)

  assert.equal(created.body.dueDate, '2024-02-29')
  const cleared = await request(app)
    .patch(`/api/tasks/${created.body._id}`)
    .send({ dueDate: '' })
    .expect(200)
  assert.equal(cleared.body.dueDate, '')

  for (const dueDate of ['2023-02-29', '2024-13-01', '2024-2-09', 'not-a-date']) {
    await request(app).post('/api/tasks').send({ title: 'Invalid date', dueDate }).expect(400)
    assert.equal(await Task.countDocuments(), 1)
  }
})

test('rejects invalid field types, enum values, and unknown fields without writes', async () => {
  const invalidBodies = [
    { title: 'Valid title', description: 123 },
    { title: 'Valid title', completed: 'true' },
    { title: 'Valid title', category: 'Unknown' },
    { title: 'Valid title', priority: 'urgent' },
    { title: 'Valid title', owner: 'someone-else' },
  ]

  for (const body of invalidBodies) {
    await request(app).post('/api/tasks').send(body).expect(400)
    assert.equal(await Task.countDocuments(), 0)
  }
})

test('rejects invalid PATCH bodies without modifying the existing task', async () => {
  const created = await request(app)
    .post('/api/tasks')
    .send({ title: 'Original task', description: 'Keep this description', completed: false })
    .expect(201)
  const original = {
    title: created.body.title,
    description: created.body.description,
    category: created.body.category,
    priority: created.body.priority,
    dueDate: created.body.dueDate,
    completed: created.body.completed,
  }

  const invalidUpdates = [
    {},
    { owner: 'someone-else' },
    { title: 'Changed title', owner: 'someone-else' },
    { completed: 'true' },
    { description: 123 },
    { category: 'Unknown' },
    { priority: 'urgent' },
  ]

  for (const update of invalidUpdates) {
    await request(app).patch(`/api/tasks/${created.body._id}`).send(update).expect(400)
    assert.equal(await Task.countDocuments(), 1)
    const unchanged = await Task.findById(created.body._id).lean()
    assert.deepEqual({
      title: unchanged.title,
      description: unchanged.description,
      category: unchanged.category,
      priority: unchanged.priority,
      dueDate: unchanged.dueDate,
      completed: unchanged.completed,
    }, original)
  }
})

test('returns client errors for oversized bodies and unsupported JSON charset or encoding', async () => {
  await request(app)
    .post('/api/tasks')
    .set('Content-Type', 'application/json')
    .send('{"title":')
    .expect(400)
    .expect(({ body }) => assert.match(body.error, /valid JSON/i))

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
  for (const id of ['short', '0123456789abcdef0123456g']) {
    await request(app).patch(`/api/tasks/${id}`).send({ completed: true }).expect(400)
    await request(app).delete(`/api/tasks/${id}`).expect(400)
  }
  await request(app).patch('/api/tasks/0123456789abcdef01234567').send({ completed: true }).expect(404)
  await request(app).delete('/api/tasks/0123456789abcdef01234567').expect(404)
  assert.equal(await Task.countDocuments(), 0)
  await request(app).get('/api/unknown').expect(404)
})

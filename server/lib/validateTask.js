import { isDateOnly } from './date.js'

const categories = new Set(['Work', 'Personal', 'Health', 'Learning', 'General'])
const priorities = new Set(['low', 'medium', 'high'])
const allowedFields = new Set(['title', 'description', 'category', 'priority', 'dueDate', 'completed'])

export function validateTaskInput(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Request body must be an object.' }
  }

  const errors = []
  const value = {}
  const unknownFields = Object.keys(input).filter((field) => !allowedFields.has(field))
  if (unknownFields.length) errors.push(`Unexpected field${unknownFields.length > 1 ? 's' : ''}: ${unknownFields.join(', ')}.`)

  if ('title' in input || !partial) {
    if (typeof input.title !== 'string' || !input.title.trim()) {
      errors.push('Add a title for your task.')
    } else if (input.title.trim().length > 120) {
      errors.push('Task titles can be up to 120 characters.')
    } else {
      value.title = input.title.trim()
    }
  }

  if ('description' in input) {
    if (typeof input.description !== 'string') {
      errors.push('Description must be text.')
    } else if (input.description.trim().length > 500) {
      errors.push('Descriptions can be up to 500 characters.')
    } else {
      value.description = input.description.trim()
    }
  }

  if ('category' in input) {
    if (typeof input.category !== 'string' || !categories.has(input.category)) {
      errors.push('Choose a valid task list.')
    } else {
      value.category = input.category
    }
  }

  if ('priority' in input) {
    if (typeof input.priority !== 'string' || !priorities.has(input.priority)) {
      errors.push('Choose a valid priority.')
    } else {
      value.priority = input.priority
    }
  }

  if ('dueDate' in input) {
    if (typeof input.dueDate !== 'string' || (input.dueDate !== '' && !isDateOnly(input.dueDate))) {
      errors.push('Choose a valid due date.')
    } else {
      value.dueDate = input.dueDate
    }
  }

  if ('completed' in input) {
    if (typeof input.completed !== 'boolean') {
      errors.push('Task completion must be true or false.')
    } else {
      value.completed = input.completed
    }
  }

  if (partial && Object.keys(value).length === 0 && errors.length === 0) {
    errors.push('Provide at least one task field to update.')
  }

  return errors.length ? { error: errors.join(' ') } : { value }
}

import mongoose from 'mongoose'
import { isDateOnly } from '../lib/date.js'

const categories = ['Work', 'Personal', 'Health', 'Learning', 'General']
const priorities = ['low', 'medium', 'high']

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Add a title for your task.'],
    trim: true,
    maxlength: [120, 'Task titles can be up to 120 characters.'],
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Descriptions can be up to 500 characters.'],
    default: '',
  },
  category: {
    type: String,
    enum: {
      values: categories,
      message: 'Choose a valid task list.',
    },
    default: 'General',
  },
  priority: {
    type: String,
    enum: {
      values: priorities,
      message: 'Choose a valid priority.',
    },
    default: 'medium',
  },
  dueDate: {
    type: String,
    default: '',
    validate: {
      validator: (value) => value === '' || isDateOnly(value),
      message: 'Choose a valid due date.',
    },
  },
  completed: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
  versionKey: false,
})

export default mongoose.model('Task', taskSchema)

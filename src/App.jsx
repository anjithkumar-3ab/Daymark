import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Circle,
  Clock3,
  Command,
  Coffee,
  Compass,
  Flag,
  Heart,
  Inbox,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import { createTask, deleteTask, getTasks, updateTask } from './lib/api.js'
import './App.css'

const filters = [
  { id: 'all', label: 'All tasks', icon: Inbox },
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'upcoming', label: 'Upcoming', icon: CalendarDays },
  { id: 'completed', label: 'Completed', icon: Check },
]

const categories = [
  { id: 'Work', icon: Command },
  { id: 'Personal', icon: Heart },
  { id: 'Health', icon: Coffee },
  { id: 'Learning', icon: Compass },
]

const categoryColors = {
  Work: 'violet',
  Personal: 'rose',
  Health: 'green',
  Learning: 'blue',
  General: 'amber',
}

function getLocalDate() {
  const now = new Date()
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 10)
}

function formatToday() {
  return new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date())
}

function formatDueDate(value) {
  if (!value) return 'No date'
  if (value === getLocalDate()) return 'Today'

  const date = new Date(`${value}T12:00:00`)
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
  }).format(date)
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`
}

function App() {
  const [tasks, setTasks] = useState([])
  const [activeFilter, setActiveFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [composerOpen, setComposerOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyTaskId, setBusyTaskId] = useState('')
  const [sortOrder, setSortOrder] = useState('asc')
  const composerOpenerRef = useRef(null)
  const newTaskButtonRef = useRef(null)

  function openComposer() {
    const activeElement = document.activeElement
    composerOpenerRef.current = activeElement instanceof HTMLElement && activeElement !== document.body
      ? activeElement
      : newTaskButtonRef.current
    setComposerOpen(true)
  }

  function closeComposer() {
    setComposerOpen(false)
    window.requestAnimationFrame(() => {
      const opener = composerOpenerRef.current?.isConnected
        ? composerOpenerRef.current
        : newTaskButtonRef.current
      opener?.focus()
    })
  }

  async function loadTasks() {
    try {
      setTasks(await getTasks())
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    getTasks()
      .then((result) => {
        if (active) setTasks(result)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && composerOpen) closeComposer()

      const target = event.target
      const isEditing = target instanceof HTMLElement
        && target.matches('input, textarea, select, [contenteditable="true"]')
      if (!composerOpen && event.key.toLowerCase() === 'n' && !isEditing) {
        openComposer()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [composerOpen])

  const today = getLocalDate()
  const openTasks = tasks.filter((task) => !task.completed)
  const completedTasks = tasks.filter((task) => task.completed)
  const todayTasks = openTasks.filter((task) => task.dueDate === today)
  const upcomingTasks = openTasks.filter((task) => task.dueDate && task.dueDate > today)
  const completedToday = completedTasks.filter((task) => {
    return task.updatedAt && new Date(task.updatedAt).toDateString() === new Date().toDateString()
  }).length

  const visibleTasks = useMemo(() => {
    const filterTasks = {
      all: openTasks,
      today: todayTasks,
      upcoming: upcomingTasks,
      completed: completedTasks,
    }[activeFilter]

    return filterTasks
      .filter((task) => {
        const query = search.trim().toLowerCase()
        return !query || `${task.title} ${task.category} ${task.description}`.toLowerCase().includes(query)
      })
      .slice()
      .sort((left, right) => {
        if (left.completed !== right.completed) return Number(left.completed) - Number(right.completed)
        if (!left.dueDate && !right.dueDate) return 0
        if (!left.dueDate) return 1
        if (!right.dueDate) return -1
        const order = left.dueDate.localeCompare(right.dueDate)
        return sortOrder === 'asc' ? order : -order
      })
  }, [activeFilter, completedTasks, openTasks, search, sortOrder, todayTasks, upcomingTasks])

  const counts = {
    all: openTasks.length,
    today: todayTasks.length,
    upcoming: upcomingTasks.length,
    completed: completedTasks.length,
  }

  const categoryCounts = categories.map(({ id }) => ({
    id,
    count: openTasks.filter((task) => task.category === id).length,
  }))

  async function handleCreateTask(taskInput) {
    setError('')
    const task = await createTask(taskInput)
    setTasks((currentTasks) => [task, ...currentTasks])
    closeComposer()
    setNotice('Task added to your day')
    window.setTimeout(() => setNotice(''), 2800)
  }

  async function handleToggleTask(task) {
    setBusyTaskId(task._id)
    setError('')
    try {
      const updatedTask = await updateTask(task._id, { completed: !task.completed })
      setTasks((currentTasks) => currentTasks.map((item) => {
        return item._id === updatedTask._id ? updatedTask : item
      }))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyTaskId('')
    }
  }

  async function handleDeleteTask(task) {
    setBusyTaskId(task._id)
    setError('')
    try {
      await deleteTask(task._id)
      setTasks((currentTasks) => currentTasks.filter((item) => item._id !== task._id))
      setNotice('Task removed')
      window.setTimeout(() => setNotice(''), 2800)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyTaskId('')
    }
  }

  const filterLabel = filters.find((filter) => filter.id === activeFilter)?.label ?? 'All tasks'

  return (
    <div className="app-shell" inert={composerOpen}>
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Daymark home">
          <span className="brand-mark"><span /></span>
          <span>daymark<span className="brand-period">.</span></span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-switcher">
          <span className="workspace-avatar">A</span>
          <span className="workspace-name">Personal space</span>
        </div>

        <div className="sidebar-section-label">OVERVIEW</div>
        <nav className="main-nav" aria-label="Task filters">
          {filters.map(({ id, label, icon: Icon }) => (
            <button
              aria-label={`${label}, ${pluralize(counts[id], 'task')}`}
              aria-pressed={activeFilter === id}
              className={`nav-item ${activeFilter === id ? 'active' : ''}`}
              key={id}
              onClick={() => setActiveFilter(id)}
              type="button"
            >
              <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
              <span aria-hidden="true">{label}</span>
              <span aria-hidden="true" className="nav-count">{counts[id]}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-section-label category-heading">
          <span>YOUR LISTS</span>
        </div>
        <div className="category-nav">
          {categoryCounts.map(({ id, count }) => {
            const Icon = categories.find((category) => category.id === id)?.icon ?? Circle
            return (
              <button
                className="category-nav-item"
                key={id}
                onClick={() => {
                  setActiveFilter('all')
                  setSearch(id)
                }}
                type="button"
              >
                <span className={`category-dot ${categoryColors[id]}`}><Icon size={13} /></span>
                <span>{id}</span>
                <span className="nav-count">{count}</span>
              </button>
            )
          })}
        </div>

        <div className="sidebar-bottom">
          <div className="focus-card">
            <span className="focus-icon"><Sparkles size={16} /></span>
            <p>A little progress<br />adds up to a lot.</p>
            <span className="focus-sparkle">✳</span>
          </div>
          <div className="profile-button">
            <span className="profile-avatar">A</span>
            <span className="profile-copy">
              <strong>Personal workspace</strong>
              <small>Free plan</small>
            </span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>My workspace</span><span className="breadcrumb-slash">/</span><strong>{filterLabel}</strong></div>
          <div className="topbar-actions">
            <div className="date-chip"><CalendarDays size={15} /><span>{formatToday()}</span></div>
            <span className="avatar-button" aria-hidden="true">A</span>
          </div>
        </header>

        <section className="dashboard">
          <div className="welcome-row">
            <div>
              <p className="eyebrow">{formatToday()} <span className="eyebrow-dot">·</span> YOUR DAILY SPACE</p>
              <h1>{getGreeting()}<span className="greeting-dot">.</span></h1>
              <p className="welcome-copy">Make room for what matters today.</p>
            </div>
            <button className="primary-button add-task-button" onClick={openComposer} ref={newTaskButtonRef} type="button">
              <Plus size={17} strokeWidth={2.2} />
              <span>New task</span>
              <kbd>N</kbd>
            </button>
          </div>

          <section className="stats-grid" aria-label="Task summary">
            <div className="stat-card stat-card-lavender">
              <div className="stat-top"><span>ON YOUR PLATE</span><span className="stat-icon"><Flag size={16} /></span></div>
              <div className="stat-value">{openTasks.length}<span> tasks</span></div>
              <div className="stat-foot"><span className="stat-dot lavender-dot" />Ready when you are</div>
            </div>
            <div className="stat-card stat-card-peach">
              <div className="stat-top"><span>DUE TODAY</span><span className="stat-icon"><Sun size={16} /></span></div>
              <div className="stat-value">{todayTasks.length}<span> tasks</span></div>
              <div className="stat-foot"><span className="stat-dot peach-dot" />A good day to start</div>
            </div>
            <div className="stat-card stat-card-mint">
              <div className="stat-top"><span>DONE TODAY</span><span className="stat-icon"><Check size={16} /></span></div>
              <div className="stat-value">{completedToday}<span> tasks</span></div>
              <div className="stat-foot"><span className="stat-dot mint-dot" />Look at you go</div>
            </div>
          </section>

          <section className="task-section">
            <div className="task-section-header">
              <div className="task-heading-group">
                <div>
                  <h2>{activeFilter === 'today' ? 'Today’s focus' : activeFilter === 'upcoming' ? 'Coming up' : activeFilter === 'completed' ? 'Look what you did' : 'Your tasks'}</h2>
                  <p>{activeFilter === 'completed' ? 'Every small win counts.' : 'One thing at a time. You’ve got this.'}</p>
                </div>
                <span className="task-total">{pluralize(visibleTasks.length, 'task')}</span>
              </div>
              <div className="task-controls">
                <label className="search-field">
                  <Search size={16} />
                  <input
                    aria-label="Search tasks"
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search"
                    value={search}
                  />
                  {search && <button className="search-clear" onClick={() => setSearch('')} type="button" aria-label="Clear search"><X size={14} /></button>}
                </label>
                <button
                  aria-label={`Sort by due date ${sortOrder === 'asc' ? 'descending' : 'ascending'}`}
                  className="sort-button"
                  onClick={() => setSortOrder((current) => current === 'asc' ? 'desc' : 'asc')}
                  title={`Sort by due date ${sortOrder === 'asc' ? 'descending' : 'ascending'}`}
                  type="button"
                >
                  {sortOrder === 'asc' ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
                  <span>Due date</span><ChevronDown size={14} />
                </button>
              </div>
            </div>

            {error && (
              <div className="error-banner" role="alert">
                <span>{error}</span>
                <button
                  onClick={() => {
                    setLoading(true)
                    setError('')
                    loadTasks()
                  }}
                  type="button"
                >
                  Try again
                </button>
              </div>
            )}

            {loading ? (
              <div className="task-skeletons" aria-label="Loading tasks">
                <span /><span /><span />
              </div>
            ) : visibleTasks.length ? (
              <div className="task-list">
                {visibleTasks.map((task) => (
                  <article className={`task-row ${task.completed ? 'is-completed' : ''}`} key={task._id}>
                    <button
                      aria-label={task.completed ? `Mark ${task.title} as not done` : `Complete ${task.title}`}
                      className={`task-check ${task.completed ? 'checked' : ''}`}
                      disabled={busyTaskId === task._id}
                      onClick={() => handleToggleTask(task)}
                      type="button"
                    >
                      {task.completed && <Check size={13} strokeWidth={2.7} />}
                    </button>
                    <div className="task-main">
                      <strong>{task.title}</strong>
                      {task.description && <span className="task-description">{task.description}</span>}
                    </div>
                    <span className={`task-category ${categoryColors[task.category] ?? 'amber'}`}>
                      <span className="category-label-dot" />{task.category}
                    </span>
                    <span className={`priority-label priority-${task.priority}`}>
                      {task.priority === 'high' ? <ArrowUp size={13} /> : task.priority === 'low' ? <ArrowDown size={13} /> : <span className="priority-medium-mark">−</span>}
                      {task.priority}
                    </span>
                    <span className={`task-due ${task.dueDate === today && !task.completed ? 'due-today' : ''}`}>
                      <Clock3 size={14} />{formatDueDate(task.dueDate)}
                    </span>
                    <button
                      aria-label={`Delete ${task.title}`}
                      className="icon-button delete-task"
                      disabled={busyTaskId === task._id}
                      onClick={() => handleDeleteTask(task)}
                      type="button"
                    >
                      <Trash2 size={15} />
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <span className="empty-illustration"><Sparkles size={25} /></span>
                <h3>{search ? 'Nothing matches that search' : activeFilter === 'completed' ? 'Your next win is waiting' : 'A little breathing room'}</h3>
                <p>{search ? 'Try another word or clear your search.' : activeFilter === 'completed' ? 'Tasks you finish will find a home here.' : 'No tasks here just yet. Add one when you’re ready.'}</p>
                {!search && activeFilter !== 'completed' && (
                  <button className="text-button" onClick={openComposer} type="button">
                    Add your first task <ArrowUpRight size={15} />
                  </button>
                )}
              </div>
            )}

            <div className="task-list-footer">
              <span className="footer-line" />
              <span>You’re right where you need to be</span>
              <span className="footer-line" />
            </div>
          </section>

          <footer className="dashboard-footer">
            <span><span className="footer-status-dot" />Your space, your pace</span>
            <span>Made for a more mindful day <Heart size={13} /></span>
          </footer>
        </section>
      </main>

      {composerOpen && (
        <TaskComposer
          onClose={closeComposer}
          onSubmit={handleCreateTask}
        />
      )}

      {notice && <div className="toast" role="status"><Check size={16} />{notice}</div>}
    </div>
  )
}

function TaskComposer({ onClose, onSubmit }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Work')
  const [priority, setPriority] = useState('medium')
  const [dueDate, setDueDate] = useState(getLocalDate())
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current

    function keepFocusInDialog(event) {
      if (dialog && !dialog.contains(event.target)) {
        const firstFocusable = dialog.querySelector('input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled])')
        firstFocusable?.focus()
      }
    }

    document.addEventListener('focusin', keepFocusInDialog)
    return () => document.removeEventListener('focusin', keepFocusInDialog)
  }, [])

  function handleDialogKeyDown(event) {
    if (event.key !== 'Tab') return

    const dialog = dialogRef.current
    const focusableElements = dialog?.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )
    if (!focusableElements?.length) {
      event.preventDefault()
      dialog?.focus()
      return
    }

    const first = focusableElements[0]
    const last = focusableElements[focusableElements.length - 1]
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
      event.preventDefault()
      first.focus()
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setSubmitting(true)
    try {
      await onSubmit({ title, description, category, priority, dueDate })
    } catch (requestError) {
      setFormError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section
        aria-labelledby="composer-title"
        aria-modal="true"
        className="composer-modal"
        onKeyDown={handleDialogKeyDown}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="composer-header">
          <div><span className="composer-overline">A NEW BEGINNING</span><h2 id="composer-title">Add a task</h2></div>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Close dialog"><X size={18} /></button>
        </header>
        <form onSubmit={handleSubmit}>
          <label className="form-field">
            <span>What needs to get done?</span>
            <input autoFocus maxLength="120" onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Plan the week ahead" required value={title} />
          </label>
          <label className="form-field">
            <span>A little more detail <small>optional</small></span>
            <textarea maxLength="500" onChange={(event) => setDescription(event.target.value)} placeholder="Add a note to future you…" rows="3" value={description} />
          </label>
          <div className="form-row">
            <label className="form-field">
              <span>List</span>
              <select onChange={(event) => setCategory(event.target.value)} value={category}>
                {[...categories.map((item) => item.id), 'General'].map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="form-field">
              <span>Priority</span>
              <select onChange={(event) => setPriority(event.target.value)} value={priority}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
              </select>
            </label>
          </div>
          <label className="form-field">
            <span>When</span>
            <input onChange={(event) => setDueDate(event.target.value)} type="date" value={dueDate} />
          </label>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="composer-actions">
            <button className="secondary-button" onClick={onClose} type="button">Cancel</button>
            <button className="primary-button" disabled={submitting || !title.trim()} type="submit">
              {submitting ? 'Adding…' : <><Plus size={16} />Add task</>}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default App

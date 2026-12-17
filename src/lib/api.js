const API_BASE = '/api'

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })
  } catch {
    throw new Error('Can’t reach Daymark right now. Check that the API is running and try again.')
  }

  const body = await response.text()
  let payload = {}
  if (body) {
    try {
      payload = JSON.parse(body)
    } catch {
      throw new Error('The server returned an invalid response.')
    }
  }

  if (!response.ok) {
    throw new Error(payload?.error || 'Something went wrong. Please try again.')
  }

  return payload
}

export function getTasks() {
  return request('/tasks')
}

export function createTask(task) {
  return request('/tasks', {
    method: 'POST',
    body: JSON.stringify(task),
  })
}

export function updateTask(id, changes) {
  return request(`/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  })
}

export function deleteTask(id) {
  return request(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

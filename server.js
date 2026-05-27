import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import cors from 'cors'

const app = express()
const port = process.env.API_PORT || process.env.PORT || 5174
const __dirname = path.dirname(fileURLToPath(import.meta.url))

app.use(express.json())
app.use(cors())

let tasks = [
  {
    id: 1,
    title: 'Define project roadmap',
    description: 'Outline the key milestones and deliverables for the quarter.',
    status: 'Backlog',
    dueDate: '2026-06-15',
    startDate: '2026-06-01',
    endDate: '2026-06-30',
    reports: [],
  },
  {
    id: 2,
    title: 'Design main board',
    description: 'Create a user-friendly layout for task flow and status tracking.',
    status: 'In Progress',
    dueDate: '2026-06-05',
    startDate: '2026-05-25',
    endDate: '2026-06-10',
    reports: [
      { text: 'Completed initial wireframes and board layout.', timestamp: '2026-05-30T08:00:00.000Z' },
    ],
  },
  {
    id: 3,
    title: 'Review team feedback',
    description: 'Gather input from stakeholders and update priorities.',
    status: 'Review',
    dueDate: '2026-06-09',
    startDate: '2026-06-02',
    endDate: '2026-06-12',
    reports: [],
  },
]

// in-memory reminders list
let reminders = []

function isAfterFirstWeek(dateStr) {
  if (!dateStr) return false
  const start = new Date(dateStr)
  const now = new Date()
  const msPerDay = 1000 * 60 * 60 * 24
  return (now - start) / msPerDay >= 7
}

function lastReportTimestamp(task) {
  if (!task.reports || !task.reports.length) return null
  return new Date(task.reports[task.reports.length - 1].timestamp)
}

// scheduler: check every hour for tasks needing a reminder (demo uses short interval)
setInterval(() => {
  const now = new Date()
  tasks.forEach((task) => {
    if (task.status !== 'In Progress') return
    if (!isAfterFirstWeek(task.startDate)) return
    const last = lastReportTimestamp(task)
    const needsReminder = !last || (now - last) / (1000 * 60 * 60 * 24) >= 7
    const hasReminder = reminders.find((r) => r.taskId === task.id && !r.resolved)
    if (needsReminder && !hasReminder) {
      reminders.push({
        id: Date.now() + Math.floor(Math.random() * 1000),
        taskId: task.id,
        message: `Weekly report due for project: ${task.title}`,
        createdAt: new Date().toISOString(),
        resolved: false,
      })
    }
  })
}, 1000 * 60 * 60) // hourly

app.get('/api/tasks', (req, res) => {
  res.json(tasks)
})

// get reports for a task
app.get('/api/tasks/:id/reports', (req, res) => {
  const id = Number(req.params.id)
  const task = tasks.find((t) => t.id === id)
  if (!task) return res.status(404).json({ error: 'Task not found' })
  res.json(task.reports || [])
})

// submit a report for a task
app.post('/api/tasks/:id/reports', (req, res) => {
  const id = Number(req.params.id)
  const { text } = req.body
  const task = tasks.find((t) => t.id === id)
  if (!task) return res.status(404).json({ error: 'Task not found' })
  if (!text || !text.trim()) return res.status(400).json({ error: 'Report text required' })
  if (!isAfterFirstWeek(task.startDate)) return res.status(400).json({ error: 'Reports allowed after first week only' })
  const entry = { text: text.trim(), timestamp: new Date().toISOString() }
  task.reports = task.reports || []
  task.reports.push(entry)
  // clear any reminders for this task
  reminders = reminders.map((r) => (r.taskId === id ? { ...r, resolved: true } : r))
  res.status(201).json(entry)
})

// reminders endpoints
app.get('/api/reminders', (req, res) => {
  res.json(reminders.filter((r) => !r.resolved))
})

app.post('/api/reminders/:id/resolve', (req, res) => {
  const id = Number(req.params.id)
  const idx = reminders.findIndex((r) => r.id === id)
  if (idx === -1) return res.status(404).json({ error: 'Reminder not found' })
  reminders[idx].resolved = true
  res.json(reminders[idx])
})

app.post('/api/tasks', (req, res) => {
  const { title, description, status, dueDate, startDate, endDate, weeklyReport } = req.body

  const isAfterFirstWeek = (dateStr) => {
    if (!dateStr) return false
    const start = new Date(dateStr)
    const now = new Date()
    const msPerDay = 1000 * 60 * 60 * 24
    return (now - start) / msPerDay >= 7
  }

  if (!title || !startDate || !endDate) {
    return res.status(400).json({ error: 'Title, start date, and end date are required.' })
  }
  if (status === 'In Progress' && isAfterFirstWeek(startDate) && !weeklyReport?.trim()) {
    return res.status(400).json({ error: 'Weekly report is required for in-progress tasks after the first week.' })
  }

  const nextId = tasks.length ? Math.max(...tasks.map((task) => task.id)) + 1 : 1
  const newTask = {
    id: nextId,
    title,
    description,
    status,
    dueDate,
    startDate,
    endDate,
    reports: weeklyReport ? [{ text: weeklyReport.trim(), timestamp: new Date().toISOString() }] : [],
  }
  tasks.push(newTask)
  res.status(201).json(newTask)
})

app.put('/api/tasks/:id', (req, res) => {
  const id = Number(req.params.id)
  const taskIndex = tasks.findIndex((task) => task.id === id)
  if (taskIndex === -1) {
    return res.status(404).json({ error: 'Task not found' })
  }

  const existing = tasks[taskIndex]
  const updates = { ...existing, ...req.body }

  const isAfterFirstWeek2 = (dateStr) => {
    if (!dateStr) return false
    const start = new Date(dateStr)
    const now = new Date()
    const msPerDay = 1000 * 60 * 60 * 24
    return (now - start) / msPerDay >= 7
  }

  if (!updates.title || !updates.startDate || !updates.endDate) {
    return res.status(400).json({ error: 'Title, start date, and end date are required.' })
  }
  if (updates.status === 'In Progress' && isAfterFirstWeek2(updates.startDate)) {
    const hasReports = updates.reports && updates.reports.length > 0
    if (!hasReports) {
      return res.status(400).json({ error: 'Weekly report is required for in-progress tasks after the first week.' })
    }
  }

  tasks[taskIndex] = updates
  res.json(tasks[taskIndex])
})

app.delete('/api/tasks/:id', (req, res) => {
  const id = Number(req.params.id)
  tasks = tasks.filter((task) => task.id !== id)
  res.status(204).end()
})

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')))
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'))
  })
}

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`)
})

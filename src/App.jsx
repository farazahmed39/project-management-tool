import { useEffect, useState } from 'react'

const STATUS_OPTIONS = ['Backlog', 'In Progress', 'Review', 'Done']

function formatDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : ''
}

function getProgressRating(percentage) {
  if (percentage >= 80) return 'Best'
  if (percentage >= 50) return 'Good'
  return 'Average'
}

function App() {
  const [tasks, setTasks] = useState([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [status, setStatus] = useState(STATUS_OPTIONS[0])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [weeklyReport, setWeeklyReport] = useState('')
  const [taskDrafts, setTaskDrafts] = useState({})
  const [selectedProject, setSelectedProject] = useState(null)

  useEffect(() => {
    fetch('/api/tasks')
      .then((res) => res.json())
      .then(setTasks)
      .catch(console.error)
  }, [])

  const refreshTasks = () => {
    fetch('/api/tasks')
      .then((res) => res.json())
      .then(setTasks)
      .catch(console.error)
  }

  const setDraftValue = (id, field, value) => {
    setTaskDrafts((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value,
      },
    }))
  }

  const getTaskDraft = (task) => ({
    ...task,
    ...taskDrafts[task.id],
  })

  const isAfterFirstWeek = (dateStr) => {
    if (!dateStr) return false
    const start = new Date(dateStr)
    const now = new Date()
    const msPerDay = 1000 * 60 * 60 * 24
    return (now - start) / msPerDay >= 7
  }

  const taskProgressValue = (task) => {
    if (task.status === 'Done') return 100
    if (task.status === 'Review') return 80
    if (task.status === 'In Progress') {
      const reports = task.reports || []
      if (reports.length === 0) return 20
      return Math.min(80, 50 + (reports.length - 1) * 10)
    }
    return 0
  }

  const addTask = async (event) => {
    event.preventDefault()
    if (!title.trim()) return

    await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        description,
        dueDate,
        status,
        startDate,
        endDate,
        weeklyReport,
      }),
    })

    setTitle('')
    setDescription('')
    setDueDate('')
    setStatus(STATUS_OPTIONS[0])
    setStartDate('')
    setEndDate('')
    setWeeklyReport('')
    refreshTasks()
  }

  const updateTask = async (id, updates) => {
    await fetch(`/api/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
    refreshTasks()
  }

  const submitReport = async (id, text) => {
    await fetch(`/api/tasks/${id}/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
    setTaskDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {}),
        weeklyReport: '',
      },
    }))
    refreshTasks()
  }

  const removeTask = async (id) => {
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
    refreshTasks()
  }

  const totalTasks = tasks.length
  const completedCount = tasks.filter((task) => task.status === 'Done').length
  const remainingCount = totalTasks - completedCount
  const progressPercent = totalTasks
    ? Math.round(tasks.reduce((sum, task) => sum + taskProgressValue(task), 0) / totalTasks)
    : 0
  const inProgressCount = tasks.filter((task) => task.status === 'In Progress').length
  const statusSummary = STATUS_OPTIONS.map((status) => ({
    status,
    count: tasks.filter((task) => task.status === status).length,
  }))

  return (
    <div className="page-shell">
      <header>
        <h1>Project Management Tool</h1>
        <p>Track projects, progress, and weekly reports.</p>
      </header>

      <section className="summary-card">
        <div className="summary-title">
          <div>
            <h2>Progress Overview</h2>
            <p>See how much work is done, what remains, and which projects are actively in progress.</p>
          </div>
          <div className="summary-count">
            <strong>{progressPercent}%</strong>
            <span>Complete</span>
          </div>
        </div>

        <div className="summary-grid">
          <div className="summary-metric">
            <span>Completed</span>
            <strong>{completedCount}</strong>
          </div>
          <div className="summary-metric">
            <span>Remaining</span>
            <strong>{remainingCount}</strong>
          </div>
          <div className="summary-metric">
            <span>In Progress</span>
            <strong>{inProgressCount}</strong>
          </div>
          <div className="summary-metric">
            <span>Total Items</span>
            <strong>{totalTasks}</strong>
          </div>
        </div>

        <div className="progress-meter" aria-label="Project completion progress">
          <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>

        <div className="status-pill-list">
          {statusSummary.map((item) => (
            <span
              key={item.status}
              className={`status-pill ${item.status === 'In Progress' ? 'status-progress' : ''} ${
                item.status === 'Done' ? 'status-done' : ''
              }`}
            >
              {item.status}: {item.count}
            </span>
          ))}
        </div>
      </section>

      <section className="create-card">
        <h2>Add a Project</h2>
        <form onSubmit={addTask}>
          <label>
            Project Name
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Project name" />
          </label>
          <label>
            Description
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Project details" />
          </label>
          <div className="form-row">
            <label>
              Start date
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </label>
            <label>
              End date
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
            </label>
            <label>
              Status
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {status === 'In Progress' && isAfterFirstWeek(startDate) && (
            <label>
              Weekly report
              <textarea
                value={weeklyReport}
                onChange={(e) => setWeeklyReport(e.target.value)}
                placeholder="Add this week's project report"
                required
              />
            </label>
          )}
          <button type="submit">Create Project</button>
        </form>
      </section>

      <section className="projects-section">
        <h2>Projects</h2>
        {tasks.length === 0 ? (
          <p className="no-projects">No projects yet. Create one above!</p>
        ) : (
          <div className="projects-grid">
            {tasks.map((project) => {
              const percentage = taskProgressValue(project)
              const rating = getProgressRating(percentage)
              return (
                <div key={project.id} className={`project-card ${project.status === 'Done' ? 'project-done' : ''}`}>
                  <div className="project-header">
                    <h3>{project.title}</h3>
                    {project.status === 'Done' && <span className="done-badge">✓</span>}
                  </div>
                  <p className="project-description">{project.description || 'No description'}</p>
                  <div className="project-dates">
                    <span>Start: {formatDate(project.startDate)}</span>
                    <span>End: {formatDate(project.endDate)}</span>
                  </div>
                  <div className="project-percentage">
                    <strong>{percentage}%</strong>
                  </div>
                  <div className="project-progress-bar">
                    <div className="progress-fill" style={{ width: `${percentage}%` }} />
                  </div>
                  <div className="project-rating">
                    <span className={`rating-badge rating-${rating.toLowerCase()}`}>{rating}</span>
                  </div>
                  <div className="project-actions">
                    <button onClick={() => setSelectedProject(project)} className="view-btn">
                      View Reports
                    </button>
                    <button onClick={() => removeTask(project.id)} className="delete-btn">
                      Delete
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>




      {selectedProject && (
        <div className="modal-overlay" onClick={() => setSelectedProject(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedProject.title}</h2>
              <button onClick={() => setSelectedProject(null)} className="modal-close">✕</button>
            </div>
            <div className="modal-body">
              <div className="modal-meta">
                <div className="meta-item">
                  <strong>Start Date:</strong> {formatDate(selectedProject.startDate)}
                </div>
                <div className="meta-item">
                  <strong>End Date:</strong> {formatDate(selectedProject.endDate)}
                </div>
                <div className="meta-item">
                  <strong>Status:</strong> {selectedProject.status}
                </div>
              </div>

              <div className="modal-progress">
                <div className="progress-stat">
                  <span>Completion:</span>
                  <strong>{taskProgressValue(selectedProject)}%</strong>
                </div>
                <div className="progress-bar-modal">
                  <div className="progress-fill" style={{ width: `${taskProgressValue(selectedProject)}%` }} />
                </div>
                <div className="progress-rating-modal">
                  <span className={`rating-badge rating-${getProgressRating(taskProgressValue(selectedProject)).toLowerCase()}`}>
                    {getProgressRating(taskProgressValue(selectedProject))}
                  </span>
                </div>
              </div>

              <div className="modal-reports">
                <h3>Weekly Reports</h3>
                {selectedProject.reports && selectedProject.reports.length > 0 ? (
                  <div className="reports-list">
                    {selectedProject.reports.map((report, idx) => (
                      <div key={idx} className="report-item">
                        <div className="report-date">
                          <strong>Submitted:</strong> {new Date(report.timestamp).toLocaleString()}
                        </div>
                        <div className="report-text">{report.text}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="no-reports">No weekly reports submitted yet.</p>
                )}
              </div>

              {selectedProject.status === 'In Progress' && isAfterFirstWeek(selectedProject.startDate) && (
                <div className="modal-submit-report">
                  <label>
                    Submit New Weekly Report
                    <textarea
                      value={taskDrafts[selectedProject.id]?.weeklyReport || ''}
                      onChange={(e) => setDraftValue(selectedProject.id, 'weeklyReport', e.target.value)}
                      placeholder="Enter this week's progress report"
                    />
                  </label>
                  <button
                    onClick={() => {
                      submitReport(selectedProject.id, taskDrafts[selectedProject.id]?.weeklyReport)
                      setSelectedProject(null)
                    }}
                    disabled={!taskDrafts[selectedProject.id]?.weeklyReport?.trim()}
                    className="submit-report-modal-btn"
                  >
                    Submit Report
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App

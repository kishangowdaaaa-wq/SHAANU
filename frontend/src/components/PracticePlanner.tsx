import { useCallback, useEffect, useState } from 'react'
import {
  CalendarDays,
  Check,
  Clock3,
  Plus,
  RefreshCw,
  Trash2,
  Music2,
} from 'lucide-react'

import {
  completePracticeSession,
  createPracticeSession,
  deletePracticeSession,
  getPracticeSessions,
} from '../services/api'

import type {
  PracticeSession,
  PracticeSessionCreate,
} from '../services/api'

const today = () => {
  const date = new Date()
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return localDate.toISOString().slice(0, 10)
}

const initialForm: PracticeSessionCreate = {
  title: '',
  practice_date: today(),
  start_time: '',
  duration_minutes: 30,
  focus_area: 'General Practice',
  raga: '',
  notes: '',
}

const inputClass =
  'mt-2 w-full rounded-xl border border-[#E9DFD0] bg-[#FFFDF8] px-4 py-3 text-sm text-[#453B35] outline-none transition focus:border-[#B58A45]'

const labelClass =
  'text-xs font-semibold uppercase tracking-[0.12em] text-[#81786E]'

function PracticePlanner() {
  const [sessions, setSessions] = useState<PracticeSession[]>([])
  const [form, setForm] = useState<PracticeSessionCreate>(initialForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const token = sessionStorage.getItem('ragaverse_token')

  const loadSessions = useCallback(async () => {
    if (!token) {
      setError('Please sign in again to access your practice planner.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const data = await getPracticeSessions(token)
      setSessions(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load practice sessions.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadSessions()
  }, [loadSessions])

  const updateForm = <K extends keyof PracticeSessionCreate>(
    key: K,
    value: PracticeSessionCreate[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!token) {
      setError('Please sign in again.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      await createPracticeSession(token, {
        ...form,
        start_time: form.start_time || null,
        raga: form.raga || null,
        notes: form.notes || null,
      })

      setForm({ ...initialForm, practice_date: today() })
      setShowForm(false)
      setMessage('Your practice session has been added.')
      await loadSessions()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the session.')
    } finally {
      setSaving(false)
    }
  }

  const handleComplete = async (id: number) => {
    if (!token) return

    try {
      await completePracticeSession(token, id)
      await loadSessions()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the session.')
    }
  }

  const handleDelete = async (id: number) => {
    if (!token) return

    try {
      await deletePracticeSession(token, id)
      setSessions((current) => current.filter((session) => session.id !== id))
      setMessage('Practice session deleted.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the session.')
    }
  }

  const completedCount = sessions.filter((session) => session.completed).length
  const totalMinutes = sessions.reduce(
    (total, session) => total + session.duration_minutes,
    0,
  )

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="rv-eyebrow">Build a consistent riyaaz</p>
          <h1 className="rv-display mt-2 text-4xl font-bold text-[#451523]">
            Practice Planner
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#81786E]">
            Plan your practice, focus on your musical goals and keep track of
            your progress.
          </p>
        </div>

        <button
          onClick={() => {
            setShowForm((current) => !current)
            setMessage('')
          }}
          className="rv-button-primary"
        >
          <Plus size={17} />
          {showForm ? 'Close form' : 'Add practice session'}
        </button>
      </div>

      <div className="mb-7 grid gap-4 sm:grid-cols-3">
        <div className="rv-card p-5">
          <CalendarDays className="text-[#B58A45]" size={22} />
          <p className="rv-display mt-3 text-3xl font-bold text-[#641F32]">
            {sessions.length}
          </p>
          <p className="mt-1 text-xs text-[#81786E]">Planned sessions</p>
        </div>
        <div className="rv-card p-5">
          <Check className="text-[#B58A45]" size={22} />
          <p className="rv-display mt-3 text-3xl font-bold text-[#641F32]">
            {completedCount}
          </p>
          <p className="mt-1 text-xs text-[#81786E]">Completed sessions</p>
        </div>
        <div className="rv-card p-5">
          <Clock3 className="text-[#B58A45]" size={22} />
          <p className="rv-display mt-3 text-3xl font-bold text-[#641F32]">
            {totalMinutes}
          </p>
          <p className="mt-1 text-xs text-[#81786E]">Planned minutes</p>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="rv-card mb-7 p-6 sm:p-8">
          <p className="rv-eyebrow">New session</p>
          <h2 className="rv-display mb-6 mt-1 text-2xl font-bold text-[#451523]">
            Schedule your riyaaz
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Session title</label>
              <input
                required
                maxLength={150}
                value={form.title}
                onChange={(e) => updateForm('title', e.target.value)}
                placeholder="e.g. Morning vocal practice"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Practice date</label>
              <input
                required
                type="date"
                value={form.practice_date}
                onChange={(e) => updateForm('practice_date', e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Start time</label>
              <input
                type="time"
                value={form.start_time ?? ''}
                onChange={(e) => updateForm('start_time', e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Duration (minutes)</label>
              <input
                required
                type="number"
                min={1}
                max={1440}
                value={form.duration_minutes}
                onChange={(e) => updateForm('duration_minutes', Number(e.target.value))}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Focus area</label>
              <select
                value={form.focus_area}
                onChange={(e) => updateForm('focus_area', e.target.value)}
                className={inputClass}
              >
                <option>General Practice</option>
                <option>Voice Training</option>
                <option>Swara Practice</option>
                <option>Raga Alapana</option>
                <option>Varnam</option>
                <option> kriti / Composition</option>
                <option>Tala Practice</option>
                <option>Manodharma</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Raga (optional)</label>
              <input
                value={form.raga ?? ''}
                onChange={(e) => updateForm('raga', e.target.value)}
                placeholder="e.g. Kalyani"
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-5">
            <label className={labelClass}>Notes (optional)</label>
            <textarea
              rows={3}
              value={form.notes ?? ''}
              onChange={(e) => updateForm('notes', e.target.value)}
              placeholder="What would you like to focus on?"
              className={inputClass}
            />
          </div>

          <div className="mt-6 flex justify-end">
            <button disabled={saving} className="rv-button-primary">
              {saving ? 'Saving...' : 'Save practice session'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {message && (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      )}

      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="rv-eyebrow">Your schedule</p>
          <h2 className="rv-display mt-1 text-2xl font-bold text-[#451523]">
            Practice sessions
          </h2>
        </div>
        <button
          onClick={() => void loadSessions()}
          className="rounded-lg border border-[#E9DFD0] p-2.5 text-[#641F32] hover:bg-[#F5EBDD]"
          aria-label="Refresh sessions"
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {loading ? (
        <div className="rv-card p-8 text-sm text-[#81786E]">
          Loading your practice sessions...
        </div>
      ) : sessions.length === 0 ? (
        <div className="rv-card px-6 py-14 text-center">
          <CalendarDays className="mx-auto text-[#B58A45]" size={34} />
          <h3 className="rv-display mt-4 text-2xl font-bold text-[#451523]">
            Your practice journey starts here
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#81786E]">
            Add your first session to start organising your Carnatic music practice.
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="rv-button-primary mt-6"
          >
            <Plus size={16} /> Plan your first session
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <article
              key={session.id}
              className="rv-card flex flex-wrap items-center gap-4 p-5"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F5EBDD] text-[#641F32]">
                <Music2 size={22} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-[#451523]">{session.title}</h3>
                  {session.completed && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                      Completed
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#81786E]">
                  {session.practice_date}
                  {session.start_time ? ` · ${session.start_time.slice(0, 5)}` : ''}
                  {' · '}{session.duration_minutes} minutes
                </p>
                <p className="mt-1 text-xs text-[#968A7D]">
                  {session.focus_area}
                  {session.raga ? ` · ${session.raga}` : ''}
                </p>
                {session.notes && (
                  <p className="mt-2 text-sm leading-5 text-[#81786E]">
                    {session.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!session.completed && (
                  <button
                    onClick={() => void handleComplete(session.id)}
                    title="Mark completed"
                    className="rounded-lg border border-[#E9DFD0] p-2.5 text-emerald-700 hover:bg-emerald-50"
                  >
                    <Check size={17} />
                  </button>
                )}
                <button
                  onClick={() => void handleDelete(session.id)}
                  title="Delete session"
                  className="rounded-lg border border-[#E9DFD0] p-2.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default PracticePlanner
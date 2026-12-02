import { useCallback, useEffect, useState } from 'react'
import {
  BookOpen,
  ExternalLink,
  Library,
  Music2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'

import {
  createLibraryItem,
  deleteLibraryItem,
  getLibraryItems,
} from '../services/api'

import type { LibraryItem, LibraryItemCreate } from '../services/api'

const emptyForm: LibraryItemCreate = {
  item_type: 'composition',
  title: '',
  raga: '',
  artist: '',
  resource_url: '',
  notes: '',
}

const inputClass =
  'mt-2 w-full rounded-xl border border-[#E9DFD0] bg-[#FFFDF8] px-4 py-3 text-sm text-[#453B35] outline-none transition focus:border-[#B58A45]'

const labelClass =
  'text-xs font-semibold uppercase tracking-[0.12em] text-[#81786E]'

function MyLibrary() {
  const [items, setItems] = useState<LibraryItem[]>([])
  const [form, setForm] = useState<LibraryItemCreate>(emptyForm)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const token = sessionStorage.getItem('ragaverse_token')

  const loadItems = useCallback(async () => {
    if (!token) {
      setError('Please sign in again to access your library.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const data = await getLibraryItems(token, filter || undefined, search)
      setItems(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your library.')
    } finally {
      setLoading(false)
    }
  }, [token, filter, search])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadItems()
    }, 250)

    return () => window.clearTimeout(timeout)
  }, [loadItems])

  const updateForm = <K extends keyof LibraryItemCreate>(
    key: K,
    value: LibraryItemCreate[K],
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
      await createLibraryItem(token, {
        ...form,
        raga: form.raga || null,
        artist: form.artist || null,
        resource_url: form.resource_url || null,
        notes: form.notes || null,
      })

      setForm(emptyForm)
      setShowForm(false)
      setMessage('Your item has been added to My Library.')
      await loadItems()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this item.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!token) return

    try {
      await deleteLibraryItem(token, id)
      setItems((current) => current.filter((item) => item.id !== id))
      setMessage('Library item deleted.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete this item.')
    }
  }

  const itemTypes = [
    { value: '', label: 'All items' },
    { value: 'composition', label: 'Compositions' },
    { value: 'recording', label: 'Recordings' },
    { value: 'lesson', label: 'Lessons' },
    { value: 'reference', label: 'References' },
  ]

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="rv-eyebrow">Keep your musical discoveries close</p>
          <h1 className="rv-display mt-2 text-4xl font-bold text-[#451523]">
            My Library
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#81786E]">
            Save compositions, recordings, lessons and useful references in
            one personal Carnatic music collection.
          </p>
        </div>

        <button
          onClick={() => {
            setShowForm((current) => !current)
            setMessage('')
          }}
          className="rv-button-primary"
        >
          {showForm ? <X size={17} /> : <Plus size={17} />}
          {showForm ? 'Close form' : 'Add to library'}
        </button>
      </div>

      <div className="rv-card mb-7 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_210px]">
          <div className="relative">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#968A7D]"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, ragas, artists..."
              className="w-full rounded-xl border border-[#E9DFD0] bg-[#FFFDF8] py-3 pl-10 pr-4 text-sm outline-none focus:border-[#B58A45]"
            />
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-xl border border-[#E9DFD0] bg-[#FFFDF8] px-4 py-3 text-sm text-[#453B35] outline-none focus:border-[#B58A45]"
          >
            {itemTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="rv-card mb-7 p-6 sm:p-8">
          <p className="rv-eyebrow">Personal collection</p>
          <h2 className="rv-display mb-6 mt-1 text-2xl font-bold text-[#451523]">
            Add a new item
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Item type</label>
              <select
                value={form.item_type}
                onChange={(e) => updateForm('item_type', e.target.value)}
                className={inputClass}
              >
                <option value="composition">Composition</option>
                <option value="recording">Recording</option>
                <option value="lesson">Lesson</option>
                <option value="reference">Reference</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Title</label>
              <input
                required
                maxLength={200}
                value={form.title}
                onChange={(e) => updateForm('title', e.target.value)}
                placeholder="e.g. Vatapi Ganapatim"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Raga (optional)</label>
              <input
                value={form.raga ?? ''}
                onChange={(e) => updateForm('raga', e.target.value)}
                placeholder="e.g. Hamsadhwani"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Artist / Composer (optional)</label>
              <input
                value={form.artist ?? ''}
                onChange={(e) => updateForm('artist', e.target.value)}
                placeholder="e.g. Muthuswami Dikshitar"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>Resource URL (optional)</label>
              <input
                type="url"
                value={form.resource_url ?? ''}
                onChange={(e) => updateForm('resource_url', e.target.value)}
                placeholder="https://..."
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
              placeholder="Add your own notes or reminders..."
              className={inputClass}
            />
          </div>

          <div className="mt-6 flex justify-end">
            <button disabled={saving} className="rv-button-primary">
              {saving ? 'Saving...' : 'Save to my library'}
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
          <p className="rv-eyebrow">Saved by you</p>
          <h2 className="rv-display mt-1 text-2xl font-bold text-[#451523]">
            Your collection
          </h2>
        </div>
        <span className="rounded-full border border-[#E9DFD0] bg-[#FFFDF8] px-3 py-1.5 text-xs text-[#81786E]">
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {loading ? (
        <div className="rv-card p-8 text-sm text-[#81786E]">
          Loading your library...
        </div>
      ) : items.length === 0 ? (
        <div className="rv-card px-6 py-14 text-center">
          <Library className="mx-auto text-[#B58A45]" size={36} />
          <h3 className="rv-display mt-4 text-2xl font-bold text-[#451523]">
            Your library is waiting
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#81786E]">
            Save a favourite composition, a useful recording or a learning
            resource to build your personal collection.
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="rv-button-primary mt-6"
          >
            <Plus size={16} /> Add your first item
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <article key={item.id} className="rv-card rv-card-hover flex flex-col p-5">
              <div className="mb-4 flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5EBDD] text-[#641F32]">
                  {item.item_type === 'composition' ? (
                    <Music2 size={21} />
                  ) : item.item_type === 'lesson' ? (
                    <BookOpen size={21} />
                  ) : (
                    <Library size={21} />
                  )}
                </div>
                <span className="rounded-full bg-[#F5EBDD] px-3 py-1 text-[10px] font-semibold capitalize text-[#641F32]">
                  {item.item_type}
                </span>
              </div>

              <h3 className="rv-display text-xl font-bold text-[#451523]">
                {item.title}
              </h3>

              {(item.raga || item.artist) && (
                <p className="mt-2 text-xs text-[#81786E]">
                  {[item.raga, item.artist].filter(Boolean).join(' · ')}
                </p>
              )}

              {item.notes && (
                <p className="mt-4 flex-1 text-sm leading-6 text-[#81786E]">
                  {item.notes}
                </p>
              )}

              <div className="mt-5 flex items-center justify-between border-t border-[#E9DFD0] pt-4">
                {item.resource_url ? (
                  <a
                    href={item.resource_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#641F32] hover:text-[#B58A45]"
                  >
                    Open resource <ExternalLink size={14} />
                  </a>
                ) : (
                  <span className="text-[11px] text-[#A69B8E]">
                    Personal note
                  </span>
                )}

                <button
                  onClick={() => void handleDelete(item.id)}
                  title="Delete item"
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default MyLibrary
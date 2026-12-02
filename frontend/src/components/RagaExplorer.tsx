
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Search,
  Music2,
  ArrowDown,
  ArrowUp,
  Loader2,
  X,
  BookOpen,
  Sparkles,
  CircleDot,
  ExternalLink,
  GitBranch,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

import {
  searchRagas,
  getJanyaRagas,
  type Raga,
} from '../services/api'

interface RagaExplorerProps {
  initialQuery?: string
}

const CHAKRAS = [
  'Indu', 'Netra', 'Agni', 'Veda', 'Bana', 'Rutu',
  'Rishi', 'Vasu', 'Brahma', 'Disi', 'Rudra', 'Aditya',
]

const FEATURED_JANYA_COUNT = 6

function getChakraName(
  number: number | null | undefined,
  chakra?: string
) {
  if (number != null && number >= 1 && number <= 72) {
    return CHAKRAS[Math.floor((number - 1) / 6)]
  }

  return chakra || 'Not specified'
}

function getChakraRange(index: number) {
  return {
    start: index * 6 + 1,
    end: index * 6 + 6,
  }
}

function getParentNumbers(raga: Raga): number[] {
  const legacy = (
    raga as Raga & {
      commonly_associated_melakarta?: number | null
    }
  ).commonly_associated_melakarta

  const numbers = [
    ...(raga.parent_melakarta_numbers ?? []),
    ...(raga.parent_melakarta_number
      ? [raga.parent_melakarta_number]
      : []),
    ...(raga.alternate_parent_melakarta_numbers ?? []),
    ...(legacy ? [legacy] : []),
  ]

  return [...new Set(numbers)].sort((a, b) => a - b)
}

function getClassificationLabel(status?: string) {
  if (!status) return null

  const labels: Record<string, string> = {
    traditional_association: 'Traditional association',
    alternate_parent_attribution: 'Alternate parent attribution',
    reference_listed_scale_pending: 'Reference listed · Scale pending',
    scale_reference_verified: 'Scale reference verified',
    verified: 'Verified',
    historical: 'Historical reference',
    scale_only: 'Scale reference only',
    needs_review: 'Needs review',
  }

  return labels[status] ?? status.replaceAll('_', ' ')
}

function isWebUrl(value: string) {
  return /^https?:\/\//i.test(value)
}

export default function RagaExplorer({
  initialQuery = '',
}: RagaExplorerProps) {
  const [searchInput, setSearchInput] = useState(initialQuery)
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery.trim())

  const [searchResults, setSearchResults] = useState<Raga[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState('')

  const [selectedChakra, setSelectedChakra] = useState<number | null>(null)
  const [chakraRagas, setChakraRagas] = useState<Raga[]>([])
  const [chakraLoading, setChakraLoading] = useState(false)
  const [chakraError, setChakraError] = useState('')

  const [selectedRaga, setSelectedRaga] = useState<Raga | null>(null)

  const [janyaRagas, setJanyaRagas] = useState<Raga[]>([])
  const [janyaLoading, setJanyaLoading] = useState(false)
  const [janyaError, setJanyaError] = useState('')
  const [showAllJanyas, setShowAllJanyas] = useState(false)

  // Synchronise searches initiated by another component.
  useEffect(() => {
    setSearchInput(initialQuery)
    setSubmittedQuery(initialQuery.trim())
  }, [initialQuery])

  // Search only after the user submits a non-empty query.
  // Never fetch or display the entire catalogue on initial load.
  useEffect(() => {
    if (!submittedQuery.trim()) {
      setSearchResults([])
      setSearchLoading(false)
      setSearchError('')
      return
    }

    let active = true

    async function loadSearchResults() {
      setSearchLoading(true)
      setSearchError('')
      setSearchResults([])
      setSelectedRaga(null)

      try {
        const response = await searchRagas(submittedQuery)

        if (!active) return

        const results = response.results ?? []
        setSearchResults(results)

        const exactMatch = results.find((raga) => {
          const names = [raga.name, ...(raga.aliases ?? [])]
          return names.some(
            (name) => name.toLowerCase() === submittedQuery.toLowerCase()
          )
        })

        if (exactMatch) {
          setSelectedRaga(exactMatch)
        } else if (results.length === 1) {
          setSelectedRaga(results[0])
        }
      } catch {
        if (active) {
          setSearchError(
            'Unable to search ragas. Please check your backend connection.'
          )
          setSearchResults([])
        }
      } finally {
        if (active) {
          setSearchLoading(false)
        }
      }
    }

    void loadSearchResults()

    return () => {
      active = false
    }
  }, [submittedQuery])

  // Fetch exactly six Melakarta records when a chakra is selected.
  // Fetch exactly six Melakarta records when a chakra is selected.
useEffect(() => {
  if (selectedChakra === null) {
    setChakraRagas([])
    setChakraLoading(false)
    setChakraError('')
    return
  }

  // Capture the narrowed value for the async function.
  const chakraIndex: number = selectedChakra

  let active = true

  async function loadChakraRagas() {
    const { start, end } = getChakraRange(chakraIndex)

    setChakraLoading(true)
    setChakraError('')
    setChakraRagas([])

    try {
      const requests = Array.from(
        { length: 6 },
        (_, index) => searchRagas('', start + index)
      )

      const responses = await Promise.all(requests)

      if (!active) return

      const records = responses.flatMap(
        (response) => response.results ?? []
      )

      const uniqueRagas = Array.from(
        new Map(
          records
            .filter(
              (raga) =>
                raga.melakarta_number != null &&
                raga.melakarta_number >= start &&
                raga.melakarta_number <= end
            )
            .map((raga) => [raga.melakarta_number, raga])
        ).values()
      )

      uniqueRagas.sort(
        (a, b) =>
          (a.melakarta_number ?? 0) -
          (b.melakarta_number ?? 0)
      )

      setChakraRagas(uniqueRagas)
    } catch {
      if (active) {
        setChakraError(
          'Unable to load this Chakra. Please try again.'
        )
      }
    } finally {
      if (active) {
        setChakraLoading(false)
      }
    }
  }

  void loadChakraRagas()

  return () => {
    active = false
  }
 }, [selectedChakra])

  // Fetch the janya family only when a Melakarta is selected.
 // Fetch the janya family only when a Melakarta is selected.
useEffect(() => {
  const parentNumber = selectedRaga?.melakarta_number

  setShowAllJanyas(false)
  setJanyaError('')

  if (parentNumber == null) {
    setJanyaRagas([])
    setJanyaLoading(false)
    return
  }

  // Capture the narrowed value for the async function.
  const melakartaNumber: number = parentNumber

  let active = true

  async function loadJanyas() {
    setJanyaLoading(true)

    try {
      const response = await getJanyaRagas(melakartaNumber)

      if (active) {
        setJanyaRagas(response.results ?? [])
      }
    } catch (err) {
      console.error('Failed to load janya ragas:', err)

      if (active) {
        setJanyaRagas([])
        setJanyaError('Unable to load this janya family.')
      }
    } finally {
      if (active) {
        setJanyaLoading(false)
      }
    }
  }

  void loadJanyas()

  return () => {
    active = false
  }
 }, [selectedRaga?.melakarta_number])

  const visibleJanyas = useMemo(
    () =>
      showAllJanyas
        ? janyaRagas
        : janyaRagas.slice(0, FEATURED_JANYA_COUNT),
    [janyaRagas, showAllJanyas]
  )

  const selectedParents = selectedRaga
    ? getParentNumbers(selectedRaga)
    : []

  const selectedIsJanya =
    selectedRaga?.category.toLowerCase().includes('janya') ?? false

  const selectedClassification = selectedRaga
    ? getClassificationLabel(selectedRaga.classification_status)
    : null

  const showWheel =
    !submittedQuery.trim() && selectedChakra === null

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const query = searchInput.trim()

    if (!query) {
      setSubmittedQuery('')
      setSelectedRaga(null)
      setSearchResults([])
      setSelectedChakra(null)
      return
    }

    setSelectedChakra(null)
    setSelectedRaga(null)
    setSubmittedQuery(query)
  }

  const clearSearch = () => {
    setSearchInput('')
    setSubmittedQuery('')
    setSearchResults([])
    setSelectedRaga(null)
    setSelectedChakra(null)
    setChakraRagas([])
  }

  const selectChakra = (index: number) => {
    setSubmittedQuery('')
    setSearchInput('')
    setSearchResults([])
    setSelectedRaga(null)
    setSelectedChakra((current) => current === index ? null : index)
  }

  const openRaga = (raga: Raga) => {
    setSelectedRaga(raga)
  }

  const selectParentMelakarta = async (number: number) => {
    const existing = chakraRagas.find(
      (raga) => raga.melakarta_number === number
    )

    if (existing) {
      setSelectedRaga(existing)
      return
    }

    try {
      const response = await searchRagas('', number)
      const parent = response.results.find(
        (raga) => raga.melakarta_number === number
      )

      if (parent) {
        setSelectedRaga(parent)
      }
    } catch (err) {
      console.error('Unable to load parent Melakarta:', err)
    }
  }

  return (
    <div className="min-h-full bg-[#f8f4ec] px-4 py-8 text-[#55463e] sm:px-6 lg:px-10">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#d9c7a8] bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-[#9a7138]">
            <Sparkles size={14} />
            Carnatic Music Knowledge
          </div>

          <h1 className="rv-display text-3xl font-semibold tracking-tight text-[#552033] sm:text-5xl">
            Raga Explorer
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#81756a] sm:text-base">
            Discover Carnatic ragas through the 72 Melakarta system.
            Explore a Chakra, select a parent raga, and discover its janyas.
          </p>
        </div>

        {/* Search */}
        <form
          onSubmit={handleSearch}
          className="relative z-50 isolate mx-auto mb-10 max-w-3xl"
        >
          <div className="flex flex-col gap-2 rounded-2xl border border-[#e5d9c8] bg-[#fffdf9] p-2 shadow-lg shadow-black/10 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3 px-3">
              <Search className="shrink-0 text-[#9a7138]" size={21} />

              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search any Carnatic raga by name..."
                className="w-full bg-transparent py-3 text-sm text-[#552033] outline-none placeholder:text-[#938575]"
              />

              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="shrink-0 text-[#81756a] transition hover:text-[#552033]"
                  aria-label="Clear search input"
                >
                  <X size={18} />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={searchLoading}
              className="relative z-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#76283e] px-7 py-3 text-sm font-semibold text-[#fff8ed] transition hover:bg-[#5e1f32] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Search size={17} />
              Search Raga
            </button>
          </div>

          <p className="relative z-10 mt-2 text-center text-xs text-[#938575]">
            Search for a raga or select a Melakarta Chakra below.
          </p>
        </form>

        {/* Search loading and error */}
        {searchLoading && (
          <div className="flex items-center justify-center gap-3 py-12 text-[#9a7138]">
            <Loader2 className="animate-spin" size={22} />
            Searching the Raga catalogue...
          </div>
        )}

        {searchError && (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-center text-sm text-red-700">
            {searchError}
          </div>
        )}

        {/* Chakra Wheel */}
        {showWheel && !searchLoading && (
          <section className="relative z-0 isolate mb-12">
            <div className="mb-8 text-center">
              <h2 className="text-xl font-semibold tracking-wide text-[#76283e] sm:text-2xl">
                The 72 Melakarta Chakra Wheel
              </h2>
              <p className="mt-2 text-sm text-[#81756a]">
                Select a Chakra to reveal its six Melakarta ragas.
              </p>
            </div>

            <div className="mx-auto max-w-[620px] pt-14">
              <div className="relative mx-auto aspect-square w-full max-w-[560px]">
                <svg
                  viewBox="0 0 500 500"
                  className="absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="wheelGlow">
                      <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.12" />
                      <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  <circle cx="250" cy="250" r="240" fill="url(#wheelGlow)" />

                  <circle
                    cx="250"
                    cy="250"
                    r="218"
                    fill="none"
                    stroke="#d6a94b"
                    strokeOpacity="0.65"
                    strokeWidth="1.5"
                  />

                  <circle
                    cx="250"
                    cy="250"
                    r="170"
                    fill="none"
                    stroke="#d6a94b"
                    strokeOpacity="0.3"
                    strokeWidth="1"
                    strokeDasharray="4 7"
                  />

                  <circle
                    cx="250"
                    cy="250"
                    r="112"
                    fill="none"
                    stroke="#d6a94b"
                    strokeOpacity="0.35"
                    strokeWidth="1.5"
                  />

                  {CHAKRAS.map((chakra, index) => {
                    const angle = ((index * 30 - 90) * Math.PI) / 180

                    return (
                      <line
                        key={chakra}
                        x1={250 + Math.cos(angle) * 112}
                        y1={250 + Math.sin(angle) * 112}
                        x2={250 + Math.cos(angle) * 218}
                        y2={250 + Math.sin(angle) * 218}
                        stroke="#d6a94b"
                        strokeOpacity="0.25"
                        strokeWidth="1"
                      />
                    )
                  })}
                </svg>

                {/* Center */}
                <div className="absolute left-1/2 top-1/2 z-10 flex h-[31%] w-[31%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-[#c6a36a] bg-gradient-to-br from-[#76283e] to-[#4e1b2d] text-center shadow-[0_0_45px_rgba(217,165,70,0.16)]">
                  <Music2 size={25} className="mb-1 text-[#d6b36f] sm:size-8" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e2c48b] sm:text-xs">
                    Melakarta
                  </span>
                  <span className="mt-1 text-2xl font-bold text-[#fff8ed] sm:text-4xl">
                    72
                  </span>
                  <span className="mt-1 text-[9px] uppercase tracking-widest text-[#ead8bd] sm:text-[10px]">
                    12 Chakras
                  </span>
                </div>

                {/* Chakra buttons */}
                {CHAKRAS.map((chakra, index) => {
                  const angle = ((index * 30 - 90) * Math.PI) / 180
                  const radius = 43.5
                  const left = 50 + Math.cos(angle) * radius
                  const top = 50 + Math.sin(angle) * radius
                  const { start, end } = getChakraRange(index)
                  const isSelected = selectedChakra === index

                  return (
                    <button
                      key={chakra}
                      type="button"
                      onClick={() => selectChakra(index)}
                      style={{
                        left: `${left}%`,
                        top: `${top}%`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className={`absolute z-10 flex h-[17%] w-[17%] flex-col items-center justify-center rounded-full border text-center transition-all duration-300 hover:scale-110 ${
                        isSelected
                          ? 'scale-110 border-[#76283e] bg-gradient-to-br from-[#76283e] to-[#542033] text-[#fff8ed] shadow-[0_0_25px_rgba(118,40,62,0.25)]'
                          : 'border-[#c8ad83] bg-gradient-to-br from-[#fffdf9] to-[#f4eadb] text-[#76283e] shadow-[0_5px_18px_rgba(91,54,35,0.10)] hover:border-[#76283e] hover:shadow-[0_0_22px_rgba(118,40,62,0.16)]'
                      }`}
                    >
                      <span className="text-[8px] font-bold uppercase tracking-wider opacity-75 sm:text-[10px]">
                        Chakra {index + 1}
                      </span>
                      <span className="mt-0.5 text-[11px] font-bold sm:text-base">
                        {chakra}
                      </span>
                      <span className="mt-0.5 text-[8px] opacity-75 sm:text-[10px]">
                        {start}–{end}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-5 text-center text-xs text-[#938575]">
              <CircleDot className="mr-1 inline text-[#9a7138]" size={13} />
              12 Chakras · 6 ragas per Chakra · 72 Melakarta ragas
            </div>
          </section>
        )}

        {/* Selected Chakra */}
        {selectedChakra !== null && !submittedQuery && (
          <section className="mx-auto mb-8 max-w-5xl rounded-3xl border border-[#d8c5a7] bg-gradient-to-br from-[#fffaf2] to-[#f3e8d8] p-5 shadow-xl shadow-black/10 sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9a7138]">
                  Selected Chakra
                </p>
                <h3 className="mt-1 text-2xl font-bold text-[#552033]">
                  {CHAKRAS[selectedChakra]} Chakra
                </h3>
                <p className="mt-1 text-sm text-[#81756a]">
                  Melakarta numbers {getChakraRange(selectedChakra).start}–
                  {getChakraRange(selectedChakra).end}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedChakra(null)
                  setSelectedRaga(null)
                }}
                className="rounded-full border border-[#d8c7ae] p-2 text-[#81756a] transition hover:border-[#9a7138] hover:text-[#9a7138]"
                aria-label="Close Chakra selection"
              >
                <X size={18} />
              </button>
            </div>

            {chakraLoading && (
              <div className="flex items-center justify-center gap-3 py-10 text-[#9a7138]">
                <Loader2 className="animate-spin" size={21} />
                Loading the six Melakarta ragas...
              </div>
            )}

            {chakraError && (
              <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                {chakraError}
              </p>
            )}

            {!chakraLoading && !chakraError && chakraRagas.length === 0 && (
              <p className="rounded-xl bg-[#f7f0e6] p-5 text-center text-sm text-[#81756a]">
                No Melakarta records were returned for this Chakra.
              </p>
            )}

            {!chakraLoading && !chakraError && chakraRagas.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {chakraRagas.map((raga) => (
                  <button
                    key={raga.name}
                    type="button"
                    onClick={() => openRaga(raga)}
                    className={`rounded-2xl border p-4 text-left transition-all hover:-translate-y-1 hover:border-[#b58b4d] hover:bg-[#f4eadb] ${
                      selectedRaga?.name === raga.name
                        ? 'border-[#9a7138] bg-[#f4eadb]'
                        : 'border-[#e5d9c8] bg-[#fbf7f0]'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#9a7138]">
                        Melakarta {raga.melakarta_number}
                      </span>
                      <Music2 size={16} className="text-[#9a7138]" />
                    </div>
                    <h4 className="font-semibold text-[#552033]">
                      {raga.name}
                    </h4>
                    <p className="mt-2 text-xs text-[#81756a]">
                      Explore raga and janya family →
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Search results: shown only after an explicit search */}
        {submittedQuery && !searchLoading && !searchError && (
          <section className="mx-auto mb-8 max-w-5xl">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-[#552033]">
                  Search results
                </h2>
                <p className="mt-1 text-sm text-[#81756a]">
                  {searchResults.length} matching catalogue records for "{submittedQuery}"
                </p>
              </div>

              <button
                type="button"
                onClick={clearSearch}
                className="inline-flex items-center gap-2 rounded-xl border border-[#e5d9c8] bg-white px-4 py-2 text-sm text-[#81756a] transition hover:border-[#9a7138] hover:text-[#76283e]"
              >
                <X size={15} />
                Clear search
              </button>
            </div>

            {searchResults.length > 1 && !selectedRaga && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {searchResults.map((raga) => {
                  const parents = getParentNumbers(raga)

                  return (
                    <button
                      key={raga.name}
                      type="button"
                      onClick={() => openRaga(raga)}
                      className="rounded-2xl border border-[#e5d9c8] bg-[#fffdf9] p-5 text-left transition-all hover:-translate-y-1 hover:border-[#b58b4d] hover:bg-[#f5eadb]"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <span className="rounded-full border border-[#e4d5bd] bg-[#f4eadb] px-3 py-1 text-xs font-medium text-[#9a7138]">
                          {raga.category}
                        </span>
                        <Music2 size={18} className="text-[#9a7138]" />
                      </div>

                      <h3 className="text-lg font-semibold text-[#552033]">
                        {raga.name}
                      </h3>

                      {raga.melakarta_number != null ? (
                        <p className="mt-2 text-xs text-[#9a7138]">
                          Melakarta {raga.melakarta_number}
                        </p>
                      ) : parents.length > 0 ? (
                        <p className="mt-2 text-xs text-[#9a7138]">
                          Parent Melakarta: {parents.join(', ')}
                        </p>
                      ) : null}

                      <p className="mt-4 text-xs font-semibold text-[#9a7138]">
                        Explore raga →
                      </p>
                    </button>
                  )
                })}
              </div>
            )}

            {searchResults.length === 0 && !selectedRaga && (
              <div className="rounded-2xl border border-[#e5d9c8] bg-[#fffdf9] px-5 py-12 text-center">
                <Music2 className="mx-auto mb-4 text-[#938575]" size={32} />
                <h3 className="text-lg font-semibold text-[#552033]">
                  No ragas found
                </h3>
                <p className="mt-2 text-sm text-[#81756a]">
                  Check the spelling or try another Carnatic raga name.
                </p>
              </div>
            )}
          </section>
        )}

        {/* Selected Raga Details */}
        {selectedRaga && (
          <section className="mx-auto mb-8 max-w-5xl rounded-3xl border border-[#d8c5a7] bg-gradient-to-br from-[#fffaf2] to-[#f3e8d8] p-6 shadow-xl shadow-black/10 sm:p-8">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#9a7138]">
                  <BookOpen size={15} />
                  Raga Details
                </div>

                <h2 className="text-2xl font-bold text-[#552033] sm:text-3xl">
                  {selectedRaga.name}
                </h2>

                {selectedRaga.melakarta_number != null && (
                  <p className="mt-2 text-sm text-[#9a7138]">
                    Melakarta {selectedRaga.melakarta_number}
                    {' · '}
                    {getChakraName(
                      selectedRaga.melakarta_number,
                      selectedRaga.chakra
                    )}{' '}
                    Chakra
                  </p>
                )}

                {selectedIsJanya && selectedParents.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#8a693c]">
                    <GitBranch size={15} />
                    <span>Parent Melakarta:</span>
                    {selectedParents.map((number) => (
                      <button
                        key={number}
                        type="button"
                        onClick={() => selectParentMelakarta(number)}
                        className="rounded-full border border-[#d8c5a7] bg-white/70 px-3 py-1 font-semibold transition hover:border-[#9a7138] hover:text-[#76283e]"
                      >
                        {number}
                      </button>
                    ))}
                  </div>
                )}

                {selectedClassification && (
                  <span className="mt-3 inline-flex rounded-full border border-[#d8c5a7] bg-white/70 px-3 py-1 text-xs font-medium text-[#8a693c]">
                    {selectedClassification}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedRaga(null)}
                className="rounded-full border border-[#d8c7ae] p-2 text-[#81756a] transition hover:border-[#9a7138] hover:text-[#9a7138]"
                aria-label="Close raga details"
              >
                <X size={18} />
              </button>
            </div>

            {/* Arohanam and Avarohanam */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-[#e5d9c8] bg-[#fbf7f0] p-5">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#8a693c]">
                  <ArrowUp size={17} />
                  Arohanam
                </div>
                <p className="text-lg font-medium leading-8 text-[#552033]">
                  {selectedRaga.arohanam || 'Not yet verified / unavailable'}
                </p>
              </div>

              <div className="rounded-2xl border border-[#e5d9c8] bg-[#fbf7f0] p-5">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#8a693c]">
                  <ArrowDown size={17} />
                  Avarohanam
                </div>
                <p className="text-lg font-medium leading-8 text-[#552033]">
                  {selectedRaga.avarohanam || 'Not yet verified / unavailable'}
                </p>
              </div>
            </div>

            {/* Characteristics */}
            <div className="mt-4 rounded-2xl border border-[#e5d9c8] bg-[#fbf7f0] p-5">
              <h4 className="mb-2 text-sm font-semibold text-[#9a7138]">
                Characteristics
              </h4>
              <p className="text-sm leading-7 text-[#66584d]">
                {selectedRaga.notes || 'No additional notes available.'}
              </p>
            </div>

            {/* Janya family for a Melakarta */}
            {selectedRaga.melakarta_number != null && (
              <div className="mt-5 rounded-2xl border border-[#b58a45]/40 bg-[#fffaf2] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-lg font-semibold text-[#4b2030]">
                      Janya Raga Family
                    </h4>
                    <p className="mt-1 text-xs text-[#88796d]">
                      Available Carnatic janya associations for {selectedRaga.name}
                    </p>
                  </div>

                  <span className="rounded-full bg-[#b58a45]/10 px-3 py-1 text-xs font-semibold text-[#9b7132]">
                    {janyaRagas.length} records
                  </span>
                </div>

                {janyaLoading && (
                  <div className="flex items-center justify-center gap-2 py-5 text-sm text-[#9a7138]">
                    <Loader2 size={17} className="animate-spin" />
                    Loading janya family...
                  </div>
                )}

                {janyaError && (
                  <p className="py-4 text-sm text-red-600">
                    {janyaError}
                  </p>
                )}

                {!janyaLoading && !janyaError && janyaRagas.length === 0 && (
                  <p className="py-4 text-sm text-[#88796d]">
                    No janya records have been added for this Melakarta yet.
                  </p>
                )}

                {!janyaLoading && !janyaError && janyaRagas.length > 0 && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {visibleJanyas.map((janya) => (
                        <button
                          key={janya.name}
                          type="button"
                          onClick={() => openRaga(janya)}
                          className="rounded-xl border border-[#dfd2c1] bg-[#f7f0e6] p-4 text-left transition hover:border-[#9b7132] hover:bg-[#f1e5d5]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#4b2030]">
                              {janya.name}
                            </span>
                            <Music2 size={16} className="shrink-0 text-[#9b7132]" />
                          </div>
                          <p className="mt-2 text-xs text-[#88796d]">
                            View raga details →
                          </p>
                        </button>
                      ))}
                    </div>

                    {janyaRagas.length > FEATURED_JANYA_COUNT && (
                      <button
                        type="button"
                        onClick={() => setShowAllJanyas((value) => !value)}
                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#d8c5a7] bg-white/70 px-4 py-3 text-sm font-semibold text-[#76283e] transition hover:border-[#9a7138] hover:bg-[#f7f0e6]"
                      >
                        {showAllJanyas ? (
                          <>
                            <ChevronUp size={17} />
                            Show featured ragas
                          </>
                        ) : (
                          <>
                            <ChevronDown size={17} />
                            View all {janyaRagas.length} janya ragas
                          </>
                        )}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Aliases */}
            {selectedRaga.aliases?.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#938575]">
                  Also known as
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedRaga.aliases.map((alias) => (
                    <span
                      key={alias}
                      className="rounded-full border border-[#e5d9c8] bg-[#fbf7f0] px-3 py-1.5 text-xs text-[#66584d]"
                    >
                      {alias}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Source */}
            {selectedRaga.source && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#938575]">
                  Reference
                </p>

                {isWebUrl(selectedRaga.source) ? (
                  <a
                    href={selectedRaga.source}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 break-all text-xs text-[#9a7138] underline underline-offset-2 hover:text-[#76283e]"
                  >
                    View source <ExternalLink size={13} />
                  </a>
                ) : (
                  <p className="text-xs leading-6 text-[#81756a]">
                    {selectedRaga.source}
                  </p>
                )}
              </div>
            )}

            <p className="mt-5 text-xs text-[#938575]">
              Category: {selectedRaga.category}
            </p>
          </section>
        )}

        {/* Search result with one non-exact match */}
        {submittedQuery &&
          !searchLoading &&
          !searchError &&
          searchResults.length === 1 &&
          !selectedRaga && (
            <div className="mx-auto max-w-5xl rounded-2xl border border-[#e5d9c8] bg-[#fffdf9] p-5 text-center">
              <p className="text-sm text-[#81756a]">
                One matching raga was found. Select it to view its details.
              </p>
              <button
                type="button"
                onClick={() => openRaga(searchResults[0])}
                className="mt-3 font-semibold text-[#76283e] hover:underline"
              >
                {searchResults[0].name} →
              </button>
            </div>
          )}
      </div>
    </div>
  )
}

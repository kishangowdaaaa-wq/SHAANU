
import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Music2,
  RotateCcw,
  Sparkles,
  Loader2,
  Search,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'

import {
  matchRagasBySwara,
  type Raga,
  type SwaraMatchResponse,
} from '../services/api'

type SwaraPosition = 'R' | 'G' | 'M' | 'P' | 'D' | 'N'

type SwaraChoice = {
  enabled: boolean
  value: string
}

type Selection = Record<SwaraPosition, SwaraChoice>

const SWARA_OPTIONS: Record<SwaraPosition, string[]> = {
  R: ['R₁', 'R₂', 'R₃'],
  G: ['G₁', 'G₂', 'G₃'],
  M: ['M₁', 'M₂'],
  P: ['P'],
  D: ['D₁', 'D₂', 'D₃'],
  N: ['N₁', 'N₂', 'N₃'],
}

const SWARA_LABELS: Record<SwaraPosition, string> = {
  R: 'Rishabha',
  G: 'Gandhara',
  M: 'Madhyama',
  P: 'Panchama',
  D: 'Dhaivata',
  N: 'Nishada',
}

const ARO_ORDER: SwaraPosition[] = ['R', 'G', 'M', 'P', 'D', 'N']
const AVA_ORDER: SwaraPosition[] = ['N', 'D', 'P', 'M', 'G', 'R']

function createDefaultSelection(): Selection {
  return {
    R: { enabled: true, value: 'R₂' },
    G: { enabled: true, value: 'G₃' },
    M: { enabled: true, value: 'M₁' },
    P: { enabled: true, value: 'P' },
    D: { enabled: true, value: 'D₂' },
    N: { enabled: true, value: 'N₃' },
  }
}

function toApiSwara(swara: string): string {
  return swara
    .replaceAll('₁', '1')
    .replaceAll('₂', '2')
    .replaceAll('₃', '3')
}

function buildSequence(
  selection: Selection,
  order: SwaraPosition[],
): string[] {
  return [
    'S',
    ...order
      .filter((position) => selection[position].enabled)
      .map((position) => toApiSwara(selection[position].value)),
    'S',
  ]
}

function SwaraSelector({
  position,
  choice,
  onToggle,
  onChange,
}: {
  position: SwaraPosition
  choice: SwaraChoice
  onToggle: () => void
  onChange: (value: string) => void
}) {
  return (
    <div
      className={`min-w-0 flex-1 rounded-xl border p-3 transition ${
        choice.enabled
          ? 'border-[#E9DFD0] bg-[#FFFDF8]'
          : 'border-dashed border-[#D8CEC0] bg-[#F3EFE8] opacity-75'
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#81786E]">
          {position}
        </span>

        <button
          type="button"
          onClick={onToggle}
          aria-pressed={choice.enabled}
          className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
            choice.enabled
              ? 'bg-[#E9F1E7] text-[#42643C]'
              : 'bg-[#E9E2D8] text-[#81786E]'
          }`}
        >
          {choice.enabled ? 'Included' : 'Excluded'}
        </button>
      </div>

      <p className="mb-2 min-h-7 text-[10px] text-[#968A7D]">
        {SWARA_LABELS[position]}
      </p>

      <select
        value={choice.value}
        disabled={!choice.enabled || position === 'P'}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-[#E9DFD0] bg-white px-2 py-2.5 text-center text-sm font-bold text-[#641F32] outline-none focus:border-[#B58A45] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {SWARA_OPTIONS[position].map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  )
}

function SwaraSequence({
  title,
  subtitle,
  ascending,
  selection,
  onToggle,
  onValueChange,
}: {
  title: string
  subtitle: string
  ascending: boolean
  selection: Selection
  onToggle: (position: SwaraPosition) => void
  onValueChange: (position: SwaraPosition, value: string) => void
}) {
  const order = ascending ? ARO_ORDER : AVA_ORDER

  const preview = buildSequence(selection, order)
    .map((swara, index) => {
      if (index === previewLength(selection, order) - 1) {
        return ascending ? 'S′' : 'S'
      }
      return swara.replace('S', index === 0 ? (ascending ? 'S' : 'S′') : 'S')
    })

  return (
    <section className="rounded-2xl border border-[#E9DFD0] bg-[#FFFDF8] p-5 sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5EBDD] text-[#641F32]">
          {ascending ? <ArrowUp size={21} /> : <ArrowDown size={21} />}
        </div>

        <div>
          <h2 className="rv-display text-2xl font-bold text-[#451523]">
            {title}
          </h2>
          <p className="mt-1 text-xs text-[#81786E]">{subtitle}</p>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {order.map((position) => (
          <SwaraSelector
            key={position}
            position={position}
            choice={selection[position]}
            onToggle={() => onToggle(position)}
            onChange={(value) => onValueChange(position, value)}
          />
        ))}
      </div>

      <div className="rounded-xl bg-[#F7F2E9] p-4">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#968A7D]">
          Selected sequence
        </p>

        <p className="text-center text-lg font-semibold leading-8 text-[#641F32]">
          {preview.join('  ')}
        </p>
      </div>
    </section>
  )
}

function previewLength(
  selection: Selection,
  order: SwaraPosition[],
) {
  return order.filter((position) => selection[position].enabled).length + 2
}

function RagaResult({
  raga,
  possible = false,
}: {
  raga: Raga
  possible?: boolean
}) {
  const parentNumber =
    raga.parent_melakarta_number ?? raga.melakarta_number

  return (
    <article className="rounded-xl border border-[#E9DFD0] bg-[#FFFDF8] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="rv-display text-xl font-bold text-[#451523]">
            {raga.name}
          </h3>
          <p className="mt-1 text-xs text-[#81786E]">
            {raga.category}
            {parentNumber ? ` · Melakarta ${parentNumber}` : ''}
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-[10px] font-bold ${
            possible
              ? 'bg-[#F5EBDD] text-[#8A632C]'
              : 'bg-[#E9F1E7] text-[#42643C]'
          }`}
        >
          {possible ? 'Possible match' : 'Exact match'}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-[#F7F2E9] p-3">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#968A7D]">
            Arohanam
          </p>
          <p className="text-sm font-semibold text-[#641F32]">
            {raga.arohanam}
          </p>
        </div>

        <div className="rounded-lg bg-[#F7F2E9] p-3">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#968A7D]">
            Avarohanam
          </p>
          <p className="text-sm font-semibold text-[#641F32]">
            {raga.avarohanam}
          </p>
        </div>
      </div>

      {raga.notes && (
        <p className="mt-3 text-xs leading-6 text-[#81786E]">
          {raga.notes}
        </p>
      )}

      {raga.source && (
        <a
          href={raga.source}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block text-xs font-semibold text-[#9A7138] hover:underline"
        >
          View reference
        </a>
      )}
    </article>
  )
}

export default function SwaraToRagaFinder() {
  const [arohanam, setArohanam] = useState<Selection>(
    createDefaultSelection,
  )
  const [avarohanam, setAvarohanam] = useState<Selection>(
    createDefaultSelection,
  )

  const [results, setResults] = useState<SwaraMatchResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const updateSelection = (
    direction: 'aro' | 'ava',
    position: SwaraPosition,
    update: Partial<SwaraChoice>,
  ) => {
    const setter = direction === 'aro' ? setArohanam : setAvarohanam

    setter((current) => ({
      ...current,
      [position]: {
        ...current[position],
        ...update,
      },
    }))

    setResults(null)
    setError('')
  }

  const resetSelections = () => {
    setArohanam(createDefaultSelection())
    setAvarohanam(createDefaultSelection())
    setResults(null)
    setError('')
  }

  const handleFindRaga = async () => {
    setLoading(true)
    setError('')
    setResults(null)

    try {
      const response = await matchRagasBySwara(
        buildSequence(arohanam, ARO_ORDER),
        buildSequence(avarohanam, AVA_ORDER),
      )

      setResults(response)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to find matching ragas. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8">
        <p className="rv-eyebrow">Intelligent swara analysis</p>

        <h1 className="rv-display mt-2 text-4xl font-bold text-[#451523] sm:text-5xl">
          Swara-to-Raga Finder
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#81786E]">
          Select the swaras in your Arohanam and Avarohanam.
          Include or exclude individual swaras to explore
          different Carnatic raga structures.
        </p>
      </div>

      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-[#D7B878]/50 bg-[#F5EBDD] p-4">
        <Sparkles className="mt-0.5 shrink-0 text-[#9A7138]" size={20} />
        <p className="text-xs leading-6 text-[#66584D]">
          Enable only the swaras used by your raga. You can
          configure the ascending and descending sequences
          independently. Sa remains fixed at both ends.
        </p>
      </div>

      <div className="space-y-5">
        <SwaraSequence
          title="Arohanam"
          subtitle="Ascending swara sequence"
          ascending
          selection={arohanam}
          onToggle={(position) =>
            updateSelection('aro', position, {
              enabled: !arohanam[position].enabled,
            })
          }
          onValueChange={(position, value) =>
            updateSelection('aro', position, { value })
          }
        />

        <SwaraSequence
          title="Avarohanam"
          subtitle="Descending swara sequence"
          ascending={false}
          selection={avarohanam}
          onToggle={(position) =>
            updateSelection('ava', position, {
              enabled: !avarohanam[position].enabled,
            })
          }
          onValueChange={(position, value) =>
            updateSelection('ava', position, { value })
          }
        />
      </div>

      <div className="mt-6 flex flex-wrap justify-between gap-3">
        <button
          type="button"
          onClick={resetSelections}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E9DFD0] bg-[#FFFDF8] px-5 py-3 text-sm font-semibold text-[#641F32] hover:border-[#B58A45] disabled:opacity-50"
        >
          <RotateCcw size={16} />
          Reset selections
        </button>

        <button
          type="button"
          onClick={handleFindRaga}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-[#641F32] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#451523] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Search size={17} />
          )}
          {loading ? 'Searching catalogue...' : 'Find Matching Ragas'}
        </button>
      </div>

      {error && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {results && (
        <section className="mt-10">
          <div className="mb-5">
            <p className="rv-eyebrow">Catalogue search results</p>
            <h2 className="rv-display mt-2 text-3xl font-bold text-[#451523]">
              Matching Ragas
            </h2>
            <p className="mt-2 text-sm text-[#81786E]">
              {results.exact_count} exact matches ·{' '}
              {results.possible_count} possible matches
            </p>
          </div>

          {results.exact_matches.length > 0 && (
            <div className="mb-8">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#42643C]">
                <CheckCircle2 size={17} />
                Exact matches
              </h3>

              <div className="space-y-4">
                {results.exact_matches.map((raga, index) => (
                  <RagaResult
                    key={`${raga.name}-${index}`}
                    raga={raga}
                  />
                ))}
              </div>
            </div>
          )}

          {results.possible_matches.length > 0 && (
            <div className="mb-8">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#8A632C]">
                <Sparkles size={17} />
                Possible structural matches
              </h3>

              <div className="space-y-4">
                {results.possible_matches.map((raga, index) => (
                  <RagaResult
                    key={`${raga.name}-${index}`}
                    raga={raga}
                    possible
                  />
                ))}
              </div>
            </div>
          )}

          {results.exact_count === 0 &&
            results.possible_count === 0 && (
              <div className="rounded-2xl border border-[#E9DFD0] bg-[#FFFDF8] p-8 text-center">
                <Music2
                  size={30}
                  className="mx-auto mb-3 text-[#9A7138]"
                />
                <h3 className="text-lg font-bold text-[#451523]">
                  No catalogue matches found
                </h3>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#81786E]">
                  This swara structure is not currently represented
                  in our scale catalogue. It may belong to a raga
                  whose scale has not yet been verified or added.
                </p>
              </div>
            )}

          <p className="mt-5 text-xs leading-6 text-[#968A7D]">
            A matching scale does not by itself establish raga
            identity. Prayogas, gamakas and traditional usage
            are also important.
          </p>
        </section>
      )}
    </div>
  )
}

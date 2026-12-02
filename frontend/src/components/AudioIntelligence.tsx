
import LiveSwaraRecorder from "./LiveSwaraRecorder"
import { useRef, useState } from 'react'
import {
  Activity,
  AlertCircle,
  AudioLines,
  CheckCircle2,
  Clock3,
  FileAudio,
  Music2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8765'
).replace(/\/$/, '')

const API_PREFIX = '/api/v1'
const MAX_FILE_SIZE = 20 * 1024 * 1024

type AudioAnalysis = {
  audio: {
    sample_rate: number
    duration_seconds: number
    channels: number
    waveform: number[]
    peak_amplitude: number
  }
  pitch: {
    average_frequency: number | null
    frequencies: (number | null)[]
    times: number[]
    confidence: number[]
    voiced_frames: number
    total_frames: number
    voiced_ratio: number
  }
  swara: {
    tonic_frequency: number
    detected_swaras: string[]
  }
  raga: {
    candidate_count: number
    candidates: {
      name: string
      match_percentage: number
      arohanam?: string
      avarohanam?: string
      notes?: string
    }[]
    warning?: string
  }
}

function AudioIntelligence() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [tonic, setTonic] = useState('261.63')
  const [analysis, setAnalysis] = useState<AudioAnalysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const selectFile = (selected: File | null) => {
    setError('')
    setAnalysis(null)
    if (!selected) {
      setFile(null)
      return
    }

    const validExtension = /\.(wav|flac|ogg|aiff|aif)$/i.test(selected.name)
    if (!validExtension) {
      setFile(null)
      setError('Choose a WAV, FLAC, OGG or AIFF audio file.')
      return
    }
    if (selected.size > MAX_FILE_SIZE) {
      setFile(null)
      setError('This file exceeds the 20 MB upload limit.')
      return
    }
    setFile(selected)
  }

  const analyzeAudio = async () => {
    if (!file) {
      setError('Please select an audio recording first.')
      return
    }

    const tonicValue = Number(tonic)
    if (!Number.isFinite(tonicValue) || tonicValue <= 0) {
      setError('Enter a valid positive tonic frequency.')
      return
    }

    setLoading(true)
    setError('')
    setAnalysis(null)

    const formData = new FormData()
    formData.append('file', file)
    formData.append('tonic_frequency', tonic)

    try {
      const token = sessionStorage.getItem('shanu_token')
      if (!token) throw new Error('Please log in to analyze audio.')

      const response = await fetch(`${API_BASE_URL}${API_PREFIX}/audio/analyze`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.detail || 'Audio analysis failed.')
      }
      if (!data.analysis) {
        throw new Error('The server returned an unexpected analysis response.')
      }
      setAnalysis(data.analysis as AudioAnalysis)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to analyze this recording.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-8 pb-10">
      <section className="relative overflow-hidden rounded-[2rem] border border-[#e8d9c4] bg-gradient-to-br from-[#fffaf1] via-[#f8efe2] to-[#f1e4d3] p-7 sm:p-9">
        <div className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full border border-[#c39a55]/20" />
        <div className="pointer-events-none absolute -right-2 -top-6 h-44 w-44 rounded-full border border-[#c39a55]/20" />
        <div className="relative max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#9a7138]">
            Listen · Analyze · Discover
          </p>
          <h1 className="rv-display mt-3 text-3xl font-semibold tracking-tight text-[#552033] sm:text-4xl">
            Audio Intelligence
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#786b60] sm:text-base">
            Bring your music into focus. Explore pitch, identify swaras and
            discover possible raga identities from your Carnatic recording.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium text-[#765b3c]">
            <span className="rounded-full border border-[#d8c39f] bg-white/60 px-3 py-1.5">Pitch detection</span>
            <span className="rounded-full border border-[#d8c39f] bg-white/60 px-3 py-1.5">Swara analysis</span>
            <span className="rounded-full border border-[#d8c39f] bg-white/60 px-3 py-1.5">Raga suggestions</span>
          </div>
        </div>
      </section>

      {/* Live microphone recording and Carnatic swara/raga analysis */}
        <div className="mb-5">
            <LiveSwaraRecorder />

        </div>

      <section className="rv-card overflow-hidden p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4e8d7] text-[#76283e]">
              <AudioLines size={23} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#512033]">Analyze a recording</h2>
              <p className="mt-1 text-sm text-[#81756a]">WAV, FLAC, OGG or AIFF · Maximum 20 MB · 5 minutes</p>
            </div>
          </div>
          <span className="rounded-full border border-[#d9c8aa] bg-[#fbf6ed] px-3 py-1.5 text-xs font-semibold text-[#8a693c]">
            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#9b7540]" />
            Audio workspace
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".wav,.flac,.ogg,.aiff,.aif,audio/wav,audio/flac,audio/ogg"
          className="hidden"
          onChange={(event) => selectFile(event.target.files?.[0] || null)}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click()
          }}
          className="mt-7 flex min-h-52 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#c8ad83] bg-[#fcf8f1] px-5 py-8 text-center transition hover:border-[#76283e] hover:bg-[#f8efe3] focus:outline-none focus:ring-2 focus:ring-[#a77b42]/40"
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#76283e] text-[#f4d99e] shadow-sm">
            {file ? <FileAudio size={27} /> : <Upload size={27} />}
          </div>
          <span className="font-semibold text-[#552033]">
            {file ? file.name : 'Choose an audio recording'}
          </span>
          <span className="mt-2 text-sm text-[#8a7b6d]">
            {file ? 'Select another file or continue to analysis' : 'Browse your computer to select a music file'}
          </span>
          {!file && <span className="mt-4 rounded-full border border-[#d8c5a7] bg-white px-4 py-2 text-xs font-semibold text-[#76283e]">Browse files</span>}
        </button>

        {file && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e8dccb] bg-[#fcf8f2] px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileAudio className="shrink-0 text-[#8d6b3e]" size={20} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#552033]">{file.name}</p>
                <p className="text-xs text-[#8a7b6d]">{(file.size / (1024 * 1024)).toFixed(2)} MB · {file.type || 'Audio file'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null)
                setAnalysis(null)
                if (fileInputRef.current) fileInputRef.current.value = ''
              }}
              className="rounded-full p-2 text-[#8a7b6d] transition hover:bg-[#f0e4d7] hover:text-[#76283e]"
              aria-label="Remove selected audio"
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div className="mt-7 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="max-w-sm">
            <label htmlFor="tonic-frequency" className="mb-2 block text-sm font-semibold text-[#552033]">
              Reference tonic frequency (Sa)
            </label>
            <div className="relative">
              <input
                id="tonic-frequency"
                type="number"
                min="1"
                step="0.01"
                value={tonic}
                onChange={(event) => setTonic(event.target.value)}
                className="rv-input w-full pr-14"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-[#938575]">Hz</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-[#8a7b6d]">
              Default: 261.63 Hz (approximately middle C). Enter the actual Sa frequency of your recording.
            </p>
          </div>
          <button
            type="button"
            onClick={analyzeAudio}
            disabled={loading || !file}
            className="rv-button-primary inline-flex min-h-12 items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? <Activity size={18} className="animate-pulse" /> : <Sparkles size={18} />}
            {loading ? 'Analyzing recording…' : 'Analyze recording'}
          </button>
        </div>



        {loading && (
          <div className="mt-6 rounded-xl border border-[#e8dccb] bg-[#fcf8f2] p-4">
            <div className="flex items-center gap-3 text-sm font-medium text-[#65243a]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#a77b42]" />
              Listening to your recording and analyzing its musical features…
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#eadfce]">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-[#a77b42]" />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#e7c8c5] bg-[#fff5f3] p-4 text-sm text-[#9a3d3d]">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {analysis && (
        <>
          <section>
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a7138]">Analysis summary</p>
              <h2 className="rv-display mt-1 text-2xl font-semibold text-[#552033]">Your recording at a glance</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rv-card p-5">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4e8d7] text-[#8a693c]"><Clock3 size={20} /></div>
                <p className="text-2xl font-semibold tabular-nums text-[#552033]">{analysis.audio.duration_seconds.toFixed(2)}s</p>
                <p className="mt-1 text-sm text-[#81756a]">Recording duration</p>
              </div>
              <div className="rv-card p-5">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4e8d7] text-[#8a693c]"><Activity size={20} /></div>
                <p className="text-2xl font-semibold tabular-nums text-[#552033]">{analysis.pitch.average_frequency ?? '—'} <span className="text-sm font-medium">Hz</span></p>
                <p className="mt-1 text-sm text-[#81756a]">Average detected pitch</p>
              </div>
              <div className="rv-card p-5">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4e8d7] text-[#8a693c]"><Music2 size={20} /></div>
                <p className="text-2xl font-semibold tabular-nums text-[#552033]">{analysis.swara.detected_swaras.length}</p>
                <p className="mt-1 text-sm text-[#81756a]">Detected swara frames</p>
              </div>
            </div>
          </section>

          <section className="rv-card p-5 sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4e8d7] text-[#8a693c]"><Activity size={20} /></div>
              <div>
                <h2 className="font-semibold text-[#552033]">Audio waveform</h2>
                <p className="text-xs text-[#8a7b6d]">Amplitude profile of the uploaded recording</p>
              </div>
            </div>
            <div className="flex h-28 items-center gap-[2px] overflow-hidden rounded-xl bg-[#fbf7f0] px-3">
              {analysis.audio.waveform.map((value, index) => (
                <div
                  key={index}
                  className="min-w-[2px] flex-1 rounded-full bg-gradient-to-t from-[#76283e] to-[#c49a56]"
                  style={{ height: `${Math.max(3, Math.min(100, value * 100))}%` }}
                />
              ))}
            </div>
          </section>

          <section className="rv-card p-5 sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4e8d7] text-[#8a693c]"><Music2 size={20} /></div>
              <div>
                <h2 className="font-semibold text-[#552033]">Detected swara sequence</h2>
                <p className="text-xs text-[#8a7b6d]">Swaras identified from the recording</p>
              </div>
            </div>
            {analysis.swara.detected_swaras.length ? (
              <div className="flex flex-wrap gap-2">
                {analysis.swara.detected_swaras.map((swara, index) => (
                  <span key={`${swara}-${index}`} className="rounded-lg border border-[#dfcfb5] bg-[#fbf6ed] px-3 py-2 text-sm font-semibold text-[#76283e]">
                    {swara}
                  </span>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-[#fbf7f0] p-4 text-sm text-[#81756a]">No swaras were detected in this recording.</p>
            )}
          </section>

          <section className="rv-card p-5 sm:p-7">
            <div className="mb-2 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4e8d7] text-[#8a693c]"><Sparkles size={20} /></div>
              <div>
                <h2 className="font-semibold text-[#552033]">Possible raga identities</h2>
                <p className="text-xs text-[#8a7b6d]">Scale compatibility suggestions</p>
              </div>
            </div>
            <p className="mb-5 text-sm leading-6 text-[#81756a]">
              These are preliminary suggestions based on detected swaras, not definitive raga identifications.
            </p>
            {analysis.raga.warning && (
              <p className="mb-4 rounded-xl border border-[#e8dccb] bg-[#fcf8f2] p-3 text-sm text-[#806b4c]">{analysis.raga.warning}</p>
            )}
            {analysis.raga.candidates.length ? (
              <div className="grid gap-3 lg:grid-cols-2">
                {analysis.raga.candidates.map((candidate, index) => (
                  <article key={`${candidate.name}-${index}`} className="rounded-2xl border border-[#e8dccb] bg-[#fcf9f4] p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#76283e] text-xs font-semibold text-[#fff8ed]">{index + 1}</span>
                        <h3 className="font-semibold text-[#552033]">{candidate.name}</h3>
                      </div>
                      {candidate.match_percentage !== undefined && (
                        <span className="rounded-full bg-[#f1e5d1] px-3 py-1 text-sm font-semibold text-[#805d2d]">{candidate.match_percentage}% match</span>
                      )}
                    </div>
                    {candidate.arohanam && <p className="mt-4 text-sm leading-6 text-[#66584d]"><strong className="text-[#76283e]">Arohanam:</strong> {candidate.arohanam}</p>}
                    {candidate.avarohanam && <p className="mt-1 text-sm leading-6 text-[#66584d]"><strong className="text-[#76283e]">Avarohanam:</strong> {candidate.avarohanam}</p>}
                    {candidate.notes && <p className="mt-3 border-t border-[#eadfce] pt-3 text-sm leading-6 text-[#81756a]">{candidate.notes}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl bg-[#fbf7f0] p-4 text-sm text-[#81756a]">
                <CheckCircle2 size={18} className="text-[#9a7138]" />
                No raga candidates were returned for this recording.
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default AudioIntelligence

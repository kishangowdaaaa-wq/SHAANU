

import { useEffect, useRef, useState } from "react"
import {
  Mic,
  Square,
  LoaderCircle,
  Music2,
  Activity,
  AudioLines,
  Sparkles,
  AlertCircle,
  Clock,
  RefreshCw,
} from "lucide-react"

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8765"
).replace(/\/+$/, "")

const API_PREFIX = "/api/v1"
const MAX_DURATION_SECONDS = 300
const MAX_FILE_SIZE = 20 * 1024 * 1024
const TARGET_SAMPLE_RATE = 22050

type AudioAnalysis = {
  audio: {
    duration_seconds: number
    waveform: number[]
  }
  pitch: {
    average_frequency: number | null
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

async function convertToWav(blob: Blob): Promise<Blob> {
  const audioContext = new AudioContext()

  try {
    const arrayBuffer = await blob.arrayBuffer()
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)

    const sourceRate = audioBuffer.sampleRate
    const outputLength = Math.ceil(
      audioBuffer.duration * TARGET_SAMPLE_RATE
    )

    const channels = Array.from(
      { length: audioBuffer.numberOfChannels },
      (_, index) => audioBuffer.getChannelData(index)
    )

    const mono = new Float32Array(outputLength)

    // Mix the recorded channels into one mono signal and resample.
    for (let i = 0; i < outputLength; i++) {
      const position = (i * sourceRate) / TARGET_SAMPLE_RATE
      const leftIndex = Math.floor(position)
      const rightIndex = Math.min(leftIndex + 1, audioBuffer.length - 1)
      const fraction = position - leftIndex

      let sample = 0

      for (const channel of channels) {
        const left = channel[leftIndex] ?? 0
        const right = channel[rightIndex] ?? 0

        sample += left + (right - left) * fraction
      }

      mono[i] = sample / channels.length
    }

    // Create a standard 16-bit PCM WAV file.
    const wavBuffer = new ArrayBuffer(44 + outputLength * 2)
    const view = new DataView(wavBuffer)

    const writeString = (offset: number, value: string) => {
      for (let i = 0; i < value.length; i++) {
        view.setUint8(offset + i, value.charCodeAt(i))
      }
    }

    writeString(0, "RIFF")
    view.setUint32(4, 36 + outputLength * 2, true)
    writeString(8, "WAVE")
    writeString(12, "fmt ")
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, TARGET_SAMPLE_RATE, true)
    view.setUint32(28, TARGET_SAMPLE_RATE * 2, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    writeString(36, "data")
    view.setUint32(40, outputLength * 2, true)

    for (let i = 0; i < outputLength; i++) {
      const sample = Math.max(-1, Math.min(1, mono[i]))

      view.setInt16(
        44 + i * 2,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true
      )
    }

    return new Blob([wavBuffer], { type: "audio/wav" })
  } finally {
    await audioContext.close()
  }
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds
  ).padStart(2, "0")}`
}

export default function LiveSwaraRecorder() {
  const [recording, setRecording] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [recordedFile, setRecordedFile] = useState<File | null>(null)
  const [tonic, setTonic] = useState("261.63")
  const [analysis, setAnalysis] = useState<AudioAnalysis | null>(null)
  const [error, setError] = useState("")
  const [showConsent, setShowConsent] = useState(false)
  const [consentGiven, setConsentGiven] = useState(false)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const stopTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (!recording) return

    const interval = window.setInterval(() => {
      setElapsed((current) => current + 1)
    }, 1000)

    return () => window.clearInterval(interval)
  }, [recording])

  useEffect(() => {
    return () => {
      if (stopTimerRef.current !== null) {
        window.clearTimeout(stopTimerRef.current)
      }

      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  async function startRecording() {
    setError("")
    setAnalysis(null)
    setRecordedFile(null)
    setElapsed(0)

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError(
        "Your browser does not support microphone recording. Please use a recent version of Chrome or Edge."
      )
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })

      streamRef.current = stream
      chunksRef.current = []

      const supportedTypes = [
        "audio/webm;codecs=opus",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ]

      const mimeType = supportedTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      )

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream)

      recorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      recorder.onerror = () => {
        setError("An error occurred while recording. Please try again.")
        setRecording(false)
        setProcessing(false)

        stream.getTracks().forEach((track) => track.stop())
      }

      recorder.onstop = async () => {
        try {
          const recordingBlob = new Blob(chunksRef.current, {
            type: recorder.mimeType || "audio/webm",
          })

          if (!recordingBlob.size) {
            throw new Error("No audio was captured. Please record again.")
          }

          const wavBlob = await convertToWav(recordingBlob)

          if (wavBlob.size > MAX_FILE_SIZE) {
            throw new Error(
              "This recording exceeds the 20 MB analysis limit. Please record a shorter clip."
            )
          }

          const file = new File(
            [wavBlob],
            "shanu-live-recording.wav",
            { type: "audio/wav" }
          )

          setRecordedFile(file)
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not prepare your recording for analysis."
          )
        } finally {
          setProcessing(false)
          stream.getTracks().forEach((track) => track.stop())
          streamRef.current = null
        }
      }

      recorder.start(1000)
      setRecording(true)

      stopTimerRef.current = window.setTimeout(() => {
        stopRecording()
      }, MAX_DURATION_SECONDS * 1000)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not access your microphone. Please check microphone permissions."
      )

      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current

    if (!recorder || recorder.state !== "recording") return

    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current)
      stopTimerRef.current = null
    }

    setRecording(false)
    setProcessing(true)
    recorder.stop()
  }

  async function analyzeRecording() {
    if (!recordedFile) {
      setError("Please record your voice first.")
      return
    }

    const tonicValue = Number(tonic)

    if (!Number.isFinite(tonicValue) || tonicValue <= 0) {
      setError("Enter a valid positive tonic frequency.")
      return
    }

    const token = sessionStorage.getItem("shanu_token")

    if (!token) {
      setError("Please log in before analyzing your recording.")
      return
    }

    setAnalyzing(true)
    setError("")
    setAnalysis(null)

    const formData = new FormData()
    formData.append("file", recordedFile)
    formData.append("tonic_frequency", tonic)

    try {
      const response = await fetch(
        `${API_BASE_URL}${API_PREFIX}/audio/analyze`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || "Audio analysis failed.")
      }

      setAnalysis(data.analysis)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to analyze this recording."
      )
    } finally {
      setAnalyzing(false)
    }
  }

  function resetRecording() {
    setRecordedFile(null)
    setAnalysis(null)
    setElapsed(0)
    setError("")
  }

  if (!consentGiven) {
    return (
      <section className="rv-card overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#f4eadd] text-[#762f40]">
              <Mic size={22} />
            </div>
            <div>
              <p className="rv-eyebrow">Optional voice feature</p>
              <h2 className="rv-display mt-1 text-2xl text-[#39232a]">
                Live Swara Recording
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#81746f]">
                Would you like to record your singing or instrument live?
                SHAANU can analyze the recording to identify swaras and
                suggest possible ragas.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowConsent(true)}
            className="rv-button-primary inline-flex shrink-0 items-center justify-center gap-2"
          >
            <Mic size={17} />
            Record Live Audio
          </button>
        </div>

        {showConsent && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-recording-consent-title"
            className="border-t border-[#eee5da] bg-[#faf6ef] p-5 sm:p-7"
          >
            <div className="mx-auto max-w-2xl rounded-2xl border border-[#e8d9c2] bg-[#fffdf9] p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f4eadd] text-[#762f40]">
                  <Mic size={19} />
                </div>
                <div>
                  <h3
                    id="live-recording-consent-title"
                    className="text-base font-semibold text-[#39232a]"
                  >
                    Are you willing to record live audio?
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[#81746f]">
                    If you agree, your browser will ask for microphone access.
                    Recording starts only after you choose â€œYes, start
                    recordingâ€. You can stop at any time. Your recording is
                    then sent to SHAANU for swara and raga analysis.
                  </p>
                  <p className="mt-2 text-xs leading-5 text-[#9a887d]">
                    Choosing â€œNot nowâ€ will close this prompt without
                    activating your microphone.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowConsent(false)}
                  className="rounded-xl border border-[#e5d8c7] px-4 py-2.5 text-sm font-medium text-[#762f40] transition hover:bg-[#faf6ef]"
                >
                  Not now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConsentGiven(true)
                    setShowConsent(false)
                    void startRecording()
                  }}
                  className="rv-button-primary inline-flex items-center gap-2"
                >
                  <Mic size={16} />
                  Yes, start recording
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="rv-card overflow-hidden">
      <div className="border-b border-[#eee5da] bg-[#faf6ef] px-5 py-5 sm:px-7">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#762f40] text-white">
            <Mic size={21} />
          </div>

          <div>
            <p className="rv-eyebrow">Listen Â· Sing Â· Discover</p>
            <h2 className="rv-display mt-1 text-2xl text-[#39232a]">
              Live Swara Recorder
            </h2>
          </div>
        </div>

        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#81746f]">
          Record your singing or instrument directly through your microphone.
          SHAANU will identify the swaras and suggest possible ragas.
        </p>
      </div>

      <div className="p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#eee5da] bg-[#fffdf9] px-5 py-8 text-center">
            <div
              className={`mb-5 flex h-24 w-24 items-center justify-center rounded-full border-4 transition ${
                recording
                  ? "animate-pulse border-red-200 bg-red-50 text-red-600"
                  : "border-[#eadcc8] bg-[#f7efe2] text-[#762f40]"
              }`}
            >
              {recording ? <AudioLines size={37} /> : <Mic size={37} />}
            </div>

            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9b8265]">
              {recording
                ? "Recording in progress"
                : processing
                  ? "Preparing recording"
                  : recordedFile
                    ? "Recording ready"
                    : "Microphone recorder"}
            </p>

            <p className="mt-2 font-mono text-4xl font-semibold tabular-nums text-[#39232a]">
              {formatTime(elapsed)}
            </p>

            <p className="mt-2 text-xs text-[#95877e]">
              Maximum recording time: 05:00
            </p>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {!recording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={processing || analyzing}
                  className="rv-button-primary inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <Mic size={17} />
                  {recordedFile ? "Record Again" : "Start Recording"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  <Square size={16} />
                  Stop Recording
                </button>
              )}

              {recordedFile && !recording && !processing && (
                <button
                  type="button"
                  onClick={resetRecording}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#e5d8c7] px-4 py-3 text-sm font-medium text-[#762f40] transition hover:bg-[#faf6ef]"
                >
                  <RefreshCw size={15} />
                  Clear
                </button>
              )}
            </div>

            {processing && (
              <p className="mt-5 flex items-center gap-2 text-sm text-[#8b6d4b]">
                <LoaderCircle size={16} className="animate-spin" />
                Converting your recording...
              </p>
            )}

            {recordedFile && !processing && (
              <p className="mt-5 text-xs text-[#81746f]">
                Recording ready Â·{" "}
                {(recordedFile.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-semibold text-[#49343a]">
                Reference tonic (Sa)
              </label>

              <div className="relative">
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={tonic}
                  onChange={(event) => setTonic(event.target.value)}
                  className="rv-input w-full pr-12"
                  disabled={recording || analyzing}
                />

                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-[#95877e]">
                  Hz
                </span>
              </div>

              <p className="mt-2 text-xs leading-5 text-[#95877e]">
                Default: 261.63 Hz. Enter the actual Sa frequency used in
                your performance for better swara identification.
              </p>
            </div>

            <div className="rounded-xl border border-[#eee5da] bg-[#faf7f1] p-4">
              <div className="flex items-center gap-2 text-[#762f40]">
                <Clock size={16} />
                <span className="text-sm font-semibold">Recording guide</span>
              </div>

              <ul className="mt-3 space-y-2 text-xs leading-5 text-[#81746f]">
                <li>â€¢ Sing or play clearly near your microphone.</li>
                <li>â€¢ Avoid loud background music.</li>
                <li>â€¢ Record up to five minutes.</li>
                <li>â€¢ Stop to prepare the analysis.</li>
              </ul>
            </div>

            <button
              type="button"
              onClick={analyzeRecording}
              disabled={!recordedFile || processing || recording || analyzing}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#762f40] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#5b2330] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {analyzing ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Sparkles size={17} />
              )}

              {analyzing ? "Analyzing swaras..." : "Analyze Swaras & Raga"}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        {analysis && (
          <div className="mt-7 space-y-5 border-t border-[#eee5da] pt-7">
            <div>
              <p className="rv-eyebrow">Your performance analysis</p>
              <h3 className="rv-display mt-2 text-2xl text-[#39232a]">
                Swara & Raga Results
              </h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#eee5da] bg-[#faf7f1] p-4">
                <Clock className="mb-3 text-[#986e45]" size={19} />
                <p className="text-2xl font-semibold text-[#39232a]">
                  {analysis.audio.duration_seconds}s
                </p>
                <p className="mt-1 text-xs text-[#91837b]">Duration</p>
              </div>

              <div className="rounded-xl border border-[#eee5da] bg-[#faf7f1] p-4">
                <Activity className="mb-3 text-[#986e45]" size={19} />
                <p className="text-2xl font-semibold text-[#39232a]">
                  {analysis.pitch.average_frequency ?? "â€”"} Hz
                </p>
                <p className="mt-1 text-xs text-[#91837b]">
                  Average detected pitch
                </p>
              </div>

              <div className="rounded-xl border border-[#eee5da] bg-[#faf7f1] p-4">
                <Music2 className="mb-3 text-[#986e45]" size={19} />
                <p className="text-2xl font-semibold text-[#39232a]">
                  {analysis.swara.detected_swaras.length}
                </p>
                <p className="mt-1 text-xs text-[#91837b]">
                  Detected swara frames
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e9dfd0] bg-white p-5">
              <div className="mb-4 flex items-center gap-2">
                <AudioLines size={19} className="text-[#986e45]" />
                <h4 className="font-semibold text-[#49343a]">
                  Detected Swara Sequence
                </h4>
              </div>

              {analysis.swara.detected_swaras.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {analysis.swara.detected_swaras.map((swara, index) => (
                    <span
                      key={`${swara}-${index}`}
                      className="rounded-lg border border-[#e8d9c2] bg-[#f8f0e4] px-3 py-2 text-sm font-semibold text-[#762f40]"
                    >
                      {swara}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#91837b]">
                  No clear swaras were detected in this recording.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#e9dfd0] bg-white p-5">
              <div className="mb-4 flex items-center gap-2">
                <Sparkles size={19} className="text-[#986e45]" />
                <h4 className="font-semibold text-[#49343a]">
                  Possible Raga Matches
                </h4>
              </div>

              <p className="mb-4 text-xs leading-5 text-[#91837b]">
                These are preliminary scale-compatibility suggestions,
                not definitive raga identifications.
              </p>

              {analysis.raga.warning && (
                <p className="mb-4 rounded-lg bg-[#faf6ef] p-3 text-xs text-[#806b53]">
                  {analysis.raga.warning}
                </p>
              )}

              {analysis.raga.candidates.length > 0 ? (
                <div className="space-y-3">
                  {analysis.raga.candidates.map((candidate, index) => (
                    <div
                      key={`${candidate.name}-${index}`}
                      className="rounded-xl border border-[#eee5da] bg-[#fffdf9] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h5 className="font-semibold text-[#49343a]">
                          {index + 1}. {candidate.name}
                        </h5>

                        <span className="text-sm font-semibold text-[#986e45]">
                          {candidate.match_percentage}%
                        </span>
                      </div>

                      {candidate.arohanam && (
                        <p className="mt-3 text-sm text-[#66565a]">
                          Arohanam: {candidate.arohanam}
                        </p>
                      )}

                      {candidate.avarohanam && (
                        <p className="mt-1 text-sm text-[#66565a]">
                          Avarohanam: {candidate.avarohanam}
                        </p>
                      )}

                      {candidate.notes && (
                        <p className="mt-2 text-xs leading-5 text-[#91837b]">
                          {candidate.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#91837b]">
                  No raga candidates were found for this recording.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

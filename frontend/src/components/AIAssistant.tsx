import LiveSwaraRecorder from "./LiveSwaraRecorder"
import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import {
  Bot,
  Sparkles,
  Send,
  Plus,
  Music2,
  BookOpen,
  Mic2,
  Lightbulb,
  MessageCircle,
  LogIn,
  LogOut,
  Trash2,
  MessageSquare,
  Loader2,
  UserPlus,
} from "lucide-react"

import {
  login,
  registerUser,
  getConversations,
  createConversation,
  getConversation,
  sendChatMessage,
  deleteConversation,
} from "../services/api"

import type { Conversation, ChatMessage } from "../services/api"

const suggestions = [
  {
    icon: Music2,
    title: "Explore a Raga",
    prompt: "Explain the raga Shankarabharanam.",
    description: "Discover ragas and their musical identity.",
  },
  {
    icon: BookOpen,
    title: "Learn Music Theory",
    prompt: "What are arohanam and avarohanam?",
    description: "Understand the foundations of Carnatic music.",
  },
  {
    icon: Mic2,
    title: "Vocal Practice",
    prompt: "How should I practise sarali varisai?",
    description: "Build a thoughtful daily practice routine.",
  },
  {
    icon: Lightbulb,
    title: "Understand a Composition",
    prompt: "Explain the structure of a Carnatic kriti.",
    description: "Explore the structure behind compositions.",
  },
]

type AuthMode = "login" | "register"

export function AIAssistant() {
  const [token, setToken] = useState<string | null>(
    () => sessionStorage.getItem("ragaverse_token")
  )
  const [authMode, setAuthMode] = useState<AuthMode>("login")
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [successMessage, setSuccessMessage] = useState("")
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversation, setActiveConversation] = useState<number | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!token) return

    let cancelled = false

    setLoadingHistory(true)

    getConversations(token)
      .then((data) => {
        if (!cancelled) setConversations(data)
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message)
          sessionStorage.removeItem("ragaverse_token")
          setToken(null)
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false)
      })

    return () => {
      cancelled = true
    }
  }, [token])

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSuccessMessage("")

    const trimmedName = fullName.trim()
    const trimmedEmail = email.trim()

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError("Full name must contain between 2 and 100 characters.")
      return
    }

    if (password.length < 8 || password.length > 128) {
      setError("Password must contain between 8 and 128 characters.")
      return
    }

    setLoading(true)

    try {
      await registerUser(trimmedName, trimmedEmail, password)

      setEmail(trimmedEmail)
      setPassword("")
      setFullName("")
      setAuthMode("login")
      setSuccessMessage(
        "Account created successfully! Please sign in with your new account."
      )
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Account registration failed."
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSuccessMessage("")
    setLoading(true)

    try {
      const result = await login(email.trim(), password)
      sessionStorage.setItem("ragaverse_token", result.access_token)
      setToken(result.access_token)
      setPassword("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.")
    } finally {
      setLoading(false)
    }
  }

  function handleLogout() {
    sessionStorage.removeItem("ragaverse_token")
    setToken(null)
    setConversations([])
    setActiveConversation(null)
    setMessages([])
    setError("")
    setSuccessMessage("")
    setAuthMode("login")
  }

  function startNewChat() {
    setActiveConversation(null)
    setMessages([])
    setInput("")
    setError("")
  }

  async function openConversation(id: number) {
    if (!token) return

    setLoadingHistory(true)
    setError("")

    try {
      const conversation = await getConversation(token, id)
      setActiveConversation(id)
      setMessages(conversation.messages)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load conversation."
      )
    } finally {
      setLoadingHistory(false)
    }
  }

  async function handleDeleteConversation(id: number) {
    if (!token) return

    try {
      await deleteConversation(token, id)

      setConversations((current) =>
        current.filter((item) => item.id !== id)
      )

      if (activeConversation === id) {
        startNewChat()
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete conversation."
      )
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const content = input.trim()

    if (!content || !token || loading) return

    setError("")
    setInput("")
    setLoading(true)

    const temporaryMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      content,
      created_at: new Date().toISOString(),
    }

    setMessages((current) => [...current, temporaryMessage])

    try {
      let conversationId = activeConversation

      if (!conversationId) {
        const conversation = await createConversation(
          token,
          content.length > 45 ? `${content.slice(0, 45)}...` : content
        )

        conversationId = conversation.id
        setActiveConversation(conversation.id)
        setConversations((current) => [conversation, ...current])
      }

      const result = await sendChatMessage(token, conversationId, content)

      setMessages((current) => [
        ...current.filter(
          (message) => message.id !== temporaryMessage.id
        ),
        result.user_message,
        result.assistant_message,
      ])

      const updated = await getConversations(token)
      setConversations(updated)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to get an AI response."
      )
    } finally {
      setLoading(false)
    }
  }

  // Authentication screen
  if (!token) {
    return (
      <section className="mx-auto flex min-h-[calc(100vh-170px)] w-full max-w-6xl items-center justify-center py-8">
        <div className="grid w-full overflow-hidden rounded-3xl border border-[#e9dfd0] bg-[#fffdf9] shadow-[0_18px_60px_rgba(66,35,28,0.08)] lg:grid-cols-[1fr_1.05fr]">

          <div className="relative flex min-h-[300px] flex-col justify-between overflow-hidden bg-[#54232e] p-8 text-[#fff9ef] sm:p-10 lg:p-12">
            <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full border border-[#d7b56d]/20" />
            <div className="absolute -right-10 -top-10 h-52 w-52 rounded-full border border-[#d7b56d]/20" />
            <div className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full border border-[#d7b56d]/20" />

            <div className="relative z-10">
              <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d7b56d]/40 bg-[#d7b56d]/10 text-[#e6c985]">
                <Music2 size={27} />
              </div>

              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#e6c985]">
                The art of musical discovery
              </p>

              <h1 className="rv-display mt-5 max-w-md text-4xl leading-tight text-[#fff9ef] sm:text-5xl">
                Where tradition finds a new voice.
              </h1>

              <p className="mt-5 max-w-md text-sm leading-7 text-[#e9d8d1]">
                Explore the depth of Carnatic music with an intelligent
                companion designed to help you learn, discover and create.
              </p>
            </div>

            <div className="relative z-10 mt-12 border-t border-white/15 pt-6">
              <p className="text-sm italic leading-7 text-[#e6c985]">
                "Music is the meditation of the soul."
              </p>
              <p className="mt-2 text-xs tracking-wide text-[#d7c1b8]">
                RAGAVERSE · CARNATIC MUSIC COMPANION
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center p-7 sm:p-10 lg:p-12">
            <div className="w-full max-w-md">
              <div className="mb-8">
                <p className="rv-eyebrow">Your musical journey</p>

                <h2 className="rv-display mt-3 text-3xl text-[#39232a] sm:text-4xl">
                  {authMode === "login" ? "Welcome back." : "Begin your journey."}
                </h2>

                <p className="mt-3 text-sm leading-6 text-[#81746f]">
                  {authMode === "login"
                    ? "Sign in to continue your conversations and musical exploration."
                    : "Create your account and discover a deeper connection with Carnatic music."}
                </p>
              </div>

              <form
                onSubmit={authMode === "login" ? handleLogin : handleRegister}
                className="space-y-5"
              >
                {authMode === "register" && (
                  <div>
                    <label className="mb-2 block text-sm font-medium text-[#49343a]">
                      Full name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Enter your full name"
                      className="rv-input w-full"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-sm font-medium text-[#49343a]">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="rv-input w-full"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[#49343a]">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="rv-input w-full"
                  />

                  {authMode === "register" && (
                    <p className="mt-2 text-xs text-[#91847e]">
                      Password must contain 8–128 characters.
                    </p>
                  )}
                </div>

                {successMessage && (
                  <p className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                    {successMessage}
                  </p>
                )}

                {error && (
                  <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="rv-button-primary flex w-full items-center justify-center gap-2 py-3.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : authMode === "login" ? (
                    <LogIn size={18} />
                  ) : (
                    <UserPlus size={18} />
                  )}

                  {loading
                    ? "Please wait..."
                    : authMode === "login"
                      ? "Sign in to RagaVerse"
                      : "Create your account"}
                </button>
              </form>

              <div className="mt-7 border-t border-[#eee5da] pt-6 text-center">
                <p className="text-sm text-[#81746f]">
                  {authMode === "login"
                    ? "New to RagaVerse?"
                    : "Already have an account?"}
                </p>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setAuthMode(authMode === "login" ? "register" : "login")
                    setError("")
                    setSuccessMessage("")
                    setPassword("")
                  }}
                  className="mt-2 text-sm font-semibold text-[#762f40] transition hover:text-[#a04a56] disabled:opacity-50"
                >
                  {authMode === "login"
                    ? "Create a new account"
                    : "Sign in instead"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    )
  }

  // Authenticated chat workspace
  return (
    <section className="mx-auto flex min-h-[calc(100vh-150px)] w-full max-w-[1500px] flex-col">

      <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="rv-eyebrow">Your personal music companion</p>
          <h1 className="rv-display mt-2 text-3xl text-[#39232a] sm:text-4xl">
            AI Music Assistant
          </h1>
          <p className="mt-2 text-sm text-[#81746f]">
            A thoughtful space to explore the world of Carnatic music.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={startNewChat}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e5d8c7] bg-[#fffdf9] px-4 py-2.5 text-sm font-medium text-[#642b37] shadow-sm transition hover:border-[#b58a52] hover:bg-[#faf4e9]"
          >
            <Plus size={17} />
            New conversation
          </button>

          <button
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e5d8c7] bg-[#fffdf9] text-[#806e68] transition hover:border-[#b58a52] hover:text-[#642b37]"
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {/* Live microphone recording and Carnatic swara/raga analysis */}
      <div className="mb-5">
        <LiveSwaraRecorder />
      </div>

      <div className="grid min-h-[650px] flex-1 grid-cols-1 gap-5 lg:grid-cols-[270px_minmax(0,1fr)]">

        {/* Conversation sidebar */}
        <aside className="rv-card flex flex-col p-4 sm:p-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#a18a70]">
                Workspace
              </p>
              <h2 className="mt-1 text-base font-semibold text-[#39232a]">
                Conversations
              </h2>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f5eee3] text-[#762f40]">
              <MessageSquare size={17} />
            </div>
          </div>

          <button
            onClick={startNewChat}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#c9ad83] bg-[#faf6ee] px-3 py-3 text-sm font-medium text-[#762f40] transition hover:bg-[#f5ecdd]"
          >
            <Plus size={16} />
            Start a new chat
          </button>

          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-medium text-[#94857b]">
              Recent history
            </span>
            <span className="text-xs text-[#aa9a8d]">
              {conversations.length}
            </span>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto">
            {conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`group flex items-center gap-2 rounded-xl border px-3 py-3 transition ${
                  activeConversation === conversation.id
                    ? "border-[#e2d1b7] bg-[#f8f0e4]"
                    : "border-transparent hover:border-[#eee5da] hover:bg-[#faf7f1]"
                }`}
              >
                <button
                  onClick={() => openConversation(conversation.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <MessageSquare
                    size={15}
                    className="shrink-0 text-[#9a7650]"
                  />
                  <span className="truncate text-sm text-[#59464a]">
                    {conversation.title}
                  </span>
                </button>

                <button
                  onClick={() => handleDeleteConversation(conversation.id)}
                  aria-label="Delete conversation"
                  title="Delete conversation"
                  className="rounded-md p-1 text-[#b4a59b] opacity-100 transition hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}

            {!loadingHistory && conversations.length === 0 && (
              <div className="rounded-xl bg-[#faf7f1] px-4 py-5 text-center">
                <MessageCircle
                  size={22}
                  className="mx-auto mb-2 text-[#b59a77]"
                />
                <p className="text-xs leading-5 text-[#92837b]">
                  Your conversations will appear here when you start chatting.
                </p>
              </div>
            )}

            {loadingHistory && (
              <div className="flex items-center gap-2 px-3 py-4 text-xs text-[#92837b]">
                <Loader2 size={14} className="animate-spin" />
                Loading conversations...
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-[#eee5da] pt-4">
            <div className="flex items-center gap-2 text-xs text-[#9a887d]">
              <Sparkles size={14} className="text-[#aa8654]" />
              Your Carnatic music workspace
            </div>
          </div>
        </aside>

        {/* Main chat panel */}
        <div className="rv-card flex min-h-[650px] min-w-0 flex-col overflow-hidden">

          <div className="flex items-center justify-between border-b border-[#eee5da] px-5 py-4 sm:px-7">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4eadd] text-[#762f40]">
                <Bot size={21} />
              </div>

              <div>
                <h2 className="text-sm font-semibold text-[#39232a]">
                  RagaVerse Assistant
                </h2>
                <p className="mt-0.5 text-xs text-[#96877e]">
                  Carnatic music intelligence
                </p>
              </div>
            </div>

            <span className="hidden items-center gap-2 rounded-full border border-[#e8dfd0] bg-[#faf7f0] px-3 py-1.5 text-xs text-[#8c775d] sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9b8a58]" />
              Connected workspace
            </span>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto bg-[#fffdf9] p-5 sm:p-8">

            {messages.length === 0 ? (
              <div className="flex min-h-[450px] flex-col items-center justify-center py-10 text-center">

                <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#e8d9c2] bg-[#f7efe2] text-[#762f40]">
                  <Sparkles size={29} />
                </div>

                <p className="rv-eyebrow">A conversation in music</p>

                <h2 className="rv-display mt-3 text-3xl text-[#39232a] sm:text-4xl">
                  Namaskaram.
                </h2>

                <p className="mt-3 max-w-lg text-sm leading-7 text-[#82756e]">
                  What would you like to discover today? Ask about ragas,
                  swaras, compositions, music theory or your practice routine.
                </p>

                <div className="mt-9 grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2">
                  {suggestions.map((suggestion) => {
                    const Icon = suggestion.icon

                    return (
                      <button
                        key={suggestion.title}
                        onClick={() => setInput(suggestion.prompt)}
                        className="group rounded-2xl border border-[#eae1d5] bg-white p-4 text-left shadow-[0_3px_12px_rgba(66,35,28,0.025)] transition hover:-translate-y-0.5 hover:border-[#c9ad83] hover:bg-[#fdf9f1] hover:shadow-md"
                      >
                        <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#f5ecdf] text-[#762f40] transition group-hover:bg-[#762f40] group-hover:text-[#fff9ef]">
                          <Icon size={18} />
                        </div>

                        <h3 className="text-sm font-semibold text-[#49343a]">
                          {suggestion.title}
                        </h3>

                        <p className="mt-1.5 text-xs leading-5 text-[#91837b]">
                          {suggestion.description}
                        </p>

                        <p className="mt-3 text-xs font-medium text-[#986e45]">
                          Try asking →
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-3 ${
                    message.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  {message.role === "assistant" && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e8d9c2] bg-[#f7efe2] text-[#762f40]">
                      <Bot size={19} />
                    </div>
                  )}

                  <div
                    className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3.5 text-sm leading-7 sm:max-w-[80%] sm:px-5 ${
                      message.role === "user"
                        ? "rounded-br-sm bg-[#762f40] text-[#fffaf3]"
                        : "rounded-tl-sm border border-[#eee4d7] bg-[#faf6ef] text-[#493c3d]"
                    }`}
                  >
                    {message.content}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-center gap-3 text-sm text-[#8a6b4a]">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f7efe2] text-[#762f40]">
                  <Bot size={18} />
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#eee4d7] bg-[#faf6ef] px-4 py-3">
                  <Loader2 size={15} className="animate-spin" />
                  RagaVerse is thinking...
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-5 mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:mx-7">
              {error}
            </div>
          )}

          <div className="border-t border-[#eee5da] bg-[#fffdf9] p-4 sm:p-6">
            <div className="mb-3 flex items-center gap-2 text-xs text-[#98887d]">
              <MessageCircle size={14} className="text-[#a7865b]" />
              Ask your question in your own words
            </div>

            <form
              onSubmit={sendMessage}
              className="flex items-center gap-2 rounded-2xl border border-[#e5d8c7] bg-white p-2 shadow-sm transition focus-within:border-[#b58a52] focus-within:shadow-[0_0_0_3px_rgba(181,138,82,0.10)] sm:gap-3"
            >
              <input
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask about a raga, composition, swara..."
                disabled={loading}
                className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-[#49343a] outline-none placeholder:text-[#b2a69c] disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={!input.trim() || loading}
                aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#762f40] text-white transition hover:bg-[#5b2330] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Send size={18} />
                )}
              </button>
            </form>

            <p className="mt-3 text-center text-[11px] leading-5 text-[#aa9d92]">
              RagaVerse AI responses are generated by the connected backend service.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

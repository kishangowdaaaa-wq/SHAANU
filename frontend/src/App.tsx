
import { useEffect, useState } from 'react'
import {
  Home,
  Sparkles,
  Music2,
  CalendarDays,
  Library,
  UserRound,
  Settings,
  Search,
  ArrowRight,
  Play,
  BookOpen,
  AudioLines,
  Menu,
  X,
  ChevronRight,
  Flower2,
  Save,
  ShieldCheck,
} from 'lucide-react'

import { AIAssistant } from './components/AIAssistant'
import RagaExplorer from './components/RagaExplorer'
import MusicLearning from './components/MusicLearning'
import AudioIntelligence from './components/AudioIntelligence'

import {
  getCurrentUser,
  getUserProfile,
  updateUserProfile,
} from './services/api'

import type { User, UserProfileUpdate } from './services/api'

import './App.css'
import PracticePlanner from './components/PracticePlanner'
import MyLibrary from './components/MyLibrary'
import SwaraToRagaFinder from './components/SwaraToRagaFinder'

type ConnectionStatus = 'loading' | 'connected' | 'failed'

type Page =
  | 'Home'
  | 'AI Assistant'
  | 'Raga Explorer'
  | 'Music Learning'
  | 'Audio Intelligence'
  | 'Practice Planner'
  | 'My Library'
  | 'Profile'
  | 'Settings'
  | 'Swara-to-Raga Finder'

const navigation = [
  { label: 'Home', icon: Home },
  { label: 'AI Assistant', icon: Sparkles },
  { label: 'Raga Explorer', icon: Music2 },
  { label: 'Swara-to-Raga Finder', icon: Music2 },
  { label: 'Music Learning', icon: BookOpen },
  { label: 'Audio Intelligence', icon: AudioLines },
  { label: 'Practice Planner', icon: CalendarDays },
  { label: 'My Library', icon: Library },
]

const features = [
  {
    title: 'AI Music Assistant',
    subtitle: 'Your personal Carnatic music guide',
    description: 'Ask questions, understand musical concepts and explore ragas.',
    icon: Sparkles,
    page: 'AI Assistant' as Page,
  },
  {
    title: 'Raga Explorer',
    subtitle: 'Discover the language of ragas',
    description: 'Explore the 72 Melakarta ragas and their characteristics.',
    icon: Music2,
    page: 'Raga Explorer' as Page,
  },
  {
    title: 'Music Learning',
    subtitle: 'Build your musical foundation',
    description: 'Follow structured lessons and strengthen your understanding.',
    icon: BookOpen,
    page: 'Music Learning' as Page,
  },
  {
    title: 'Audio Intelligence',
    subtitle: 'Listen, analyse and understand',
    description: 'Analyse recordings, identify swaras and discover raga matches.',
    icon: AudioLines,
    page: 'Audio Intelligence' as Page,
  },
]

const emptyProfile: UserProfileUpdate = {
  experience_level: 'beginner',
  musical_background: '',
  primary_instrument: '',
  years_of_experience: null,
  preferred_learning_level: 'beginner',
  favorite_ragas: [],
  musical_goals: [],
}

function App() {
  const [connection, setConnection] = useState<ConnectionStatus>(
    import.meta.env.VITE_API_BASE_URL ? 'loading' : 'failed',
  )
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activePage, setActivePage] = useState<Page>('Home')
  const [globalSearch, setGlobalSearch] = useState('')

  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfileUpdate>(emptyProfile)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [profileError, setProfileError] = useState('')

  const [token, setToken] = useState<string | null>(
    () => sessionStorage.getItem('shanu_token')
  )

  useEffect(() => {
    const syncToken = () => {
      setToken(sessionStorage.getItem('shanu_token'))
    }

    window.addEventListener('shanu-auth-changed', syncToken)

    return () => {
      window.removeEventListener('shanu-auth-changed', syncToken)
    }
  }, [])

  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_BASE_URL
    if (!apiUrl) return

    const controller = new AbortController()

    fetch(`${apiUrl}/`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Backend request failed')
        setConnection('connected')
      })
      .catch((error: Error) => {
        if (error.name !== 'AbortError') setConnection('failed')
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!token) return

    getCurrentUser(token)
      .then(setUser)
      .catch(() => setUser(null))
  }, [token])

  useEffect(() => {
    if (activePage !== 'Profile' || !token) return

    let cancelled = false
    setProfileLoading(true)
    setProfileError('')
    setProfileMessage('')

    Promise.all([getCurrentUser(token), getUserProfile(token)])
      .then(([currentUser, musicianProfile]) => {
        if (cancelled) return
        setUser(currentUser)
        setProfile({
          experience_level: musicianProfile.experience_level,
          musical_background: musicianProfile.musical_background ?? '',
          primary_instrument: musicianProfile.primary_instrument ?? '',
          years_of_experience: musicianProfile.years_of_experience,
          preferred_learning_level: musicianProfile.preferred_learning_level,
          favorite_ragas: musicianProfile.favorite_ragas ?? [],
          musical_goals: musicianProfile.musical_goals ?? [],
        })
      })
      .catch((error: Error) => {
        if (!cancelled) setProfileError(error.message || 'Could not load your profile.')
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activePage, token])

  const openPage = (page: Page) => {
    setActivePage(page)
    setMobileMenuOpen(false)
  }

  const handleNavigation = (label: string) => {
    const availablePages: Page[] = [
     'Home',
     'AI Assistant',
     'Raga Explorer',
     'Music Learning',
     'Audio Intelligence',
     'Practice Planner',
     'My Library',
     'Swara-to-Raga Finder',
    ]

    if (availablePages.includes(label as Page)) {
      openPage(label as Page)
    } else {
     setMobileMenuOpen(false)
   }
  }

  const updateField = <K extends keyof UserProfileUpdate>(
    field: K,
    value: UserProfileUpdate[K],
  ) => {
    setProfile((current) => ({ ...current, [field]: value }))
    setProfileMessage('')
  }

  const saveProfile = async () => {
    if (!token) {
      setProfileError('Please log in again to save your profile.')
      return
    }

    setProfileSaving(true)
    setProfileError('')
    setProfileMessage('')

    try {
      const saved = await updateUserProfile(token, profile)
      setProfile({
        experience_level: saved.experience_level,
        musical_background: saved.musical_background ?? '',
        primary_instrument: saved.primary_instrument ?? '',
        years_of_experience: saved.years_of_experience,
        preferred_learning_level: saved.preferred_learning_level,
        favorite_ragas: saved.favorite_ragas ?? [],
        musical_goals: saved.musical_goals ?? [],
      })
      setProfileMessage('Your musician profile has been saved.')
    } catch (error) {
      setProfileError(
        error instanceof Error ? error.message : 'Unable to save your profile.',
      )
    } finally {
      setProfileSaving(false)
    }
  }

  const currentDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

  const displayName = user?.full_name || 'Musician'
  const initials = displayName.trim().charAt(0).toUpperCase() || 'R'

  const inputClass =
    'mt-2 w-full rounded-xl border border-[#E9DFD0] bg-[#FFFDF8] px-4 py-3 text-sm text-[#453B35] outline-none transition focus:border-[#B58A45]'

  const labelClass =
    'text-xs font-semibold uppercase tracking-[0.12em] text-[#81786E]'

  return (
    <div className="min-h-screen bg-[#F7F2E9] text-[#292521]">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-[#E9DFD0] bg-[#FFFDF8] px-5 py-4 lg:hidden">
        <button onClick={() => openPage('Home')} className="flex items-center gap-2">
          <Music2 size={25} className="text-[#641F32]" />
          <span className="rv-display text-2xl font-bold text-[#641F32]">
            SHAANU
          </span>
        </button>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="rounded-lg border border-[#E9DFD0] p-2 text-[#641F32]"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </header>

      <div className="flex min-h-screen">
        <aside
          className={`${
            mobileMenuOpen ? 'flex' : 'hidden'
          } fixed inset-y-[65px] left-0 z-30 w-[270px] flex-col bg-[#641F32] px-5 py-7 text-white shadow-xl lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:shadow-none`}
        >
          <button
            onClick={() => openPage('Home')}
            className="mb-12 hidden items-center gap-3 px-2 text-left lg:flex"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D7B878]/40 bg-white/10">
              <Music2 size={25} className="text-[#E3C58C]" />
            </div>
            <div>
              <p className="rv-display text-[27px] font-bold leading-none text-[#FFF7E9]">
                SHAANU
              </p>
              <p className="mt-1 text-[9px] uppercase tracking-[0.24em] text-[#E3C58C]">
                Shaaradamba Naada University
              </p>
            </div>
          </button>

          <div className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#D7B878]">
            Your workspace
          </div>

          <nav className="flex flex-col gap-1.5">
            {navigation.map((item) => {
              const Icon = item.icon
              const isActive = item.label === activePage

              return (
                <button
                  key={item.label}
                  onClick={() => handleNavigation(item.label)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-[13px] transition ${
                    isActive
                      ? 'bg-[#FFF8ED] font-semibold text-[#641F32] shadow-sm'
                      : 'text-[#F0DDE0] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{item.label}</span>
                  {isActive && <ChevronRight size={15} className="ml-auto" />}
                </button>
              )
            })}
          </nav>

          <div className="my-7 border-t border-white/15" />

          <div className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#D7B878]">
            Account
          </div>

          <div className="flex flex-col gap-1.5">
            <button
              onClick={() => openPage('Profile')}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-[13px] transition ${
                activePage === 'Profile'
                  ? 'bg-[#FFF8ED] font-semibold text-[#641F32]'
                  : 'text-[#F0DDE0] hover:bg-white/10'
              }`}
            >
              <UserRound size={18} />
              Profile
              {activePage === 'Profile' && <ChevronRight size={15} className="ml-auto" />}
            </button>

            <button
              onClick={() => openPage('Settings')}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-[13px] transition ${
                activePage === 'Settings'
                  ? 'bg-[#FFF8ED] font-semibold text-[#641F32]'
                  : 'text-[#F0DDE0] hover:bg-white/10'
              }`}
            >
              <Settings size={18} />
              Settings
              {activePage === 'Settings' && <ChevronRight size={15} className="ml-auto" />}
            </button>
          </div>

          <div className="mt-auto rounded-2xl border border-[#D7B878]/30 bg-[#451523]/45 p-4">
            <Flower2 size={24} className="mb-3 text-[#E3C58C]" />
            <p className="rv-display text-lg text-[#FFF4E1]">
              A tradition that lives on.
            </p>
            <p className="mt-2 text-xs leading-5 text-[#E5C9CB]">
              Explore the heritage. Understand the music. Find your rhythm.
            </p>
          </div>

          <p className="mt-5 text-center text-[10px] text-[#D8BFC2]">
            SHAANU · Version 0.1
          </p>
        </aside>

        {mobileMenuOpen && (
          <button
            className="fixed inset-0 z-20 bg-black/35 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          />
        )}

        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 hidden items-center justify-between border-b border-[#E9DFD0] bg-[#FFFDF8]/95 px-8 py-4 backdrop-blur md:flex lg:px-10">
            <div>
              <p className="text-xs text-[#81786E]">{currentDate}</p>
              <p className="mt-1 text-sm font-semibold text-[#453B35]">
                {activePage === 'Home' ? 'Welcome to your musical space' : activePage}
              </p>
            </div>

            <div className="flex items-center gap-5">
              <div className="relative w-64 xl:w-80">
                <Search
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#968A7D]"
                />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(event) => setGlobalSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') openPage('Raga Explorer')
                  }}
                  placeholder="Search ragas, compositions..."
                  className="w-full rounded-full border border-[#E9DFD0] bg-[#F7F2E9] py-2.5 pl-10 pr-4 text-xs outline-none focus:border-[#B58A45]"
                />
              </div>

              <div className="flex items-center gap-2.5 border-l border-[#E9DFD0] pl-5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    connection === 'connected'
                      ? 'bg-emerald-500'
                      : connection === 'loading'
                        ? 'bg-amber-500'
                        : 'bg-red-500'
                  }`}
                />
                <span className="text-[11px] text-[#81786E]">
                  {connection === 'connected'
                    ? 'System connected'
                    : connection === 'loading'
                      ? 'Connecting...'
                      : 'Backend offline'}
                </span>
              </div>

              <button
                onClick={() => openPage('Profile')}
                className="flex items-center gap-2 border-l border-[#E9DFD0] pl-5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#641F32] font-serif text-sm text-[#FFF8ED]">
                  {initials}
                </div>
                <span className="max-w-[120px] truncate text-xs font-medium text-[#453B35]">
                  {displayName}
                </span>
              </button>
            </div>
          </header>

          <div className="flex items-center justify-between gap-3 border-b border-[#E9DFD0] bg-[#FFFDF8] px-5 py-3 md:hidden">
            <div className="relative min-w-0 flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#968A7D]" />
              <input
                type="search"
                value={globalSearch}
                onChange={(event) => setGlobalSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') openPage('Raga Explorer')
                }}
                placeholder="Search ragas..."
                className="w-full rounded-full border border-[#E9DFD0] bg-[#F7F2E9] py-2 pl-9 pr-3 text-xs outline-none focus:border-[#B58A45]"
              />
            </div>
            <button onClick={() => openPage('Profile')} className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#641F32] text-sm text-white">
                {initials}
              </div>
            </button>
          </div>

          <div className="px-5 py-7 sm:px-8 lg:px-10 lg:py-9">
            {activePage === 'AI Assistant' ? (
              <AIAssistant />
            ) : activePage === 'Swara-to-Raga Finder' ? (
              <SwaraToRagaFinder />
            ) : activePage === 'Raga Explorer' ? (
              <RagaExplorer initialQuery={globalSearch} />
            ) : activePage === 'Music Learning' ? (
              <MusicLearning />
            ) : activePage === 'Audio Intelligence' ? (
              <AudioIntelligence />
            ) : activePage === 'Practice Planner' ? (
              <PracticePlanner />
            ) : activePage === 'My Library' ? (
              <MyLibrary />
            ) : activePage === 'Profile' ? (
              <section className="mx-auto max-w-4xl">
                <div className="mb-8">
                  <p className="rv-eyebrow">Your account</p>
                  <h1 className="rv-display mt-2 text-4xl font-bold text-[#451523]">
                    Musician Profile
                  </h1>
                  <p className="mt-3 text-sm leading-6 text-[#81786E]">
                    Tell SHAANU about your musical journey so your learning experience
                    can reflect your interests and goals.
                  </p>
                </div>

                {profileLoading ? (
                  <div className="rv-card p-8 text-sm text-[#81786E]">
                    Loading your musician profile...
                  </div>
                ) : !token ? (
                  <div className="rv-card p-8">
                    <h2 className="rv-display text-2xl font-bold text-[#641F32]">
                      Sign in to view your profile
                    </h2>
                    <p className="mt-2 text-sm text-[#81786E]">
                      Your profile is linked to your SHAANU account.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="rv-card p-6 sm:p-8">
                      <div className="mb-6 flex items-center gap-4">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#641F32] font-serif text-2xl text-[#FFF8ED]">
                          {initials}
                        </div>
                        <div>
                          <h2 className="rv-display text-2xl font-bold text-[#451523]">
                            {user?.full_name || 'Musician'}
                          </h2>
                          <p className="mt-1 text-sm text-[#81786E]">
                            {user?.email || 'Account details'}
                          </p>
                        </div>
                      </div>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                          <label className={labelClass}>Experience level</label>
                          <select
                            value={profile.experience_level}
                            onChange={(e) => updateField('experience_level', e.target.value as UserProfileUpdate['experience_level'])}
                            className={inputClass}
                          >
                            <option value="beginner">Beginner</option>
                            <option value="intermediate">Intermediate</option>
                            <option value="advanced">Advanced</option>
                          </select>
                        </div>
                        <div>
                          <label className={labelClass}>Preferred learning level</label>
                          <select
                            value={profile.preferred_learning_level}
                            onChange={(e) => updateField('preferred_learning_level', e.target.value as UserProfileUpdate['preferred_learning_level'])}
                            className={inputClass}
                          >
                            <option value="beginner">Beginner</option>
                            <option value="intermediate">Intermediate</option>
                            <option value="advanced">Advanced</option>
                          </select>
                        </div>
                        <div>
                          <label className={labelClass}>Primary instrument / voice</label>
                          <input
                            value={profile.primary_instrument ?? ''}
                            onChange={(e) => updateField('primary_instrument', e.target.value)}
                            placeholder="e.g. Vocal, Violin, Veena"
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Years of experience</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={profile.years_of_experience ?? ''}
                            onChange={(e) => updateField(
                              'years_of_experience',
                              e.target.value === '' ? null : Number(e.target.value),
                            )}
                            placeholder="Number of years"
                            className={inputClass}
                          />
                        </div>
                      </div>
                      <div className="mt-5">
                        <label className={labelClass}>Musical background</label>
                        <textarea
                          rows={4}
                          value={profile.musical_background ?? ''}
                          onChange={(e) => updateField('musical_background', e.target.value)}
                          placeholder="Share your musical training, interests or experience..."
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="rv-card p-6 sm:p-8">
                      <div className="mb-5">
                        <p className="rv-eyebrow">Your interests</p>
                        <h2 className="rv-display mt-1 text-2xl font-bold text-[#451523]">
                          Ragas & musical goals
                        </h2>
                      </div>
                      <div className="space-y-5">
                        <div>
                          <label className={labelClass}>Favourite ragas</label>
                          <textarea
                            rows={3}
                            value={(profile.favorite_ragas ?? []).join(', ')}
                            onChange={(e) => updateField(
                              'favorite_ragas',
                              e.target.value.split(',').map((item) => item.trim()).filter(Boolean),
                            )}
                            placeholder="Shankarabharanam, Kalyani, Kharaharapriya..."
                            className={inputClass}
                          />
                          <p className="mt-2 text-[11px] text-[#968A7D]">
                            Separate each raga with a comma.
                          </p>
                        </div>
                        <div>
                          <label className={labelClass}>Musical goals</label>
                          <textarea
                            rows={3}
                            value={(profile.musical_goals ?? []).join('\n')}
                            onChange={(e) => updateField(
                              'musical_goals',
                              e.target.value.split('\n').map((item) => item.trim()).filter(Boolean),
                            )}
                            placeholder={'Improve manodharma\nLearn more varnams\nPrepare for performances'}
                            className={inputClass}
                          />
                          <p className="mt-2 text-[11px] text-[#968A7D]">
                            Enter one goal per line.
                          </p>
                        </div>
                      </div>
                    </div>

                    {profileError && (
                      <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {profileError}
                      </p>
                    )}
                    {profileMessage && (
                      <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                        {profileMessage}
                      </p>
                    )}

                    <div className="flex justify-end">
                      <button
                        onClick={saveProfile}
                        disabled={profileSaving}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#641F32] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#451523] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Save size={17} />
                        {profileSaving ? 'Saving...' : 'Save profile'}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            ) : activePage === 'Settings' ? (
              <section className="mx-auto max-w-4xl">
                <div className="mb-8">
                  <p className="rv-eyebrow">Manage your account</p>
                  <h1 className="rv-display mt-2 text-4xl font-bold text-[#451523]">
                    Settings
                  </h1>
                  <p className="mt-3 text-sm leading-6 text-[#81786E]">
                    Your SHAANU account and application information.
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="rv-card p-6 sm:p-8">
                    <div className="flex items-start gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5EBDD] text-[#641F32]">
                        <UserRound size={21} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="rv-display text-2xl font-bold text-[#451523]">
                          Account information
                        </h2>
                        <p className="mt-1 text-sm text-[#81786E]">
                          Details associated with your signed-in account.
                        </p>
                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                          <div>
                            <p className={labelClass}>Full name</p>
                            <p className="mt-2 text-sm font-medium text-[#453B35]">
                              {user?.full_name || 'Not available'}
                            </p>
                          </div>
                          <div>
                            <p className={labelClass}>Email address</p>
                            <p className="mt-2 break-all text-sm font-medium text-[#453B35]">
                              {user?.email || 'Not available'}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => openPage('Profile')}
                          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#641F32] hover:text-[#B58A45]"
                        >
                          Edit musician profile <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="rv-card p-6 sm:p-8">
                    <div className="flex items-start gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5EBDD] text-[#641F32]">
                        <ShieldCheck size={21} />
                      </div>
                      <div>
                        <h2 className="rv-display text-2xl font-bold text-[#451523]">
                          Account security
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-[#81786E]">
                          Your account uses secure token-based authentication.
                          Password changes and multi-factor authentication are not
                          currently available in this version of SHAANU.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rv-card p-6 sm:p-8">
                    <div className="flex items-start gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5EBDD] text-[#641F32]">
                        <Settings size={21} />
                      </div>
                      <div>
                        <h2 className="rv-display text-2xl font-bold text-[#451523]">
                          Application
                        </h2>
                        <p className="mt-2 text-sm text-[#81786E]">
                          SHAANU · Version 0.1.0
                        </p>
                        <p className="mt-2 text-sm leading-6 text-[#81786E]">
                          Personal preferences and notification controls will be
                          available here when supported by the application.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rv-card flex flex-wrap items-center justify-between gap-4 p-6">
                    <div>
                      <h2 className="rv-display text-xl font-bold text-[#451523]">
                        Return to your musical journey
                      </h2>
                      <p className="mt-1 text-sm text-[#81786E]">
                        Continue exploring Carnatic music.
                      </p>
                    </div>
                    <button
                      onClick={() => openPage('Home')}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#641F32] px-5 py-3 text-sm font-semibold text-white hover:bg-[#451523]"
                    >
                      Go to Home <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              <>
                <section className="mb-8 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="rv-eyebrow">Your musical journey</p>
                    <h1 className="rv-display mt-2 text-4xl font-bold text-[#451523] sm:text-5xl">
                      Discover Carnatic music, your way.
                    </h1>
                    <p className="mt-3 max-w-xl text-sm leading-6 text-[#81786E]">
                      A space to explore the depth of Carnatic music, learn its
                      timeless traditions and discover your own musical expression.
                    </p>
                  </div>
                  <div className="hidden items-center gap-2 rounded-full border border-[#E9DFD0] bg-[#FFFDF8] px-4 py-2.5 text-xs text-[#81786E] sm:flex">
                    <Flower2 size={15} className="text-[#B58A45]" />
                    Rooted in tradition. Inspired by discovery.
                  </div>
                </section>

                <section className="relative mb-10 overflow-hidden rounded-[22px] bg-[#641F32] px-7 py-9 text-white sm:px-10 sm:py-12 lg:px-14">
                  <div className="pointer-events-none absolute -right-24 -top-28 h-96 w-96 rounded-full border border-[#E3C58C]/20" />
                  <div className="pointer-events-none absolute -right-10 -top-14 h-72 w-72 rounded-full border border-[#E3C58C]/20" />
                  <div className="pointer-events-none absolute right-12 top-10 hidden h-48 w-48 items-center justify-center rounded-full border border-[#E3C58C]/20 lg:flex">
                    <div className="flex h-36 w-36 items-center justify-center rounded-full border border-[#E3C58C]/25">
                      <Music2 size={88} strokeWidth={0.8} className="text-[#E3C58C]/80" />
                    </div>
                  </div>
                  <div className="relative z-[1] max-w-2xl">
                    <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#E3C58C]">
                      Explore · Learn · Practice · Evolve
                    </p>
                    <h2 className="rv-display mt-5 text-4xl font-bold leading-tight text-[#FFF8ED] sm:text-6xl">
                      Where tradition
                      <br />
                      meets discovery.
                    </h2>
                    <p className="mt-5 max-w-lg text-sm leading-7 text-[#F0DDE0]">
                      From the intricacies of a raga to the beauty of a composition,
                      deepen your understanding of Carnatic music with intelligent
                      tools built for musicians.
                    </p>
                    <button
                      onClick={() => openPage('AI Assistant')}
                      className="mt-7 inline-flex items-center gap-3 rounded-lg bg-[#E3C58C] px-6 py-3.5 text-sm font-semibold text-[#451523] transition hover:bg-[#F0D9AC]"
                    >
                      <Play size={15} fill="currentColor" />
                      Begin exploring
                      <ArrowRight size={17} />
                    </button>
                  </div>
                </section>

                <section className="mb-10">
                  <div className="mb-5">
                    <p className="rv-eyebrow">The experience</p>
                    <h2 className="rv-display mt-1 text-3xl font-bold text-[#451523]">
                      Explore your possibilities
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {features.map((feature, index) => {
                      const Icon = feature.icon
                      return (
                        <button
                          key={feature.title}
                          onClick={() => openPage(feature.page)}
                          className="rv-card rv-card-hover group flex min-h-[235px] flex-col p-5 text-left"
                        >
                          <div className="mb-5 flex items-center justify-between">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5EBDD] text-[#641F32]">
                              <Icon size={22} strokeWidth={1.7} />
                            </div>
                            <span className="rv-display text-sm text-[#B58A45]">
                              0{index + 1}
                            </span>
                          </div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#B58A45]">
                            {feature.subtitle}
                          </p>
                          <h3 className="rv-display mt-2 text-xl font-bold text-[#451523]">
                            {feature.title}
                          </h3>
                          <p className="mt-2 flex-1 text-xs leading-6 text-[#81786E]">
                            {feature.description}
                          </p>
                          <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#641F32]">
                            Explore feature
                            <ArrowRight size={15} className="transition group-hover:translate-x-1" />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </section>

                <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.25fr_0.75fr]">
                  <div className="rv-card p-6 sm:p-8">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F5EBDD] text-[#641F32]">
                        <Sparkles size={23} />
                      </div>
                      <div>
                        <p className="rv-eyebrow">A note for your journey</p>
                        <h2 className="rv-display mt-1 text-2xl font-bold text-[#451523]">
                          Every note has a story.
                        </h2>
                        <p className="mt-2 max-w-xl text-sm leading-6 text-[#81786E]">
                          Whether you are discovering your first swaras or studying
                          a complex raga, there is always something new to experience.
                        </p>
                      </div>
                    </div>
                    <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl bg-[#F7F2E9] p-4">
                        <Music2 size={20} className="text-[#B58A45]" />
                        <p className="rv-display mt-3 text-3xl font-bold text-[#641F32]">72</p>
                        <p className="mt-1 text-xs text-[#81786E]">Melakarta ragas</p>
                      </div>
                      <div className="rounded-xl bg-[#F7F2E9] p-4">
                        <BookOpen size={20} className="text-[#B58A45]" />
                        <p className="rv-display mt-3 text-3xl font-bold text-[#641F32]">7</p>
                        <p className="mt-1 text-xs text-[#81786E]">Learning modules</p>
                      </div>
                      <div className="rounded-xl bg-[#F7F2E9] p-4">
                        <AudioLines size={20} className="text-[#B58A45]" />
                        <p className="rv-display mt-3 text-3xl font-bold text-[#641F32]">AI</p>
                        <p className="mt-1 text-xs text-[#81786E]">Audio intelligence</p>
                      </div>
                    </div>
                    <p className="mt-4 text-[10px] text-[#A69B8E]">
                      Platform capabilities, not personal activity statistics.
                    </p>
                  </div>

                  <div className="rv-card p-6 sm:p-7">
                    <div className="mb-6 flex items-center justify-between">
                      <div>
                        <p className="rv-eyebrow">Your account</p>
                        <h2 className="rv-display mt-1 text-2xl font-bold text-[#451523]">
                          Musician profile
                        </h2>
                      </div>
                      <UserRound size={22} className="text-[#B58A45]" />
                    </div>
                    <p className="text-sm leading-6 text-[#81786E]">
                      Add your musical background, favourite ragas and learning
                      goals to your SHAANU profile.
                    </p>
                    <button
                      onClick={() => openPage('Profile')}
                      className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-[#E9DFD0] py-3 text-xs font-semibold text-[#641F32] transition hover:border-[#B58A45] hover:bg-[#F7F2E9]"
                    >
                      Complete your profile <ArrowRight size={15} />
                    </button>
                  </div>
                </section>

                <section className="relative mt-5 overflow-hidden rounded-[20px] border border-[#E9DFD0] bg-[#F0E7D9] px-7 py-8 sm:px-10">
                  <p className="rv-display text-5xl leading-none text-[#B58A45]">â€œ</p>
                  <blockquote className="rv-display relative z-[1] max-w-3xl text-xl italic leading-9 text-[#641F32] sm:text-2xl">
                    Music is not merely heard; it is experienced, understood and
                    carried within.
                  </blockquote>
                  <p className="relative z-[1] mt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#968A7D]">
                    A celebration of Carnatic music
                  </p>
                </section>

                <footer className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9DFD0] py-5 text-[10px] text-[#968A7D]">
                  <span>SHAANU · Explore. Learn. Practice. Evolve.</span>
                  <span>Rooted in the heritage of Carnatic music.</span>
                </footer>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

export default App

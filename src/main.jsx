import { ModalLayer } from './ModalLayer'
import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { api, getToken, isAdminRole, isPlatformAdminRole } from './api'
import { localDateInputValue } from './dates'
import { SermonsView } from './Sermons'
import { ActivitiesView, MemberLoginModal } from './Activities'
import { MuseumView } from './Museum'
import { CareSupport } from './CareSupport'
import { PlatformAdminView } from './PlatformAdmin'
import { exportLearningJournalHtml, exportRowsHtml } from './report.js'
import { Workspace, Overview, pageInfo, Initials } from './Workspace'
import { BookOpen, CalendarDays, CheckCircle2, Clock3, FileDown, FileText, KeyRound, MessageCircle, Moon, Pencil, Plus, Search, Sun, Trash2, X } from 'lucide-react'
import { Auth } from './Auth'
import { VisitorHome } from './VisitorHome'
import { PwaInstallButton } from './PwaInstallButton'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/source-serif-4/standard.css'
import '@fontsource-variable/source-serif-4/standard-italic.css'
import './theme.css'
import './styles.css'
import './public.css'
import './workspace.css'

const memberCategories = ['Kid', 'Young Person', 'Adult', 'Senior']
const recordNames = {
  members: 'member', visitors: 'visitor', families: 'family', volunteers: 'volunteer',
  prayer_requests: 'prayer request', resources: 'resource', announcements: 'announcement'
}

const TAB_VERSES = {
  dashboard: '“Commit to the Lord whatever you do, and he will establish your plans.” — Proverbs 16:3',
  museum: '“Let everything that has breath praise the Lord.” — Psalm 150:6',
  analytics: '“Suppose one of you wants to build a tower. Won’t you first sit down and estimate the cost?” — Luke 14:28',
  profile: '“I praise you because I am fearfully and wonderfully made.” — Psalm 139:14',
  members: '“Just as a body, though one, has many parts, so it is with Christ.” — 1 Corinthians 12:12',
  families: '“As for me and my household, we will serve the Lord.” — Joshua 24:15',
  visitors: '“Welcome one another, therefore, just as Christ has welcomed you.” — Romans 15:7',
  activities: '“Whatever you do, work at it with all your heart, as working for the Lord.” — Colossians 3:23',
  ministries: '“Each of you should use whatever gift you have received to serve others.” — 1 Peter 4:10',
  groups: '“As iron sharpens iron, so one person sharpens another.” — Proverbs 27:17',
  care_groups: '“Carry each other’s burdens, and in this way you will fulfill the law of Christ.” — Galatians 6:2',
  volunteers: '“Here am I. Send me!” — Isaiah 6:8',
  children: '“Start children off on the way they should go, and even when they are old they will not turn from it.” — Proverbs 22:6',
  kids: '“Start children off on the way they should go, and even when they are old they will not turn from it.” — Proverbs 22:6',
  youth: '“Don’t let anyone look down on you because you are young, but set an example for the believers.” — 1 Timothy 4:12',
  sunday_school_teachers: '“Let the little children come to me, and do not hinder them.” — Matthew 19:14',
  attendance: '“Let us not give up meeting together, but encourage one another.” — Hebrews 10:25',
  sermons: '“Your word is a lamp for my feet, a light on my path.” — Psalm 119:105',
  pastoral_care: '“Be shepherds of God’s flock that is under your care.” — 1 Peter 5:2',
  prayer_requests: '“The prayer of a righteous person is powerful and effective.” — James 5:16',
  announcements: '“How beautiful are the feet of those who bring good news!” — Romans 10:15',
  resources: '“Study to show yourself approved unto God, a workman that needeth not to be ashamed.” — 2 Timothy 2:15',
  courses: '“Grow in the grace and knowledge of our Lord and Savior Jesus Christ.” — 2 Peter 3:18',
  learning: '“Blessed are those who hunger and thirst for righteousness, for they will be filled.” — Matthew 5:6',
  automations: '“Let all things be done decently and in order.” — 1 Corinthians 14:40',
  settings: '“Be strong and courageous. Do not be afraid; do not be discouraged.” — Joshua 1:9'
}

const DEFAULT_HOMEPAGE = {
  badge: 'Welcome home',
  headline: '',
  subtitle: 'Gather with us for worship, prayer, and a community that walks with you in faith.',
  verse: '“For where two or three gather in my name, there am I with them.” — Matthew 18:20',
  visitorButton: 'Join Us Free →',
  memberButton: 'Member Sign In',
  heroBgUrl: '',
  sundayLabel: 'SUNDAY WORSHIP',
  sundayTime: 'Every Sunday · 9:30 AM',
  bibleStudyLabel: 'BIBLE STUDY',
  bibleStudyTime: 'Wednesdays · 7:00 PM',
  prayerLabel: 'PRAYER FELLOWSHIP',
  prayerTime: 'Fridays · 6:30 PM',
  serviceTimes: [
    { label: 'SUNDAY WORSHIP', time: 'Every Sunday · 9:30 AM' },
    { label: 'BIBLE STUDY', time: 'Wednesdays · 7:00 PM' },
    { label: 'PRAYER FELLOWSHIP', time: 'Fridays · 6:30 PM' }
  ],
  card1Eyebrow: 'SUNDAY SERVICE',
  card1Title: 'Worship & the Word',
  card1Text: 'Weekly sermons, scripture teaching, and uplifting worship together as one church family.',
  card2Eyebrow: 'BIBLE STUDY',
  card2Title: 'Grow in Scripture',
  card2Text: 'Week-by-week Bible studies, downloadable notes, and audio teachings for every age group.',
  card3Eyebrow: 'HOLY FELLOWSHIP',
  card3Title: 'Care & Community',
  card3Text: 'Connect with church families, prayer groups, and ministries that walk with you in faith.',
  notes: [
    {
      title: 'What We Do in Bible Study',
      content: 'We gather weekly to study Scripture verse by verse, ask questions openly, and apply God’s Word to everyday life.'
    },
    {
      title: 'How We Support Each Other',
      content: 'From house visits and prayer chains to helping families in need, our church walks together in love and care.'
    }
  ]
}

function App() {
  const isAdminPath = window.location.pathname.startsWith('/admin')
  const isPlatformAdminPath = window.location.pathname.startsWith('/platform-admin')
  const pathMatch = window.location.pathname.match(/^\/c\/([^/]+)/)
  const hostParts = window.location.hostname.split('.')
  const isIpv4Address = hostParts.length === 4 && hostParts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)
  const subdomainSlug =
    hostParts.length >= 3 && !isIpv4Address && !['www', 'localhost'].includes(hostParts[0].toLowerCase())
      ? hostParts[0].toLowerCase()
      : ''
  let churchSlug = subdomainSlug
  if (pathMatch) {
    try { churchSlug = decodeURIComponent(pathMatch[1]).toLowerCase() } catch { churchSlug = '' }
  }
  const [publicChurch, setPublicChurch] = useState(null)
  const [token, setToken] = useState(getToken)
  const [user, setUser] = useState(null)
  const [active, setActive] = useState('dashboard')
  const [theme, setTheme] = useState(() => localStorage.getItem('church-os-theme') || 'light')
  const [stats, setStats] = useState(null)
  const [myChurches, setMyChurches] = useState([])
  const [recentAnnouncements, setRecentAnnouncements] = useState([])
  const [records, setRecords] = useState([])
  const [editing, setEditing] = useState(null)
  const [quickCollection, setQuickCollection] = useState(null)
  const [activityCategory, setActivityCategory] = useState('All')
  const [startCreating, setStartCreating] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [showMemberLogin, setShowMemberLogin] = useState(false)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('church-os-theme', theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#1c1918' : '#fcfaf6')
  }, [theme])

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('Could not register the Christian Assemblies service worker.', error)
    })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (token && !user) {
      api('/auth/me')
        .then((d) => {
          if (isPlatformAdminRole(d.user.role) !== isPlatformAdminPath) {
            window.location.replace(isPlatformAdminRole(d.user.role) ? '/platform-admin' : '/admin')
            return
          }
          setUser(d.user)
          setActive(isPlatformAdminRole(d.user.role) ? 'platform' : 'dashboard')
        })
        .catch(() => {
          localStorage.removeItem('church-os-token')
          setToken(null)
        })
    }
  }, [token])

  useEffect(() => {
    if (!token || isPlatformAdminPath) {
      setMyChurches([])
      return
    }
    api('/my-churches')
      .then((d) => setMyChurches(d.churches || []))
      .catch(() => {})
  }, [token])

  const switchChurch = async (tenantId) => {
    try {
      const d = await api('/auth/switch-church', {
        method: 'POST',
        body: JSON.stringify({ tenantId })
      })
      // Keep the existing login until the server confirms access to this workspace.
      const session = await api('/auth/me', { headers: { Authorization: 'Bearer ' + d.token } })
      if (session.user.tenant_id !== tenantId) throw Error('Church access could not be confirmed.')
      setStats(null)
      setRecentAnnouncements([])
      setRecords([])
      localStorage.setItem('church-os-token', d.token)
      setToken(d.token)
      setUser(d.user)
      setActive('dashboard')
      setToast(`Switched to ${d.user.church}`)
    } catch {
      setError('Could not switch churches. Your current workspace is still open. Ask the other church to check your login.')
    }
  }

  const [revision, setRevision] = useState(0)
  const refreshRecords = () => setRevision(value => value + 1)
  useEffect(() => {
    setError('')
    if (!token || !user || isPlatformAdminPath) return
    if (active !== 'dashboard' && !recordNames[active]) return
    const controller = new AbortController()
    const { signal } = controller
    api(active === 'dashboard' ? '/dashboard' : '/records/' + active, { signal })
      .then(data => {
        if (signal.aborted) return
        if (active === 'dashboard') {
          setStats(data.stats)
          setRecentAnnouncements(data.recent || [])
        } else {
          setRecords(data.records || [])
        }
      })
      .catch(err => {
        if (!signal.aborted) setError(err.message)
      })
    return () => controller.abort()
  }, [token, user, active, revision])

  const enter = (d) => {
    setAuthRequested(false)
    setInitialVisitorMode(false)
    localStorage.setItem('church-os-token', d.token)
    setToken(d.token)
    setUser(d.user)
    setActive(isPlatformAdminRole(d.user.role) ? 'platform' : 'dashboard')
  }

  const signout = () => {
    api('/auth/logout', { method: 'POST' }).catch(() => {})
    localStorage.removeItem('church-os-token')
    setToken(null)
    setUser(null)
    setRecords([])
    setStats(null)
    setRecentAnnouncements([])
    setActive('dashboard')
    setError('')
    setToast('')
  }

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'))

  const [showAuthCard, setShowAuthCard] = useState(isAdminPath || isPlatformAdminPath)
  const [initialVisitorMode, setInitialVisitorMode] = useState(false)
  const [authRequested, setAuthRequested] = useState(false)
  const [publicChurchStatus, setPublicChurchStatus] = useState(churchSlug ? 'loading' : 'idle')

  useEffect(() => {
    if (!churchSlug) return
    let alive = true
    fetch(`/api/public/church/${encodeURIComponent(churchSlug)}`)
      .then(async (r) => {
        if (r.status === 404) {
          if (alive) setPublicChurchStatus('missing')
          return null
        }
        if (!r.ok) throw Error('Could not load this church website.')
        return r.json()
      })
      .then((d) => {
        if (!alive || !d) return
        if (!d.church) throw Error('Could not load this church website.')
        setPublicChurch(d.church)
        setPublicChurchStatus('ready')
      })
      .catch(() => {
        if (alive) setPublicChurchStatus('error')
      })
    return () => {
      alive = false
    }
  }, [churchSlug])

  const hp = { ...DEFAULT_HOMEPAGE, ...(publicChurch?.homepage || {}) }
  if (churchSlug && !isAdminPath && !isPlatformAdminPath && !showAuthCard) {
    if (publicChurchStatus === 'loading') {
      return <main className="empty-card" role="status">Loading church website…</main>
    }
    if (publicChurchStatus !== 'ready') {
      return (
        <main className="empty-card" role="alert">
          <h1>{publicChurchStatus === 'missing' ? 'Church not found' : 'Church website unavailable'}</h1>
          <p>
            {publicChurchStatus === 'missing'
              ? 'Check the address or ask your church for its visitor-page link.'
              : 'We could not load this church website. Please try again later.'}
          </p>
          <a href="/">Return to Christian Assemblies</a>
        </main>
      )
    }
    const openAuth = (visitor) => {
      setInitialVisitorMode(visitor)
      setShowAuthCard(true)
      setAuthRequested(true)
      window.scrollTo(0, 0)
    }
    return (
      <VisitorHome name={publicChurch.name} hp={hp} theme={theme} onToggleTheme={toggleTheme}
        onJoin={() => openAuth(true)} onSignIn={() => openAuth(false)} />
    )
  }

  if (token && !user && !authRequested) {
    return <div role="status" className="workspace-loading"><img src="/church.svg" alt="" />Opening workspace…</div>
  }

  if (authRequested || !user) {
    return (
      <Auth
        adminPortal={isAdminPath}
        platformPortal={isPlatformAdminPath}
        initialVisitorMode={initialVisitorMode}
        churchSlug={churchSlug}
        churchName={publicChurch?.name}
        onBackHome={churchSlug && !isAdminPath && !isPlatformAdminPath ? () => {
          setShowAuthCard(false)
          setAuthRequested(false)
          setInitialVisitorMode(false)
        } : undefined}
        onSuccess={enter}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    )
  }

  function navigate(key, category = 'All', create = false) {
    if (key !== active) {
      setRecords([])
      window.scrollTo(0, 0)
    }
    setToast('')
    setStartCreating(create)
    setActivityCategory(category)
    setActive(key)
  }

  function quickAdd(key) {
    setToast('')
    if (key === 'login') setShowMemberLogin(true)
    else if (key === 'sermons' || key === 'activities') navigate(key, 'All', true)
    else {
      setEditing(null)
      setQuickCollection(key)
      setShowForm(true)
    }
  }

  return (
    <>
      <Workspace user={user} churches={myChurches} onSwitch={switchChurch} onSignOut={signout}
        theme={theme} onToggleTheme={toggleTheme} active={active} navigate={navigate}
        verse={TAB_VERSES[active]} category={activityCategory}>
          {error && (
            <div className="error-banner" role="alert">
              <span>{error}</span>
              <button aria-label="Dismiss error" onClick={() => setError('')}><X size={16}/></button>
            </div>
          )}

          {active === 'dashboard' && (
            <Overview user={user} stats={stats} announcements={recentAnnouncements}
              verse={TAB_VERSES.dashboard} navigate={navigate} onQuickAdd={quickAdd} />
          )}

          {active === 'analytics' && (
            <AnalyticsView onError={setError} />
          )}

          {active === 'platform' && isPlatformAdminRole(user.role) && (
            <PlatformAdminView onError={setError} />
          )}

          {active === 'museum' && (
            <MuseumView
              onNavigate={navigate}
              onOpenMemberLogin={() => setShowMemberLogin(true)}
              onError={setError}
            />
          )}

          {active === 'sermons' && (
            <SermonsView user={user} onToast={setToast} onError={setError} startCreating={startCreating} />
          )}

          {active === 'learning' && (
            <SermonsView user={user} onToast={setToast} onError={setError} learningOnly />
          )}

          {active === 'activities' && (
            <ActivitiesView startCreating={startCreating} user={user} initialCategory={activityCategory} onToast={setToast} onError={setError} />
          )}

          {active === 'attendance' && (
            <AttendanceView
              canManageAttendance={isAdminRole(user.role) || ['Accountant', 'Ministry Leader', 'Volunteer'].includes(user.role)}
              canViewMembers={isAdminRole(user.role)}
              churchName={user.church}
              onToast={setToast}
              onError={setError}
            />
          )}

          {active === 'care_groups' && (
            <CareSupport user={user} onToast={setToast} onError={setError} />
          )}

          {active === 'courses' && (
            <CoursesView user={user} admin={isAdminRole(user.role)} onNavigate={navigate} onToast={setToast} onError={setError} />
          )}

          {active === 'groups' && (
            <GroupsChatView user={user} admin={isAdminRole(user.role)} onToast={setToast} onError={setError} />
          )}

          {active === 'sunday_school_teachers' && (
            <SundaySchoolTeacherView user={user} admin={isAdminRole(user.role)} onNavigate={navigate} onToast={setToast} onError={setError} />
          )}

          {active === 'pastoral_care' && (
            <PastoralCareView churchName={user.church} onToast={setToast} onError={setError} />
          )}

          {active === 'ministries' && (
            <MinistriesView admin={isAdminRole(user.role)} onToast={setToast} onError={setError} />
          )}

          {active === 'children' && (
            <ChildrenYouthView
              initialGroup="Children"
              admin={isAdminRole(user.role)}
              onToast={setToast}
              onError={setError}
            />
          )}

          {(active === 'kids' || active === 'youth') && (
            <NextGenView
              key={active}
              group={active === 'youth' ? 'Youth' : 'Children'}
              churchName={user.church}
              onToast={setToast}
              onError={setError}
            />
          )}

          {active === 'branches' && (
            <BranchesView admin={isAdminRole(user.role)} onToast={setToast} onError={setError} />
          )}

          {active === 'profile' && (
            <ProfileView user={user} onToast={setToast} onError={setError} />
          )}

          {active === 'settings' && (
            <section className="panel settings-panel">
              <h1>Settings</h1>
              <p>
                {user.church} · {user.email} · {user.role}
              </p>
              <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                <h2 style={{ margin: '0 0 6px' }}>Appearance</h2>
                <p style={{ margin: '0 0 12px' }}>
                  Choose a color theme for this device.
                </p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={theme === 'light' ? 'primary-button' : 'secondary-button'}
                    onClick={() => setTheme('light')}
                  >
                    <Sun size={17} /> Cream &amp; rose
                  </button>
                  <button
                    type="button"
                    className={theme === 'dark' ? 'primary-button' : 'secondary-button'}
                    onClick={() => setTheme('dark')}
                  >
                    <Moon size={17} /> Midnight &amp; gold
                  </button>
                </div>
              </div>
              <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                <h2 style={{ margin: '0 0 6px' }}>Install app</h2>
                <p style={{ margin: '0 0 12px' }}>
                  Add Christian Assemblies to this device for quick access.
                </p>
                <PwaInstallButton />
              </div>
              {isAdminRole(user.role) && (
                <HomepageEditor onToast={setToast} onError={setError} />
              )}
              {['Church Owner', 'Senior Pastor', 'Church Administrator'].includes(user.role) && (
                <ControlLoginsEditor onToast={setToast} onError={setError} />
              )}
            </section>
          )}

          {recordNames[active] && (
            <Records key={active} onRefresh={refreshRecords} onError={setError} userId={user.id}
              collection={active}
              title={pageInfo[active].label}
              churchName={user.church}
              records={records}
              admin={isAdminRole(user.role)}
              onAdd={() => {
                setEditing(null)
                setShowForm(true)
              }}
              onCreateMemberLogin={() => setShowMemberLogin(true)}
              onEdit={(r) => {
                setEditing(r)
                setShowForm(true)
              }}
              onDelete={async (r) => {
                if (!confirm(`Delete "${r.title}"?`)) return
                try {
                  await api(`/records/${active}/${r.id}`, { method: 'DELETE' })
                  setToast('Record deleted')
                  refreshRecords()
                } catch (e) {
                  setError(e.message)
                }
              }}
              onConvertVisitor={async (r) => {
                try {
                  await api(`/visitors/${r.id}/convert`, { method: 'POST' })
                  setToast('Visitor converted to member')
                  refreshRecords()
                } catch (e) {
                  setError(e.message)
                }
              }}
            />
          )}
      </Workspace>

      {showForm && (
        <RecordForm
          collection={quickCollection || active}
          initial={editing}
          onClose={() => {
            setShowForm(false)
            setEditing(null)
            setQuickCollection(null)
          }}
          onSave={async (data) => {
            const target = quickCollection || active
            try {
              if (editing) {
                await api(`/records/${target}/${editing.id}`, {
                  method: 'PUT',
                  body: JSON.stringify(data)
                })
                setToast('Record updated')
              } else {
                await api(`/records/${target}`, {
                  method: 'POST',
                  body: JSON.stringify(data)
                })
                setToast('Record added')
              }
              setShowForm(false)
              setEditing(null)
              setQuickCollection(null)
              refreshRecords()
            } catch (e) {
              setError(e.message)
            }
          }}
        />
      )}

      {showMemberLogin && (
        <MemberLoginModal
          onClose={() => setShowMemberLogin(false)}
          onSaved={() => {
            setToast('Member login created')
            if (active === 'members' || active === 'dashboard') refreshRecords()
          }}
          onError={setError}
        />
      )}

      {toast && <div className="toast" role="status">✓ {toast}</div>}
    </>
  )
}

function ProfileView({ user, onToast, onError }) {
  const [profile, setProfile] = useState(null)
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [emergency, setEmergency] = useState('')
  const [category, setCategory] = useState('Adult')
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    api('/members/me')
      .then((d) => {
        if (d.profile) {
          setProfile(d.profile)
          setPhone(d.profile.phone || '')
          setAddress(d.profile.address || '')
          setEmergency(d.profile.emergency_contact || '')
          setCategory(d.profile.category || 'Adult')
        }
      })
      .catch((error) => {
        setLoadError(error.message)
        onError(error.message)
      })
      .finally(() => setLoading(false))
  }, [onError])

  const save = async (e) => {
    e.preventDefault()
    try {
      const updated = await api('/members/me', {
        method: 'PUT',
        body: JSON.stringify({ phone, address, emergency_contact: emergency, category })
      })
      setProfile(updated.profile)
      setEditing(false)
      onToast('Profile updated')
    } catch (err) {
      onError(err.message)
    }
  }

  return (
    <section className="panel profile-form">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>My Profile</h2>
          <p style={{ margin: '6px 0 0' }}>
            {user.name} · {user.email} · {user.role}
          </p>
        </div>
        {loading && <p role="status">Loading your profile…</p>}
        {!loading && loadError && (
          <p role="alert" style={{ color: 'var(--muted)' }}>
            Your profile could not be loaded. Reload the page to try again.
          </p>
        )}
        {!loading && !loadError && !profile && !isAdminRole(user.role) && (
          <p role="status" style={{ color: 'var(--muted)' }}>
            No member profile is linked to this account yet.
          </p>
        )}
        {!editing && (
          <button type="button" className="secondary-button" onClick={() => setEditing(true)}>
            Edit profile
          </button>
        )}
      </div>
      {editing && (
        <form onSubmit={save} style={{ marginTop: 16 }}>
          <label>
            Phone
            <input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label>
            Address
            <input value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <label>
            Emergency contact
            <input value={emergency} onChange={(e) => setEmergency(e.target.value)} />
          </label>
          <label>
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="Kid">Kid</option>
              <option value="Young Person">Young Person</option>
              <option value="Adult">Adult</option>
              <option value="Senior">Senior</option>
            </select>
          </label>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button type="button" className="secondary-button" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button className="primary-button">Save profile</button>
          </div>
        </form>
      )}
    </section>
  )
}

function downloadAsWord(title, rows, churchName = 'Christian Assemblies') {
  const html = exportRowsHtml(title, rows, churchName)
  const blob = new Blob(['\ufeff', html], { type: 'application/msword' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${churchName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.doc`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function downloadAsPdf(title, rows, churchName = 'Christian Assemblies') {
  const html = exportRowsHtml(title, rows, churchName)
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) return
  w.document.write(html)
  w.document.close()
  w.focus()
  setTimeout(() => w.print(), 300)
}

function downloadLearningJournal(entries, group, childName, churchName, format, onError) {
  const title = group === 'Youth' ? 'Youth' : 'Kids'
  const html = exportLearningJournalHtml(title, childName, entries, churchName)
  if (format === 'word') {
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.toLowerCase()}-${childName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-learning-journal.doc`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }
  const w = window.open('', '_blank', 'width=1000,height=750')
  if (!w) {
    onError('Allow pop-ups to print or save your learning journal as a PDF.')
    return
  }
  w.document.write(html)
  w.document.close()
  w.focus()
  setTimeout(() => w.print(), 300)
}

function formatNextGenDate(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function nextGenDateKey(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function nextGenSubmissionLabel(submission) {
  if (submission.teacher_reply) return 'Reply received'
  if (submission.status === 'Approved' || submission.status === 'Rejected' || submission.reviewed_at) {
    return submission.status === 'Rejected' ? 'Try again' : 'Checked'
  }
  return 'Submitted'
}

function Records({ collection, title, churchName, records, admin, onRefresh, onError, userId, onAdd, onCreateMemberLogin, onEdit, onDelete, onConvertVisitor }) {
  const canWrite = admin || collection === 'prayer_requests'
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [prayerStatusFilter, setPrayerStatusFilter] = useState('All')
  const [waTarget, setWaTarget] = useState(null)
  const [waText, setWaText] = useState('')
  const { Icon, section } = pageInfo[collection]
  const singular = recordNames[collection]
  const people = ['members', 'visitors', 'families', 'volunteers'].includes(collection)
  const search = query.trim().toLowerCase()
  const displayedRecords = records.filter((r) => {
    if (search && ![r.title, r.description, r.email, r.phone, r.status, r.category, r.members?.map(m => m.title).join(' ')]
      .some(value => String(value || '').toLowerCase().includes(search))) return false
    if (collection === 'members' && categoryFilter !== 'All' && (r.category || 'Adult') !== categoryFilter) {
      return false
    }
    if ((collection === 'visitors' || collection === 'prayer_requests' || collection === 'announcements') && dateFilter) {
      const recDate = (r.created_at || r.updated_at || '').slice(0, 10)
      if (recDate !== dateFilter) return false
    }
    if (collection === 'prayer_requests' && prayerStatusFilter !== 'All' && (r.status === 'Pending' ? 'Active' : r.status) !== prayerStatusFilter) {
      return false
    }
    return true
  })
  const exportTitle =
    collection === 'members' && categoryFilter !== 'All'
      ? `${title} — ${categoryFilter}`
      : collection === 'visitors' && dateFilter
        ? `${title} — ${dateFilter}`
        : title

  return (
    <>
      <div className="list-heading">
        <div>
          <span className="eyebrow">{section}</span>
          <h1>{title} <span className="count-badge">{displayedRecords.length}</span></h1>
        </div>
        <div className="module-actions">
          {collection === 'members' && admin && (
            <button type="button" className="secondary-button" onClick={onCreateMemberLogin}><KeyRound size={16}/> Member login</button>
          )}
          {canWrite && <button className="primary-button" onClick={onAdd}><Plus size={17}/> Add {singular}</button>}
        </div>
      </div>
      <div className="directory-tools">
        <label className="directory-search">
          <Search size={17} />
          <input aria-label={`Search ${title}`} placeholder={`Search ${title.toLowerCase()}…`} type="search" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        {collection === 'members' && (
          <select aria-label="Member category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
            <option value="All">All categories</option>
            {memberCategories.map(category => <option key={category}>{category}</option>)}
          </select>
        )}
        {collection === 'prayer_requests' && (
          <select aria-label="Prayer status" value={prayerStatusFilter} onChange={e => setPrayerStatusFilter(e.target.value)}>
            <option value="All">All statuses</option>
            <option value="Active">Active / Pending</option>
            <option value="Answered / Solved">Answered / Solved</option>
          </select>
        )}
        {['visitors','prayer_requests','announcements'].includes(collection) && <>
          <input type="date" aria-label="Date added" value={dateFilter} onChange={e => setDateFilter(e.target.value)} />
          {dateFilter && <button className="text-button" onClick={() => setDateFilter('')}><X size={14}/> All dates</button>}
        </>}
        {displayedRecords.length > 0 && (
          <div className="download-actions">
            <button type="button" className="secondary-button" aria-label="Download PDF" title="Download PDF" onClick={() => downloadAsPdf(exportTitle, displayedRecords, churchName)}>
              <FileDown size={16}/> PDF
            </button>
            <button type="button" className="secondary-button" aria-label="Download Word" title="Download Word" onClick={() => downloadAsWord(exportTitle, displayedRecords, churchName)}>
              <FileText size={16}/> Word
            </button>
          </div>
        )}
      </div>
      {displayedRecords.length ? (
        <div className="records-table-wrap directory">
          <table className="records-table">
            <thead>
              <tr>
                <th>{people ? 'NAME' : 'TITLE'}</th>
                {collection === 'members' && <th>CATEGORY</th>}
                <th>STATUS</th>
                <th>UPDATED</th>
                <th style={{ textAlign: 'right' }}>{canWrite ? 'ACTIONS' : ''}</th>
              </tr>
            </thead>
            <tbody>
              {displayedRecords.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="record-info">
                      {people && <Initials name={r.title} />}
                      <div>
                        <b>{r.title}</b>
                        {(r.email || r.phone || r.description || (r.members && r.members.length > 0)) && (
                          <small>
                            {[
                              r.email !== r.phone ? r.email : '',
                              r.phone,
                              r.members?.length ? `Members: ${r.members.map((m) => m.title).join(', ')}` : '',
                              r.description
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </small>
                        )}
                        {collection === 'prayer_requests' && (
                          <div style={{ marginTop: 8 }}>
                            {(r.replies || []).map((rep) => (
                              <div key={rep.id} style={{ fontSize: 12, padding: '4px 8px', marginBottom: 4, borderRadius: 6, background: 'var(--surface-2)' }}>
                                <b>{rep.sender}:</b> {rep.text}
                              </div>
                            ))}
                            <form
                              style={{ display: 'flex', gap: 6, marginTop: 4 }}
                              onSubmit={async (e) => {
                                e.preventDefault()
                                const inp = e.currentTarget.elements.reply
                                const text = inp.value.trim()
                                if (!text) return
                                await api(`/prayer-requests/${r.id}/replies`, {
                                  method: 'POST',
                                  body: JSON.stringify({ reply: text })
                                })
                                inp.value = ''
                                window.location.reload()
                              }}
                            >
                              <input name="reply" placeholder="Encourage (e.g. Don't worry, God is with you)..." style={{ flex: 1, fontSize: 12, padding: '5px 8px' }} />
                              <button type="submit" className="secondary-button" style={{ fontSize: 12, padding: '5px 10px' }}>Reply</button>
                            </form>
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  {collection === 'members' && <td>{r.category || 'Adult'}</td>}
                  <td>
                    <span className="record-status" data-status={r.status}>{r.status}</span>
                  </td>
                  <td>{r.updated_at ? new Date(r.updated_at).toLocaleDateString(undefined, { day:'numeric', month:'short', year:'numeric' }) : '—'}</td>
                  <td className="row-actions">
                    {collection === 'visitors' && admin && r.status !== 'Converted Member' && (
                      <button type="button" onClick={() => onConvertVisitor(r)}>
                        Convert to member
                      </button>
                    )}
                    {admin && (collection === 'members' || collection === 'families') && r.phone && (
                      <button
                        type="button"
                        onClick={() => {
                          setWaTarget(r)
                          setWaText(`Hello ${r.title}, `)
                        }}
                      >
                        WhatsApp
                      </button>
                    )}
                    {collection === 'prayer_requests' && admin && (
                      <button
                        type="button"
                        onClick={async () => {
                          const nextStatus = r.status === 'Answered / Solved' ? 'Active' : 'Answered / Solved'
                          try {
                            await api(`/records/prayer_requests/${r.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({ ...r, status: nextStatus })
                            })
                            onRefresh()
                          } catch (e) { onError(e.message) }
                        }}
                      >
                        {r.status === 'Answered / Solved' ? 'Reopen' : '✓ Mark Solved'}
                      </button>
                    )}
                    {(admin || (canWrite && r.requester_id === userId)) && (
                      <>
                        <button type="button" aria-label="Edit" title="Edit" onClick={() => onEdit(r)}><Pencil size={16}/></button>
                        <button type="button" aria-label="Delete" title="Delete" onClick={() => onDelete(r)}><Trash2 size={16}/></button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-card">
          <div className="empty-icon"><Icon size={24}/></div>
          {records.length > 0 ? <>
            <h3>No matching {title.toLowerCase()}</h3>
            <button className="text-button" onClick={() => {
              setCategoryFilter('All')
              setQuery('')
              setDateFilter('')
              setPrayerStatusFilter('All')
            }}>Clear filters</button>
          </> : <>
            <h3>No {title.toLowerCase()} yet</h3>
            <p>{canWrite ? `Add your first ${singular} to get started.` : 'Check back for updates from your church.'}</p>
          </>}
        </div>
      )}
      {waTarget && (
        <ModalLayer label="WhatsApp message" onClose={() => setWaTarget(null)}>
          <form
            className="modal"
            onSubmit={(e) => {
              e.preventDefault()
              const digits = String(waTarget.phone || '').replace(/[^\d]/g, '')
              window.open(`https://wa.me/${digits}?text=${encodeURIComponent(waText)}`, '_blank', 'noopener,noreferrer')
              setWaTarget(null)
            }}
          >
            <div className="modal-top">
              <div>
                <span className="eyebrow">WHATSAPP MESSAGE</span>
                <h2>Message {waTarget.title}</h2>
                <p>{waTarget.phone}</p>
              </div>
              <button type="button" className="close-button" aria-label="Close" onClick={() => setWaTarget(null)}>
                ×
              </button>
            </div>
            <label>
              Message
              <textarea
                required
                rows={4}
                value={waText}
                onChange={(e) => setWaText(e.target.value)}
                placeholder="Type your WhatsApp message..."
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setWaTarget(null)}>
                Cancel
              </button>
              <button className="primary-button">Send via WhatsApp →</button>
            </div>
          </form>
        </ModalLayer>
      )}
    </>
  )
}

function RecordForm({ collection, initial, onClose, onSave }) {
  const [title, setTitle] = useState(initial?.title || '')
  const [description, setDescription] = useState(initial?.description || '')
  const [status, setStatus] = useState(initial?.status || 'Active')
  const [email, setEmail] = useState(initial?.email || '')
  const [phone, setPhone] = useState(initial?.phone || '')
  const [category, setCategory] = useState(initial?.category || 'Adult')
  const [visibility, setVisibility] = useState(initial?.visibility || 'Pastoral team only')
  const [loginPassword, setLoginPassword] = useState(initial?.login_password || '')
  const [allMembers, setAllMembers] = useState([])
  const [selectedMembers, setSelectedMembers] = useState(initial?.members || [])

  useEffect(() => {
    if (collection !== 'families') return
    api('/records/members')
      .then((d) => setAllMembers(d.records || []))
      .catch(() => setAllMembers([]))
  }, [collection])

  const toggleMember = (m) => {
    const exists = selectedMembers.some((x) => x.id === m.id)
    const next = exists
      ? selectedMembers.filter((x) => x.id !== m.id)
      : [...selectedMembers, { id: m.id, title: m.title }]
    setSelectedMembers(next)
    if (!exists && !phone && m.phone) {
      setPhone(m.phone)
    }
  }

  return (
    <ModalLayer label="Church record" onClose={onClose}>
      <form
        className="modal"
        onSubmit={(e) => {
          e.preventDefault()
          onSave({
            title,
            description,
            status,
            ...(collection === 'members' || collection === 'visitors' ? { email } : {}),
            ...(['members', 'families', 'visitors'].includes(collection) ? { phone } : {}),
            ...(collection === 'members' ? { category } : {}),
            ...(collection === 'prayer_requests' ? { visibility } : {}),
            ...(collection === 'members' && loginPassword.length >= 8 ? { login_password: loginPassword } : {}),
            ...(collection === 'families' ? { members: selectedMembers } : {})
          })
        }}
      >
        <div className="modal-top">
          <div>
            <span className="eyebrow">CHURCH WORKSPACE</span>
            <h2>
              {initial ? 'Edit' : 'Add'} {recordNames[collection]}
            </h2>
          </div>
          <button type="button" className="close-button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <label>
          {['members', 'families', 'volunteers', 'visitors'].includes(collection) ? 'Name' : 'Title'}
          <input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        {collection === 'prayer_requests' && !initial && (
          <label>
            Visibility
            <select value={visibility} onChange={(e) => setVisibility(e.target.value)}>
              <option value="Pastoral team only">Pastoral team only</option>
              <option value="Church members">Church members</option>
            </select>
          </label>
        )}
        {(collection === 'members' || collection === 'visitors') && (
          <label>
            {collection === 'members' ? 'Email or login phone' : 'Email (optional)'}
            <input
              type={collection === 'members' ? 'text' : 'email'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        )}
        {collection === 'members' && (
          <label>
            Category
            <select value={category} onChange={e => setCategory(e.target.value)}>
              {memberCategories.map(item => <option key={item}>{item}</option>)}
            </select>
          </label>
        )}
        {['members', 'families', 'visitors'].includes(collection) && (
          <label>
            {collection === 'families' ? 'Family phone number (auto-filled from member)' : 'Phone number'}
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
        )}
        {collection === 'members' && initial && (
          <label>
            Member login password (min 8 chars, optional)
            <input
              type="password"
              minLength={8}
              placeholder="Leave blank to keep current password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
            />
          </label>
        )}
        {collection === 'families' && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
              Family members ({selectedMembers.length} selected)
            </div>
            <div
              style={{
                maxHeight: 160,
                overflowY: 'auto',
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 6
              }}
            >
              {allMembers.length ? (
                allMembers.map((m) => {
                  const checked = selectedMembers.some((x) => x.id === m.id)
                  return (
                    <label
                      key={m.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        margin: 0,
                        fontWeight: 500,
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(m)}
                        style={{ width: 'auto', margin: 0 }}
                      />
                      <span>{m.title}</span>
                      {m.category && (
                        <small style={{ color: 'var(--muted)', marginLeft: 'auto' }}>{m.category}</small>
                      )}
                    </label>
                  )
                })
              ) : (
                <small style={{ color: 'var(--muted)' }}>No members available yet.</small>
              )}
            </div>
          </div>
        )}
        <label>
          Description
          <textarea rows="3" value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {collection === 'announcements' ? (
          <label>
            Status
            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="Active">Active</option>
              <option>Draft</option>
              <option>Published</option>
            </select>
          </label>
        ) : initial && (
          <label>
            Status
            <input value={status} onChange={(e) => setStatus(e.target.value)} />
          </label>
        )}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-button">Save record</button>
        </div>
      </form>
    </ModalLayer>
  )
}

function ControlLoginsEditor({ onToast, onError }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('Controller 1')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/control-logins', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role })
      })
      setName('')
      setEmail('')
      setPassword('')
      onToast(`${role} login created`)
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} style={{ marginTop: 28, paddingTop: 24, borderTop: '1px solid var(--line)' }}>
      <h2 style={{ margin: '0 0 6px' }}>Control Logins (Max 3)</h2>
      <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 14 }}>
        Create up to 3 special logins: <b>Controller 1</b>, <b>Controller 2</b> (all work, no workspace settings), and <b>Attendance Taker</b> (attendance only).
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 14 }}>
        <label>
          Role
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="Controller 1">Controller 1</option>
            <option value="Controller 2">Controller 2</option>
            <option value="Attendance Taker">Attendance Taker (Attendance only)</option>
          </select>
        </label>
        <label>
          Name
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Email or Phone
          <input required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password (min 8 chars)
          <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
      </div>
      <button className="primary-button" disabled={busy}>
        {busy ? 'Creating…' : 'Create control login'}
      </button>
    </form>
  )
}

function HomepageEditor({ onToast, onError }) {
  const [hp, setHp] = useState(DEFAULT_HOMEPAGE)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    api('/homepage')
      .then((d) => setHp({ ...DEFAULT_HOMEPAGE, ...(d.homepage || {}) }))
      .catch((error) => {
        setLoadError(error.message)
        onError(error.message)
      })
      .finally(() => setLoading(false))
  }, [onError])

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/homepage', { method: 'PUT', body: JSON.stringify(hp) })
      onToast('Visitor homepage updated')
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const fieldStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 8,
    border: '1px solid var(--line)',
    background: 'var(--bg)',
    color: 'var(--ink)',
    fontSize: 14,
    boxSizing: 'border-box'
  }

  const field = (label, key, multiline = false) => (
    <label key={key} style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
      <span>{label}</span>
      {multiline ? (
        <textarea
          rows={3}
          style={fieldStyle}
          value={hp[key] || ''}
          onChange={(e) => setHp({ ...hp, [key]: e.target.value })}
        />
      ) : (
        <input style={fieldStyle} value={hp[key] || ''} onChange={(e) => setHp({ ...hp, [key]: e.target.value })} />
      )}
    </label>
  )

  if (loading) {
    return <p role="status" style={{ color: 'var(--muted)' }}>Loading visitor homepage settings…</p>
  }
  if (loadError) {
    return (
      <div className="empty-card" role="alert">
        <h3>Homepage settings could not be loaded</h3>
        <p>{loadError} Reload the page before editing to avoid overwriting existing content.</p>
      </div>
    )
  }

  return (
    <form onSubmit={save} style={{ marginTop: 28, paddingTop: 24, borderTop: '1px solid var(--line)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: '0 0 4px' }}>Visitor Homepage Content</h2>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>
            Edit the welcome message, weekly meetings, and topics on your church’s public page.
          </p>
        </div>
        <button
          type="button"
          className="secondary-button"
          onClick={() => setHp(DEFAULT_HOMEPAGE)}
        >
          Reset defaults
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="panel" style={{ padding: 20, borderRadius: 12 }}>
          <span className="eyebrow">HERO &amp; BANNER</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 14, marginTop: 12 }}>
            {field('Top badge', 'badge')}
            {field('Hero headline (leave blank for church name default)', 'headline')}
            {field('Hero image URL (HTTPS, optional)', 'heroBgUrl')}
            {field('Visitor button text', 'visitorButton')}
            {field('Member button text', 'memberButton')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 14, marginTop: 14 }}>
            {field('Hero subtitle', 'subtitle', true)}
            {field('Bible verse / quote', 'verse', true)}
          </div>
        </div>

        <div className="panel" style={{ padding: 20, borderRadius: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span className="eyebrow">WEEKLY MEETINGS &amp; CATEGORIES</span>
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                setHp({
                  ...hp,
                  serviceTimes: [...(hp.serviceTimes || []), { label: 'NEW MEETING', time: 'Day · Time' }]
                })
              }
            >
              ＋ Add meeting / category
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {(hp.serviceTimes || []).map((st, idx) => (
              <div
                key={idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))',
                  gap: 12,
                  alignItems: 'end'
                }}
              >
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Category / Meeting name</span>
                  <input
                    style={fieldStyle}
                    value={st.label}
                    onChange={(e) => {
                      const next = [...(hp.serviceTimes || [])]
                      next[idx] = { ...next[idx], label: e.target.value }
                      setHp({ ...hp, serviceTimes: next })
                    }}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Day &amp; time</span>
                  <input
                    style={fieldStyle}
                    value={st.time}
                    onChange={(e) => {
                      const next = [...(hp.serviceTimes || [])]
                      next[idx] = { ...next[idx], time: e.target.value }
                      setHp({ ...hp, serviceTimes: next })
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    const next = (hp.serviceTimes || []).filter((_, i) => i !== idx)
                    setHp({ ...hp, serviceTimes: next })
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="panel" style={{ padding: 20, borderRadius: 12 }}>
          <span className="eyebrow">MINISTRY &amp; FELLOWSHIP CARDS</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 18, marginTop: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {field('Card 1 eyebrow', 'card1Eyebrow')}
              {field('Card 1 title', 'card1Title')}
              {field('Card 1 text', 'card1Text', true)}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {field('Card 2 eyebrow', 'card2Eyebrow')}
              {field('Card 2 title', 'card2Title')}
              {field('Card 2 text', 'card2Text', true)}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {field('Card 3 eyebrow', 'card3Eyebrow')}
              {field('Card 3 title', 'card3Title')}
              {field('Card 3 text', 'card3Text', true)}
            </div>
          </div>
        </div>
        <div className="panel" style={{ padding: 20, borderRadius: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span className="eyebrow">CHURCH OUTLINE, TOPICS &amp; NOTES</span>
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                setHp({
                  ...hp,
                  notes: [...(hp.notes || []), { title: 'New Topic / Note', content: '' }]
                })
              }
            >
              ＋ Add topic / note
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {(hp.notes || []).map((n, idx) => (
              <div
                key={idx}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: '1px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                    <span>Topic / Section title</span>
                    <input
                      style={fieldStyle}
                      value={n.title}
                      onChange={(e) => {
                        const next = [...(hp.notes || [])]
                        next[idx] = { ...next[idx], title: e.target.value }
                        setHp({ ...hp, notes: next })
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="secondary-button"
                    style={{ alignSelf: 'flex-end' }}
                    onClick={() => {
                      const next = (hp.notes || []).filter((_, i) => i !== idx)
                      setHp({ ...hp, notes: next })
                    }}
                  >
                    Remove
                  </button>
                </div>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Details / Notes</span>
                  <textarea
                    rows={3}
                    style={fieldStyle}
                    value={n.content}
                    onChange={(e) => {
                      const next = [...(hp.notes || [])]
                      next[idx] = { ...next[idx], content: e.target.value }
                      setHp({ ...hp, notes: next })
                    }}
                  />
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>

      <button className="primary-button" disabled={busy} style={{ marginTop: 18, padding: '12px 24px' }}>
        {busy ? 'Saving…' : 'Save homepage content'}
      </button>
    </form>
  )
}

function AttendanceView({ canManageAttendance, canViewMembers, churchName, onToast, onError }) {
  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]
  const WEEKS = ['1st Week', '2nd Week', '3rd Week', '4th Week', '5th Week']
  const [records, setRecords] = useState([])
  const [members, setMembers] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [month, setMonth] = useState(MONTHS[new Date().getMonth()])
  const [week, setWeek] = useState(WEEKS[Math.min(4, Math.floor((new Date().getDate() - 1) / 7))])
  const [meetingType, setMeetingType] = useState('Sunday Service')
  const [date, setDate] = useState(localDateInputValue())
  const [presentIds, setPresentIds] = useState([])
  const [presentCount, setPresentCount] = useState(0)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const att = await api('/records/attendance')
      setRecords(att.records || [])
      if (canViewMembers) {
        const mem = await api('/records/members')
        setMembers(mem.records || [])
      } else {
        setMembers([])
      }
    } catch (e) {
      onError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const toggleMember = (id) => {
    setPresentIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const saveAttendance = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const presentMembers = canViewMembers
        ? members.filter((m) => presentIds.includes(m.id)).map((m) => ({ id: m.id, title: m.title }))
        : []
      const absentMembers = members.filter((m) => !presentIds.includes(m.id)).map((m) => ({ id: m.id, title: m.title }))
      const recordedPresentCount = canViewMembers ? presentMembers.length : Math.max(0, Number(presentCount) || 0)
      await api('/records/attendance', {
        method: 'POST',
        body: JSON.stringify({
          title: `${meetingType} · ${month} (${week})`,
          status: `${recordedPresentCount} Present`,
          month,
          week,
          meeting_type: meetingType,
          date,
          presentCount: recordedPresentCount,
          absentCount: canViewMembers ? absentMembers.length : 0,
          presentMembers,
          absentMembers,
          description: `Date: ${date} · Present: ${presentMembers.map((m) => m.title).join(', ') || 'None'}`
        })
      })
      setShowForm(false)
      setPresentIds([])
      setPresentCount(0)
      onToast('Attendance saved')
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">CHURCH WORKSPACE</div>
          <h1>Attendance</h1>
          <p>{records.length} attendance sessions</p>
        </div>
        <div className="module-actions">
          {records.length > 0 && (
            <>
              <button type="button" className="secondary-button" onClick={() => downloadAsPdf('Attendance', records, churchName)}>
                Download PDF
              </button>
              <button type="button" className="secondary-button" onClick={() => downloadAsWord('Attendance', records, churchName)}>
                Download Word
              </button>
            </>
          )}
          {canManageAttendance && (
            <button type="button" className="primary-button" onClick={() => setShowForm(!showForm)}>
              {showForm ? 'Close form' : '＋ Take attendance'}
            </button>
          )}
        </div>
      </div>

      {showForm && canManageAttendance && (
        <form className="panel" onSubmit={saveAttendance} style={{ padding: 20, marginBottom: 20, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 12px' }}>Record Attendance</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 12, marginBottom: 16 }}>
            <label>
              Month
              <select value={month} onChange={(e) => setMonth(e.target.value)}>
                {MONTHS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Week
              <select value={week} onChange={(e) => setWeek(e.target.value)}>
                {WEEKS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </label>
            <label>
              Category / Bible Study
              <input
                required
                placeholder="e.g. Bible Study, Sunday Service"
                value={meetingType}
                onChange={(e) => setMeetingType(e.target.value)}
              />
            </label>
            <label>
              Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          </div>

          {canViewMembers ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong style={{ fontSize: 13 }}>Members ({presentIds.length} / {members.length} Present)</strong>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="secondary-button" onClick={() => setPresentIds(members.map((m) => m.id))}>
                    Mark all present
                  </button>
                  <button type="button" className="secondary-button" onClick={() => setPresentIds([])}>
                    Clear
                  </button>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))', gap: 8, marginBottom: 16 }}>
                {members.map((m) => {
                  const isPresent = presentIds.includes(m.id)
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMember(m.id)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: `1px solid ${isPresent ? 'var(--accent)' : 'var(--line)'}`,
                        background: isPresent ? 'var(--accent-soft)' : 'var(--surface)',
                        color: 'var(--ink)',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      <span>{m.title}</span>
                      <span style={{ fontSize: 12, color: isPresent ? 'var(--accent)' : 'var(--muted)' }}>
                        {isPresent ? '✓ Present' : 'Absent'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <label style={{ display: 'block', maxWidth: 260, marginBottom: 16 }}>
              Number present
              <input
                required
                type="number"
                min="0"
                step="1"
                value={presentCount}
                onChange={(event) => setPresentCount(event.target.value)}
              />
            </label>
          )}

          <button className="primary-button" disabled={busy}>
            {busy ? 'Saving…' : 'Save attendance'}
          </button>
        </form>
      )}

      {records.length ? (
        <div className="records-table-wrap">
          <table className="records-table">
            <thead>
              <tr>
                <th>SESSION</th>
                <th>STATUS</th>
                <th>DATE</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.title}</b>
                    {r.description && <small>{r.description}</small>}
                  </td>
                  <td>
                    <span className="record-status">{r.status}</span>
                  </td>
                  <td>{r.date || (r.updated_at ? new Date(r.updated_at).toLocaleDateString() : '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-card">
          <div className="empty-icon"><pageInfo.attendance.Icon size={25}/></div>
          <h3>No attendance sessions yet</h3>
          <p>Click &ldquo;Take attendance&rdquo; to mark member attendance for a service or Bible study.</p>
        </div>
      )}
    </>
  )
}

function AnalyticsView({ onError }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    Promise.allSettled([
      api('/records/members'),
      api('/records/visitors'),
      api('/records/families'),
      api('/records/attendance'),
      api('/records/activities'),
      api('/records/sermons')
    ]).then((results) => {
      const val = (i) => (results[i].status === 'fulfilled' ? results[i].value?.records || [] : [])
      setData({
        members: val(0),
        visitors: val(1),
        families: val(2),
        attendance: val(3),
        activities: val(4),
        sermons: val(5)
      })
    })
  }, [])

  if (!data) {
    return (
      <section className="panel">
        <h1>Analytics</h1>
        <p>Loading church analytics…</p>
      </section>
    )
  }

  const totalMembers = data.members.length
  const totalVisitors = data.visitors.length
  const convertedVisitors = data.visitors.filter((v) => v.status === 'Converted Member').length
  const newVisitors = totalVisitors - convertedVisitors
  const latestAtt = data.attendance[0]
  const totalPresentAcrossSessions = data.attendance.reduce((sum, a) => sum + (Number(a.presentCount) || 0), 0)
  const avgAttendance = data.attendance.length ? Math.round(totalPresentAcrossSessions / data.attendance.length) : 0
  const totalParticipations = data.activities.reduce((sum, a) => sum + (Number(a.participation_count) || 0), 0)
  const publishedSermons = data.sermons.filter((s) => s.status === 'Published').length

  const kpis = [
    { label: 'TOTAL MEMBERS', value: totalMembers, sub: `${data.families.length} families` },
    { label: 'LATEST ATTENDANCE', value: latestAtt?.presentCount ?? 0, sub: latestAtt ? latestAtt.title : 'No sessions yet' },
    { label: 'AVG ATTENDANCE', value: avgAttendance, sub: `${data.attendance.length} sessions recorded` },
    { label: 'ACTIVITY PARTICIPATIONS', value: totalParticipations, sub: `${data.activities.length} activities` },
    { label: 'VISITORS', value: totalVisitors, sub: `${newVisitors} new · ${convertedVisitors} converted` },
    { label: 'SERMONS', value: publishedSermons, sub: `${data.sermons.length} total` }
  ]

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">CHURCH ANALYTICS</div>
          <h1>Analytics &amp; Insights</h1>
          <p>Live overview of attendance, activity participation, visitors, and growth.</p>
        </div>
      </div>

      <div className="analytics-grid">
        {kpis.map(({ label, value, sub }, index) => {
          const { Icon } = pageInfo[['members', 'attendance', 'analytics', 'activities', 'visitors', 'sermons'][index]]
          return (
            <div key={label} className="panel">
              <span className="eyebrow"><Icon size={17}/>{label}</span>
              <strong>{value}</strong>
              <small>{sub}</small>
            </div>
          )
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 20 }}>
        <section className="panel" style={{ padding: 22, borderRadius: 14 }}>
          <span className="eyebrow">ATTENDANCE BREAKDOWN</span>
          <h3 style={{ margin: '6px 0 14px' }}>Recent Sessions</h3>
          {data.attendance.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {data.attendance.slice(0, 6).map((a) => {
                const present = Number(a.presentCount) || 0
                const total = Math.max(1, totalMembers || present + (Number(a.absentCount) || 0))
                const pct = Math.min(100, Math.round((present / total) * 100))
                return (
                  <div key={a.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                      <span>{a.title}</span>
                      <span>{present} present ({pct}%)</span>
                    </div>
                    <div style={{ height: 8, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <p style={{ color: 'var(--muted)', fontSize: 13 }}>No attendance sessions recorded yet.</p>
          )}
        </section>

        <section className="panel" style={{ padding: 22, borderRadius: 14 }}>
          <span className="eyebrow">ACTIVITIES &amp; ENGAGEMENT</span>
          <h3 style={{ margin: '6px 0 14px' }}>Participation by Activity</h3>
          {data.activities.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {data.activities.slice(0, 6).map((act) => {
                const count = Number(act.participation_count) || 0
                const pct = Math.min(100, Math.round((count / Math.max(1, totalMembers)) * 100))
                return (
                  <div key={act.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                      <span>{act.title}</span>
                      <span>{count} participants</span>
                    </div>
                    <div style={{ height: 8, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--success)' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <p style={{ color: 'var(--muted)', fontSize: 13 }}>No activities recorded yet.</p>
          )}
        </section>
      </div>

    </>
  )
}

function youtubeEmbedUrl(url) {
  if (!url) return ''
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/)
  return m ? `https://www.youtube.com/embed/${m[1]}` : ''
}

function CoursesView({ user, admin, onNavigate, onToast, onError }) {
  const [courses, setCourses] = useState([])
  const [activities, setActivities] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [posterUrl, setPosterUrl] = useState('')
  const [language, setLanguage] = useState('English')
  const [description, setDescription] = useState('')
  const [lessons, setLessons] = useState([{ title: 'Lesson 1', youtube_url: '', notes: '' }])
  const [selectedActivities, setSelectedActivities] = useState([])
  const [activeCourse, setActiveCourse] = useState(null)
  const [activeLessonIdx, setActiveLessonIdx] = useState(0)
  const progressStorageKey = `church-os-course-progress:${user.id}`
  const [completed, setCompleted] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(progressStorageKey) || '{}')
    } catch {
      return {}
    }
  })
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const [c, a] = await Promise.all([api('/records/courses'), api('/records/activities')])
      setCourses(c.records || [])
      setActivities(a.records || [])
    } catch (e) {
      onError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const toggleActivity = (act) => {
    setSelectedActivities((prev) =>
      prev.some((x) => x.id === act.id)
        ? prev.filter((x) => x.id !== act.id)
        : [...prev, { id: act.id, title: act.title }]
    )
  }

  const toggleLessonComplete = (courseId, idx) => {
    const key = `${courseId}:${idx}`
    const next = { ...completed, [key]: !completed[key] }
    setCompleted(next)
    localStorage.setItem(progressStorageKey, JSON.stringify(next))
  }

  const createCourse = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const cleanLessons = lessons.filter((l) => l.title.trim() || l.youtube_url.trim())
      await api('/records/courses', {
        method: 'POST',
        body: JSON.stringify({
          title,
          poster_url: posterUrl.trim(),
          language: language.trim() || 'English',
          youtube_url: cleanLessons[0]?.youtube_url || '',
          lessons: cleanLessons,
          description,
          activities: selectedActivities,
          status: 'Published'
        })
      })
      setTitle('')
      setPosterUrl('')
      setDescription('')
      setLessons([{ title: 'Lesson 1', youtube_url: '', notes: '' }])
      setSelectedActivities([])
      setShowForm(false)
      onToast('Bible course created')
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const courseLessons = activeCourse
    ? activeCourse.lessons?.length
      ? activeCourse.lessons
      : [{ title: activeCourse.title, youtube_url: activeCourse.youtube_url || '', notes: activeCourse.description || '' }]
    : []
  const currentLesson = courseLessons[activeLessonIdx] || courseLessons[0]
  const embedUrl = youtubeEmbedUrl(currentLesson?.youtube_url)
  const doneCount = activeCourse
    ? courseLessons.filter((_, i) => completed[`${activeCourse.id}:${i}`]).length
    : 0
  const progressPct = courseLessons.length ? Math.round((doneCount / courseLessons.length) * 100) : 0

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">LMS · BIBLE COURSES</div>
          <h1>Bible Courses</h1>
          <p>{courses.length} courses with video lessons, progress tracking &amp; activities</p>
        </div>
        {admin && (
          <button type="button" className="primary-button" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Close form' : '＋ Add Bible course'}
          </button>
        )}
      </div>

      {showForm && admin && (
        <form className="panel" onSubmit={createCourse} style={{ padding: 20, marginBottom: 20, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 12px' }}>Create Bible Course</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 12, marginBottom: 12 }}>
            <label>
              Course title
              <input required placeholder="e.g. Foundations of Faith" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              Course poster URL (optional)
              <input placeholder="https://..." value={posterUrl} onChange={(e) => setPosterUrl(e.target.value)} />
            </label>
            <label>
              Language
              <select
                value={['English', 'Telugu'].includes(language) ? language : 'Other'}
                onChange={(e) => setLanguage(e.target.value === 'Other' ? '' : e.target.value)}
              >
                <option value="English">English</option>
                <option value="Telugu">Telugu</option>
                <option value="Other">Other (custom language)</option>
              </select>
            </label>
            {!['English', 'Telugu'].includes(language) && (
              <label>
                Custom language
                <input required placeholder="Enter language..." value={language} onChange={(e) => setLanguage(e.target.value)} />
              </label>
            )}
            <label>
              Description
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What members will learn..." />
            </label>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>Course Lessons ({lessons.length})</strong>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setLessons([...lessons, { title: `Lesson ${lessons.length + 1}`, youtube_url: '', notes: '' }])}
              >
                ＋ Add lesson
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {lessons.map((l, idx) => (
                <div key={idx} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))', gap: 10, alignItems: 'end' }}>
                    <label>
                      Lesson title
                      <input
                        required
                        value={l.title}
                        onChange={(e) => {
                          const next = [...lessons]
                          next[idx] = { ...next[idx], title: e.target.value }
                          setLessons(next)
                        }}
                      />
                    </label>
                    <label>
                      YouTube URL
                      <input
                        placeholder="https://www.youtube.com/watch?v=..."
                        value={l.youtube_url}
                        onChange={(e) => {
                          const next = [...lessons]
                          next[idx] = { ...next[idx], youtube_url: e.target.value }
                          setLessons(next)
                        }}
                      />
                    </label>
                    {lessons.length > 1 && (
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setLessons(lessons.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <label>
                    Lesson text / notes
                    <textarea
                      rows={2}
                      placeholder="Write lesson notes, scripture references, or study points..."
                      value={l.notes || ''}
                      onChange={(e) => {
                        const next = [...lessons]
                        next[idx] = { ...next[idx], notes: e.target.value }
                        setLessons(next)
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
              Include Course Activities ({selectedActivities.length} selected)
            </div>
            <div style={{ maxHeight: 150, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 8, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {activities.length ? (
                activities.map((a) => {
                  const checked = selectedActivities.some((x) => x.id === a.id)
                  return (
                    <label key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, cursor: 'pointer' }}>
                      <input type="checkbox" checked={checked} onChange={() => toggleActivity(a)} style={{ width: 'auto', margin: 0 }} />
                      <span>{a.title}</span>
                    </label>
                  )
                })
              ) : (
                <small style={{ color: 'var(--muted)' }}>No activities created yet.</small>
              )}
            </div>
          </div>
          <button className="primary-button" disabled={busy}>
            {busy ? 'Saving…' : 'Publish course'}
          </button>
        </form>
      )}

      {activeCourse && (
        <section className="panel" style={{ padding: 22, marginBottom: 20, borderRadius: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <span className="eyebrow">COURSE PLAYER · {progressPct}% COMPLETE</span>
              <h2 style={{ margin: '4px 0 0' }}>{activeCourse.title}</h2>
            </div>
            <button type="button" className="secondary-button" onClick={() => setActiveCourse(null)}>
              Close player
            </button>
          </div>
          <div style={{ height: 6, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden', marginBottom: 16 }}>
            <div style={{ width: `${progressPct}%`, height: '100%', background: 'var(--accent)' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: courseLessons.length > 1 ? 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))' : '1fr', gap: 18 }}>
            <div>
              {embedUrl ? (
                <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden', borderRadius: 12, marginBottom: 12 }}>
                  <iframe
                    src={embedUrl}
                    title={currentLesson?.title || activeCourse.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                  />
                </div>
              ) : (
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>No YouTube video attached to this lesson.</p>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <strong style={{ fontSize: 15 }}>{currentLesson?.title}</strong>
                <button
                  type="button"
                  className={completed[`${activeCourse.id}:${activeLessonIdx}`] ? 'secondary-button' : 'primary-button'}
                  onClick={() => toggleLessonComplete(activeCourse.id, activeLessonIdx)}
                >
                  {completed[`${activeCourse.id}:${activeLessonIdx}`] ? '✓ Completed' : 'Mark Lesson Complete'}
                </button>
              </div>
              {currentLesson?.notes && (
                <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'var(--surface-2)', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                  {currentLesson.notes}
                </div>
              )}
              {activeCourse.description && <p style={{ margin: '10px 0 0', color: 'var(--muted)', fontSize: 14 }}>{activeCourse.description}</p>}
            </div>

            {courseLessons.length > 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13 }}>Lessons ({courseLessons.length})</strong>
                {courseLessons.map((l, i) => {
                  const isDone = !!completed[`${activeCourse.id}:${i}`]
                  const isCurrent = i === activeLessonIdx
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveLessonIdx(i)}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: `1px solid ${isCurrent ? 'var(--accent)' : 'var(--line)'}`,
                        background: isCurrent ? 'var(--accent-soft)' : 'var(--surface)',
                        color: 'var(--ink)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: isCurrent ? 700 : 500 }}>{l.title}</span>
                      {isDone && <span style={{ fontSize: 12, color: 'var(--accent)' }}>✓</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {(activeCourse.activities || []).length > 0 && (
            <div style={{ paddingTop: 12, marginTop: 14, borderTop: '1px solid var(--line)' }}>
              <strong style={{ fontSize: 13 }}>Course Activities:</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {activeCourse.activities.map((a) => (
                  <button key={a.id} type="button" className="secondary-button" onClick={() => onNavigate('activities')}>
                    {a.title} →
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {courses.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(270px, 100%), 1fr))', gap: 16 }}>
          {courses.map((c) => {
            const count = c.lessons?.length || (c.youtube_url ? 1 : 0)
            return (
              <div key={c.id} className="panel" style={{ padding: 0, overflow: 'hidden', borderRadius: 14, display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{
                    height: 140,
                    background: c.poster_url
                      ? `url(${c.poster_url}) center/cover no-repeat`
                      : "url('/art/scripture.webp') center 60% / cover",
                    display: 'flex',
                    alignItems: 'flex-end',
                    padding: 12
                  }}
                >
                  <span className="eyebrow" style={{ background: 'rgba(15,23,42,0.72)', color: '#fff', padding: '4px 8px', borderRadius: 6 }}>
                    {count} {count === 1 ? 'LESSON' : 'LESSONS'}{c.language ? ` · ${c.language.toUpperCase()}` : ''}
                  </span>
                </div>
                <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  <h3 style={{ margin: 0 }}>{c.title}</h3>
                  {c.description && <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{c.description}</p>}
                  {(c.activities || []).length > 0 && (
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      <b>Activities:</b> {c.activities.map((a) => a.title).join(', ')}
                    </div>
                  )}
                  <button
                    type="button"
                    className="primary-button"
                    style={{ marginTop: 'auto' }}
                    onClick={() => {
                      setActiveCourse(c)
                      setActiveLessonIdx(0)
                    }}
                  >
                    Open Course →
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="empty-card">
          <div className="empty-icon"><pageInfo.courses.Icon size={25}/></div>
          <h3>No Bible courses yet</h3>
          <p>Admins can add a Bible course with multiple YouTube video lessons and linked activities.</p>
        </div>
      )}
    </>
  )
}

function BranchesView({ admin, onToast, onError }) {
  const [branches, setBranches] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [branchName, setBranchName] = useState('')
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [created, setCreated] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = () => {
    api('/records/branches')
      .then((d) => setBranches(d.records || []))
      .catch((e) => onError(e.message))
  }

  useEffect(() => {
    load()
  }, [])

  const createBranch = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          church: branchName.trim(),
          name: adminName.trim(),
          email: adminEmail.trim().toLowerCase(),
          password: adminPassword
        })
      })
      const d = await r.json()
      if (!r.ok) throw Error(d.error || 'Could not create branch church')
      const slug = branchName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      await api('/records/branches', {
        method: 'POST',
        body: JSON.stringify({
          title: branchName.trim(),
          slug,
          admin_email: adminEmail.trim().toLowerCase(),
          status: 'Active',
          description: `Admin: ${adminName.trim()} (${adminEmail.trim().toLowerCase()}) · Visitor URL: /c/${slug}`
        })
      })
      setCreated({
        branchName: branchName.trim(),
        slug,
        adminEmail: adminEmail.trim().toLowerCase(),
        adminPassword
      })
      setBranchName('')
      setAdminName('')
      setAdminEmail('')
      setAdminPassword('')
      setShowForm(false)
      onToast('Branch church workspace created')
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">MULTI-SITE · BRANCHES</div>
          <h1>Branches</h1>
          <p>Create independent branch churches—each with its own Admin Panel and Visitor Homepage.</p>
        </div>
        {admin && (
          <button type="button" className="primary-button" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Close form' : '＋ Create branch church'}
          </button>
        )}
      </div>

      {created && (
        <div className="panel" style={{ padding: 20, marginBottom: 20, borderRadius: 14, border: '1px solid var(--accent)' }}>
          <span className="eyebrow">BRANCH CHURCH READY</span>
          <h3 style={{ margin: '6px 0 8px' }}>{created.branchName}</h3>
          <p style={{ margin: '0 0 6px', fontSize: 13 }}>
            <b>Admin Panel Login:</b> {window.location.origin}/admin · Email: <code>{created.adminEmail}</code> · Password: <code>{created.adminPassword}</code>
          </p>
          <p style={{ margin: '0 0 12px', fontSize: 13 }}>
            <b>Visitor Homepage:</b>{' '}
            <a href={`/c/${created.slug}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              {window.location.origin}/c/{created.slug} ↗
            </a>
          </p>
          <button type="button" className="secondary-button" onClick={() => setCreated(null)}>
            Dismiss
          </button>
        </div>
      )}

      {showForm && admin && (
        <form className="panel" onSubmit={createBranch} style={{ padding: 20, marginBottom: 20, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 12px' }}>Create New Branch Church</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 12, marginBottom: 14 }}>
            <label>
              Branch church name
              <input required placeholder="e.g. CAY North Campus" value={branchName} onChange={(e) => setBranchName(e.target.value)} />
            </label>
            <label>
              Branch admin name
              <input required placeholder="Full name" value={adminName} onChange={(e) => setAdminName(e.target.value)} />
            </label>
            <label>
              Branch admin email
              <input required type="email" placeholder="branch@church.com" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
            </label>
            <label>
              Branch admin password (min 8 chars)
              <input required type="password" minLength={8} value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} />
            </label>
          </div>
          <button className="primary-button" disabled={busy}>
            {busy ? 'Creating…' : 'Create branch church →'}
          </button>
        </form>
      )}

      {branches.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(270px, 100%), 1fr))', gap: 16 }}>
          {branches.map((b) => (
            <div key={b.id} className="panel" style={{ padding: 18, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="eyebrow">BRANCH CHURCH</span>
              <h3 style={{ margin: 0 }}>{b.title}</h3>
              {b.description && <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{b.description}</p>}
              {b.slug && (
                <a
                  href={`/c/${b.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="secondary-button"
                  style={{ textDecoration: 'none', textAlign: 'center', marginTop: 'auto' }}
                >
                  Open Visitor Homepage ↗
                </a>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-card">
          <h3>No branch churches yet</h3>
          <p>Create a branch church to give it its own Admin Panel and Visitor Homepage.</p>
        </div>
      )}
    </>
  )
}

function GroupsChatView({ user, admin, onToast, onError }) {
  const [groups, setGroups] = useState([])
  const [members, setMembers] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [selectedMembers, setSelectedMembers] = useState([])
  const [activeGroup, setActiveGroup] = useState(null)
  const [msgText, setMsgText] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const g = await api('/records/groups')
      const list = g.records || []
      setGroups(list)
      if (admin) {
        const m = await api('/records/members')
        setMembers(m.records || [])
      }
      if (activeGroup) {
        const updated = list.find((x) => x.id === activeGroup.id)
        if (updated) setActiveGroup(updated)
      }
    } catch (e) {
      onError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const toggleMember = (m) => {
    setSelectedMembers((prev) =>
      prev.some((x) => x.id === m.id)
        ? prev.filter((x) => x.id !== m.id)
        : [...prev, { id: m.id, title: m.title }]
    )
  }

  const createGroup = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/records/groups', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          members: selectedMembers,
          messages: [],
          status: 'Active'
        })
      })
      setTitle('')
      setDescription('')
      setSelectedMembers([])
      setShowForm(false)
      onToast('Group created')
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const sendMessage = async (e) => {
    e.preventDefault()
    if (!activeGroup || !msgText.trim()) return
    setBusy(true)
    try {
      const res = await api(`/groups/${activeGroup.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: msgText })
      })
      setMsgText('')
      setActiveGroup({ ...activeGroup, messages: res.messages })
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">CHURCH COMMUNITY · GROUPS</div>
          <h1>Groups</h1>
          <p>Create church groups, add members, and chat together.</p>
        </div>
        {admin && (
          <button type="button" className="primary-button" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Close form' : '＋ Create group'}
          </button>
        )}
      </div>

      {showForm && admin && (
        <form className="panel" onSubmit={createGroup} style={{ padding: 20, marginBottom: 20, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 12px' }}>Create New Group</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 12, marginBottom: 12 }}>
            <label>
              Group name
              <input required placeholder="e.g. Worship Team, Youth Ideas" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              Description
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What this group is about..." />
            </label>
          </div>
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
              Add members ({selectedMembers.length} selected)
            </div>
            <div style={{ maxHeight: 150, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 8, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {members.map((m) => {
                const checked = selectedMembers.some((x) => x.id === m.id)
                return (
                  <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, cursor: 'pointer' }}>
                    <input type="checkbox" checked={checked} onChange={() => toggleMember(m)} style={{ width: 'auto', margin: 0 }} />
                    <span>{m.title}</span>
                  </label>
                )
              })}
            </div>
          </div>
          <button className="primary-button" disabled={busy}>
            {busy ? 'Creating…' : 'Create group'}
          </button>
        </form>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: activeGroup ? 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))' : '1fr', gap: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(250px, 100%), 1fr))', gap: 14, alignContent: 'start' }}>
          {groups.length ? (
            groups.map((g) => (
              <div
                key={g.id}
                className="panel"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  border: activeGroup?.id === g.id ? '2px solid var(--accent)' : '1px solid var(--line)',
                  cursor: 'pointer'
                }}
                onClick={() => setActiveGroup(g)}
              >
                <span className="eyebrow">{(g.members || []).length} MEMBERS</span>
                <h3 style={{ margin: '6px 0 6px' }}>{g.title}</h3>
                {g.description && <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--muted)' }}>{g.description}</p>}
                <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>
                  Open group chat ({(g.messages || []).length}) →
                </div>
              </div>
            ))
          ) : (
            <div className="empty-card">
              <div className="empty-icon"><pageInfo.groups.Icon size={25}/></div>
              <h3>No groups yet</h3>
              <p>Admins can create a group and add members to start chatting.</p>
            </div>
          )}
        </div>

        {activeGroup && (
          <div className="modal-backdrop">
            <div className="modal" style={{ width: 'min(720px, 95vw)', maxHeight: '90vh', overflowY: 'auto' }}>
              <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
              <div>
                <h3 style={{ margin: 0 }}>{activeGroup.title}</h3>
                <small style={{ color: 'var(--muted)' }}>
                  {(activeGroup.members || []).map((m) => m.title).join(', ') || 'All church members'}
                </small>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    window.open(
                      `https://meet.jit.si/ChristianAssemblies-${activeGroup.id}`,
                      '_blank',
                      'noopener,noreferrer'
                    )
                  }
                >
                  📹 Video Call
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    window.open(
                      `https://meet.jit.si/ChristianAssemblies-${activeGroup.id}#config.startWithVideoMuted=true`,
                      '_blank',
                      'noopener,noreferrer'
                    )
                  }
                >
                  🎧 Audio Call
                </button>
                {(activeGroup.messages || []).length > 0 && (
                  <>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() =>
                        downloadAsPdf(
                          `${activeGroup.title} — Messages`,
                          (activeGroup.messages || []).map((m) => ({
                            title: m.sender,
                            status: m.role || 'Member',
                            description: m.text,
                            updated_at: m.created_at
                          }))
                        )
                      }
                    >
                      Download PDF
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() =>
                        downloadAsWord(
                          `${activeGroup.title} — Messages`,
                          (activeGroup.messages || []).map((m) => ({
                            title: m.sender,
                            status: m.role || 'Member',
                            description: m.text,
                            updated_at: m.created_at
                          }))
                        )
                      }
                    >
                      Download Word
                    </button>
                  </>
                )}
                <button type="button" className="secondary-button" onClick={() => setActiveGroup(null)}>
                  Close
                </button>
              </div>
            </div>
            <div style={{ maxHeight: 360, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, padding: '6px 0' }}>
              {(activeGroup.messages || []).length ? (
                (activeGroup.messages || []).map((msg) => {
                  const isMe = msg.sender === user.name
                  return (
                    <div
                      key={msg.id}
                      style={{
                        alignSelf: isMe ? 'flex-end' : 'flex-start',
                        maxWidth: '80%',
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: isMe ? 'var(--accent)' : 'var(--surface-2)',
                        color: isMe ? 'var(--on-accent)' : 'var(--ink)'
                      }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 3, opacity: 0.85 }}>
                        {msg.sender} · {msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </div>
                      <div style={{ fontSize: 14, lineHeight: 1.45 }}>{msg.text}</div>
                    </div>
                  )
                })
              ) : (
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>No messages yet. Say hello or share an idea!</p>
              )}
            </div>
            <form onSubmit={sendMessage} style={{ display: 'flex', gap: 8 }}>
              <input
                required
                placeholder="Type a message..."
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                style={{ flex: 1 }}
              />
              <button className="primary-button" disabled={busy}>
                Send
              </button>
            </form>
              </section>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

function SundaySchoolTeacherView({ user, admin, onNavigate, onToast, onError }) {
  const [requests, setRequests] = useState([])
  const [name, setName] = useState(user?.name || '')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => {
    api('/records/volunteers')
      .then((d) => setRequests((d.records || []).filter((r) => r.role_type === 'Sunday School Teacher')))
      .catch(() => {})
  }

  useEffect(() => {
    load()
  }, [])

  const apply = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/records/volunteers', {
        method: 'POST',
        body: JSON.stringify({
          title: name.trim(),
          phone: phone.trim(),
          role_type: 'Sunday School Teacher',
          status: 'Pending',
          description: notes.trim() || 'Applied to become a Sunday School Teacher'
        })
      })
      setPhone('')
      setNotes('')
      onToast('Application submitted! Our church team will call you soon.')
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const approveTeacher = async (r) => {
    try {
      await api(`/records/volunteers/${r.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...r, status: 'Approved Teacher' })
      })
      onToast(`${r.title} approved as Sunday School Teacher`)
      load()
    } catch (err) {
      onError(err.message)
    }
  }

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">CHILDREN MINISTRY · SUNDAY SCHOOL</div>
          <h1>Become a Sunday School Teacher</h1>
          <p>Apply to teach and guide children in their spiritual growth.</p>
        </div>
        <button type="button" className="secondary-button" onClick={() => onNavigate('activities')}>
          Open Kid Activities →
        </button>
      </div>

      <form className="panel" onSubmit={apply} style={{ padding: 24, marginBottom: 20, borderRadius: 16 }}>
        <span className="eyebrow">APPLICATION FORM</span>
        <h3 style={{ margin: '4px 0 16px' }}>Teacher Application</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 16, marginBottom: 16 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
            <span>Your name</span>
            <input
              required
              style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)', boxSizing: 'border-box' }}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
            <span>Phone number</span>
            <input
              required
              type="tel"
              placeholder="Enter your phone number"
              style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)', boxSizing: 'border-box' }}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600, marginBottom: 18 }}>
          <span>Notes / Availability (optional)</span>
          <input
            placeholder="e.g. Available Sundays, love teaching kids"
            style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)', boxSizing: 'border-box' }}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        <button className="primary-button" disabled={busy} style={{ padding: '11px 22px' }}>
          {busy ? 'Submitting…' : 'Submit application →'}
        </button>
      </form>

      {admin && (
        <div className="records-table-wrap">
          <table className="records-table">
            <thead>
              <tr>
                <th>APPLICANT</th>
                <th>PHONE</th>
                <th>STATUS</th>
                <th style={{ textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {requests.length ? (
                requests.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <b>{r.title}</b>
                      {r.description && <small>{r.description}</small>}
                    </td>
                    <td>{r.phone || '—'}</td>
                    <td><span className="record-status">{r.status}</span></td>
                    <td className="row-actions">
                      {r.status !== 'Approved Teacher' && (
                        <button type="button" onClick={() => approveTeacher(r)}>
                          Approve as Teacher
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                    No Sunday School teacher applications yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function PastoralCareView({ churchName, onToast, onError }) {
  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]
  const [month, setMonth] = useState(MONTHS[new Date().getMonth()])
  const [careTab, setCareTab] = useState('All')
  const [families, setFamilies] = useState([])
  const [members, setMembers] = useState([])
  const [kidsYouth, setKidsYouth] = useState([])
  const [visits, setVisits] = useState([])
  const [interviewTarget, setInterviewTarget] = useState(null)
  const [growth, setGrowth] = useState('')
  const [challenges, setChallenges] = useState('')
  const [guidance, setGuidance] = useState('')
  const [notes, setNotes] = useState('')
  const [visitStatus, setVisitStatus] = useState('Completed')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const [f, m, ky, v] = await Promise.all([
        api('/records/families'),
        api('/records/members'),
        api('/records/children'),
        api('/records/pastoral_care')
      ])
      setFamilies(f.records || [])
      setMembers(m.records || [])
      setKidsYouth(ky.records || [])
      setVisits(v.records || [])
    } catch (e) {
      onError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const findVisit = (targetType, targetId) =>
    visits.find((v) => v.month === month && v.target_type === targetType && v.target_id === targetId)

  const openInterview = (targetType, item) => {
    const existing = findVisit(targetType, item.id)
    setInterviewTarget({ targetType, item, existing })
    setGrowth(existing?.spiritual_growth || '')
    setChallenges(existing?.emotional_challenges || '')
    setGuidance(existing?.biblical_guidance || '')
    setNotes(existing?.pastor_notes || '')
    setVisitStatus(existing?.status || 'Completed')
  }

  const saveInterview = async (e) => {
    e.preventDefault()
    if (!interviewTarget) return
    setBusy(true)
    const { targetType, item, existing } = interviewTarget
    const summary = [
      growth && `Growth: ${growth}`,
      challenges && `Challenges: ${challenges}`,
      guidance && `Biblical Guidance: ${guidance}`,
      notes && `Notes: ${notes}`
    ]
      .filter(Boolean)
      .join(' · ')
    const payload = {
      title: `${item.title} (${month})`,
      target_type: targetType,
      target_id: item.id,
      month,
      status: visitStatus,
      spiritual_growth: growth,
      emotional_challenges: challenges,
      biblical_guidance: guidance,
      pastor_notes: notes,
      description: summary || `Monthly pastoral visit / interview for ${targetType}: ${item.title}`
    }
    try {
      if (existing) {
        await api(`/records/pastoral_care/${existing.id}`, {
          method: 'PUT',
          body: JSON.stringify({ ...existing, ...payload })
        })
      } else {
        await api('/records/pastoral_care', {
          method: 'POST',
          body: JSON.stringify(payload)
        })
      }
      onToast(`${item.title} interview saved (${visitStatus})`)
      setInterviewTarget(null)
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const completedFamilies = families.filter((f) => findVisit('Family', f.id)?.status === 'Completed').length
  const completedMembers = members.filter((m) => findVisit('Member', m.id)?.status === 'Completed').length
  const monthVisits = visits.filter((v) => v.month === month)

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">ADMIN ONLY · MONTHLY VISITS</div>
          <h1>Pastoral Care</h1>
          <p>
            {month}: {completedFamilies}/{families.length} families visited · {completedMembers}/{members.length} members visited
          </p>
        </div>
        <div className="module-actions">
          <button
            type="button"
            className={careTab === 'All' ? 'primary-button' : 'secondary-button'}
            onClick={() => setCareTab('All')}
          >
            All (Families &amp; Members)
          </button>
          <button
            type="button"
            className={careTab === 'KidsYouth' ? 'primary-button' : 'secondary-button'}
            onClick={() => setCareTab('KidsYouth')}
          >
            Kids &amp; Youth
          </button>
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            style={{
              border: '1px solid var(--line)',
              borderRadius: 8,
              padding: '8px 10px',
              background: 'var(--surface)',
              color: 'var(--ink)',
              fontSize: 13
            }}
          >
            {MONTHS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          {monthVisits.length > 0 && (
            <>
              <button type="button" className="secondary-button" onClick={() => downloadAsPdf(`Pastoral Care — ${month}`, monthVisits, churchName)}>
                Download PDF
              </button>
              <button type="button" className="secondary-button" onClick={() => downloadAsWord(`Pastoral Care — ${month}`, monthVisits, churchName)}>
                Download Word
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 20 }}>
        <section className="panel" style={{ padding: 20, borderRadius: 14 }}>
          <span className="eyebrow">FAMILIES ({completedFamilies}/{families.length})</span>
          <h3 style={{ margin: '6px 0 12px' }}>Monthly Family Visits</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {families.length ? (
              families.map((f) => {
                const done = findVisit('Family', f.id)?.status === 'Completed'
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => openInterview('Family', f)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: `1px solid ${done ? 'var(--accent)' : 'var(--line)'}`,
                      background: done ? 'var(--accent-soft)' : 'var(--surface)',
                      color: 'var(--ink)',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 14 }}>{f.title}</strong>
                      {f.members?.length > 0 && (
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          {f.members.map((m) => m.title).join(', ')}
                        </div>
                      )}
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: done ? 'var(--accent)' : 'var(--muted)' }}>
                      {done ? '✓ Completed' : 'Mark Visited'}
                    </span>
                  </button>
                )
              })
            ) : (
              <p style={{ color: 'var(--muted)', fontSize: 13 }}>No families added yet.</p>
            )}
          </div>
        </section>

        <section className="panel" style={{ padding: 20, borderRadius: 14 }}>
          <span className="eyebrow">MEMBERS ({completedMembers}/{members.length})</span>
          <h3 style={{ margin: '6px 0 12px' }}>Monthly Member Visits</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {members.length ? (
              members.map((m) => {
                const done = findVisit('Member', m.id)?.status === 'Completed'
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => openInterview('Member', m)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: `1px solid ${done ? 'var(--accent)' : 'var(--line)'}`,
                      background: done ? 'var(--accent-soft)' : 'var(--surface)',
                      color: 'var(--ink)',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 14 }}>{m.title}</strong>
                      {m.phone && <div style={{ fontSize: 12, color: 'var(--muted)' }}>{m.phone}</div>}
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: done ? 'var(--accent)' : 'var(--muted)' }}>
                      {done ? '✓ Completed' : 'Mark Visited'}
                    </span>
                  </button>
                )
              })
            ) : (
              <p style={{ color: 'var(--muted)', fontSize: 13 }}>No members added yet.</p>
            )}
          </div>
        </section>
      </div>

      {interviewTarget && (
        <ModalLayer label="Pastoral care" onClose={() => setInterviewTarget(null)}>
          <form className="modal sermon-form" onSubmit={saveInterview}>
            <div className="modal-top">
              <div>
                <span className="eyebrow">PASTORAL INTERVIEW · {month.toUpperCase()}</span>
                <h2>{interviewTarget.item.title}</h2>
                <p>{interviewTarget.targetType} monthly visit &amp; spiritual check-in</p>
              </div>
              <button type="button" className="close-button" aria-label="Close" onClick={() => setInterviewTarget(null)}>
                ×
              </button>
            </div>
            <label>
              Spiritual growth this month
              <textarea
                rows={2}
                placeholder="How have they grown in prayer, Word, and fellowship this month?"
                value={growth}
                onChange={(e) => setGrowth(e.target.value)}
              />
            </label>
            <label>
              Emotional challenges / disturbances
              <textarea
                rows={2}
                placeholder="Any anxiety, family stress, grief, or burdens they are facing..."
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
              />
            </label>
            <label>
              Biblical guidance &amp; encouragement
              <textarea
                rows={2}
                placeholder="Scripture shared and how to overcome challenges according to the Bible..."
                value={guidance}
                onChange={(e) => setGuidance(e.target.value)}
              />
            </label>
            <label>
              Pastor&apos;s prayer &amp; follow-up notes
              <textarea
                rows={2}
                placeholder="Prayer points and follow-up actions..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
            <label>
              Meeting status
              <select value={visitStatus} onChange={(e) => setVisitStatus(e.target.value)}>
                <option value="Completed">Completed</option>
                <option value="Pending">Pending</option>
              </select>
            </label>
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setInterviewTarget(null)}>
                Cancel
              </button>
              <button className="primary-button" disabled={busy}>
                {busy ? 'Saving…' : 'Save interview'}
              </button>
            </div>
          </form>
        </ModalLayer>
      )}
    </>
  )
}

function MinistriesView({ admin, onToast, onError }) {
  const [ministries, setMinistries] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [schedule, setSchedule] = useState('Every Week · ')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [activeMinistry, setActiveMinistry] = useState(null)
  const [noteTitle, setNoteTitle] = useState('')
  const [noteDate, setNoteDate] = useState(new Date().toISOString().slice(0, 10))
  const [noteBody, setNoteBody] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const d = await api('/records/ministries')
      const list = d.records || []
      setMinistries(list)
      if (activeMinistry) {
        const updated = list.find((x) => x.id === activeMinistry.id)
        if (updated) setActiveMinistry(updated)
      }
    } catch (e) {
      onError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const createMinistry = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/records/ministries', {
        method: 'POST',
        body: JSON.stringify({
          title,
          schedule,
          location,
          description,
          notes: [],
          status: 'Active'
        })
      })
      setTitle('')
      setSchedule('Every Week · ')
      setLocation('')
      setDescription('')
      setShowForm(false)
      onToast('Ministry created')
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const addWeeklyNote = async (e) => {
    e.preventDefault()
    if (!activeMinistry || !noteTitle.trim()) return
    setBusy(true)
    try {
      const nextNotes = [
        { id: crypto.randomUUID(), title: noteTitle.trim(), date: noteDate, body: noteBody.trim() },
        ...(activeMinistry.notes || [])
      ]
      await api(`/records/ministries/${activeMinistry.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...activeMinistry, notes: nextNotes })
      })
      setNoteTitle('')
      setNoteBody('')
      onToast('Weekly sermon / note added')
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">WEEKLY FELLOWSHIP · MINISTRIES</div>
          <h1>Ministries</h1>
          <p>Weekly neighborhood &amp; ministry gatherings with sermon notes and updates.</p>
        </div>
        {admin && (
          <button type="button" className="primary-button" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Close form' : '＋ Create ministry'}
          </button>
        )}
      </div>

      {showForm && admin && (
        <form className="panel" onSubmit={createMinistry} style={{ padding: 20, marginBottom: 20, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 12px' }}>Create Ministry</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 12, marginBottom: 12 }}>
            <label>
              Ministry name
              <input required placeholder="e.g. Eastside Weekly Fellowship" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              Weekly meeting day &amp; time
              <input placeholder="e.g. Every Thursday · 7:00 PM" value={schedule} onChange={(e) => setSchedule(e.target.value)} />
            </label>
            <label>
              Location
              <input placeholder="e.g. Community Hall / Home" value={location} onChange={(e) => setLocation(e.target.value)} />
            </label>
          </div>
          <label style={{ display: 'block', marginBottom: 14 }}>
            Description
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Purpose and focus of this weekly gathering..." />
          </label>
          <button className="primary-button" disabled={busy}>
            {busy ? 'Creating…' : 'Create ministry'}
          </button>
        </form>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: activeMinistry ? 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))' : '1fr', gap: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px, 100%), 1fr))', gap: 14, alignContent: 'start' }}>
          {ministries.length ? (
            ministries.map((m) => (
              <div
                key={m.id}
                className="panel"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  border: activeMinistry?.id === m.id ? '2px solid var(--accent)' : '1px solid var(--line)',
                  cursor: 'pointer'
                }}
                onClick={() => setActiveMinistry(m)}
              >
                <span className="eyebrow">{m.schedule || 'WEEKLY MEETING'}</span>
                <h3 style={{ margin: '6px 0 6px' }}>{m.title}</h3>
                {m.location && <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>📍 {m.location}</div>}
                {m.description && <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--muted)' }}>{m.description}</p>}
                <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>
                  Open sermon &amp; meeting notes ({(m.notes || []).length}) →
                </div>
              </div>
            ))
          ) : (
            <div className="empty-card">
              <div className="empty-icon"><pageInfo.ministries.Icon size={25}/></div>
              <h3>No ministries yet</h3>
              <p>Admins can create a ministry and add weekly sermon notes.</p>
            </div>
          )}
        </div>

        {activeMinistry && (
          <section className="panel" style={{ padding: 20, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
              <div>
                <span className="eyebrow">{activeMinistry.schedule || 'WEEKLY MEETING'}</span>
                <h3 style={{ margin: '4px 0 0' }}>{activeMinistry.title}</h3>
              </div>
              <button type="button" className="secondary-button" onClick={() => setActiveMinistry(null)}>
                Close
              </button>
            </div>

            {admin && (
              <form onSubmit={addWeeklyNote} style={{ padding: 14, borderRadius: 10, background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <strong style={{ fontSize: 13 }}>Add Weekly Sermon / Meeting Note</strong>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
                  <input required placeholder="Sermon / Topic title" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} />
                  <input type="date" value={noteDate} onChange={(e) => setNoteDate(e.target.value)} />
                </div>
                <textarea rows={3} placeholder="Write sermon points, scripture, or meeting notes..." value={noteBody} onChange={(e) => setNoteBody(e.target.value)} />
                <button className="primary-button" disabled={busy} style={{ alignSelf: 'flex-start' }}>
                  {busy ? 'Saving…' : '＋ Add weekly note'}
                </button>
              </form>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(activeMinistry.notes || []).length ? (
                (activeMinistry.notes || []).map((n) => (
                  <div key={n.id} style={{ padding: 14, borderRadius: 10, border: '1px solid var(--line)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                      <strong>{n.title}</strong>
                      <span>{n.date}</span>
                    </div>
                    {n.body && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{n.body}</p>}
                  </div>
                ))
              ) : (
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>No weekly sermon notes added yet.</p>
              )}
            </div>
          </section>
        )}
      </div>
    </>
  )
}

function ChildrenYouthView({ initialGroup, admin, onToast, onError }) {
  const [dashTab, setDashTab] = useState(initialGroup)
  const [records, setRecords] = useState([])
  const [stories, setStories] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [showStoryForm, setShowStoryForm] = useState(false)
  const [editingStudent, setEditingStudent] = useState(null)
  const [title, setTitle] = useState('')
  const [grade, setGrade] = useState('')
  const [duties, setDuties] = useState('')
  const [studentMemberId, setStudentMemberId] = useState('')
  const [familyId, setFamilyId] = useState('')
  const [teacherUserId, setTeacherUserId] = useState('')
  const [assignmentOptions, setAssignmentOptions] = useState({ members: [], families: [] })
  const [storyTitle, setStoryTitle] = useState('')
  const [storyPoints, setStoryPoints] = useState('')
  const [activityPrompt, setActivityPrompt] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const [c, a, options] = await Promise.all([
        api('/records/children'),
        api('/records/activities'),
        api('/nextgen/options')
      ])
      setRecords(c.records || [])
      setStories((a.records || []).filter((x) => x.nextgen_group === 'Children' || x.nextgen_group === 'Youth'))
      setAssignmentOptions({ members: options.members || [], families: options.families || [] })
    } catch (e) {
      onError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const saveStudent = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const payload = {
        title,
        group_type: dashTab,
        student_member_id: studentMemberId,
        family_id: familyId,
        teacher_user_id: teacherUserId,
        grade,
        duties,
        status: 'Active',
        description: [grade && `Grade: ${grade}`, duties].filter(Boolean).join(' · ')
      }
      await api(editingStudent ? `/records/children/${editingStudent.id}` : '/records/children', {
        method: editingStudent ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      })
      setTitle('')
      setGrade('')
      setDuties('')
      setStudentMemberId('')
      setFamilyId('')
      setTeacherUserId('')
      setEditingStudent(null)
      setShowForm(false)
      onToast(editingStudent ? `${dashTab} assignment updated` : `${dashTab} record added`)
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const saveStoryActivity = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const points = storyPoints
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
      if (!points.length) {
        onError('Add at least 1 story point before publishing.')
        return
      }
      await api('/records/activities', {
        method: 'POST',
        body: JSON.stringify({
          title: storyTitle.trim(),
          category: dashTab === 'Youth' ? 'Youth' : 'Children',
          nextgen_group: dashTab,
          story_points: points,
          activity_prompt: activityPrompt.trim(),
          questions: [{ id: 'response', question: activityPrompt.trim(), required: true }],
          status: 'Published',
          description: activityPrompt.trim()
        })
      })
      setStoryTitle('')
      setStoryPoints('')
      setActivityPrompt('')
      setShowStoryForm(false)
      onToast(`${dashTab} Story & Activity published`)
      load()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const openStudentForm = (record = null) => {
    setEditingStudent(record)
    setTitle(record?.title || '')
    setGrade(record?.grade || '')
    setDuties(record?.duties || '')
    setStudentMemberId(record?.student_member_id || '')
    setFamilyId(record?.family_id || '')
    setTeacherUserId(record?.teacher_user_id || '')
    setShowForm(true)
  }

  const list = records.filter((r) => (r.group_type || 'Children') === dashTab)
  const tabStories = stories.filter((s) => s.nextgen_group === dashTab)
  const studentAccounts = assignmentOptions.members.filter(member => ['Kid', 'Young Person'].includes(member.category))
  const availableFamilies = assignmentOptions.families.filter(family =>
    !studentMemberId || family.members.some(member => member.id === studentMemberId)
  )
  const teacherAccounts = assignmentOptions.members.filter(member => member.id !== studentMemberId && member.category !== 'Kid')

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">NEXTGEN · {dashTab.toUpperCase()} DASHBOARD</div>
          <h1>{dashTab === 'Youth' ? 'Youth Dashboard (8th–12th+)' : 'Kids Dashboard (Up to 7th Grade)'}</h1>
          <p>10-point Bible story &amp; activity on one page, with assigned teachers and parent visibility.</p>
        </div>
        <div className="module-actions">
          {admin && (
            <>
              <label style={{ margin: 0 }}>
                Manage group
                <select aria-label="Manage group" value={dashTab} onChange={(event) => setDashTab(event.target.value)}>
                  <option value="Children">Kids</option>
                  <option value="Youth">Youth</option>
                </select>
              </label>
              <button type="button" className="secondary-button" onClick={() => setShowStoryForm(!showStoryForm)}>
                {showStoryForm ? 'Close story form' : '＋ Add Story & Activity'}
              </button>
              <button type="button" className="primary-button" onClick={() => showForm ? setShowForm(false) : openStudentForm()}>
                {showForm ? 'Close' : `＋ Add ${dashTab === 'Youth' ? 'Youth' : 'Kid'}`}
              </button>
            </>
          )}
        </div>
      </div>

      {showStoryForm && admin && (
        <form className="panel" onSubmit={saveStoryActivity} style={{ padding: 20, marginBottom: 20, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 12px' }}>Add {dashTab} 10-Point Story &amp; Activity</h3>
          <label style={{ display: 'block', marginBottom: 10 }}>
            Story title
            <input required placeholder="e.g. David and Goliath" value={storyTitle} onChange={(e) => setStoryTitle(e.target.value)} />
          </label>
          <label style={{ display: 'block', marginBottom: 10 }}>
            Story points (up to 10, one per line)
            <textarea
              required
              rows={6}
              placeholder={'1. ...\n2. ...\n3. ...'}
              value={storyPoints}
              onChange={(e) => setStoryPoints(e.target.value)}
            />
          </label>
          <label style={{ display: 'block', marginBottom: 14 }}>
            Activity question / task after the story
            <input required placeholder="What did you learn from this story?" value={activityPrompt} onChange={(e) => setActivityPrompt(e.target.value)} />
          </label>
          <button className="primary-button" disabled={busy}>
            {busy ? 'Publishing…' : 'Publish Story & Activity'}
          </button>
        </form>
      )}

      {showForm && admin && (
        <form className="panel" onSubmit={saveStudent} style={{ padding: 20, marginBottom: 20, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 12px' }}>{editingStudent ? 'Assign' : 'Add'} {dashTab} Member</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))', gap: 12, marginBottom: 12 }}>
            <label>
              Child name
              <input required placeholder="Full name" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              Grade
              <input placeholder={dashTab === 'Youth' ? 'e.g. 9th Grade' : 'e.g. 4th Grade'} value={grade} onChange={(e) => setGrade(e.target.value)} />
            </label>
            <label>
              Child login
              <select required value={studentMemberId} onChange={(e) => {
                const nextId = e.target.value
                setStudentMemberId(nextId)
                if (!assignmentOptions.families.some(family => family.id === familyId && family.members.some(member => member.id === nextId))) setFamilyId('')
                const selected = studentAccounts.find(member => member.id === nextId)
                if (selected) setTitle(selected.title)
              }}>
                <option value="">Select a child member account</option>
                {studentAccounts.map(member => <option key={member.id} value={member.id}>{member.title} · {member.category}</option>)}
              </select>
            </label>
            <label>
              Family
              <select required value={familyId} onChange={(e) => setFamilyId(e.target.value)}>
                <option value="">Select the child’s family</option>
                {availableFamilies.map(family => <option key={family.id} value={family.id}>{family.title}</option>)}
              </select>
            </label>
            <label>
              Assigned {dashTab === 'Youth' ? 'youth leader' : 'Sunday school teacher'}
              <select required value={teacherUserId} onChange={(e) => setTeacherUserId(e.target.value)}>
                <option value="">Select a teacher account</option>
                {teacherAccounts.map(member => <option key={member.id} value={member.user_id}>{member.title}</option>)}
              </select>
            </label>
          </div>
          <label style={{ display: 'block', marginBottom: 14 }}>
            Duties &amp; Implements
            <input placeholder="e.g. Memory verses, worship team..." value={duties} onChange={(e) => setDuties(e.target.value)} />
          </label>
          <button className="primary-button" disabled={busy}>
            {busy ? 'Saving…' : editingStudent ? 'Save assignments' : 'Save child'}
          </button>
        </form>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: 20 }}>
        <section className="panel" style={{ padding: 20, borderRadius: 14 }}>
          <span className="eyebrow">WEEKLY STORY &amp; ACTIVITY ({tabStories.length})</span>
          <h3 style={{ margin: '6px 0 12px' }}>{dashTab} Stories &amp; Activities</h3>
          {tabStories.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {tabStories.map((s) => (
                <div key={s.id} style={{ padding: 16, borderRadius: 12, border: '1px solid var(--line)' }}>
                  <h4 style={{ margin: '0 0 10px' }}>{s.title}</h4>
                  {(s.story_points || []).length > 0 && (
                    <ol style={{ margin: '0 0 12px', paddingLeft: 20, fontSize: 13, lineHeight: 1.7 }}>
                      {s.story_points.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ol>
                  )}
                  <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-2)', marginBottom: 10 }}>
                    <strong style={{ fontSize: 13 }}>Activity:</strong>{' '}
                    <span style={{ fontSize: 13 }}>{s.activity_prompt || s.description}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--muted)', fontSize: 13 }}>No stories &amp; activities added for {dashTab} yet.</p>
          )}
        </section>

        <section className="panel" style={{ padding: 20, borderRadius: 14 }}>
          <span className="eyebrow">{dashTab.toUpperCase()} ROSTER ({list.length})</span>
          <h3 style={{ margin: '6px 0 12px' }}>Assigned Teachers &amp; Parents</h3>
          {list.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {list.map((r) => (
                <div key={r.id} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--line)' }}>
                  <strong>{r.title}</strong>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                    Family: {assignmentOptions.families.find(family => family.id === r.family_id)?.title || 'Not assigned'}
                    {' · '}Teacher: {assignmentOptions.members.find(member => member.user_id === r.teacher_user_id)?.title || 'Not assigned'}
                  </div>
                  <button type="button" className="secondary-button" style={{ marginTop: 8 }} onClick={() => openStudentForm(r)}>
                    Edit assignments
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--muted)', fontSize: 13 }}>No {dashTab.toLowerCase()} records yet.</p>
          )}
        </section>
      </div>
    </>
  )
}

function NextGenView({ group, churchName, onToast, onError }) {
  const [activities, setActivities] = useState([])
  const [children, setChildren] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [completedActivityIds, setCompletedActivityIds] = useState([])
  const [answers, setAnswers] = useState({})
  const [replies, setReplies] = useState({})
  const [journalStatus, setJournalStatus] = useState('All')
  const [journalFrom, setJournalFrom] = useState('')
  const [journalTo, setJournalTo] = useState('')
  const [dashboardTab, setDashboardTab] = useState('activities')
  const [busy, setBusy] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    try {
      const [activityData, childData, submissionData, progressData] = await Promise.all([
        api('/records/activities'),
        api(`/nextgen/children?group=${group}`),
        api(`/nextgen/submissions?group=${group}`),
        api(`/nextgen/progress?group=${group}`)
      ])
      setActivities((activityData.records || []).filter(activity => activity.nextgen_group === group))
      setChildren(childData.children || [])
      setSubmissions(submissionData.submissions || [])
      setCompletedActivityIds(progressData.completed_activity_ids || [])
    } catch (error) {
      onError(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [group])

  const student = children.find(child => child.canSubmit)
  const parentChildren = children.filter(child => child.isParent)
  const teacherChildren = children.filter(child => child.canReply)
  const studentSubmissions = submissions.filter(submission => submission.canSubmit)
  const teacherSubmissions = submissions.filter(submission => submission.canReply)
  const journalHistory = student
    ? studentSubmissions.filter(submission => submission.child_id === student.id).sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))
    : []
  const journalEntries = journalHistory.filter(submission => {
    const submittedDate = nextGenDateKey(submission.submitted_at)
    const label = nextGenSubmissionLabel(submission)
    if (journalFrom && submittedDate < journalFrom) return false
    if (journalTo && submittedDate > journalTo) return false
    if (journalStatus === 'Submitted' && label !== 'Submitted') return false
    if (journalStatus === 'Checked' && !['Checked', 'Reply received'].includes(label)) return false
    if (journalStatus === 'Replied' && label !== 'Reply received') return false
    return true
  })
  const awaitingReviewCount = journalHistory.filter(submission => nextGenSubmissionLabel(submission) === 'Submitted').length
  const reviewedCount = journalHistory.filter(submission => nextGenSubmissionLabel(submission) !== 'Submitted').length

  const journalEntryData = submission => ({
    ...submission,
    status_label: nextGenSubmissionLabel(submission),
    submitted_date: formatNextGenDate(submission.submitted_at),
    reviewed_date: formatNextGenDate(submission.reviewed_at),
    questions: submission.questions?.length
      ? submission.questions
      : Object.entries(submission.answers || {}).map(([question, answer]) => ({ question, answer }))
  })

  const setAnswer = (activityId, questionId, value) => {
    setAnswers(current => ({
      ...current,
      [activityId]: { ...(current[activityId] || {}), [questionId]: value }
    }))
  }

  const submit = async (activity) => {
    const questions = activity.questions || []
    const response = answers[activity.id] || {}
    if (questions.some(question => question.required && !String(response[question.id] || '').trim())) {
      onError('Answer each required activity question before submitting.')
      return
    }
    setBusy(activity.id)
    try {
      if (!completedActivityIds.includes(activity.id)) {
        await api(`/nextgen/activities/${activity.id}/complete`, { method: 'POST', body: JSON.stringify({}) })
        setCompletedActivityIds(current => current.includes(activity.id) ? current : [...current, activity.id])
      }
      await api(`/activities/${activity.id}/submissions`, {
        method: 'POST',
        body: JSON.stringify({ answers: response })
      })
      setAnswers(current => ({ ...current, [activity.id]: {} }))
      onToast('Submitted to your assigned teacher and family.')
      await load()
    } catch (error) {
      onError(error.message)
    } finally {
      setBusy('')
    }
  }

  const reply = async (submission) => {
    const text = (replies[submission.id] ?? submission.teacher_reply ?? '').trim()
    if (!text) {
      onError('Write a reply before sending it.')
      return
    }
    setBusy(submission.id)
    try {
      await api(`/nextgen/submissions/${submission.id}/reply`, {
        method: 'POST',
        body: JSON.stringify({ reply: text })
      })
      onToast(`Reply sent to ${submission.child_title} and their family.`)
      await load()
    } catch (error) {
      onError(error.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">{group === 'Youth' ? 'YOUTH LEARNING' : 'KIDS LEARNING'}</div>
          <h1>{group === 'Youth' ? 'Youth' : 'Kids'}</h1>
          <p>Read the 10 story points, answer the questions, and submit to your teacher and family.</p>
        </div>
      </div>

      {loading ? (
        <section className="panel" role="status">Loading {group.toLowerCase()} activities…</section>
      ) : (
        <>
          {student && (
            <div className="activity-tabs nextgen-dashboard-tabs" role="tablist" aria-label={`${group} dashboard`}>
              <button type="button" role="tab" aria-selected={dashboardTab === 'activities'} className={dashboardTab === 'activities' ? 'selected' : ''}
                onClick={() => setDashboardTab('activities')}>
                Activities{activities.length ? ` (${activities.length})` : ''}
              </button>
              <button type="button" role="tab" aria-selected={dashboardTab === 'history'} className={dashboardTab === 'history' ? 'selected' : ''}
                onClick={() => setDashboardTab('history')}>
                My History{journalHistory.length ? <b>{journalHistory.length}</b> : ''}
              </button>
            </div>
          )}

          {student && dashboardTab === 'activities' && (
            <section className="activity-grid nextgen-story-grid" role="tabpanel" aria-label={`${group} stories and activities`}>
              {activities.map((activity, index) => {
                const points = Array.isArray(activity.story_points) ? activity.story_points : []
                const questions = activity.questions?.length
                  ? activity.questions
                  : [{ id: 'response', question: activity.activity_prompt || activity.description || 'What did you learn?', required: true }]
                const submission = studentSubmissions.find(item => item.activity_id === activity.id && item.child_id === student.id)
                return (
                  <article className="activity-card nextgen-story-card" key={activity.id}>
                    <div className={`activity-art art-${index % 4}`}>
                      <span>{group === 'Youth' ? 'Youth' : 'Children'}</span>
                    </div>
                    <div className="activity-card-body">
                      <div className="activity-card-meta">
                        <span>{points.length || 10} story points</span>
                        <span>{submission ? nextGenSubmissionLabel(submission) : 'Ready to begin'}</span>
                      </div>
                      <h3>{activity.title}</h3>
                      {activity.description && <p className="nextgen-story-description">{activity.description}</p>}
                      <ol className="nextgen-story-points">
                        {points.map((point, pointIndex) => <li key={pointIndex}>{point}</li>)}
                      </ol>
                      <div className="nextgen-story-activity">
                        <h4>Activity &amp; reflection</h4>
                        {submission ? (
                          <div className="nextgen-submission-summary">
                            <strong>{nextGenSubmissionLabel(submission)}</strong>
                            <span>Submitted {formatNextGenDate(submission.submitted_at)}</span>
                            {submission.reviewed_at && <span>Checked {formatNextGenDate(submission.reviewed_at)}</span>}
                            {submission.teacher_reply && <p><b>Teacher reply:</b> {submission.teacher_reply}</p>}
                          </div>
                        ) : (
                          <div className="nextgen-story-fields">
                            {questions.map(question => (
                              <label key={question.id}>
                                {question.question}
                                <textarea rows={3} required={question.required} value={answers[activity.id]?.[question.id] || ''}
                                  onChange={event => setAnswer(activity.id, question.id, event.target.value)} />
                              </label>
                            ))}
                            <button type="button" className="primary-button" disabled={busy === activity.id} onClick={() => submit(activity)}>
                              {busy === activity.id ? 'Submitting…' : 'Submit activity'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
              {!activities.length && <div className="empty-card"><h3>No {group.toLowerCase()} activities yet</h3><p>Your church’s stories and activities will appear here.</p></div>}
            </section>
          )}

          {student && dashboardTab === 'history' && (
            <section className="nextgen-journal panel" aria-labelledby="nextgen-journal-title">
              <div className="nextgen-journal-heading">
                <div>
                  <span className="eyebrow"><CalendarDays size={14}/> YOUR LEARNING JOURNAL</span>
                  <h2 id="nextgen-journal-title">Stories you’ve completed</h2>
                  <p>Keep your answers, teacher check-ins, and encouragement together as a record of your growth.</p>
                </div>
                {journalHistory.length > 0 && (
                  <div className="nextgen-journal-downloads">
                    <button type="button" className="secondary-button" disabled={!journalEntries.length}
                      onClick={() => downloadLearningJournal(journalEntries.map(journalEntryData), group, student.title, churchName, 'pdf', onError)}>
                      <FileDown size={16}/> Save PDF
                    </button>
                    <button type="button" className="secondary-button" disabled={!journalEntries.length}
                      onClick={() => downloadLearningJournal(journalEntries.map(journalEntryData), group, student.title, churchName, 'word', onError)}>
                      <FileText size={16}/> Download Word
                    </button>
                  </div>
                )}
              </div>

              {journalHistory.length > 0 && (
                <>
                  <div className="nextgen-journal-metrics">
                    <div><span>Total memories</span><strong>{journalHistory.length}</strong></div>
                    <div><span>Waiting for teacher</span><strong>{awaitingReviewCount}</strong></div>
                    <div><span>Checked or replied</span><strong>{reviewedCount}</strong></div>
                  </div>
                  <div className="nextgen-journal-filters">
                    <label>
                      From
                      <input type="date" aria-label="Journal start date" value={journalFrom} onChange={event => setJournalFrom(event.target.value)} />
                    </label>
                    <label>
                      To
                      <input type="date" aria-label="Journal end date" value={journalTo} onChange={event => setJournalTo(event.target.value)} />
                    </label>
                    <label>
                      Teacher status
                      <select aria-label="Journal teacher status" value={journalStatus} onChange={event => setJournalStatus(event.target.value)}>
                        <option value="All">All statuses</option>
                        <option value="Submitted">Submitted</option>
                        <option value="Checked">Checked</option>
                        <option value="Replied">Reply received</option>
                      </select>
                    </label>
                    {(journalFrom || journalTo || journalStatus !== 'All') && (
                      <button type="button" className="text-button" onClick={() => {
                        setJournalFrom('')
                        setJournalTo('')
                        setJournalStatus('All')
                      }}>
                        <X size={14}/> Clear filters
                      </button>
                    )}
                    <span className="nextgen-journal-result-count">{journalEntries.length} of {journalHistory.length} shown · exports use current filters</span>
                  </div>
                  {journalEntries.length ? (
                    <div className="nextgen-journal-list">
                      {journalEntries.map(submission => {
                        const entry = journalEntryData(submission)
                        const statusClass = entry.status_label === 'Submitted' ? 'waiting' : entry.status_label === 'Try again' ? 'retry' : 'reviewed'
                        return (
                          <article className="nextgen-journal-entry" key={submission.id}>
                            <div className="nextgen-journal-entry-head">
                              <div>
                                <span className="nextgen-journal-entry-type"><BookOpen size={14}/> {group === 'Youth' ? 'YOUTH STORY' : 'KIDS STORY'}</span>
                                <h3>{submission.activity_title}</h3>
                              </div>
                              <span className={`nextgen-journal-status ${statusClass}`}>
                                {statusClass === 'waiting' ? <Clock3 size={14}/> : <CheckCircle2 size={14}/>}
                                {entry.status_label}
                              </span>
                            </div>
                            <div className="nextgen-journal-dates">
                              <span><CalendarDays size={14}/> Submitted {entry.submitted_date}</span>
                              {submission.reviewed_at && <span><CheckCircle2 size={14}/> Checked {entry.reviewed_date}</span>}
                            </div>
                            <div className="nextgen-journal-answers">
                              {entry.questions.map((item, index) => (
                                <div key={`${submission.id}-${index}`}>
                                  <strong>{item.question}</strong>
                                  <p>{item.answer || 'No answer recorded'}</p>
                                </div>
                              ))}
                            </div>
                            {submission.teacher_reply && (
                              <div className="nextgen-journal-reply">
                                <MessageCircle size={17}/>
                                <div><strong>A note from your teacher</strong><p>{submission.teacher_reply}</p></div>
                              </div>
                            )}
                          </article>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="nextgen-journal-empty"><h3>No memories match those filters</h3><p>Clear or adjust the date and teacher-status filters to see more of your journal.</p></div>
                  )}
                </>
              )}
              {!journalHistory.length && (
                <div className="nextgen-journal-empty">
                  <div className="nextgen-journal-empty-icon"><BookOpen size={22}/></div>
                  <h3>Your journal starts with your first submission</h3>
                  <p>After you submit a story activity, your answer, submission date, teacher check, and reply will be saved here.</p>
                </div>
              )}
            </section>
          )}

          {!student && !parentChildren.length && !teacherChildren.length && (
            <div className="empty-card">
              <h3>Your {group.toLowerCase()} area is not linked yet</h3>
              <p>Ask your church administrator to connect your account to your family and assigned teacher.</p>
            </div>
          )}

          {parentChildren.length > 0 && (
            <section className="panel" style={{ padding: 20, marginBottom: 24 }}>
              <span className="eyebrow">FAMILY VIEW</span>
              <h2 style={{ margin: '6px 0 14px' }}>Your children’s assignments</h2>
              <div style={{ display: 'grid', gap: 12 }}>
                {parentChildren.map(child => (
                  <div key={child.id} style={{ padding: 14, border: '1px solid var(--line)', borderRadius: 10 }}>
                    <strong>{child.title}</strong>
                    <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                      {activities.map(activity => {
                        const submission = submissions.find(item => item.activity_id === activity.id && item.child_id === child.id)
                        return (
                          <div key={activity.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                            <span>{activity.title}</span>
                            <span>
                              {submission
                                ? `${nextGenSubmissionLabel(submission)} · Submitted ${formatNextGenDate(submission.submitted_at)}${submission.reviewed_at ? ` · Checked ${formatNextGenDate(submission.reviewed_at)}` : ''} · ${Object.values(submission.answers).join(' · ')}${submission.teacher_reply ? ` · Teacher: ${submission.teacher_reply}` : ''}`
                                : 'Not submitted yet'}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {teacherChildren.length > 0 && (
            <section className="panel" style={{ padding: 20, marginBottom: 24 }}>
              <span className="eyebrow">TEACHER INBOX</span>
              <h2 style={{ margin: '6px 0 14px' }}>Assigned children’s submissions</h2>
              <div style={{ display: 'grid', gap: 12 }}>
                {teacherSubmissions.map(submission => (
                  <div key={submission.id} style={{ padding: 14, border: '1px solid var(--line)', borderRadius: 10 }}>
                    <strong>{submission.child_title} · {submission.activity_title}</strong>
                    <small style={{ display: 'block', marginTop: 5, color: 'var(--muted)' }}>
                      Submitted {formatNextGenDate(submission.submitted_at)}
                      {submission.reviewed_at ? ` · Checked ${formatNextGenDate(submission.reviewed_at)}` : ''}
                    </small>
                    <p style={{ whiteSpace: 'pre-wrap' }}>{Object.values(submission.answers).join('\n')}</p>
                    <label>
                      Reply to child and family
                      <textarea rows={3} value={replies[submission.id] ?? submission.teacher_reply ?? ''}
                        onChange={event => setReplies(current => ({ ...current, [submission.id]: event.target.value }))} />
                    </label>
                    <button type="button" className="primary-button" disabled={busy === submission.id} onClick={() => reply(submission)}>
                      {busy === submission.id ? 'Sending…' : 'Send reply'}
                    </button>
                  </div>
                ))}
                {!teacherSubmissions.length && <p style={{ color: 'var(--muted)' }}>No submissions from your assigned children yet.</p>}
              </div>
            </section>
          )}
        </>
      )}
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)

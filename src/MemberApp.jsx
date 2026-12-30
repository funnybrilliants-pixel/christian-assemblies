import React, { useEffect, useMemo, useState } from 'react'
import { api, fetchAuthBlob, isAdminRole } from './api'
import { SermonsView, SermonCover } from './Sermons'
import { ActivitiesView } from './Activities'

function formatDateHeading(dateStr) {
  if (!dateStr) return 'Undated'
  const d = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

function ExploreSermonsByDate({ onToast, onError }) {
  const [sermons, setSermons] = useState([])
  const [search, setSearch] = useState('')
  const [pdfModal, setPdfModal] = useState(null)
  const [learningMap, setLearningMap] = useState({})
  const [openNoteId, setOpenNoteId] = useState(null)
  const [noteDraft, setNoteDraft] = useState('')

  useEffect(() => {
    api('/records/sermons')
      .then((d) => setSermons(d.records || []))
      .catch((e) => onError(e.message))
  }, [])

  const openPdf = async (sermon, download = false) => {
    try {
      const blob = await fetchAuthBlob(`/sermons/${sermon.id}/pdf${download ? '?download=1' : ''}`)
      const url = URL.createObjectURL(blob)
      if (download) {
        const a = document.createElement('a')
        a.href = url
        a.download = `${sermon.title.replace(/[^a-z0-9-_]+/gi, '_')}.pdf`
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      } else {
        setPdfModal({ title: sermon.title, url })
      }
    } catch (e) {
      onError(e.message)
    }
  }

  const closePdf = () => {
    if (pdfModal?.url) URL.revokeObjectURL(pdfModal.url)
    setPdfModal(null)
  }

  const loadLearning = async (id) => {
    const data = await api(`/sermons/${id}/my-learning`)
    setLearningMap((m) => ({ ...m, [id]: data }))
    return data
  }

  const toggleBookmark = async (sermon) => {
    try {
      const current = learningMap[sermon.id] || (await loadLearning(sermon.id))
      const next = !current.bookmarked
      await api(`/sermons/${sermon.id}/my-learning`, {
        method: 'PUT',
        body: JSON.stringify({ bookmarked: next })
      })
      setLearningMap((m) => ({ ...m, [sermon.id]: { ...current, bookmarked: next } }))
      onToast(next ? 'Saved to My Learning Journey' : 'Removed from saved')
    } catch (e) {
      onError(e.message)
    }
  }

  const toggleNote = async (sermon) => {
    if (openNoteId === sermon.id) {
      setOpenNoteId(null)
      return
    }
    try {
      const current = learningMap[sermon.id] || (await loadLearning(sermon.id))
      setNoteDraft(current.note || '')
      setOpenNoteId(sermon.id)
    } catch (e) {
      onError(e.message)
    }
  }

  const saveNote = async (sermon) => {
    try {
      await api(`/sermons/${sermon.id}/my-learning`, {
        method: 'PUT',
        body: JSON.stringify({ note: noteDraft })
      })
      setLearningMap((m) => ({ ...m, [sermon.id]: { ...(m[sermon.id] || {}), note: noteDraft } }))
      setOpenNoteId(null)
      onToast('Study note saved')
    } catch (e) {
      onError(e.message)
    }
  }

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = sermons.filter((s) => {
      if (!q) return true
      return (
        s.title?.toLowerCase().includes(q) ||
        s.pastor?.toLowerCase().includes(q) ||
        s.bible_book?.toLowerCase().includes(q) ||
        s.category?.toLowerCase().includes(q)
      )
    })
    const sorted = [...filtered].sort((a, b) =>
      (b.service_date || b.created_at || '').localeCompare(a.service_date || a.created_at || '')
    )
    const map = new Map()
    for (const s of sorted) {
      const key = s.service_date || (s.created_at ? s.created_at.slice(0, 10) : 'Undated')
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(s)
    }
    return Array.from(map.entries())
  }, [sermons, search])

  return (
    <div className="member-section">
      <div className="list-heading">
        <div>
          <div className="eyebrow">EXPLORE SERMONS</div>
          <h1>Sermons by Date</h1>
          <p>Browse published teachings organized chronologically.</p>
        </div>
      </div>

      <div className="library-controls">
        <input
          className="member-search"
          placeholder="Search sermon title, speaker, or scripture..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {grouped.length ? (
        <div className="date-groups">
          {grouped.map(([dateKey, items]) => (
            <section className="date-group" key={dateKey}>
              <div className="date-group-header">
                <span className="date-pill">{formatDateHeading(dateKey)}</span>
                <small>
                  {items.length} {items.length === 1 ? 'sermon' : 'sermons'}
                </small>
              </div>
              <div className="sermon-grid">
                {items.map((s) => {
                  const bookmarked = learningMap[s.id]?.bookmarked
                  return (
                    <article className="sermon-card" key={s.id}>
                      <SermonCover sermon={s} />
                      <div className="sermon-body">
                        <div className="sermon-meta">
                          <span>{s.category || 'Teaching'}</span>
                          <span>{s.language || 'English'}</span>
                        </div>
                        <h3>{s.title}</h3>
                        <p className="speaker">
                          {[s.pastor, s.bible_book && `${s.bible_book} ${s.bible_references || ''}`.trim()]
                            .filter(Boolean)
                            .join(' · ') || 'Church teaching'}
                        </p>
                        {s.description && <p className="sermon-description">{s.description}</p>}
                        <div className="sermon-card-actions">
                          {s.hasPdf && (
                            <>
                              <button type="button" onClick={() => openPdf(s, false)}>
                                Preview PDF
                              </button>
                              <button type="button" onClick={() => openPdf(s, true)}>
                                Download
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className={bookmarked ? 'saved' : ''}
                            onClick={() => toggleBookmark(s)}
                          >
                            {bookmarked ? '♥ Saved' : '♡ Save'}
                          </button>
                          <button type="button" onClick={() => toggleNote(s)}>
                            Notes
                          </button>
                        </div>
                        {openNoteId === s.id && (
                          <div className="personal-note">
                            <textarea
                              rows={3}
                              placeholder="Write your study note..."
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                            />
                            <button type="button" onClick={() => saveNote(s)}>
                              Save note
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="empty-card">
          <div className="empty-icon">▤</div>
          <h3>No published sermons yet</h3>
          <p>Published sermons from your church will appear here sorted by date.</p>
        </div>
      )}

      {announcements.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <div className="panel-heading">
            <div>
              <h2>Church Announcements</h2>
              <p>{announcements.length} published</p>
            </div>
          </div>
          <div className="submission-list">
            {announcements.slice(0, 3).map((ann) => (
              <div className="history-row" key={ann.id}>
                <div>
                  <b>{ann.title}</b>
                  {ann.description && <small>{ann.description}</small>}
                </div>
                <span className="record-status">{ann.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {pdfModal && (
        <div className="modal-backdrop" onClick={closePdf}>
          <div className="pdf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pdf-head">
              <b>{pdfModal.title}</b>
              <button type="button" onClick={closePdf}>
                ×
              </button>
            </div>
            <iframe src={pdfModal.url} title={pdfModal.title} />
          </div>
        </div>
      )}
    </div>
  )
}

function KidsView({ onError }) {
  const [activities, setActivities] = useState([])
  const [courses, setCourses] = useState([])

  useEffect(() => {
    Promise.all([api('/records/activities'), api('/records/courses')])
      .then(([act, crs]) => {
        setActivities(act.records || [])
        setCourses(crs.records || [])
      })
      .catch((e) => onError(e.message))
  }, [])

  const kidsActivities = activities.filter((a) =>
    /kid|youth|child|family|all ages/i.test(`${a.category || ''} ${a.difficulty || ''} ${a.title || ''}`)
  )

  return (
    <div className="member-section">
      <div className="list-heading">
        <div>
          <div className="eyebrow">KIDS & YOUTH</div>
          <h1>Kids & Family Learning</h1>
          <p>Bible courses and age-friendly activities for children and youth.</p>
        </div>
      </div>

      {kidsActivities.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h2 style={{ font: '700 15px Manrope', marginBottom: 12 }}>Kids & Family Activities</h2>
          <div className="activity-grid">
            {kidsActivities.map((a, idx) => (
              <article className="activity-card" key={a.id}>
                <div className={`activity-art art-${idx % 4}`}>
                  <span>{a.category || 'Kids'}</span>
                  <b>☺</b>
                </div>
                <div className="activity-card-body">
                  <div className="activity-card-meta">
                    <span>{a.difficulty || 'All ages'}</span>
                    <span>{a.points || 0} pts</span>
                  </div>
                  <h3>{a.title}</h3>
                  <p>{a.description || 'Fun Bible-based experience for kids and families.'}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      <h2 style={{ font: '700 15px Manrope', marginBottom: 12 }}>Bible Courses</h2>
      {courses.length ? (
        <div className="sermon-grid">
          {courses.map((c) => (
            <article className="sermon-card" key={c.id}>
              <div className="sermon-body">
                <div className="sermon-meta">
                  <span>COURSE</span>
                  <span>{c.status}</span>
                </div>
                <h3>{c.title}</h3>
                {c.description && <p className="sermon-description">{c.description}</p>}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-card">
          <div className="empty-icon">☺</div>
          <h3>No kids courses yet</h3>
          <p>Published courses and kids activities from your church will appear here.</p>
        </div>
      )}
    </div>
  )
}

function MemberDashboard({ user, theme, onToggleTheme, onSignout, onToast, onError }) {
  const [history, setHistory] = useState([])
  const [profile, setProfile] = useState(null)
  const [prayers, setPrayers] = useState([])
  const [prayerTitle, setPrayerTitle] = useState('')
  const [prayerDesc, setPrayerDesc] = useState('')
  const [prayerVis, setPrayerVis] = useState('Pastoral team only')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [emergency, setEmergency] = useState('')
  const [subTab, setSubTab] = useState('journey')

  const loadPrayers = () => {
    api('/records/prayer_requests')
      .then((d) => setPrayers(d.records || []))
      .catch(() => {})
  }

  useEffect(() => {
    api('/activity-history')
      .then((d) => setHistory(d.history || []))
      .catch(() => {})
    api('/members/me')
      .then((d) => {
        if (d.profile) {
          setProfile(d.profile)
          setPhone(d.profile.phone || '')
          setAddress(d.profile.address || '')
          setEmergency(d.profile.emergency_contact || '')
        }
      })
      .catch(() => {})
    loadPrayers()
  }, [])

  const submitPrayer = async (e) => {
    e.preventDefault()
    if (!prayerTitle.trim()) return
    try {
      await api('/records/prayer_requests', {
        method: 'POST',
        body: JSON.stringify({
          title: prayerTitle,
          description: prayerDesc,
          visibility: prayerVis
        })
      })
      setPrayerTitle('')
      setPrayerDesc('')
      onToast('Prayer request submitted')
      loadPrayers()
    } catch (err) {
      onError(err.message)
    }
  }

  const totalPoints = history
    .filter((h) => h.status === 'Approved')
    .reduce((sum, h) => sum + (h.points || 0), 0)

  const saveProfile = async (e) => {
    e.preventDefault()
    try {
      await api('/members/me', {
        method: 'PUT',
        body: JSON.stringify({ phone, address, emergency_contact: emergency })
      })
      onToast('Profile updated')
    } catch (err) {
      onError(err.message)
    }
  }

  return (
    <div className="member-section">
      <div className="list-heading">
        <div>
          <div className="eyebrow">{user.church}</div>
          <h1>Welcome, {user.name.split(' ')[0]}</h1>
          <p>{user.email} · {totalPoints} activity points earned</p>
        </div>
        <div className="module-actions">
          <button type="button" className="secondary-button" onClick={onToggleTheme}>
            {theme === 'light' ? '🌙 Dark' : '☀ Light'}
          </button>
          <button type="button" className="secondary-button" onClick={onSignout}>
            Sign out ↗
          </button>
        </div>
      </div>

      <div className="activity-tabs">
        <button className={subTab === 'journey' ? 'selected' : ''} onClick={() => setSubTab('journey')}>
          My Learning Journey
        </button>
        <button className={subTab === 'prayers' ? 'selected' : ''} onClick={() => setSubTab('prayers')}>
          Prayer Requests ({prayers.length})
        </button>
        <button className={subTab === 'profile' ? 'selected' : ''} onClick={() => setSubTab('profile')}>
          My Profile
        </button>
      </div>

      {subTab === 'journey' ? (
        <SermonsView user={user} onToast={onToast} onError={onError} learningOnly />
      ) : subTab === 'prayers' ? (
        <div className="submission-list">
          <form className="panel profile-form" onSubmit={submitPrayer} style={{ maxWidth: '100%' }}>
            <h2>Submit a Prayer Request</h2>
            <p>Share with the pastoral team or church members.</p>
            <label>
              Title
              <input
                required
                placeholder="Prayer request topic..."
                value={prayerTitle}
                onChange={(e) => setPrayerTitle(e.target.value)}
              />
            </label>
            <label>
              Details
              <textarea
                rows={3}
                placeholder="How can we pray for you?"
                value={prayerDesc}
                onChange={(e) => setPrayerDesc(e.target.value)}
              />
            </label>
            <label>
              Visibility
              <select
                value={prayerVis}
                onChange={(e) => setPrayerVis(e.target.value)}
                style={{
                  display: 'block',
                  width: '100%',
                  border: '1px solid var(--line)',
                  borderRadius: 7,
                  background: 'var(--surface-2)',
                  color: 'var(--ink)',
                  padding: 9,
                  marginTop: 6,
                  fontSize: 11
                }}
              >
                <option value="Pastoral team only">Pastoral team only</option>
                <option value="Church members">Church members</option>
              </select>
            </label>
            <button className="primary-button" style={{ marginTop: 10 }}>
              Submit Prayer Request
            </button>
          </form>
          {prayers.map((p) => (
            <div className="history-row" key={p.id}>
              <div>
                <b>{p.title}</b>
                <small>
                  {p.visibility || 'Pastoral team only'} · {p.description || '—'}
                </small>
              </div>
              <span className="record-status">{p.status}</span>
            </div>
          ))}
        </div>
      ) : (
        <section className="panel profile-form">
          <h2>Member Profile</h2>
          <p>
            {user.name} · {user.email}
          </p>
          {profile ? (
            <form onSubmit={saveProfile}>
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
              <button className="primary-button" style={{ marginTop: 10 }}>
                Save profile
              </button>
            </form>
          ) : (
            <p style={{ marginTop: 12 }}>Your member contact profile is managed by your church office.</p>
          )}
        </section>
      )}
    </div>
  )
}

function isThisWeek(dateStr) {
  if (!dateStr) return false
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr)
  if (Number.isNaN(d.getTime())) return false
  const now = new Date()
  const diffDays = (now - d) / (1000 * 60 * 60 * 24)
  return diffDays >= -1 && diffDays <= 7
}

function OverviewHomepage({ user, onGoExplore, onOpenActivity, onGoActivities, onError }) {
  const [sermons, setSermons] = useState([])
  const [activities, setActivities] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [points, setPoints] = useState(0)
  const [pdfModal, setPdfModal] = useState(null)

  useEffect(() => {
    Promise.all([
      api('/records/sermons').catch((e) => {
        onError(e.message)
        return { records: [] }
      }),
      api('/records/activities').catch((e) => {
        onError(e.message)
        return { records: [] }
      }),
      api('/records/announcements').catch(() => ({ records: [] })),
      api('/activity-history').catch(() => ({ history: [] }))
    ]).then(([s, a, ann, h]) => {
      setSermons(s.records || [])
      setActivities(a.records || [])
      setAnnouncements(ann.records || [])
      setPoints(
        (h.history || [])
          .filter((x) => x.status === 'Approved')
          .reduce((sum, x) => sum + (x.points || 0), 0)
      )
    })
  }, [])

  const openPdf = async (sermon, download = false) => {
    try {
      const blob = await fetchAuthBlob(`/sermons/${sermon.id}/pdf${download ? '?download=1' : ''}`)
      const url = URL.createObjectURL(blob)
      if (download) {
        const a = document.createElement('a')
        a.href = url
        a.download = `${sermon.title.replace(/[^a-z0-9-_]+/gi, '_')}.pdf`
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      } else {
        setPdfModal({ title: sermon.title, url })
      }
    } catch (e) {
      onError(e.message)
    }
  }

  const closePdf = () => {
    if (pdfModal?.url) URL.revokeObjectURL(pdfModal.url)
    setPdfModal(null)
  }

  const weekSermons = sermons.filter((s) => isThisWeek(s.service_date || s.created_at))
  const shownSermons = weekSermons.length ? weekSermons : sermons.slice(0, 3)

  const weekActivities = activities.filter((a) => isThisWeek(a.created_at))
  const shownActivities = weekActivities.length ? weekActivities : activities.slice(0, 3)

  return (
    <div className="member-section">
      <div className="list-heading">
        <div>
          <div className="eyebrow">{user.church} · OVERVIEW</div>
          <h1>Welcome, {user.name.split(' ')[0]}</h1>
          <p>This week&apos;s sermons &amp; activities · {points} pts earned</p>
        </div>
      </div>

      <div style={{ marginBottom: 28 }}>
        <div className="panel-heading">
          <div>
            <h2>{weekSermons.length ? "This Week's Sermons" : 'Latest Sermons'}</h2>
            <p>{shownSermons.length} published</p>
          </div>
          <button type="button" className="text-button" onClick={onGoExplore}>
            All sermons by date →
          </button>
        </div>
        {shownSermons.length ? (
          <div className="sermon-grid">
            {shownSermons.map((s) => (
              <article className="sermon-card" key={s.id}>
                <SermonCover sermon={s} />
                <div className="sermon-body">
                  <div className="sermon-meta">
                    <span>{s.service_date || 'Recent'}</span>
                    <span>{s.category || 'Teaching'}</span>
                  </div>
                  <h3>{s.title}</h3>
                  <p className="speaker">
                    {[s.pastor, s.bible_book && `${s.bible_book} ${s.bible_references || ''}`.trim()]
                      .filter(Boolean)
                      .join(' · ') || 'Church teaching'}
                  </p>
                  {s.description && <p className="sermon-description">{s.description}</p>}
                  {s.hasPdf && (
                    <div className="sermon-card-actions">
                      <button type="button" onClick={() => openPdf(s, false)}>
                        Preview PDF
                      </button>
                      <button type="button" onClick={() => openPdf(s, true)}>
                        Download
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-card">
            <h3>No sermons this week yet</h3>
            <p>Published sermons from your church will appear here.</p>
          </div>
        )}
      </div>

      <div>
        <div className="panel-heading">
          <div>
            <h2>{weekActivities.length ? "This Week's Activities" : 'Latest Activities'}</h2>
            <p>{shownActivities.length} available</p>
          </div>
          <button type="button" className="text-button" onClick={onGoActivities}>
            All activities →
          </button>
        </div>
        {shownActivities.length ? (
          <div className="activity-grid">
            {shownActivities.map((a, idx) => (
              <article className="activity-card" key={a.id}>
                <div className={`activity-art art-${idx % 4}`}>
                  <span>{a.category || 'Activity'}</span>
                  <b>✦</b>
                </div>
                <div className="activity-card-body">
                  <div className="activity-card-meta">
                    <span>{a.difficulty || 'All ages'}</span>
                    <span>{a.points || 0} pts</span>
                  </div>
                  <h3>{a.title}</h3>
                  <p>{a.description || 'Share your reflection or participation response.'}</p>
                  <div className="activity-card-foot">
                    <span>{a.participation_count || 0} approved</span>
                    <button type="button" onClick={() => onOpenActivity(a.id)}>
                      Open →
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-card">
            <h3>No activities this week yet</h3>
            <p>Published church activities will appear here.</p>
          </div>
        )}
      </div>

      {announcements.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <div className="panel-heading">
            <div>
              <h2>Church Announcements</h2>
              <p>{announcements.length} published</p>
            </div>
          </div>
          <div className="submission-list">
            {announcements.slice(0, 3).map((ann) => (
              <div className="history-row" key={ann.id}>
                <div>
                  <b>{ann.title}</b>
                  {ann.description && <small>{ann.description}</small>}
                </div>
                <span className="record-status">{ann.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {pdfModal && (
        <div className="modal-backdrop" onClick={closePdf}>
          <div className="pdf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pdf-head">
              <b>{pdfModal.title}</b>
              <button type="button" onClick={closePdf}>
                ×
              </button>
            </div>
            <iframe src={pdfModal.url} title={pdfModal.title} />
          </div>
        </div>
      )}
    </div>
  )
}

export function MemberApp({ user, theme, onToggleTheme, onSignout }) {
  const [tab, setTab] = useState('overview')
  const [selectedActivityId, setSelectedActivityId] = useState(null)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const tabs = [
    ['overview', '⌂', 'Overview'],
    ['explore', '◎', 'Explore'],
    ['activities', '☰', 'Activities'],
    ['kids', '☺', 'Kids'],
    ['dashboard', '♙', 'Dashboard']
  ]

  return (
    <div className="member-shell">
      <header className="member-pc-header">
        <div className="member-pc-brand">
          <span className="netflix-mark">Christian Assemblies</span>
          <small>{user.church}</small>
        </div>
        <nav className="member-pc-nav" aria-label="Member navigation">
          {tabs.map(([key, , label]) => (
            <button
              key={key}
              type="button"
              className={tab === key ? 'active' : ''}
              onClick={() => {
                setError('')
                setTab(key)
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="member-pc-actions">
          {isAdminRole(user.role) && (
            <a
              href="/admin"
              className="secondary-button"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
            >
              Admin Panel ↗
            </a>
          )}
          <button type="button" className="theme-toggle" onClick={onToggleTheme}>
            {theme === 'light' ? '🌙 Dark' : '☀ Light'}
          </button>
          <button type="button" className="secondary-button" onClick={onSignout}>
            Sign out ↗
          </button>
        </div>
      </header>

      <main className="member-main">
        {error && (
          <div className="error-banner" style={{ margin: '14px 16px 0' }}>
            <span>{error}</span>
            <button onClick={() => setError('')}>×</button>
          </div>
        )}

        {tab === 'overview' && (
          <OverviewHomepage
            user={user}
            onGoExplore={() => setTab('explore')}
            onOpenActivity={(id) => {
              setSelectedActivityId(id)
              setTab('activities')
            }}
            onGoActivities={() => {
              setSelectedActivityId(null)
              setTab('activities')
            }}
            onError={setError}
          />
        )}

        {tab === 'explore' && <ExploreSermonsByDate onToast={setToast} onError={setError} />}

        {tab === 'activities' && (
          <div className="member-section">
            <ActivitiesView
              user={user}
              initialActivityId={selectedActivityId}
              onToast={setToast}
              onError={setError}
            />
          </div>
        )}

        {tab === 'kids' && <KidsView onError={setError} />}

        {tab === 'dashboard' && (
          <MemberDashboard
            user={user}
            theme={theme}
            onToggleTheme={onToggleTheme}
            onSignout={onSignout}
            onToast={setToast}
            onError={setError}
          />
        )}
      </main>

      <nav className="member-bottom-nav" aria-label="Member mobile navigation">
        {tabs.map(([key, icon, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'active' : ''}
            onClick={() => {
              setError('')
              setTab(key)
            }}
          >
            <span className="m-nav-icon">{icon}</span>
            <span className="m-nav-label">{label.toUpperCase()}</span>
          </button>
        ))}
      </nav>

      {toast && <div className="toast">✓ {toast}</div>}
    </div>
  )
}

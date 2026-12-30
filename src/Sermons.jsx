import { ModalLayer } from './ModalLayer'
import { BookOpen, Plus } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { api, fetchAuthBlob, isAdminRole } from './api'
import { localDateInputValue } from './dates'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]
const WEEKS = ['1st Week', '2nd Week', '3rd Week', '4th Week', '5th Week']
const MEETING_TYPES = ['Sunday Service', 'Bible Study', 'Prayer Meeting', 'Youth Meeting', 'Special Service']

function deriveMonth(dateStr) {
  const d = dateStr ? new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr) : new Date()
  return MONTHS[Number.isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth()]
}

function deriveWeek(dateStr) {
  const d = dateStr ? new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr) : new Date()
  const day = Number.isNaN(d.getTime()) ? new Date().getDate() : d.getDate()
  return WEEKS[Math.min(4, Math.floor((day - 1) / 7))]
}

export function SermonCover({ sermon }) {
  const [src, setSrc] = useState('')

  useEffect(() => {
    if (!sermon.hasCover) {
      setSrc('')
      return
    }
    let active = true
    let objectUrl = ''
    fetchAuthBlob(`/sermons/${sermon.id}/cover`)
      .then((blob) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setSrc(objectUrl)
      })
      .catch(() => setSrc(''))
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [sermon.id, sermon.hasCover])

  return (
    <div
      className="sermon-cover"
      style={src ? { backgroundImage: `url(${src})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
    >
      {sermon.hasPdf && <span className="pdf-label">PDF</span>}
      <small>{sermon.category || 'SERMON'}</small>
    </div>
  )
}

export function SermonsView({ user, startCreating = false, onToast, onError, learningOnly = false }) {
  const admin = isAdminRole(user.role)
  const [sermons, setSermons] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [monthFilter, setMonthFilter] = useState('All')
  const [weekFilter, setWeekFilter] = useState('All')
  const [showUpload, setShowUpload] = useState(admin && startCreating)
  const [editingSermon, setEditingSermon] = useState(null)
  const [pdfModal, setPdfModal] = useState(null)
  const [learningMap, setLearningMap] = useState({})
  const [openNoteId, setOpenNoteId] = useState(null)
  const [noteDraft, setNoteDraft] = useState('')

  const load = async () => {
    try {
      const data = await api(learningOnly ? '/my-learning' : '/records/sermons')
      setSermons(data.records || [])
    } catch (e) {
      onError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [learningOnly])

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

  const openAudio = async (sermon) => {
    try {
      const blob = await fetchAuthBlob(`/sermons/${sermon.id}/audio`)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch (e) {
      onError(e.message)
    }
  }

  const loadLearning = async (id) => {
    try {
      const data = await api(`/sermons/${id}/my-learning`)
      setLearningMap((m) => ({ ...m, [id]: data }))
      return data
    } catch (e) {
      onError(e.message)
      return null
    }
  }

  const toggleBookmark = async (sermon) => {
    try {
      const current = learningOnly
        ? { bookmarked: true, note: sermon.note || '' }
        : learningMap[sermon.id] || (await loadLearning(sermon.id))
      const next = !current?.bookmarked
      await api(`/sermons/${sermon.id}/my-learning`, {
        method: 'PUT',
        body: JSON.stringify({ bookmarked: next })
      })
      setLearningMap((m) => ({ ...m, [sermon.id]: { ...current, bookmarked: next } }))
      onToast(next ? 'Saved to My Learning Journey' : 'Removed from My Learning Journey')
      if (learningOnly) load()
    } catch (e) {
      onError(e.message)
    }
  }

  const toggleNote = async (sermon) => {
    if (openNoteId === sermon.id) {
      setOpenNoteId(null)
      return
    }
    const current = learningOnly
      ? { bookmarked: true, note: sermon.note || '' }
      : learningMap[sermon.id] || (await loadLearning(sermon.id))
    setNoteDraft(current?.note || '')
    setOpenNoteId(sermon.id)
  }

  const saveNote = async (sermon) => {
    try {
      await api(`/sermons/${sermon.id}/my-learning`, {
        method: 'PUT',
        body: JSON.stringify({ note: noteDraft })
      })
      setLearningMap((m) => ({
        ...m,
        [sermon.id]: { ...(m[sermon.id] || {}), note: noteDraft }
      }))
      setOpenNoteId(null)
      onToast('Learning note saved')
      if (learningOnly) load()
    } catch (e) {
      onError(e.message)
    }
  }

  const togglePublish = async (sermon) => {
    const nextStatus = sermon.status === 'Published' ? 'Draft' : 'Published'
    try {
      await api(`/records/sermons/${sermon.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...sermon, status: nextStatus })
      })
      onToast(`Sermon ${nextStatus === 'Published' ? 'published' : 'moved to draft'}`)
      load()
    } catch (e) {
      onError(e.message)
    }
  }

  const removeSermon = async (sermon) => {
    if (!confirm(`Delete "${sermon.title}"?`)) return
    try {
      await api(`/records/sermons/${sermon.id}`, { method: 'DELETE' })
      onToast('Sermon deleted')
      load()
    } catch (e) {
      onError(e.message)
    }
  }

  const filtered = sermons.filter((s) => {
    if (!learningOnly && statusFilter !== 'All' && s.status !== statusFilter) return false
    const sMonth = s.month || deriveMonth(s.service_date)
    const sWeek = s.week || deriveWeek(s.service_date)
    if (monthFilter !== 'All' && sMonth !== monthFilter) return false
    if (weekFilter !== 'All' && sWeek !== weekFilter) return false
    if (search.trim()) {
      const q = search.toLowerCase()
      return (
        s.title?.toLowerCase().includes(q) ||
        s.pastor?.toLowerCase().includes(q) ||
        s.bible_book?.toLowerCase().includes(q) ||
        s.category?.toLowerCase().includes(q) ||
        s.meeting_type?.toLowerCase().includes(q) ||
        sMonth.toLowerCase().includes(q) ||
        sWeek.toLowerCase().includes(q)
      )
    }
    return true
  })

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">CHURCH WORKSPACE</div>
          <h1>{learningOnly ? 'My Learning Journey' : 'Sermons & Learning Library'}</h1>
          <p>
            {learningOnly
              ? `${filtered.length} bookmarked sermons & personal notes`
              : `${filtered.length} sermons`}
          </p>
        </div>
        {!learningOnly && admin && (
          <button className="primary-button" onClick={() => setShowUpload(true)}>
            <Plus size={17}/> Upload sermon
          </button>
        )}
      </div>

      <div className="library-controls">
        <input
          aria-label="Search sermons"
          placeholder="Search title, pastor, book..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
          <option value="All">All months</option>
          {MONTHS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <select value={weekFilter} onChange={(e) => setWeekFilter(e.target.value)}>
          <option value="All">All weeks</option>
          {WEEKS.map((w) => (
            <option key={w} value={w}>{w}</option>
          ))}
        </select>
        {!learningOnly && admin && (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All statuses</option>
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
          </select>
        )}
      </div>

      {filtered.length ? (
        <div className="sermon-grid">
          {filtered.map((s) => {
            const learn = learningMap[s.id]
            const bookmarked = learningOnly ? true : learn?.bookmarked
            return (
              <article className="sermon-card" key={s.id}>
                <SermonCover sermon={s} />
                <div className="sermon-body">
                  <div className="sermon-meta">
                    <span>
                      {s.month || deriveMonth(s.service_date)} · {s.week || deriveWeek(s.service_date)}
                    </span>
                    <span>{s.status}</span>
                  </div>
                  <h3>{s.title}</h3>
                  <p className="speaker">
                    {[
                      s.meeting_type,
                      s.service_date,
                      s.pastor,
                      s.bible_book && `${s.bible_book} ${s.bible_references || ''}`.trim()
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Church teaching'}
                  </p>
                  {s.description && <p className="sermon-description">{s.description}</p>}
                  <div className="sermon-tags">
                    {s.category && <span>{s.category}</span>}
                    {s.language && <span>{s.language}</span>}
                  </div>
                  {learningOnly && s.note && openNoteId !== s.id && (
                    <p className="sermon-description" style={{ fontStyle: 'italic' }}>
                      Note: {s.note}
                    </p>
                  )}
                  <div className="sermon-card-actions">
                    {s.hasPdf || learningOnly ? (
                      <>
                        <button type="button" onClick={() => openPdf(s, false)}>
                          Preview PDF
                        </button>
                        <button type="button" onClick={() => openPdf(s, true)}>
                          Download
                        </button>
                      </>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--muted)', alignSelf: 'center' }}>No PDF yet</span>
                    )}
                    {s.status === 'Published' && (
                      <>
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
                      </>
                    )}
                  </div>
                  {admin && !learningOnly && (
                    <div className="record-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSermon(s)
                          setShowUpload(true)
                        }}
                      >
                        Edit
                      </button>
                      <button type="button" onClick={() => togglePublish(s)}>
                        {s.status === 'Published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button type="button" onClick={() => removeSermon(s)}>
                        Delete
                      </button>
                    </div>
                  )}
                  {openNoteId === s.id && (
                    <div className="personal-note">
                      <textarea
                        rows={3}
                        placeholder="Write your personal study note..."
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
      ) : (
        <div className="empty-card">
          <div className="empty-icon"><BookOpen size={24}/></div>
          <h3>{learningOnly ? 'No saved sermons yet' : 'No sermons found'}</h3>
          <p>
            {learningOnly
              ? 'Save published sermons from the Sermons & Learning Library to build your personal study list.'
              : 'Upload a sermon PDF to share teachings with your congregation.'}
          </p>
        </div>
      )}

      {showUpload && (
        <SermonUploadModal
          initial={editingSermon}
          onClose={() => {
            setShowUpload(false)
            setEditingSermon(null)
          }}
          onSaved={() => {
            setShowUpload(false)
            setEditingSermon(null)
            onToast(editingSermon ? 'Sermon updated' : 'Sermon saved')
            load()
          }}
          onError={onError}
        />
      )}

      {pdfModal && (
        <ModalLayer label="Sermon PDF" onClose={closePdf} dismissOnBackdrop>
          <div className="pdf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pdf-head">
              <b>{pdfModal.title}</b>
              <button type="button" onClick={closePdf}>
                ×
              </button>
            </div>
            <iframe src={pdfModal.url} title={pdfModal.title} />
          </div>
        </ModalLayer>
      )}
    </>
  )
}

function SermonUploadModal({ initial, onClose, onSaved, onError }) {
  const initialDate = initial?.service_date || localDateInputValue()
  const [form, setForm] = useState({
    title: initial?.title || '',
    pastor: initial?.pastor || '',
    service_date: initialDate,
    month: initial?.month || deriveMonth(initialDate),
    week: initial?.week || deriveWeek(initialDate),
    meeting_type: initial?.meeting_type || 'Sunday Service',
    bible_book: initial?.bible_book || '',
    bible_references: initial?.bible_references || '',
    category: initial?.category || 'Teaching',
    language: initial?.language || 'English',
    description: initial?.description || '',
    status: initial?.status || 'Draft'
  })
  const [pdfFile, setPdfFile] = useState(null)
  const [audioFile, setAudioFile] = useState(null)
  const [coverFile, setCoverFile] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (form.status === 'Published' && !pdfFile && !audioFile && !initial?.hasPdf && !initial?.hasAudio) {
      onError('Please select a PDF or audio file before publishing.')
      return
    }
    setBusy(true)
    try {
      let id = initial?.id
      let baseRecord = initial
      if (initial) {
        const updated = await api(`/records/sermons/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ ...form, status: pdfFile || audioFile ? 'Draft' : form.status })
        })
        baseRecord = updated.record
      } else {
        const created = await api('/records/sermons', {
          method: 'POST',
          body: JSON.stringify({ ...form, status: 'Draft' })
        })
        id = created.record.id
        baseRecord = created.record
      }
      if (pdfFile) {
        await api(`/sermons/${id}/pdf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/pdf' },
          body: new Uint8Array(await pdfFile.arrayBuffer())
        })
      }
      if (audioFile) {
        await api(`/sermons/${id}/audio`, {
          method: 'POST',
          headers: { 'Content-Type': audioFile.type || 'audio/mpeg' },
          body: new Uint8Array(await audioFile.arrayBuffer())
        })
      }
      if (coverFile) {
        await api(`/sermons/${id}/cover`, {
          method: 'POST',
          headers: { 'Content-Type': coverFile.type || 'image/png' },
          body: new Uint8Array(await coverFile.arrayBuffer())
        })
      }
      if (form.status === 'Published' && (pdfFile || audioFile || !initial)) {
        await api(`/records/sermons/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ ...baseRecord, status: 'Published' })
        })
      }
      onSaved()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ModalLayer label="Sermon details" onClose={onClose}>
      <form className="modal sermon-form" onSubmit={submit}>
        <div className="modal-top">
          <div>
            <span className="eyebrow">SERMONS & LEARNING</span>
            <h2>{initial ? 'Edit sermon' : 'Upload sermon'}</h2>
            <p>{initial ? 'Update sermon details or replace files.' : 'Add the details and upload a PDF or audio recording.'}</p>
          </div>
          <button type="button" className="close-button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="form-grid">
          <label className="wide">
            Title
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </label>
          <label>
            Pastor / Speaker
            <input value={form.pastor} onChange={(e) => setForm({ ...form, pastor: e.target.value })} />
          </label>
          <label>
            Service date
            <input
              type="date"
              value={form.service_date}
              onChange={(e) => {
                const nextDate = e.target.value
                setForm({
                  ...form,
                  service_date: nextDate,
                  month: deriveMonth(nextDate),
                  week: deriveWeek(nextDate)
                })
              }}
            />
          </label>
          <label>
            Month
            <select value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })}>
              {MONTHS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Week
            <select value={form.week} onChange={(e) => setForm({ ...form, week: e.target.value })}>
              {WEEKS.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </label>
          <label>
            Meeting type
            <select value={form.meeting_type} onChange={(e) => setForm({ ...form, meeting_type: e.target.value })}>
              {MEETING_TYPES.map((mt) => (
                <option key={mt} value={mt}>{mt}</option>
              ))}
            </select>
          </label>
          <label>
            Bible book
            <input value={form.bible_book} onChange={(e) => setForm({ ...form, bible_book: e.target.value })} />
          </label>
          <label>
            References
            <input
              placeholder="e.g. 46:1-11"
              value={form.bible_references}
              onChange={(e) => setForm({ ...form, bible_references: e.target.value })}
            />
          </label>
          <label>
            Category
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </label>
          <label>
            Language
            <select
              value={['English', 'Telugu'].includes(form.language) ? form.language : 'Other'}
              onChange={(e) => {
                const val = e.target.value
                setForm({ ...form, language: val === 'Other' ? '' : val })
              }}
            >
              <option value="English">English</option>
              <option value="Telugu">Telugu</option>
              <option value="Other">Other (custom language)</option>
            </select>
          </label>
          {!['English', 'Telugu'].includes(form.language) && (
            <label>
              Custom language
              <input
                required
                placeholder="Enter language..."
                value={form.language}
                onChange={(e) => setForm({ ...form, language: e.target.value })}
              />
            </label>
          )}
          <label className="wide">
            Description
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>
          <label>
            Sermon PDF
            <input type="file" accept="application/pdf" onChange={(e) => setPdfFile(e.target.files?.[0] || null)} />
          </label>
          <label>
            Audio recording (optional)
            <input type="file" accept="audio/*" onChange={(e) => setAudioFile(e.target.files?.[0] || null)} />
          </label>
          <label>
            Cover image (optional)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
            />
          </label>
          <label className="wide">
            Status
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="Draft">Save as Draft</option>
              <option value="Published">Publish immediately</option>
            </select>
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-button" disabled={busy}>
            {busy ? 'Uploading…' : 'Save sermon'}
          </button>
        </div>
      </form>
    </ModalLayer>
  )
}

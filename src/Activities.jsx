import { ModalLayer } from './ModalLayer'
import React, { useEffect, useState } from 'react'
import { ClipboardList, Plus } from 'lucide-react'
import { api, isAdminRole } from './api'

export function ActivitiesView({ user, startCreating = false, initialCategory = 'All', onToast, onError, initialActivityId = null }) {
  const admin = isAdminRole(user.role)
  const [tab, setTab] = useState('browse')
  const [activities, setActivities] = useState([])
  const [categories, setCategories] = useState([])
  const [categoryFilter, setCategoryFilter] = useState(initialCategory)

  useEffect(() => {
    setCategoryFilter(initialCategory || 'All')
  }, [initialCategory])
  const [selected, setSelected] = useState(null)
  const [feed, setFeed] = useState([])
  const [history, setHistory] = useState([])
  const [reviews, setReviews] = useState([])
  const [showNew, setShowNew] = useState(admin && startCreating)
  const [editingActivity, setEditingActivity] = useState(null)
  const [showMemberModal, setShowMemberModal] = useState(false)
  const [showCatModal, setShowCatModal] = useState(false)

  const loadAll = async () => {
    try {
      const [actRes, catRes] = await Promise.all([api('/records/activities'), api('/activity-categories')])
      setActivities(actRes.records || [])
      setCategories(catRes.categories || [])
      if (admin) {
        const revRes = await api('/activity-review')
        setReviews(revRes.submissions || [])
      }
    } catch (e) {
      onError(e.message)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  useEffect(() => {
    if (!initialActivityId || !activities.length) return
    const match = activities.find((a) => a.id === initialActivityId)
    if (match) {
      setTab('browse')
      setSelected(match)
    }
  }, [initialActivityId, activities])

  useEffect(() => {
    if (tab === 'feed') {
      api('/community-feed')
        .then((d) => setFeed(d.items || []))
        .catch((e) => onError(e.message))
    } else if (tab === 'history') {
      api('/activity-history')
        .then((d) => setHistory(d.history || []))
        .catch((e) => onError(e.message))
    } else if (tab === 'review' && admin) {
      api('/activity-review')
        .then((d) => setReviews(d.submissions || []))
        .catch((e) => onError(e.message))
    }
  }, [tab])

  const togglePublish = async (act) => {
    const next = act.status === 'Published' ? 'Draft' : 'Published'
    try {
      await api(`/records/activities/${act.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...act, status: next })
      })
      onToast(`Activity ${next === 'Published' ? 'published' : 'moved to draft'}`)
      loadAll()
    } catch (e) {
      onError(e.message)
    }
  }

  const deleteActivity = async (act) => {
    if (!confirm(`Delete "${act.title}"?`)) return
    try {
      await api(`/records/activities/${act.id}`, { method: 'DELETE' })
      onToast('Activity deleted')
      setSelected(null)
      loadAll()
    } catch (e) {
      onError(e.message)
    }
  }

  const pendingCount = reviews.filter((r) => r.status === 'Pending').length
  const filteredActivities = activities.filter(
    (a) => categoryFilter === 'All' || a.category === categoryFilter
  )

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">CHURCH WORKSPACE</div>
          <h1>Activities & Engagement</h1>
          <p>{activities.length} activities</p>
        </div>
        {admin && (
          <div className="activity-heading-actions">
            <button className="secondary-button" onClick={() => setShowCatModal(true)}>
              Categories
            </button>
            <button className="secondary-button" onClick={() => setShowMemberModal(true)}>
              <Plus size={17}/> Member login
            </button>
            <button className="primary-button" onClick={() => setShowNew(true)}>
              <Plus size={17}/> New activity
            </button>
          </div>
        )}
      </div>

      <div className="activity-tabs">
        <button
          className={tab === 'browse' ? 'selected' : ''}
          onClick={() => {
            setTab('browse')
            setSelected(null)
          }}
        >
          Activities
        </button>
        <button className={tab === 'feed' ? 'selected' : ''} onClick={() => setTab('feed')}>
          Community Feed
        </button>
        <button className={tab === 'history' ? 'selected' : ''} onClick={() => setTab('history')}>
          My History
        </button>
        {admin && (
          <button className={tab === 'review' ? 'selected' : ''} onClick={() => setTab('review')}>
            Review Submissions{pendingCount > 0 && <b>{pendingCount}</b>}
          </button>
        )}
      </div>

      {tab === 'browse' && !selected && (
        <>
          <div className="activity-filters">
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="All">All categories</option>
              {['Children', 'Youth', 'Adults', 'Families'].map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              {categories
                .filter((c) => !['Children', 'Youth', 'Adults', 'Families'].includes(c.name))
                .map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
            </select>
            <span>{filteredActivities.length} shown</span>
          </div>

          {filteredActivities.length ? (
            <div className="activity-grid">
              {filteredActivities.map((a, idx) => (
                <article className="activity-card" key={a.id}>
                  <div className={`activity-art art-${idx % 4}`}>
                    <span>{a.category || 'Activity'}</span>
                  </div>
                  <div className="activity-card-body">
                    <div className="activity-card-meta">
                      <span>{a.difficulty || 'All ages'}</span>
                      <span>{a.points || 0} pts · {a.status}</span>
                    </div>
                    <h3>{a.title}</h3>
                    <p>{a.description || 'Share your reflection or participation response.'}</p>
                    <div className="activity-card-foot">
                      <span>{a.participation_count || 0} approved</span>
                      {admin && (
                        <>
                          <button
                            type="button"
                            className="activity-publish"
                            onClick={() => togglePublish(a)}
                          >
                            {a.status === 'Published' ? 'Unpublish' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            className="activity-publish"
                            onClick={() => {
                              setEditingActivity(a)
                              setShowNew(true)
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="activity-publish"
                            onClick={() => deleteActivity(a)}
                          >
                            Delete
                          </button>
                        </>
                      )}
                      <button type="button" onClick={() => setSelected(a)}>
                        Open →
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-card">
              <div className="empty-icon"><ClipboardList size={24}/></div>
              <h3>No activities yet</h3>
              <p>{admin ? 'Create an activity with questions to engage your church members.' : 'Your church has not published any activities yet.'}</p>
            </div>
          )}
        </>
      )}

      {tab === 'browse' && selected && (
        <ActivityDetail
          activity={selected}
          user={user}
          onBack={() => setSelected(null)}
          onToast={onToast}
          onError={onError}
        />
      )}

      {tab === 'feed' && (
        <div className="community-list">
          {feed.length ? (
            feed.map((item) => (
              <div className="community-card" key={item.id}>
                <div className="community-avatar">{(item.member_name || 'M').slice(0, 2).toUpperCase()}</div>
                <div>
                  <div className="community-byline">
                    <b>{item.member_name}</b>
                    <span>completed</span>
                    <b>{item.activity_title}</b>
                  </div>
                  <div className="community-answer">
                    {Object.values(item.answers || {}).filter(Boolean).join(' · ') || 'Completed'}
                  </div>
                  <small>{item.reviewed_at ? new Date(item.reviewed_at).toLocaleDateString() : ''}</small>
                </div>
                <span className="points-badge">+{item.points} pts</span>
              </div>
            ))
          ) : (
            <div className="empty-card">
              <h3>No community posts yet</h3>
              <p>Approved, opted-in member responses appear here.</p>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="submission-list">
          <div className="points-summary">
            <b>
              Total Points:{' '}
              {history.filter((h) => h.status === 'Approved').reduce((sum, h) => sum + (h.points || 0), 0)}
            </b>
            <span>{history.length} total submissions</span>
          </div>
          {history.length ? (
            history.map((h) => (
              <div className="history-row" key={h.id}>
                <div>
                  <b>{h.activity_title}</b>
                  <small>
                    {new Date(h.submitted_at).toLocaleDateString()}
                    {h.review_note ? ` · Note: ${h.review_note}` : ''}
                  </small>
                </div>
                <span className={`submission-status ${h.status.toLowerCase()}`}>{h.status}</span>
                <b>{h.points || 0} pts</b>
              </div>
            ))
          ) : (
            <div className="empty-card">
              <h3>No submissions yet</h3>
              <p>Complete an activity to see your history and earned points.</p>
            </div>
          )}
        </div>
      )}

      {tab === 'review' && admin && (
        <div className="submission-list">
          {reviews.length ? (
            reviews.map((sub) => (
              <ReviewCard
                key={sub.id}
                sub={sub}
                onReviewed={() => {
                  onToast('Submission updated')
                  loadAll()
                }}
                onError={onError}
              />
            ))
          ) : (
            <div className="empty-card">
              <h3>Nothing to review</h3>
              <p>Member activity submissions will appear here.</p>
            </div>
          )}
        </div>
      )}

      {showNew && (
        <NewActivityModal
          categories={categories}
          onClose={() => setShowNew(false)}
          onSaved={() => {
            setShowNew(false)
            onToast('Activity created')
            loadAll()
          }}
          onError={onError}
        />
      )}

      {showMemberModal && (
        <MemberLoginModal
          onClose={() => setShowMemberModal(false)}
          onSaved={() => {
            onToast('Member login created')
          }}
          onError={onError}
        />
      )}

      {showCatModal && (
        <CategoriesModal
          categories={categories}
          onClose={() => setShowCatModal(false)}
          onChanged={loadAll}
          onError={onError}
        />
      )}
    </>
  )
}

function ActivityDetail({ activity, user, onBack, onToast, onError }) {
  const [answers, setAnswers] = useState({})
  const [sharePublic, setSharePublic] = useState(false)
  const [busy, setBusy] = useState(false)
  const [existingSubmission, setExistingSubmission] = useState(null)
  const [checkingSubmission, setCheckingSubmission] = useState(user.role === 'Church Member')
  const questions = activity.questions || []
  const isMember = user.role === 'Church Member'

  useEffect(() => {
    if (!isMember) return
    let alive = true
    api('/activity-history')
      .then(({ history }) => {
        if (alive) setExistingSubmission(history.find((item) => item.activity_id === activity.id) || null)
      })
      .catch((err) => onError(err.message))
      .finally(() => {
        if (alive) setCheckingSubmission(false)
      })
    return () => {
      alive = false
    }
  }, [activity.id, isMember, onError])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api(`/activities/${activity.id}/submissions`, {
        method: 'POST',
        body: JSON.stringify({ answers, share_public: sharePublic })
      })
      onToast('Response submitted for review')
      onBack()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="activity-detail">
      <button type="button" className="secondary-button" onClick={onBack}>
        ← Back to activities
      </button>
      <div className="activity-detail-top">
        <span className="activity-category">{activity.category || 'Activity'}</span>
        <h2>{activity.title}</h2>
        <p>{activity.description}</p>
      </div>
      {isMember ? (
        checkingSubmission ? (
          <p role="status">Checking your activity history…</p>
        ) : existingSubmission ? (
          <p role="status">
            You already submitted this activity. Your response is {existingSubmission.status.toLowerCase()}.
          </p>
        ) : <form className="activity-answer-form" onSubmit={submit}>
          <h3>Your response</h3>
          {questions.map((q) => (
            <label key={q.id}>
              {q.question}
              {q.required && <em>Required</em>}
              {q.format === 'Paragraph answer' ? (
                <textarea
                  rows={3}
                  required={q.required}
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                />
              ) : (
                <input
                  required={q.required}
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                />
              )}
            </label>
          ))}
          <label className="share-choice">
            <input
              type="checkbox"
              checked={sharePublic}
              onChange={(e) => setSharePublic(e.target.checked)}
            />
            Share my approved response in the church community feed
          </label>
          <button className="primary-button" disabled={busy}>
            {busy ? 'Submitting…' : 'Submit response'}
          </button>
        </form>
      ) : (
        <div className="activity-detail-info">
          <b>{activity.points || 0} points · {questions.length} questions</b>
          {questions.map((q, i) => (
            <p key={q.id}>
              {i + 1}. {q.question} ({q.format})
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

function ReviewCard({ sub, onReviewed, onError }) {
  const [points, setPoints] = useState(sub.points || 10)
  const [note, setNote] = useState(sub.review_note || '')
  const [busy, setBusy] = useState(false)

  const decide = async (status) => {
    setBusy(true)
    try {
      await api(`/activity-submissions/${sub.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status, points: Number(points) || 0, review_note: note })
      })
      onReviewed()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="submission-card">
      <div className="submission-head">
        <div>
          <h3>{sub.activity_title}</h3>
          <p>
            By {sub.member_name} · {new Date(sub.submitted_at).toLocaleDateString()}
          </p>
        </div>
        <span className={`submission-status ${sub.status.toLowerCase()}`}>{sub.status}</span>
      </div>
      <div className="answers-list">
        {(sub.questions || []).map((qa, i) => (
          <p key={i}>
            <b>{qa.question}</b>
            {qa.answer || '—'}
          </p>
        ))}
      </div>
      {sub.status === 'Pending' && (
        <>
          <input
            className="review-note"
            placeholder="Optional review note..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="review-actions">
            <label>
              Points
              <input type="number" min={0} max={1000} value={points} onChange={(e) => setPoints(e.target.value)} />
            </label>
            <button type="button" className="secondary-button" disabled={busy} onClick={() => decide('Rejected')}>
              Reject
            </button>
            <button type="button" className="primary-button" disabled={busy} onClick={() => decide('Approved')}>
              Approve
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function NewActivityModal({ initial, categories, onClose, onSaved, onError }) {
  const [title, setTitle] = useState(initial?.title || '')
  const [category, setCategory] = useState(initial?.category || 'Children')
  const [difficulty, setDifficulty] = useState(initial?.difficulty || 'All ages')
  const [points, setPoints] = useState(initial?.points ?? 10)
  const [description, setDescription] = useState(initial?.description || '')
  const [status, setStatus] = useState(initial?.status || 'Published')
  const [questions, setQuestions] = useState(
    initial?.questions?.length
      ? initial.questions
      : [{ id: crypto.randomUUID(), question: '', format: 'Short answer', required: true }]
  )

  const submit = async (e) => {
    e.preventDefault()
    try {
      await api(initial ? `/records/activities/${initial.id}` : '/records/activities', {
        method: initial ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...(initial || {}),
          title,
          category,
          difficulty,
          points: Number(points) || 0,
          description,
          status,
          questions: questions.filter((q) => q.question.trim())
        })
      })
      onSaved()
    } catch (err) {
      onError(err.message)
    }
  }

  return (
    <ModalLayer label="Activity details" onClose={onClose}>
      <form className="modal activity-form" onSubmit={submit}>
        <div className="modal-top">
          <div>
            <span className="eyebrow">ACTIVITIES & ENGAGEMENT</span>
            <h2>{initial ? 'Edit activity' : 'New activity'}</h2>
          </div>
          <button type="button" className="close-button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <label>
          Title
          <input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="activity-form-row">
          <label>
            Category
            <input value={category} onChange={(e) => setCategory(e.target.value)} />
          </label>
          <label>
            Points
            <input type="number" min={0} max={1000} value={points} onChange={(e) => setPoints(e.target.value)} />
          </label>
        </div>
        <div className="activity-form-row">
          <label>
            Audience / Difficulty
            <input value={difficulty} onChange={(e) => setDifficulty(e.target.value)} />
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="Published">Published</option>
              <option value="Draft">Draft</option>
            </select>
          </label>
        </div>
        <label>
          Description
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="question-editor-head" style={{ marginTop: 14 }}>
          <h3>Questions</h3>
          <button
            type="button"
            className="secondary-button"
            onClick={() =>
              setQuestions([
                ...questions,
                { id: crypto.randomUUID(), question: '', format: 'Short answer', required: true }
              ])
            }
          >
            ＋ Add question
          </button>
        </div>
        {questions.map((q, idx) => (
          <div className="question-editor" key={q.id}>
            <div className="question-title-row">
              <span>Question {idx + 1}</span>
              {questions.length > 1 && (
                <button
                  type="button"
                  onClick={() => setQuestions(questions.filter((x) => x.id !== q.id))}
                >
                  Remove
                </button>
              )}
            </div>
            <input
              required
              maxLength={1000}
              placeholder="Enter question..."
              value={q.question}
              onChange={(e) =>
                setQuestions(questions.map((x) => (x.id === q.id ? { ...x, question: e.target.value } : x)))
              }
            />
            <div className="activity-form-row">
              <select
                value={q.format}
                onChange={(e) =>
                  setQuestions(questions.map((x) => (x.id === q.id ? { ...x, format: e.target.value } : x)))
                }
              >
                <option>Short answer</option>
                <option>Paragraph answer</option>
              </select>
              <label className="required-check">
                <input
                  type="checkbox"
                  checked={q.required}
                  onChange={(e) =>
                    setQuestions(questions.map((x) => (x.id === q.id ? { ...x, required: e.target.checked } : x)))
                  }
                />
                Required
              </label>
            </div>
          </div>
        ))}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-button">Create activity</button>
        </div>
      </form>
    </ModalLayer>
  )
}

export function MemberLoginModal({ onClose, onSaved, onError }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [category, setCategory] = useState('Adult')
  const [created, setCreated] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/activity-members', {
        method: 'POST',
        body: JSON.stringify({ name, email: phone.trim(), phone: phone.trim(), password, category })
      })
      setCreated({ name: name.trim(), phone: phone.trim(), password, category })
      onSaved()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const copyCreds = () => {
    if (!created) return
    const text = `Christian Assemblies Member Login\nURL: ${window.location.origin}\nPhone: ${created.phone}\nTemporary Password: ${created.password}\nCategory: ${created.category}`
    navigator.clipboard?.writeText(text)
  }

  return (
    <ModalLayer label="Member login" onClose={onClose}>
      <div className="modal">
        <div className="modal-top">
          <div>
            <span className="eyebrow">MEMBER ACCESS</span>
            <h2>{created ? 'Member login ready' : 'Create member login'}</h2>
          </div>
          <button type="button" className="close-button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {created ? (
          <div>
            <div className="callout" style={{ marginBottom: 14 }}>
              Share these sign-in credentials with <b>{created.name}</b>. They can sign in to view published sermons, submit activities, and manage their learning journey.
            </div>
            <div className="answers-list">
              <p>
                <b>Member Sign-in URL</b>
                {window.location.origin}/
              </p>
              <p>
                <b>Phone number</b>
                {created.phone}
              </p>
              <p>
                <b>Temporary Password</b>
                {created.password}
              </p>
              <p>
                <b>Category</b>
                {created.category}
              </p>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={copyCreds}>
                Copy credentials
              </button>
              <button type="button" className="primary-button" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>
              Full name
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              Phone number
              <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label>
              Temporary password (min 8 chars)
              <input
                required
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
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
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={onClose}>
                Cancel
              </button>
              <button className="primary-button" disabled={busy}>
                {busy ? 'Creating…' : 'Create login'}
              </button>
            </div>
          </form>
        )}
      </div>
    </ModalLayer>
  )
}

function CategoriesModal({ categories, onClose, onChanged, onError }) {
  const [name, setName] = useState('')

  const add = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    try {
      await api('/activity-categories', { method: 'POST', body: JSON.stringify({ name }) })
      setName('')
      onChanged()
    } catch (err) {
      onError(err.message)
    }
  }

  const remove = async (id) => {
    try {
      await api(`/activity-categories/${id}`, { method: 'DELETE' })
      onChanged()
    } catch (err) {
      onError(err.message)
    }
  }

  return (
    <ModalLayer label="Categories" onClose={onClose}>
      <div className="modal">
        <div className="modal-top">
          <div>
            <span className="eyebrow">ACTIVITIES</span>
            <h2>Categories</h2>
          </div>
          <button type="button" className="close-button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <form onSubmit={add} style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <input
            style={{ margin: 0 }}
            placeholder="New category name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="primary-button">Add</button>
        </form>
        <div className="quick-list">
          {categories.map((c) => (
            <div
              key={c.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 10px',
                border: '1px solid var(--line)',
                borderRadius: 7,
                fontSize: 13
              }}
            >
              <span>{c.name}</span>
              <button
                type="button"
                className="secondary-button"
                style={{ padding: '4px 8px' }}
                onClick={() => remove(c.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </ModalLayer>
  )
}

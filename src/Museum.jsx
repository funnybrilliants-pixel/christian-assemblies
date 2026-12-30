import { ModalLayer } from './ModalLayer'
import { Images } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { api, fetchAuthBlob } from './api'
import { SermonCover } from './Sermons'

export function MuseumView({ onNavigate, onOpenMemberLogin, onError }) {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sermons, setSermons] = useState([])
  const [activities, setActivities] = useState([])
  const [feed, setFeed] = useState([])
  const [courses, setCourses] = useState([])
  const [resources, setResources] = useState([])
  const [pdfModal, setPdfModal] = useState(null)

  useEffect(() => {
    Promise.all([
      api('/records/sermons').catch(() => ({ records: [] })),
      api('/records/activities').catch(() => ({ records: [] })),
      api('/community-feed').catch(() => ({ items: [] })),
      api('/records/courses').catch(() => ({ records: [] })),
      api('/records/resources').catch(() => ({ records: [] }))
    ])
      .then(([s, a, f, c, r]) => {
        setSermons(s.records || [])
        setActivities(a.records || [])
        setFeed(f.items || [])
        setCourses(c.records || [])
        setResources(r.records || [])
      })
      .catch((e) => onError(e.message))
  }, [])

  const openPdf = async (sermon) => {
    try {
      const blob = await fetchAuthBlob(`/sermons/${sermon.id}/pdf`)
      const url = URL.createObjectURL(blob)
      setPdfModal({ title: sermon.title, url })
    } catch (e) {
      onError(e.message)
    }
  }

  const closePdf = () => {
    if (pdfModal?.url) URL.revokeObjectURL(pdfModal.url)
    setPdfModal(null)
  }

  const q = search.trim().toLowerCase()
  const match = (text) => !q || (text || '').toLowerCase().includes(q)

  const filteredSermons = sermons.filter((s) =>
    match(`${s.title} ${s.pastor} ${s.bible_book} ${s.category}`)
  )
  const filteredActivities = activities.filter((a) =>
    match(`${a.title} ${a.category} ${a.description}`)
  )
  const filteredFeed = feed.filter((f) =>
    match(`${f.member_name} ${f.activity_title} ${Object.values(f.answers || {}).join(' ')}`)
  )
  const filteredExtras = [
    ...courses.map((c) => ({ ...c, kind: 'Course' })),
    ...resources.map((r) => ({ ...r, kind: 'Resource' }))
  ].filter((x) => match(`${x.title} ${x.description} ${x.kind}`))

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">CHURCH MUSEUM</div>
          <h1>Exhibit &amp; Results Gallery</h1>
          <p>
            Visual showcase of sermons, activities, community highlights, and teaching resources.
          </p>
        </div>
        <div className="module-actions">
          <button type="button" className="secondary-button" onClick={() => onNavigate('sermons', 'All', true)}>
            ＋ Upload Sermon
          </button>
          <button type="button" className="secondary-button" onClick={() => onNavigate('activities', 'All', true)}>
            ＋ New Activity
          </button>
          <button type="button" className="primary-button" onClick={onOpenMemberLogin}>
            ＋ Member Login
          </button>
        </div>
      </div>

      <div className="activity-tabs">
        {[
          ['all', `All Exhibits (${filteredSermons.length + filteredActivities.length + filteredFeed.length + filteredExtras.length})`],
          ['sermons', `Sermons (${filteredSermons.length})`],
          ['activities', `Activities (${filteredActivities.length})`],
          ['feed', `Community Highlights (${filteredFeed.length})`],
          ['extras', `Courses & Library (${filteredExtras.length})`]
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={filter === key ? 'selected' : ''}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="library-controls">
        <input
          className="member-search"
          placeholder="Search exhibits by title, speaker, member, or category..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {(filter === 'all' || filter === 'sermons') && filteredSermons.length > 0 && (
        <section className="museum-section">
          <div className="panel-heading">
            <div>
              <h2>Sermons Exhibit</h2>
              <p>{filteredSermons.length} teachings</p>
            </div>
            <button type="button" className="text-button" onClick={() => onNavigate('sermons')}>
              Manage sermons →
            </button>
          </div>
          <div className="museum-grid">
            {filteredSermons.map((s) => (
              <article className="museum-plaque" key={s.id}>
                <SermonCover sermon={s} />
                <div className="museum-plaque-body">
                  <div className="sermon-meta">
                    <span>{s.service_date || 'Undated'}</span>
                    <span className="record-status">{s.status}</span>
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
                      <button type="button" onClick={() => openPdf(s)}>
                        Preview PDF
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {(filter === 'all' || filter === 'activities') && filteredActivities.length > 0 && (
        <section className="museum-section">
          <div className="panel-heading">
            <div>
              <h2>Activities Exhibit</h2>
              <p>{filteredActivities.length} experiences</p>
            </div>
            <button type="button" className="text-button" onClick={() => onNavigate('activities')}>
              Manage activities →
            </button>
          </div>
          <div className="museum-grid">
            {filteredActivities.map((a, idx) => (
              <article className="museum-plaque" key={a.id}>
                <div className={`activity-art art-${idx % 4}`}>
                  <span>{a.category || 'Activity'}</span>
                </div>
                <div className="museum-plaque-body">
                  <div className="sermon-meta">
                    <span>{a.points || 0} pts · {a.participation_count || 0} approved</span>
                    <span className="record-status">{a.status}</span>
                  </div>
                  <h3>{a.title}</h3>
                  <p className="sermon-description">
                    {a.description || 'Interactive congregation reflection.'}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {(filter === 'all' || filter === 'feed') && filteredFeed.length > 0 && (
        <section className="museum-section">
          <div className="panel-heading">
            <div>
              <h2>Community Highlights</h2>
              <p>{filteredFeed.length} approved member reflections</p>
            </div>
          </div>
          <div className="museum-grid">
            {filteredFeed.map((item) => (
              <article className="museum-plaque" key={item.id}>
                <div className="museum-plaque-body">
                  <div className="sermon-meta">
                    <span>{item.member_name}</span>
                    <span className="points-badge">+{item.points} pts</span>
                  </div>
                  <h3>{item.activity_title}</h3>
                  <p className="community-answer">
                    {Object.values(item.answers || {}).filter(Boolean).join(' · ') || 'Completed'}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {(filter === 'all' || filter === 'extras') && filteredExtras.length > 0 && (
        <section className="museum-section">
          <div className="panel-heading">
            <div>
              <h2>Courses &amp; Digital Library</h2>
              <p>{filteredExtras.length} items</p>
            </div>
          </div>
          <div className="museum-grid">
            {filteredExtras.map((x) => (
              <article className="museum-plaque" key={x.id}>
                <div className="museum-plaque-body">
                  <div className="sermon-meta">
                    <span>{x.kind}</span>
                    <span className="record-status">{x.status}</span>
                  </div>
                  <h3>{x.title}</h3>
                  {x.description && <p className="sermon-description">{x.description}</p>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {filteredSermons.length + filteredActivities.length + filteredFeed.length + filteredExtras.length === 0 && (
        <div className="empty-card">
          <div className="empty-icon"><Images size={24}/></div>
          <h3>The Museum is ready for your first exhibit</h3>
          <p>
            Use the Quick Add buttons above to upload a sermon, create an activity, or invite members.
          </p>
        </div>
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

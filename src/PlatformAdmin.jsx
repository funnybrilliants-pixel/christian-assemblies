import React, { useEffect, useState } from 'react'
import { api } from './api'

const formatCount = (value) => new Intl.NumberFormat().format(value || 0)

export function PlatformAdminView({ onError }) {
  const [churches, setChurches] = useState([])
  const [sources, setSources] = useState([])
  const [tenantId, setTenantId] = useState('')
  const [source, setSource] = useState('members')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [loadingChurches, setLoadingChurches] = useState(true)
  const [loadingData, setLoadingData] = useState(false)

  useEffect(() => {
    let active = true
    api('/platform/tenants')
      .then((data) => {
        if (!active) return
        setChurches(data.churches || [])
        setSources(data.sources || [])
        setTenantId(data.churches?.[0]?.id || '')
      })
      .catch((error) => onError(error.message))
      .finally(() => {
        if (active) setLoadingChurches(false)
      })
    return () => {
      active = false
    }
  }, [onError])

  useEffect(() => {
    if (!tenantId) {
      setResult(null)
      return
    }
    let active = true
    setResult(null)
    setLoadingData(true)
    api(`/platform/tenants/${encodeURIComponent(tenantId)}/data/${encodeURIComponent(source)}?page=${page}`)
      .then((data) => {
        if (active) setResult(data)
      })
      .catch((error) => {
        if (active) onError(error.message)
      })
      .finally(() => {
        if (active) setLoadingData(false)
      })
    return () => {
      active = false
    }
  }, [tenantId, source, page, onError])

  const selectedChurch = churches.find((church) => church.id === tenantId)
  const selectedSource = sources.find((item) => item.id === source)
  const pageCount = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1
  const totalRecords = selectedChurch
    ? Object.values(selectedChurch.counts).reduce((sum, count) => sum + count, 0)
    : 0

  return (
    <>
      <div className="list-heading">
        <div>
          <div className="eyebrow">PLATFORM ADMINISTRATION</div>
          <h1>All Churches</h1>
          <p>Read-only access to church workspaces and their records.</p>
        </div>
      </div>

      <section className="panel" style={{ marginBottom: 18, borderColor: 'var(--accent)' }}>
        <strong>Cross-church access includes sensitive information.</strong>
        <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 13 }}>
          Member profiles, private prayer requests, learning notes, activity responses, and care-group conversations may be visible here. Access is read-only and each data view is logged.
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="form-grid">
          <label>
            Church
            <select
              value={tenantId}
              onChange={(event) => {
                setTenantId(event.target.value)
                setPage(1)
              }}
              disabled={loadingChurches || !churches.length}
            >
              {churches.map((church) => (
                <option key={church.id} value={church.id}>{church.name}</option>
              ))}
            </select>
          </label>
          <label>
            Data source
            <select
              value={source}
              onChange={(event) => {
                setSource(event.target.value)
                setPage(1)
              }}
              disabled={!sources.length}
            >
              {sources.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>
        </div>
        {selectedChurch && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            <span className="record-status">{formatCount(churches.length)} churches</span>
            <span className="record-status">{formatCount(totalRecords)} workspace module records</span>
            <span className="record-status">
              {formatCount(selectedChurch.counts.members)} members
            </span>
            <span className="record-status">
              {formatCount(selectedChurch.counts.visitors)} visitors
            </span>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>{selectedChurch?.name || (loadingChurches ? 'Loading churches…' : 'No churches yet')}</h2>
            <p>
              {selectedSource?.label || 'Church data'}
              {result ? ` · ${formatCount(result.total)} records` : ''}
            </p>
          </div>
          {result && result.total > 0 && (
            <span className="record-status">Page {page} of {pageCount}</span>
          )}
        </div>

        {loadingData ? (
          <p role="status" style={{ color: 'var(--muted)' }}>Loading church data…</p>
        ) : result?.records.length ? (
          <>
            <div className="records-table-wrap">
              <table className="records-table">
                <thead>
                  <tr>
                    <th>RECORD</th>
                    <th>STATUS</th>
                    <th>UPDATED</th>
                    <th>DETAILS</th>
                  </tr>
                </thead>
                <tbody>
                  {result.records.map((record, index) => (
                    <tr key={record.id || `${source}-${index}`}>
                      <td><b>{record.title || record.name || record.action || 'Record'}</b></td>
                      <td>{record.status || record.role || '—'}</td>
                      <td>
                        {record.updated_at || record.created_at || record.submitted_at
                          ? new Date(record.updated_at || record.created_at || record.submitted_at).toLocaleString()
                          : '—'}
                      </td>
                      <td>
                        <details>
                          <summary>View record</summary>
                          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: 620 }}>
                            {JSON.stringify(record, null, 2)}
                          </pre>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pageCount > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={page <= 1 || loadingData}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>
                <span style={{ color: 'var(--muted)', fontSize: 13 }}>
                  {formatCount((page - 1) * result.pageSize + 1)}–{formatCount(Math.min(page * result.pageSize, result.total))} of {formatCount(result.total)}
                </span>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={page >= pageCount || loadingData}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        ) : result ? (
          <div className="empty-card">
            <h3>No {selectedSource?.label.toLowerCase() || 'records'} for this church</h3>
            <p>Select another data source or church to continue.</p>
          </div>
        ) : null}
      </section>
    </>
  )
}

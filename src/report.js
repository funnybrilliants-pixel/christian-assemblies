export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))

export function exportRowsHtml(title, rows, churchName = 'Christian Assemblies') {
  const th = ['Title / Name', 'Status', 'Details', 'Updated']
  const trs = rows
    .map((r, i) => {
      const details = [
        r.email,
        r.phone,
        r.category,
        Array.isArray(r.members) && r.members.length ? `Members: ${r.members.map((m) => m?.title || '').join(', ')}` : '',
        r.month && r.week ? `${r.month} · ${r.week}` : '',
        r.meeting_type,
        r.presentCount != null ? `${r.presentCount} Present, ${r.absentCount} Absent` : '',
        r.description
      ]
        .filter(Boolean)
        .join(' · ')
      const updated = r.updated_at ? new Date(r.updated_at).toLocaleDateString() : '—'
      const bg = i % 2 === 1 ? '#f8fafc' : '#ffffff'
      return `<tr style="background:${bg}"><td><strong>${escapeHtml(r.title || '')}</strong></td><td><span class="badge">${escapeHtml(r.status || '')}</span></td><td>${escapeHtml(details)}</td><td>${escapeHtml(updated)}</td></tr>`
    })
    .join('')
  const dateStr = new Date().toLocaleDateString()
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(churchName)} — ${escapeHtml(title)}</title><style>body{font-family:'Segoe UI',Arial,sans-serif;padding:32px;color:#0f172a} .header{border-bottom:3px solid #1d4ed8;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-end} .church{font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1d4ed8;margin-bottom:4px} h1{margin:0;font-size:24px} .meta{font-size:12px;color:#64748b} table{width:100%;border-collapse:collapse;margin-top:8px} th,td{border:1px solid #e2e8f0;padding:10px 12px;text-align:left;font-size:13px;vertical-align:top} th{background:#1e3a8a;color:#ffffff;font-weight:600;text-transform:uppercase;font-size:11px;letter-spacing:0.05em} .badge{display:inline-block;padding:2px 8px;border-radius:999px;background:#dbeafe;color:#1e40af;font-size:11px;font-weight:600}</style></head><body><div class="header"><div><div class="church">${escapeHtml(churchName)}</div><h1>${escapeHtml(title)} Report</h1></div><div class="meta">Generated ${escapeHtml(dateStr)} · ${rows.length} records</div></div><table><thead><tr>${th.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${trs}</tbody></table></body></html>`
}


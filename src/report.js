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

export function exportLearningJournalHtml(title, childName, entries, churchName = 'Christian Assemblies') {
  const rows = entries.map((entry, index) => {
    const answers = (entry.questions || [])
      .map(item => `<p><strong>${escapeHtml(item.question || 'Answer')}</strong><br>${escapeHtml(item.answer || 'No answer recorded')}</p>`)
      .join('') || '<p>No answers recorded</p>'
    const checked = entry.reviewed_at || entry.teacher_reply
      ? escapeHtml(entry.reviewed_date || 'Checked')
      : 'Awaiting teacher review'
    const reply = entry.teacher_reply
      ? `<p>${escapeHtml(entry.teacher_reply)}</p>`
      : 'No teacher reply yet'
    return `<tr style="background:${index % 2 ? '#f8fafc' : '#ffffff'}"><td><strong>${escapeHtml(entry.activity_title || '')}</strong></td><td>${escapeHtml(entry.submitted_date || '')}</td><td><span class="badge">${escapeHtml(entry.status_label || '')}</span><br>${checked}</td><td>${answers}</td><td>${reply}</td></tr>`
  }).join('')
  const date = new Date().toLocaleDateString()
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(churchName)} — ${escapeHtml(title)}</title><style>body{font-family:'Segoe UI',Arial,sans-serif;padding:32px;color:#17231e}.header{border-bottom:3px solid #557b5d;padding-bottom:14px;margin-bottom:20px}.church{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#557b5d}h1{margin:5px 0;font-size:25px}.meta{font-size:12px;color:#64748b}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{border:1px solid #dce5dd;padding:10px;text-align:left;font-size:12px;vertical-align:top}th{background:#31543b;color:white;text-transform:uppercase;font-size:10px;letter-spacing:.04em}td p{margin:0 0 8px;white-space:pre-wrap}.badge{display:inline-block;padding:3px 8px;border-radius:999px;background:#e5efe6;color:#31543b;font-size:10px;font-weight:700}@media print{body{padding:0}tr{break-inside:avoid}}</style></head><body><header class="header"><div class="church">${escapeHtml(churchName)}</div><h1>${escapeHtml(title)} Learning Journal</h1><div class="meta">${escapeHtml(childName)} · Generated ${escapeHtml(date)} · ${entries.length} memories</div></header><table><thead><tr><th>Story / Activity</th><th>Submitted</th><th>Teacher status</th><th>Your answers</th><th>Teacher reply</th></tr></thead><tbody>${rows}</tbody></table></body></html>`
}


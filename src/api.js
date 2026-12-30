export const getToken = () => localStorage.getItem('church-os-token')

export async function api(url, options = {}) {
  const token = getToken()
  const isBinary = options.body instanceof Uint8Array || options.body instanceof Blob || options.body instanceof ArrayBuffer
  const headers = {
    ...(isBinary ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  }
  const res = await fetch(`/api${url}`, { ...options, headers })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}

export async function fetchAuthBlob(url) {
  const token = getToken()
  const res = await fetch(`/api${url}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || 'Could not load file')
  }
  return res.blob()
}

export const isAdminRole = (role) =>
  ['Church Owner', 'Senior Pastor', 'Church Administrator'].includes(role)

export const isPlatformAdminRole = (role) => role === 'Platform Administrator'

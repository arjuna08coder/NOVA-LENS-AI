export function apiBase(): string {
  // Use /api/ as the base when running on Vercel serverless functions.
  // Set VITE_API_BASE_URL to a full URL (e.g. https://your-backend.vercel.app)
  // to proxy to a separate backend host.
  const configured = (import.meta.env.VITE_API_BASE_URL || '/api').trim().replace(/\/+$/, '')
  return configured || '/api'
}

export const API_BASE = apiBase()

export function apiUrl(path: string): string {
  const base = apiBase()
  const p = path.startsWith('/') ? path : `/${path}`
  return `${base}${p}`
}

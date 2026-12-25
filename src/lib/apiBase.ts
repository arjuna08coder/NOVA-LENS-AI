export function apiBase(): string {
  // Use /api/ as the base when running on Vercel serverless functions,
  // or when VITE_API_BASE_URL is not explicitly set (development without a running backend).
  // Set VITE_API_BASE_URL to a full URL (e.g. https://your-service.onrender.com)
  // to proxy to a separate backend host.
  const configured = (import.meta.env.VITE_API_BASE_URL || '/api').trim().replace(/\/+$/, '')
  // If the user set a full URL, use it; otherwise default to /api/ for Vercel serverless.
  return configured || '/api'
}

export const API_BASE = apiBase()

export function apiUrl(path: string): string {
  const base = apiBase()
  const p = path.startsWith('/') ? path : `/${path}`
  return `${base}${p}`
}

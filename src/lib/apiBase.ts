/**
 * Where the Nova AI Lens Flask backend lives.
 *
 *   VITE_API_BASE_URL set  -> use it (for example "https://api.example.com")
 *   Vite dev server        -> "" so /analyze, /eval/* go through the dev proxy
 *   built site / preview   -> http://127.0.0.1:8000 (python backend/app.py)
 */
const envBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

export const API_BASE: string = (
  envBase && envBase.length > 0
    ? envBase
    : import.meta.env.DEV
      ? ''
      : 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

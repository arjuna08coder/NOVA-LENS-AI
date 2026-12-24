import { StrictMode } from 'react'
import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter, useLocation, useNavigationType } from 'react-router-dom'
import App from './App.tsx'
import NovaErrorBoundary from './lib/nova-error-boundary'
import './nova-theme.css'
import './index.css'
import './nova-overrides.css'

// basename: where this app is mounted. In the editor that is '/', but a
// published site is served from /api/live-assets/<id>/, and a router
// comparing its routes against the raw pathname would match none of
// them — a shared link to /about rendered an empty page. The server
// sets __NOVA_BASENAME__ when it serves the published shell.
const basename = (window as any).__NOVA_BASENAME__ || '/'

// The workspace preview is sandboxed, so history.pushState throws there
// and a BrowserRouter cannot navigate at all. MemoryRouter behaves
// identically from the app's point of view and needs no URL.
const inPreview = (window as any).__NOVA_ROUTER__ === 'memory'
const Router: any = inPreview ? MemoryRouter : BrowserRouter
const routerProps: any = inPreview
  ? { initialEntries: ['/'] }
  : { basename }

// The boundary's reset key. It has to be read INSIDE the router: a
// MemoryRouter never touches the URL, so the location it holds is the
// only thing that knows the preview moved to another page. Without this
// the boundary compared undefined with undefined and one broken route
// was a dead app until a reload.
function NovaRoutedBoundary({ children }: { children: ReactNode }) {
  const location = useLocation()
  return (
    <NovaErrorBoundary resetKey={location.pathname + location.search}>
      {children}
    </NovaErrorBoundary>
  )
}

// A new page opens at its top. The browser does this for a real page load
// and not for a router's: a link low on one page opened the next one
// partway down. Left alone: the first load, Back/Forward (the visitor
// returns to where they were) and a change of ?query on the same page.
// Rendered before the app, so a page that scrolls itself has the last word.
function NovaPageTop() {
  const { pathname, hash } = useLocation()
  const how = useNavigationType()
  const last = useRef(pathname)
  useLayoutEffect(() => {
    if (last.current === pathname) return
    last.current = pathname
    if (how === 'POP') return
    let target: HTMLElement | null = null
    try {
      target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
    } catch {}
    if (target) target.scrollIntoView({ behavior: 'instant' as ScrollBehavior })
    else window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname, hash, how])
  return null
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router {...routerProps}>
      <NovaPageTop />
      <NovaRoutedBoundary>
        <App />
      </NovaRoutedBoundary>
    </Router>
  </StrictMode>,
)

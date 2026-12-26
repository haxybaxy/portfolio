import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import './index.css'
import BlogControls from './components/BlogControls'
import BlogFooter from './components/BlogFooter'
import { attachGlyphRipple, RIPPLE_SELECTOR } from './hooks/useGlyphRipple'
import { blogLink } from './navItems'

const root = document.getElementById('root')!
const isHome = window.location.pathname === '/'

if (import.meta.env.DEV) {
  // Nothing is prerendered in dev, so render the page from scratch. This branch drops out of production bundles.
  const { default: App } = await import('./App')
  const { default: StaticPage } = await import('./pages/StaticPage')
  createRoot(root).render(
    <StrictMode>
      {isHome ? (
        <App />
      ) : (
        <>
          <BlogControls />
          <StaticPage path={window.location.pathname} />
          {window.location.pathname.startsWith(`${blogLink.href}/`) && <BlogFooter />}
        </>
      )}
    </StrictMode>,
  )
} else if (isHome) {
  const { default: App } = await import('./App')
  hydrateRoot(
    root,
    <StrictMode>
      <App />
    </StrictMode>,
  )
} else {
  // Blog pages are static HTML, so only the theme toggle, the koi's hover and the footer under posts need JS, and the
  // markdown pipeline never reaches the browser
  hydrateRoot(
    document.getElementById('controls')!,
    <StrictMode>
      <BlogControls />
    </StrictMode>,
  )
  const footer = document.getElementById('footer')
  if (footer) {
    hydrateRoot(
      footer,
      <StrictMode>
        <BlogFooter />
      </StrictMode>,
    )
  }
  document.querySelectorAll<HTMLElement>(RIPPLE_SELECTOR).forEach(attachGlyphRipple)
}

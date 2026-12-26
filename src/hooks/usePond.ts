import { useEffect, useRef, useState, type RefObject } from 'react'
import { createPondScene, POND_FONT, pondPalette, type SavedKoi } from '../pondScene'
import { isDark, onClassChange } from './useTheme'

const FRAME_MS = 1000 / 24
/** While a koi is sprinting */
const FAST_FRAME_MS = 1000 / 60
/** Longest step in seconds, so the fish don't leap after a stall */
const MAX_STEP = 0.1
const MAX_PIXEL_RATIO = 2
/** Blocks of text the pond stays faint behind: each section's content on the scrolling page, the page's own elsewhere */
const TEXT = 'main > section > *, main > :not(section)'
/** Clicking these does something already, so they make no ripple */
const INTERACTIVE = 'a, button, input, textarea, select, label, summary'
/** A press that moves further than this is a drag or a text selection */
const CLICK_SLACK = 8
// Per tab, like the theme, so the koi carry on from page to page but a new visit starts afresh
const STORAGE_KEY = 'pond'

type Saved = { still: boolean; koi: SavedKoi[] }

function readSaved(): Saved | null {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null')
  } catch {
    return null // Storage can be unavailable (privacy modes)
  }
}

// Read from the variables, not a computed `color`, which may be halfway through the theme fade
function currentPalette() {
  const styles = getComputedStyle(document.documentElement)
  return pondPalette(isDark(), styles.getPropertyValue('--fg').trim(), styles.getPropertyValue('--bg').trim())
}

/**
 * Runs the koi pond on a canvas fixed behind the page, imperatively so nothing re-renders per frame. It follows the
 * scroll, picks up where the last page left off, and only animates while the tab is visible and it isn't paused.
 * Reduced motion starts it paused on a still frame. Sets `data-ready` on the canvas after the first paint.
 */
export function usePond(ref: RefObject<HTMLCanvasElement | null>) {
  const [paused, setPaused] = useState(false)
  const applyPaused = useRef<((value: boolean) => void) | null>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const scene = createPondScene(ctx, currentPalette())
    let ready = false
    let still = true
    let dark = isDark()
    let raf = 0
    let previous = 0
    let scrollY = 0
    let scrollEnd = 0

    const follow = (current: boolean) => {
      scrollY = window.scrollY
      scene.scroll(scrollY, scrollEnd, current)
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      // Every frame while scrolling, to keep up with the page. Otherwise at the pond's own rate, with a millisecond of
      // slack so timer rounding doesn't skip a frame that is due.
      const due = scene.rushing() ? FAST_FRAME_MS : FRAME_MS
      if (window.scrollY === scrollY && now - previous < due - 1) return
      follow(true)
      scene.advance(Math.max(0, Math.min(MAX_STEP, (now - previous) / 1000)))
      previous = now
      scene.paint()
    }

    /** Start or stop the loop to match the current conditions */
    const sync = () => {
      const run = ready && !still && !document.hidden
      if (run === raf > 0) return
      cancelAnimationFrame(raf)
      raf = 0
      if (!run) return
      previous = performance.now()
      raf = requestAnimationFrame(frame)
    }

    /** Read the page's layout, so painting never has to */
    const measure = () => {
      const page = document.documentElement
      scrollEnd = page.scrollHeight - window.innerHeight
      const areas = Array.from(document.querySelectorAll(TEXT), (element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect()
        return { left, right, top: top + window.scrollY, bottom: bottom + window.scrollY }
      })
      scene.setAreas(areas)
    }

    const resize = () => {
      const { clientWidth, clientHeight } = canvas
      const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO)
      canvas.width = Math.round(clientWidth * ratio)
      canvas.height = Math.round(clientHeight * ratio)
      scene.resize(clientWidth, clientHeight, ratio)
      measure()
      if (ready) scene.paint()
    }

    // Repaints right away, so the theme's view transition captures the new colours
    const stopTheme = onClassChange(() => {
      if (isDark() === dark) return
      dark = isDark()
      scene.setPalette(currentPalette())
      if (ready) scene.paint()
    })

    // A press and release rather than a click: iOS doesn't send clicks from plain text and empty space
    let press: PointerEvent | null = null
    const onPress = (event: PointerEvent) => {
      press = event.isPrimary && event.button === 0 ? event : null
    }
    const onRelease = (event: PointerEvent) => {
      if (!press || still) return
      if (Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > CLICK_SLACK) return
      if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return
      scene.addRipple(event.clientX, event.clientY)
    }

    const save = () => {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ still, koi: scene.save() } satisfies Saved))
      } catch {
        // Storage can be unavailable (privacy modes); the next page just starts its own pond
      }
    }
    const restore = () => {
      const saved = readSaved()
      if (saved) scene.restore(saved.koi)
    }
    // Coming back to a page the browser kept alive: the koi have moved on since
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) restore()
    }

    applyPaused.current = (value) => {
      still = value
      // A still pond is a picture on the page, so it scrolls away from where it was paused instead of following
      const lowest = document.documentElement.scrollHeight - canvas.clientHeight
      canvas.style.position = still ? 'absolute' : ''
      canvas.style.top = still ? `${Math.max(0, Math.min(scrollY, lowest))}px` : ''
      sync()
    }

    // Canvas text doesn't redraw itself when a web font arrives, so wait for it (or for it to fail)
    let disposed = false
    const start = () => {
      if (disposed) return
      ready = true
      resize()
      if (!still) follow(false)
      scene.paint()
      canvas.dataset.ready = ''
      sync()
    }
    restore()
    Promise.all([400, 700].map((weight) => document.fonts.load(`${weight} 12px ${POND_FONT}`))).then(start, start)

    const canvasObserver = new ResizeObserver(resize)
    canvasObserver.observe(canvas)
    // Rows that expand move the text below them
    const pageObserver = new ResizeObserver(measure)
    const main = document.querySelector('main')
    if (main) pageObserver.observe(main)

    window.addEventListener('pointerdown', onPress)
    window.addEventListener('pointerup', onRelease)
    window.addEventListener('pagehide', save)
    window.addEventListener('pageshow', onShow)
    document.addEventListener('visibilitychange', sync)
    return () => {
      disposed = true
      applyPaused.current = null
      cancelAnimationFrame(raf)
      stopTheme()
      canvasObserver.disconnect()
      pageObserver.disconnect()
      window.removeEventListener('pointerdown', onPress)
      window.removeEventListener('pointerup', onRelease)
      window.removeEventListener('pagehide', save)
      window.removeEventListener('pageshow', onShow)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [ref])

  // Starts as the last page left it, or else from the reduced motion setting, and follows that setting if it changes
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const follow = () => setPaused(query.matches)
    const begin = () => setPaused(readSaved()?.still ?? query.matches)
    begin()
    query.addEventListener('change', follow)
    return () => query.removeEventListener('change', follow)
  }, [])

  useEffect(() => applyPaused.current?.(paused), [paused])

  return { paused, toggle: () => setPaused((value) => !value) }
}

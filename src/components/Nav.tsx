import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { SWAP } from '../motion'
import { blogLink } from '../navItems'
import Icon from './Icon'
import ThemeToggle, { ICON_BUTTON } from './ThemeToggle'

type NavItem = { id: string; label: string }

// Hidden while scrolling down. Focus brings it back so keyboard users can still reach the links.
const HIDEABLE = 'transition-[opacity,translate] duration-400'
const HIDDEN =
  '-translate-y-4 opacity-0 pointer-events-none! focus-within:translate-y-0 focus-within:opacity-100 focus-within:pointer-events-auto!'
/** Desktop only: page-coloured fade with a light blur behind the links, so text scrolling under them stays out of the way */
const SCRIM =
  'pointer-events-none absolute inset-x-0 top-0 hidden h-24 bg-bg/85 backdrop-blur-[2px] [mask-image:linear-gradient(to_bottom,black_35%,transparent)] md:block'
const SCRIM_HIDDEN = '-translate-y-4 opacity-0 group-focus-within:translate-y-0 group-focus-within:opacity-100'
/** Mobile only: frosted pill behind the theme and menu buttons (both size-10 at top-5, right-5 and right-16) */
const PILL =
  'pointer-events-none absolute top-4 right-4 h-12 w-23 rounded-full border border-fg/10 bg-bg/80 backdrop-blur-md transition-[opacity,translate] duration-400 md:hidden'
const PILL_HIDDEN = '-translate-y-4 opacity-0'
/** Mobile buttons ride along with the pill; a keyboard-focused one comes back on its own */
const BUTTON_MOTION = 'transition-[opacity,translate,scale] duration-400'
const BUTTON_HIDDEN_MOBILE =
  'max-md:pointer-events-none! max-md:-translate-y-4 max-md:opacity-0! max-md:focus-visible:pointer-events-auto! max-md:focus-visible:translate-y-0 max-md:focus-visible:opacity-100!'
/** Distance to travel in one direction before the nav reacts, so trackpad jitter cannot flicker it */
const SCROLL_SLACK = 16
/** Near the top of the page the nav always shows */
const TOP_ZONE = 80

/** Quiet time after the last scroll event that counts as the scroll having finished */
const SETTLE_MS = 150
/** A link that turns out not to scroll at all (already there) settles after this */
const NO_SCROLL_MS = 400
/** After a link jump lands, the underline sits on the new section this long before the nav hides */
const LINGER_MS = 1000

/**
 * True after scrolling down a little, false again after scrolling up a little or near the top.
 * A jump from an in-page link keeps the nav up while it scrolls, so the underline can follow along,
 * then lingers on the new section before hiding.
 */
function useHideOnScrollDown() {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    let last = window.scrollY
    // Where the current scroll direction started
    let turn = last
    let direction = 0
    let frame = 0
    // Set while a link's smooth scroll is running
    let jumpFrom: number | null = null
    let settleTimer = 0
    let lingerTimer = 0

    /** true to hide, false to show, null to leave it as it is */
    const decide = (y: number, from: number, dir: number) => {
      if (y < TOP_ZONE) return false
      if (dir > 0 && y - from > SCROLL_SLACK) return true
      if (dir < 0 && from - y > SCROLL_SLACK) return false
      return null
    }

    const finishJump = () => {
      if (jumpFrom === null) return
      const y = window.scrollY
      const hide = decide(y, jumpFrom, Math.sign(y - jumpFrom))
      if (hide) lingerTimer = window.setTimeout(() => setHidden(true), LINGER_MS)
      else if (hide === false) setHidden(false)
      jumpFrom = null
      last = turn = y
      direction = 0
    }

    const update = () => {
      frame = 0
      const y = window.scrollY
      const next = Math.sign(y - last)
      if (next !== 0 && next !== direction) {
        direction = next
        turn = last
      }
      last = y
      const hide = decide(y, turn, direction)
      if (hide !== null) setHidden(hide)
    }

    const onScroll = () => {
      if (jumpFrom !== null) {
        window.clearTimeout(settleTimer)
        settleTimer = window.setTimeout(finishJump, SETTLE_MS)
        return
      }
      // Scrolling by hand takes over from a pending linger
      window.clearTimeout(lingerTimer)
      // At most one check per frame
      if (!frame) frame = requestAnimationFrame(update)
    }

    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null
      if (!link) return
      jumpFrom = window.scrollY
      window.clearTimeout(settleTimer)
      window.clearTimeout(lingerTimer)
      settleTimer = window.setTimeout(finishJump, NO_SCROLL_MS)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('click', onClick, true)
      cancelAnimationFrame(frame)
      window.clearTimeout(settleTimer)
      window.clearTimeout(lingerTimer)
    }
  }, [])

  return hidden
}

const INDICATOR = 'pointer-events-none absolute -bottom-1 h-px bg-fg transition-[left,width,opacity] duration-300'

/** The arrow marks a link that leaves this page. The icon set has no diagonal one, so the right arrow is turned. */
function BlogLabel() {
  return (
    <span className="inline-flex items-center gap-[0.35em]">
      {blogLink.label}
      <Icon name="arrowRight" className="size-[0.85em] -rotate-45" />
    </span>
  )
}

/** Desktop link row with one bar that slides under the active link */
function DesktopLinks({ items, activeId, hidden }: { items: readonly NavItem[]; activeId: string; hidden: boolean }) {
  const rowRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)

  // Placed before paint so the first position never animates; re-measured when the row resizes (viewport, font swap)
  useLayoutEffect(() => {
    const row = rowRef.current
    const bar = barRef.current
    if (!row || !bar) return
    const place = () => {
      const link = row.querySelector<HTMLAnchorElement>('a[aria-current]')
      bar.style.opacity = link ? '1' : '0'
      if (!link) return
      bar.style.left = `${link.offsetLeft}px`
      bar.style.width = `${link.offsetWidth}px`
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(row)
    document.fonts.ready.then(place)
    return () => observer.disconnect()
  }, [activeId])

  const link = (id: string, label: ReactNode, href: string) => (
    <a
      key={id}
      href={href}
      aria-current={id === activeId ? 'true' : undefined}
      className={`transition-opacity ${id === activeId ? 'font-bold' : 'opacity-70 hover:opacity-100'}`}
    >
      {label}
    </a>
  )

  return (
    <div ref={rowRef} className={`pointer-events-auto relative hidden gap-6 md:flex ${HIDEABLE} ${hidden ? HIDDEN : ''}`}>
      {items.map(({ id, label }) => link(id, label, `#${id}`))}
      <span aria-hidden="true" className="my-0.5 w-px bg-fg/25" />
      {link(blogLink.id, <BlogLabel />, blogLink.href)}
      <span ref={barRef} aria-hidden="true" className={INDICATOR} />
    </div>
  )
}

/** For the scrolling page; the blog has its own masthead instead. The blog's link comes last, apart from the sections. */
function Nav({ items, activeId }: { items: readonly NavItem[]; activeId: string }) {
  const [open, setOpen] = useState(false)
  // Scrolling down hides the desktop links and fade, and on phones the whole button pill
  const hidden = useHideOnScrollDown()
  // The open menu needs its close button
  const mobileHidden = hidden && !open

  // Lock page scroll and listen for Escape while the mobile menu is open
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.documentElement.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.documentElement.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Close if the viewport grows past the mobile breakpoint
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)')
    const onChange = () => desktop.matches && setOpen(false)
    desktop.addEventListener('change', onChange)
    return () => desktop.removeEventListener('change', onChange)
  }, [])

  return (
    <nav className="group pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-center p-6 text-sm">
      <div aria-hidden="true" className={`${SCRIM} ${HIDEABLE} ${hidden ? SCRIM_HIDDEN : ''}`} />
      <DesktopLinks items={items} activeId={activeId} hidden={hidden} />

      {/* The open menu has its own backdrop, so the pill steps aside */}
      <div aria-hidden="true" className={`${PILL} ${open || hidden ? PILL_HIDDEN : ''}`} />
      {/* On phones it hides with the rest of the cluster; on desktop it always stays */}
      <ThemeToggle className={`absolute right-16 md:right-5 ${BUTTON_MOTION} ${mobileHidden ? BUTTON_HIDDEN_MOBILE : ''}`} />

      {/* Mobile: toggle button, stays above the overlay so it doubles as the close button */}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? 'Close menu' : 'Open menu'}
        className={`${ICON_BUTTON} absolute right-5 ${BUTTON_MOTION} md:hidden ${mobileHidden ? BUTTON_HIDDEN_MOBILE : ''}`}
      >
        <Icon name="menu" className={`size-5 [grid-area:1/1] ${SWAP} ${open ? 'rotate-90 opacity-0' : ''}`} />
        <Icon name="close" className={`size-5 [grid-area:1/1] ${SWAP} ${open ? '' : '-rotate-90 opacity-0'}`} />
      </button>

      {/* Mobile: full-screen menu */}
      <div
        id="mobile-menu"
        inert={!open}
        className={`pointer-events-auto fixed inset-0 flex flex-col items-center justify-center gap-6 bg-bg/80 backdrop-blur-xl md:hidden ${SWAP} ${open ? '' : 'pointer-events-none opacity-0'}`}
      >
        {[...items.map(({ id, label }) => ({ id, label, href: `#${id}` })), blogLink].map(({ id, label, href }, i) => (
          <a
            key={id}
            href={href}
            onClick={() => setOpen(false)}
            aria-current={id === activeId ? 'true' : undefined}
            style={{ transitionDelay: open ? `${40 + i * 40}ms` : '0ms' }}
            className={`text-4xl tracking-tight ${SWAP} ${id === activeId ? 'font-bold' : ''} ${open ? (id === activeId ? '' : 'opacity-70') : 'translate-y-4 opacity-0'}`}
          >
            {id === blogLink.id ? <BlogLabel /> : label}
          </a>
        ))}
      </div>
    </nav>
  )
}

export default Nav

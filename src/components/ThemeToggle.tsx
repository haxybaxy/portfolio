import { useTheme } from '../hooks/useTheme'
import { PRESS, SWAP } from '../motion'
import Icon from './Icon'

/** Icon buttons in the top corners; add how they are positioned and how far in */
export const ICON_BUTTON = `pointer-events-auto top-5 z-10 grid size-10 cursor-pointer place-items-center ${PRESS}`

function ThemeToggle({ className }: { className: string }) {
  const { dark, toggle } = useTheme()
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme'

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={`${ICON_BUTTON} opacity-70 hover:opacity-100 ${className}`}
    >
      {/* Both icons share one cell and crossfade, inside the page crossfade when the browser has one.
          Driven by CSS rather than state, so a prerendered page shows the right one before it hydrates. */}
      <Icon name="sun" className={`size-5 [grid-area:1/1] ${SWAP} rotate-90 opacity-0 dark:rotate-0 dark:opacity-100`} />
      <Icon name="moon" className={`size-5 [grid-area:1/1] ${SWAP} dark:-rotate-90 dark:opacity-0`} />
    </button>
  )
}

export default ThemeToggle

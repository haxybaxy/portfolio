import { useRef } from 'react'
import { usePond } from '../hooks/usePond'
import { PRESS, SWAP } from '../motion'
import Icon from './Icon'

/**
 * Koi pond behind the whole scrolling page (not the blog); the koi swim after you as you scroll. Click anywhere for ripples; a koi they reach
 * turns round. Render it before the content, which has to be positioned to sit above it.
 */
function Pond() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { paused, toggle } = usePond(canvasRef)
  const label = paused ? 'Play pond animation' : 'Pause pond animation'

  return (
    <>
      {/* The large viewport height, so a phone's collapsing address bar doesn't resize it mid-scroll */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 h-lvh w-full opacity-0 transition-opacity duration-700 data-ready:opacity-100"
      />
      {/* Mirrors the theme toggle. On phones it scrolls away, because the text there runs underneath it. */}
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        title={label}
        className={`absolute top-5 left-5 z-10 grid size-10 cursor-pointer place-items-center opacity-40 hover:opacity-100 focus-visible:opacity-100 md:fixed ${PRESS}`}
      >
        <Icon name="pause" className={`size-4 [grid-area:1/1] ${SWAP} ${paused ? 'opacity-0' : ''}`} />
        <Icon name="play" className={`size-4 [grid-area:1/1] ${SWAP} ${paused ? '' : 'opacity-0'}`} />
      </button>
    </>
  )
}

export default Pond

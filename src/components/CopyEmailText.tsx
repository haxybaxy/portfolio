import { useSyncExternalStore } from 'react'
import { EMAIL } from '../contact'
import { useCopyEmail } from '../hooks/useCopyEmail'
import { LINK } from '../surface'
import CopiedToast from './CopiedToast'

const neverChanges = () => () => {}

/** The address written out with [at], copied to the clipboard on click. `fallback` stands in for it in the prerendered page. */
function CopyEmailText({ className = '', fallback = 'Copy email address' }: { className?: string; fallback?: string }) {
  const { copied, copy } = useCopyEmail()
  // Null on the server and while hydrating, so the prerendered page never carries the address
  const address = useSyncExternalStore(
    neverChanges,
    () => EMAIL.replace('@', '[at]'),
    () => null,
  )

  return (
    <>
      <CopiedToast visible={copied} />
      <button
        type="button"
        onClick={copy}
        title={copied ? 'Copied!' : 'Copy email'}
        className={`cursor-pointer font-bold ${LINK} ${className}`}
      >
        {address ?? fallback}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Email copied to clipboard' : ''}
      </span>
    </>
  )
}

export default CopyEmailText

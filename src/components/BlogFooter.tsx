import { blogLink } from '../navItems'
import { LINK } from '../surface'
import CopyEmailText from './CopyEmailText'

/** Sign-off under every post. Hydrated on its own (src/main.tsx), because the address copies on click. */
function BlogFooter() {
  return (
    // Room below for the "copied" toast, which would otherwise land on the text at the end of the page
    <footer className="px-6 pb-28">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-start justify-between gap-5 border-t border-fg/10 pt-8 text-sm leading-relaxed md:flex-row md:items-baseline">
        {/* Not a <p>, which can't hold the toast */}
        <div>
          Compliments to <CopyEmailText fallback="my inbox" />, complaints to{' '}
          <code className="rounded bg-fg/10 px-1.5 py-0.5">/dev/null</code>.
        </div>
        <a href={blogLink.href} className={`inline-flex shrink-0 items-center gap-2 ${LINK}`}>
          <span aria-hidden="true">←</span> All posts
        </a>
      </div>
    </footer>
  )
}

export default BlogFooter

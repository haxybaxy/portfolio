import { FEED_HREF, WRITING_HREF } from '../data/blog'
import { LINK } from '../surface'
import Koi from './Koi'

/**
 * Masthead of every blog page. It stands in for the site's nav, so it always has a way back. On the list of posts its
 * title is the page's heading; on a post it links to the list.
 */
function BlogHeader({ isIndex }: { isIndex: boolean }) {
  const Title = isIndex ? 'h1' : 'p'

  return (
    <header className="flex w-full max-w-3xl items-center justify-between gap-6 border-b border-fg/10 pb-6">
      <div className="flex flex-col items-start gap-4">
        <Title className="text-3xl font-bold tracking-tight md:text-5xl">
          {isIndex ? (
            "Zaid's blog"
          ) : (
            <a href={WRITING_HREF} className="transition-opacity hover:opacity-70">
              Zaid's blog
            </a>
          )}
        </Title>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <a href="/" className={`inline-flex items-center gap-2 ${LINK}`}>
            <span aria-hidden="true">←</span> Back to my site
          </a>
          <a href={FEED_HREF} className={LINK}>
            RSS
          </a>
        </div>
      </div>
      <Koi className="shrink-0 [--koi-h:9rem] md:[--koi-h:13rem]" />
    </header>
  )
}

export default BlogHeader

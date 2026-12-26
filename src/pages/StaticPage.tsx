import BlogHeader from '../components/BlogHeader'
import { WRITING_HREF } from '../data/blog'
import Post from './Post'
import Writing from './Writing'

/** Every page but the scrolling one, which is to say the blog. Production serves this as plain HTML, so nothing in it can rely on hydrating. */
function StaticPage({ path }: { path: string }) {
  const slug = path.startsWith(`${WRITING_HREF}/`) ? path.slice(WRITING_HREF.length + 1) : ''

  return (
    // Starts below the theme toggle until the screen is wide enough for that to sit beside the content
    <main className="flex min-h-svh flex-col items-center gap-10 px-6 pt-16 pb-24 lg:pt-10">
      <BlogHeader isIndex={!slug} />
      {slug ? <Post slug={slug} /> : <Writing />}
    </main>
  )
}

export default StaticPage

import { blogPosts, formatPostDate, postHref } from '../data/blog'
import { LINK, MUTED } from '../surface'

/** The list of posts; its heading is the blog's masthead (src/components/BlogHeader.tsx) */
function Writing() {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-10">
      {blogPosts.length === 0 && <p className="opacity-70">Nothing published yet.</p>}

      <ul className="flex flex-col gap-4">
        {blogPosts.map((post) => (
          <li key={post.slug} className="grid gap-x-8 gap-y-1 sm:grid-cols-[10rem_1fr]">
            <time dateTime={post.date} className={MUTED}>
              {formatPostDate(post.date)}
            </time>
            <a href={postHref(post.slug)} className={`justify-self-start text-lg font-bold ${LINK}`}>
              {post.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default Writing

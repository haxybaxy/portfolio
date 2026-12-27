import BlogArticle from '../components/BlogArticle'
import { blogPosts, formatPostDate } from '../data/blog'
import { postBodies } from '../data/postBodies'
import { MUTED, TAG } from '../surface'

function Post({ slug }: { slug: string }) {
  const post = blogPosts.find((candidate) => candidate.slug === decodeURIComponent(slug))

  if (!post) return <p className="w-full max-w-3xl opacity-70">No such post.</p>

  return (
    <article className="flex w-full max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{post.title}</h1>
        <p className="flex flex-wrap items-center gap-3">
          <time dateTime={post.date} className={MUTED}>
            {formatPostDate(post.date)}
          </time>
          {post.updated && (
            <span className={MUTED}>
              Updated <time dateTime={post.updated}>{formatPostDate(post.updated)}</time>
            </span>
          )}
          {post.draft && <span className={TAG}>draft</span>}
          {post.tags.map((tag) => (
            <span key={tag} className={TAG}>
              {tag}
            </span>
          ))}
        </p>
      </header>
      <BlogArticle body={postBodies[post.slug]} />
    </article>
  )
}

export default Post

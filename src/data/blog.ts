import { blogLink } from '../navItems'

/**
 * Posts are markdown files in src/content/posts, inlined at build time.
 * The filename is the slug. Their text is in ./postBodies.ts, because the home page loads this file.
 */
export type BlogPost = {
  slug: string
  title: string
  /** ISO YYYY-MM-DD */
  date: string
  /** ISO YYYY-MM-DD, for a post that changed meaningfully after it was published */
  updated?: string
  description: string
  tags: string[]
  draft: boolean
}

// The ?frontmatter query is ours, see vite.config.ts
const modules = import.meta.glob<string>('../content/posts/*.md', {
  query: '?frontmatter',
  import: 'default',
  eager: true,
})

function unquote(value: string) {
  const trimmed = value.trim()
  const quoted = /^(["']).*\1$/.test(trimmed)
  return quoted ? trimmed.slice(1, -1) : trimmed
}

/** Just enough frontmatter for the posts' fixed schema: strings, [a, b] lists and booleans */
function parseFrontmatter(frontmatter: string, slug: string) {
  const data: Record<string, string | string[] | boolean> = {}
  for (const line of frontmatter.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue
    const sep = line.indexOf(':')
    if (sep === -1) throw new Error(`blog: post "${slug}" has a malformed frontmatter line: ${line}`)

    const value = line.slice(sep + 1).trim()
    data[line.slice(0, sep).trim()] =
      value === 'true' || value === 'false'
        ? value === 'true'
        : value.startsWith('[') && value.endsWith(']')
          ? value.slice(1, -1).split(',').map(unquote).filter(Boolean)
          : unquote(value)
  }
  return data
}

function requireString(value: unknown, field: string, slug: string) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`blog: post "${slug}" is missing required frontmatter field "${field}"`)
  }
  return value.trim()
}

function requireDate(value: unknown, field: string, slug: string) {
  const date = requireString(value, field, slug)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`blog: post "${slug}" has ${field} "${date}", expected YYYY-MM-DD`)
  }
  return date
}

function toPost(path: string, frontmatter: string): BlogPost {
  const slug = path.split('/').pop()!.replace(/\.md$/, '')
  const data = parseFrontmatter(frontmatter, slug)

  const date = requireDate(data.date, 'date', slug)
  const updated = data.updated === undefined ? undefined : requireDate(data.updated, 'updated', slug)
  if (updated && updated < date) throw new Error(`blog: post "${slug}" was updated before its date`)

  return {
    slug,
    title: requireString(data.title, 'title', slug),
    date,
    updated,
    description: requireString(data.description, 'description', slug),
    tags: Array.isArray(data.tags) ? data.tags : [],
    draft: data.draft === true,
  }
}

// Drafts show in dev for previewing and are dropped from production builds
export const blogPosts: BlogPost[] = Object.entries(modules)
  .map(([path, frontmatter]) => toPost(path, frontmatter))
  .filter((post) => !post.draft || !import.meta.env.PROD)
  .sort((a, b) => b.date.localeCompare(a.date))

/** The full list of posts */
export const WRITING_HREF = blogLink.href

/** Each post is prerendered to its own page */
export const postHref = (slug: string) => `${WRITING_HREF}/${encodeURIComponent(slug)}`

/** Every post's text, for feed readers. Written by scripts/prerender.mjs, so it doesn't exist in dev. */
export const FEED_HREF = '/rss.xml'

/** "2026-08-11" -> "August 11, 2026", pinned to UTC so it never drifts a day */
export function formatPostDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

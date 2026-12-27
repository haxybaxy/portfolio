import { splitFrontmatter } from './frontmatter'

const modules = import.meta.glob<string>('../content/posts/*.md', { query: '?raw', import: 'default', eager: true })

/**
 * The full markdown of every post, by slug. Only for code that runs at build time or on blog pages: importing this from
 * anything the home page loads would ship every post to it. Everything else about a post is in ./blog.ts.
 */
export const postBodies: Record<string, string> = Object.fromEntries(
  Object.entries(modules).map(([path, raw]) => {
    const slug = path.split('/').pop()!.replace(/\.md$/, '')
    return [slug, splitFrontmatter(raw, slug).body]
  }),
)

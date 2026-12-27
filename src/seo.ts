import { GITHUB_URL, LINKEDIN_URL } from './contact'
import { blogPosts, postHref, WRITING_HREF, type BlogPost } from './data/blog'

export const SITE_URL = 'https://zaidalsaheb.com'

export const NAME = 'Zaid Alsaheb'
export const BLOG_DESCRIPTION = 'Writing by Zaid Alsaheb on software engineering, coding agents and tooling.'

type ShareImage = { url: string; width: number; height: number; alt: string }

const SHARE_IMAGE: ShareImage = { url: `${SITE_URL}/mountain.jpg`, width: 2016, height: 954, alt: 'Sunrise at Sierra de Guadarrama' }

const PERSON = {
  '@type': 'Person',
  name: NAME,
  url: `${SITE_URL}/`,
  jobTitle: 'Software Engineer',
  homeLocation: { '@type': 'Place', name: 'Madrid, Spain' },
  sameAs: [LINKEDIN_URL, GITHUB_URL],
}

export type Route = {
  path: string
  title: string
  description: string
  type: 'website' | 'article'
  /** ISO YYYY-MM-DD, for the sitemap */
  lastmod?: string
  /** Preview image for shared links; the mountain photo without one */
  image?: ShareImage
  jsonLd?: Record<string, unknown>
}

export const SHARE_CARD_SIZE = { width: 1200, height: 630 }

/** Where a post's preview image is served, drawn from src/components/ShareCard.tsx */
export const shareCardPath = (slug: string) => `${postHref(slug)}.png`

function postRoute(post: BlogPost): Route {
  const path = postHref(post.slug)
  const image = { url: `${SITE_URL}${shareCardPath(post.slug)}`, ...SHARE_CARD_SIZE, alt: post.title }
  return {
    path,
    title: `${post.title} · ${NAME}`,
    description: post.description,
    type: 'article',
    lastmod: post.updated ?? post.date,
    image,
    jsonLd: {
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      datePublished: post.date,
      dateModified: post.updated ?? post.date,
      url: `${SITE_URL}${path}`,
      image: image.url,
      keywords: post.tags,
      author: PERSON,
    },
  }
}

/** Every page the build generates */
export const routes: Route[] = [
  {
    path: '/',
    title: `${NAME} · Software Engineer and GTM Nerd`,
    description:
      'Zaid Alsaheb is a software engineer and GTM nerd in Madrid, Spain, building GTM automations for companies. Previously built Skoll, an AI native platform for GTM.',
    type: 'website',
    jsonLd: PERSON,
  },
  {
    path: WRITING_HREF,
    title: `Blog · ${NAME}`,
    description: BLOG_DESCRIPTION,
    type: 'website',
  },
  ...blogPosts.map(postRoute),
]

export const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const meta = (attribute: 'name' | 'property', key: string, content: string | number) =>
  `<meta ${attribute}="${key}" content="${escapeHtml(String(content))}" />`

/** Everything route-specific in <head>. Never put the email address here: it stays out of the page source (src/contact.ts). */
export function headTags({ path, title, description, type, image = SHARE_IMAGE, jsonLd }: Route) {
  const url = `${SITE_URL}${path}`
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    meta('name', 'description', description),
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    meta('property', 'og:type', type),
    meta('property', 'og:site_name', NAME),
    meta('property', 'og:url', url),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:image', image.url),
    meta('property', 'og:image:width', image.width),
    meta('property', 'og:image:height', image.height),
    meta('property', 'og:image:alt', image.alt),
    meta('name', 'twitter:card', 'summary_large_image'),
  ]
  if (jsonLd) {
    // Escaped so no value can close the script tag early
    const json = JSON.stringify({ '@context': 'https://schema.org', ...jsonLd }).replace(/</g, '\\u003c')
    tags.push(`<script type="application/ld+json">${json}</script>`)
  }
  return tags.join('\n    ')
}

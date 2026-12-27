import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import BlogArticle from './components/BlogArticle'
import { blogPosts, FEED_HREF, postHref, WRITING_HREF, type BlogPost } from './data/blog'
import { postBodies } from './data/postBodies'
import { BLOG_DESCRIPTION, escapeHtml, NAME, SITE_URL } from './seo'

const element = (tag: string, content: string) => `<${tag}>${escapeHtml(content)}</${tag}>`

/** The post as HTML. Readers show it away from the site, so its relative links need the full address. */
function articleHtml({ slug }: BlogPost, url: string) {
  return renderToStaticMarkup(createElement(BlogArticle, { body: postBodies[slug] }))
    // React puts preload hints for the post's images in front of it
    .replace(/^(<link [^>]*>)+/, '')
    .replace(/ (href|src)="\/(?!\/)/g, ` $1="${SITE_URL}/`)
    .replace(/ href="#/g, ` href="${url}#`)
}

function item(post: BlogPost) {
  const url = `${SITE_URL}${postHref(post.slug)}`
  return [
    '<item>',
    element('title', post.title),
    element('link', url),
    element('guid', url),
    element('pubDate', new Date(`${post.date}T00:00:00Z`).toUTCString()),
    // Not RSS's own <author>, which has to be an email address
    element('dc:creator', NAME),
    ...post.tags.map((tag) => element('category', tag)),
    element('description', post.description),
    element('content:encoded', articleHtml(post, url)),
    '</item>',
  ].join('\n')
}

/** RSS 2.0 with every post in full */
export function renderFeed() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
${element('title', `${NAME}'s blog`)}
${element('link', `${SITE_URL}${WRITING_HREF}`)}
${element('description', BLOG_DESCRIPTION)}
<language>en</language>
<atom:link href="${SITE_URL}${FEED_HREF}" rel="self" type="application/rss+xml" />
${blogPosts.map(item).join('\n')}
</channel>
</rss>
`
}

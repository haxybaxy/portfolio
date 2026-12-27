import { createElement } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import App from './App'
import BlogControls from './components/BlogControls'
import BlogFooter from './components/BlogFooter'
import ShareCard from './components/ShareCard'
import { blogPosts, FEED_HREF } from './data/blog'
import { renderFeed } from './feed'
import StaticPage from './pages/StaticPage'
import { headTags, SHARE_CARD_SIZE, shareCardPath, type Route } from './seo'

export { routes, SITE_URL } from './seo'

export const feed = { path: FEED_HREF, xml: renderFeed() }

/** One preview image per post, as elements for Satori to draw */
export const shareCards = blogPosts.map((post) => ({
  path: shareCardPath(post.slug),
  card: createElement(ShareCard, { post }),
  ...SHARE_CARD_SIZE,
}))

/** Static HTML, but for the parts at either end that src/main.tsx hydrates */
function blogPage({ path, type }: Route) {
  const controls = `<div id="controls">${renderToString(createElement(BlogControls))}</div>`
  const footer = type === 'article' ? `<div id="footer">${renderToString(createElement(BlogFooter))}</div>` : ''
  return controls + renderToStaticMarkup(createElement(StaticPage, { path })) + footer
}

/** Build-time only, called by scripts/prerender.mjs. The markup has to match what src/main.tsx hydrates. */
export function render(route: Route) {
  return { head: headTags(route), body: route.path === '/' ? renderToString(createElement(App)) : blogPage(route) }
}

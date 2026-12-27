import { formatPostDate, type BlogPost } from '../data/blog'
import { SHARE_CARD_SIZE } from '../seo'
import art from './koi.txt?raw'

const KOI_LINES = art.replace(/\s+$/, '').split('\n')
const KOI_FONT_SIZE = 12.5

/** Long titles step down so they stay clear of the byline */
const titleSize = (title: string) => (title.length <= 45 ? 64 : title.length <= 80 ? 52 : 42)

/**
 * The preview image for links to a post, turned into a PNG by scripts/prerender.mjs. Satori draws it rather than a
 * browser: inline styles only, and any element with more than one child has to be a flexbox.
 */
function ShareCard({ post }: { post: BlogPost }) {
  return (
    <div
      style={{
        ...SHARE_CARD_SIZE,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 56,
        padding: '56px 72px',
        backgroundColor: '#000000',
        color: '#ffffff',
        fontFamily: 'JetBrains Mono, IBM Plex Sans Arabic',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1, height: '100%' }}>
        <div style={{ fontSize: 28, opacity: 0.6 }}>Zaid's blog</div>
        <div
          style={{
            display: 'block',
            fontSize: titleSize(post.title),
            fontWeight: 700,
            lineHeight: 1.2,
            letterSpacing: '-0.025em',
            lineClamp: 5,
          }}
        >
          {post.title}
        </div>
        <div style={{ fontSize: 28, opacity: 0.6 }}>{`Zaid Alsaheb · ${formatPostDate(post.date)}`}</div>
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          fontSize: KOI_FONT_SIZE,
          lineHeight: 1,
          whiteSpace: 'pre',
          // As in Koi.tsx: ligatures would fuse runs like :: and break the grid
          fontVariantLigatures: 'none',
        }}
      >
        {KOI_LINES.map((line, row) => (
          // A blank row would collapse without something in it
          <div key={row}>{line || ' '}</div>
        ))}
      </div>
    </div>
  )
}

export default ShareCard

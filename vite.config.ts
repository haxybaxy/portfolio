import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { splitFrontmatter } from './src/data/frontmatter.ts'

const FRONTMATTER_QUERY = /\.md\?frontmatter$/

/** `post.md?frontmatter` imports just that block, so listing posts on the home page doesn't bundle their text */
function postFrontmatter(): Plugin {
  return {
    name: 'post-frontmatter',
    load: {
      filter: { id: FRONTMATTER_QUERY },
      handler(id) {
        const file = id.replace(/\?frontmatter$/, '')
        const { frontmatter } = splitFrontmatter(readFileSync(file, 'utf8'), file)
        return { code: `export default ${JSON.stringify(frontmatter)}`, moduleType: 'js' }
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [postFrontmatter(), react(), tailwindcss()],
})

const FENCE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/

/** Splits a post into its frontmatter block and the markdown after it. Also runs in vite.config.ts, so no Vite APIs here. */
export function splitFrontmatter(raw: string, name: string) {
  const match = FENCE.exec(raw)
  if (!match) throw new Error(`blog: post "${name}" is missing its frontmatter block`)
  return { frontmatter: match[1], body: raw.slice(match[0].length).trim() }
}

import ThemeToggle from './ThemeToggle'

/** The interactive part of a blog page, hydrated on its own (src/main.tsx). On phones it scrolls away, because the text there runs underneath it. */
function BlogControls() {
  return <ThemeToggle className="absolute right-5 md:fixed" />
}

export default BlogControls

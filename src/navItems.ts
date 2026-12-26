// One scrolling page; the nav jumps between these anchors, in the order they come.
// Kept apart from src/sections.tsx so pages that only need the nav don't load every section.
export const navItems = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
] as const

/** A page of its own, so the nav shows it apart from the sections. Kept out of src/data/blog.ts, which carries every post. */
export const blogLink = { id: 'blog', label: 'Blog', href: '/writing' } as const

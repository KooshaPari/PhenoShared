import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'parpour',
  description: 'Venture Autonomy Platform & CIV Sim Planning Workspace',
  outDir: '../docs-dist',
  cleanUrls: true,
  srcExclude: ['fragemented/**', 'context/**'],
  themeConfig: {
    nav: [
      { text: 'Wiki', link: '/wiki/' },
      { text: 'Development Guide', link: '/development-guide/' },
      { text: 'Document Index', link: '/document-index/' },
      { text: 'API', link: '/api/' },
      { text: 'Roadmap', link: '/roadmap/' }
    ],
    sidebar: [{ text: 'Categories', items: [
      { text: 'Wiki', link: '/wiki/' },
      { text: 'Development Guide', link: '/development-guide/' },
      { text: 'Document Index', link: '/document-index/' },
      { text: 'API', link: '/api/' },
      { text: 'Roadmap', link: '/roadmap/' }
    ] }],
    search: { provider: 'local' }
  }
})

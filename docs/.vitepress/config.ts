import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'parpour',
  description: 'Venture Autonomy Platform & CIV Sim Planning Workspace',
  srcDir: '.',
  outDir: '../../docs-dist',
  cleanUrls: true,
  srcExclude: ['fragemented/**', 'context/**'],
  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Guides', link: '/guides/' },
      { text: 'Specs', link: '/specs/' },
    ],
    sidebar: 'auto',
    search: { provider: 'local' },
  },
})

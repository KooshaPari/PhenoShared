import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'parpour',
  description: 'parpour',
  outDir: '../docs-dist',
  themeConfig: {
    nav: [{ text: 'Home', link: '/' }],
    sidebar: [{ text: 'Overview', link: '/' }]
  }
})

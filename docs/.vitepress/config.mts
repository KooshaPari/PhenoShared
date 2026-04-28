import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'parpour',
  description: 'Documentation',
  base: '/parpour/',
  cleanUrls: true,
  ignoreDeadLinks: true,
  themeConfig: {
    nav: [{ text: 'Guide', link: '/guide/' }],
    sidebar: [],
  },
})

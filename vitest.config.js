import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Keep Vitest focused on project tests outside the dedicated docs test pipelines
    // (docs tests use node --test and Playwright).
    exclude: ['**/docs/tests/**', '**/node_modules/**', '**/dist/**'],
    // Exit 0 when no test files are found (Parpoura uses node --test for unit/component tests).
    passWithNoTests: true,
  },
})

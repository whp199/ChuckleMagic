import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative asset paths so the build works from Electron's file:// origin
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  test: {
    // `.claude/worktrees/*` are scratch checkouts of this same repo. Vitest was
    // collecting their test files and reporting them as ours — the 0.3.1
    // snapshot's "572 passed / 35 files" was really 484 / 30 plus 88 stale
    // tests from a 0.1-era checkout. eslint had the same problem. Both are
    // ignored now; a green suite has to mean THIS tree is green.
    exclude: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/release/**', '**/.claude/**'],
  },
})

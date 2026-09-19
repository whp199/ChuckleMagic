import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // `.claude/worktrees/*` are scratch checkouts of this same repo — linting
  // them double-reports every warning in the file being worked on.
  // Browser profiles and scratch drivers are generated verification output.
  globalIgnores(['dist', 'build', 'release', '.claude', 'output', 'tmp']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
        // Injected by vite.config.js `define`
        __APP_VERSION__: 'readonly',
        __BUILD_DATE__: 'readonly',
        __APP_HOMEPAGE__: 'readonly',
      },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  // scripts/ are node ESM (.mjs). Without a block naming them `eslint .`
  // parsed them with NO rules at all — "lint covers the scripts" was
  // vacuous — and the browser globals above would flag `process` in every
  // one. Node globals, the recommended rules, nothing React.
  {
    files: ['scripts/**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { globals: { ...globals.node } },
  },
])

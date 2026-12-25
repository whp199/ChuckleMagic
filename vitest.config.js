import { globSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import viteConfig from './vite.config.js'

// Loading the rules engine costs about a second of processor time, and by
// default every test file loads its own copy. Files that only call the engine
// share one copy per worker here, which takes about two thirds off a full run.
//
// A file that changes something outside itself (a stand-in for a module, a
// clock, a global, a random number) still starts fresh: the change could reach
// the files after it, and a stand-in does not reach an engine that is already
// loaded. The list is read from the files, so a new test needs no entry.
//
// `npm test -- --isolate` starts every file fresh. GitHub always runs it that
// way, and that result decides: sharing can hide a fault in the order modules
// load, because an earlier file had already loaded the missing piece. The other
// way round, one such fault can fail hundreds of files here. If many fail at
// once, run them again with --isolate to see which ones are really affected.
//
// To look for a change that leaks from one file into the next, shuffle:
// `npm test -- --project shared --sequence.shuffle.files --sequence.seed=50001`
const GLOBALS = String.raw`(globalThis|global|window|document|navigator|console|Math|Date|process\.env)`
const CHANGES_ITS_SURROUNDINGS = new RegExp([
  String.raw`\bvi\s*\.\s*(mock|doMock|unmock|doUnmock|hoisted|resetModules|spyOn|stubGlobal|stubEnv|useFakeTimers|setSystemTime)\b`,
  String.raw`\b${GLOBALS}(\.\w+|\[[^\]]+\])+\s*(=[^=>]|\?\?=|\|\|=)`,
  String.raw`\bdelete\s+${GLOBALS}\b`,
  String.raw`\b(defineProperty|defineProperties|assign|set)\(\s*${GLOBALS}\b`,
  String.raw`\bprocess\s*\.\s*(chdir|on|once)\(`,
  String.raw`\.prototype\.\w+\s*=[^=]`,
].join('|'))

const ROOT = import.meta.dirname
const TESTS = '{src,scripts,electron}/**/*.test.{js,jsx,mjs,cjs}'
const fresh = globSync(TESTS, { cwd: ROOT })
  .map(file => file.replaceAll('\\', '/'))
  .filter(file => CHANGES_ITS_SURROUNDINGS.test(readFileSync(`${ROOT}/${file}`, 'utf8')))

// `.claude/worktrees/*` are scratch checkouts of this same repo. Vitest was
// collecting their test files and reporting them as ours — the 0.3.1
// snapshot's "572 passed / 35 files" was really 484 / 30 plus 88 stale
// tests from a 0.1-era checkout. eslint had the same problem. Both are
// ignored now; a green suite has to mean THIS tree is green.
const exclude = ['**/node_modules/**', '**/dist/**', '**/build/**', '**/release/**', '**/.claude/**', '**/output/**', '**/tmp/**']

// The tests load the engine with a call to vitest.seat-names.js at each of
// these places: every table and every list of instructions passes one of them.
// The app is built without it.
const SEAT_NAMES = [
  ['mirror.js', 'export const swapSeats = (state, a, b) => {', ' globalThis.__lookForSeatNames?.(state);'],
  ['mirror.js', 'export const swapAction = (action, a, b) => (', 'globalThis.__lookForSeatNames?.([action], true), '],
  ['mutations.js', 'export const applyMutations = (state, mutations, controller, ctx = {}) => {', ' globalThis.__lookForSeatNames?.(state); globalThis.__lookForSeatNames?.(mutations, true);'],
  ['statics.js', 'export const computeStatics = (state) => ', '(globalThis.__lookForSeatNames?.(state), false) || '],
  ['sba.js', 'export const runStateBasedActions = (state,ctx={}) => ', '(globalThis.__lookForSeatNames?.(state), false) || '],
]
const lookForSeatNames = () => ({
  name: 'look-for-seat-names',
  enforce: 'pre',
  transform(code, id) {
    const file = id.split('?')[0].replaceAll('\\', '/')
    const places = SEAT_NAMES.filter(([name]) => file.endsWith(`/src/engine/${name}`))
    if (!places.length) return null
    let out = code
    for (const [name, line, call] of places) {
      if (!out.includes(line)) throw new Error(`src/engine/${name} no longer has the line "${line}" that vitest.config.js adds the look for seat names to.`)
      out = out.replace(line, () => line + call)
    }
    return { code: out, map: null }
  },
})

const group = (name, test) => ({ ...viteConfig, plugins: [...(viteConfig.plugins || []), lookForSeatNames()],
  test: { name, execArgv: ['--max-old-space-size=1024'], ...test } })

export default defineConfig({
  test: {
    // Keep verification usable alongside a desktop session. The default pool
    // scales with every available CPU, multiplying the engine's memory use.
    // The groups take this from here, so `--maxWorkers` still works.
    maxWorkers: 4,
    projects: [
      group('shared', { isolate: false, include: [TESTS], exclude: [...exclude, ...fresh], setupFiles: ['./vitest.no-network.js', './vitest.seat-names.js'] }),
      group('fresh', { isolate: true, include: fresh, exclude, setupFiles: ['./vitest.seat-names.js'] }),
    ],
  },
})

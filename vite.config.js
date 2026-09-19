import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'))

/**
 * Emit THIRD-PARTY-NOTICES.txt into the build.
 *
 * MIT and ISC both require their copyright notice to travel with every copy of
 * the software. Minification strips them: before this plugin, the 932 KB bundle
 * contained zero `@license` and zero `Copyright (c)` strings, so every shipped
 * AppImage and .deb was redistributing React and lucide-react with their notices
 * removed. This is the file that discharges that obligation, and it ships
 * because everything under `dist/` is packed by electron-builder.
 *
 * The set is read from the LOCKFILE, not from `dependencies`, because only
 * non-dev packages reach a user — today react, react-dom, scheduler (one shared
 * MIT notice between them) and lucide-react (ISC). Reading the lockfile means a
 * new runtime dependency is covered without anyone remembering to come back
 * here. Texts are deduplicated, so the three Meta packages print once.
 *
 * A package that ships without a readable LICENSE file is a compliance gap, not
 * a build error: the notice records the package and its declared SPDX id, and
 * the build warns rather than failing, because an unshipped release fixes
 * nothing.
 */
const thirdPartyNotices = () => ({
  name: 'chucklemagic-third-party-notices',
  apply: 'build',
  generateBundle() {
    const lock = JSON.parse(readFileSync(new URL('./package-lock.json', import.meta.url), 'utf-8'));
    const shipped = Object.entries(lock.packages || {})
      .filter(([path, meta]) => path.startsWith('node_modules/') && !meta.dev)
      .map(([path, meta]) => ({ name: path.slice('node_modules/'.length), ...meta }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const byText = new Map();
    for (const p of shipped) {
      let text = null;
      for (const f of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license']) {
        try { text = readFileSync(new URL(`./node_modules/${p.name}/${f}`, import.meta.url), 'utf-8').trim(); break; }
        catch { /* try the next spelling */ }
      }
      if (!text) {
        this.warn(`no LICENSE file found for shipped package ${p.name} (${p.license || 'no SPDX id'})`);
        text = `[No license file was distributed with this package. Declared license: ${p.license || 'none'}.]`;
      }
      const entry = byText.get(text) || { names: [], text };
      entry.names.push(`${p.name}@${p.version}`);
      byText.set(text, entry);
    }

    const body = [...byText.values()]
      .map(e => `${e.names.join('\n')}\n\n${e.text}`)
      .join(`\n\n${'-'.repeat(74)}\n\n`);

    this.emitFile({
      type: 'asset',
      fileName: 'THIRD-PARTY-NOTICES.txt',
      source: `ChuckleMagic ${pkg.version} — third-party software notices
${'='.repeat(74)}

ChuckleMagic itself is licensed under the GNU Affero General Public License,
version 3 or later; see the LICENSE and NOTICE files in the source repository
at ${pkg.homepage}.

This file lists the third-party packages distributed as part of this
application and reproduces their license notices, as those licenses require.
It does not cover the Electron and Chromium components of the desktop builds,
whose notices ship beside the application binary as LICENSE.electron.txt and
LICENSES.chromium.html, and it does not cover Magic: The Gathering card data —
see NOTICE.

${'='.repeat(74)}

${body}
`,
    });
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), thirdPartyNotices()],
  // Relative asset paths so the build works from Electron's file:// origin
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    // The AGPL wants a source offer reachable from the running app, so the
    // URL is single-sourced from package.json rather than typed into a
    // component where it can drift from the one electron-builder ships.
    __APP_HOMEPAGE__: JSON.stringify(pkg.homepage),
  },
  test: {
    // `.claude/worktrees/*` are scratch checkouts of this same repo. Vitest was
    // collecting their test files and reporting them as ours — the 0.3.1
    // snapshot's "572 passed / 35 files" was really 484 / 30 plus 88 stale
    // tests from a 0.1-era checkout. eslint had the same problem. Both are
    // ignored now; a green suite has to mean THIS tree is green.
    exclude: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/release/**', '**/.claude/**', '**/output/**', '**/tmp/**'],
  },
})

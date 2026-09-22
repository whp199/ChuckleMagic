# The update checker and installer (0.25.0)

Requested after 0.24.1: the desktop app should find and install new releases
itself.

**How it works.** `electron-updater` (a runtime dependency now) reads the
newest release on gitgud through its GitLab provider — the release API's
`permalink/latest`, then the release's `latest.yml` (Windows) or
`latest-linux.yml` (Linux) asset link — and, when asked, downloads the file
that manifest names from the package registry and checks its SHA-512. Every
release already carried those manifests beside the installers, so the release
process is unchanged; the manifests' installer names must keep matching the
uploaded (hyphenated) names, which `checks.py` already enforces. The feed is
the project's numeric id (50476): the provider writes the project into the API
path as given, and the path form (`PunishedChuckle/ChuckleMagic`, what
`build.publish` held) would read as two path segments. `build.publish` now says
50476 too, so the generated `app-update.yml` agrees.

**What the player sees.** A strip on the home screen, only when there is
something to say: "ChuckleMagic 0.25.1 — … is available — you have v0.25.0",
with the release notes as plain text behind "What's new", and **Download and
install** — then a progress bar — then **Restart to update** (a downloaded
update also installs when the app quits). The version number on the home
screen is the manual check; a check the player asked for also answers "is the
newest version" or says why it failed, where the startup check stays quiet.
The startup check is a saved preference, on unless turned off under
Appearance & profile → Updates. Nothing downloads without the player's click.

**Which copies install.** The Windows installer (NSIS, silent, restarted) and
the AppImage (replaced in its own folder under the new version's name) update
in place. A `.deb` copy only checks and opens the release page — its own
updater would install the package as root, which the app does not ask for. A
development run has no updater. The updater class is chosen in
`electron/updater.cjs` from those facts rather than by electron-updater's
package-type detection. `CHUCKLEMAGIC_UPDATE_FEED` substitutes a generic feed
for testing, loopback http only.

**Code.** `electron/updateCore.cjs` holds the rules (install mode, target, test
feed, the state after each updater event) and is pinned by
`electron/__tests__/update-core.test.js`; `electron/updater.cjs` wires them to
electron-updater and IPC (`updater-state`, `-check`, `-download`, `-install`,
`-open-page`, and the `updater-state` broadcast); the preload exposes
`chuckleNative.updates`; `src/services/updates.js` (tested in
`src/services/__tests__/updates.test.js`) and `src/components/UpdateNotice.jsx`
are the renderer half. `electron/__tests__` is no longer packaged.

**Verified** on a packaged AppImage under Xvfb (`output/updater-e2e/run.sh`,
untracked): against the real gitgud feed the startup check read 0.24.1 as the
newest release and a manual check answered on screen; against a local feed
offering a newer version the startup check found it, **Download and install**
fetched it, and **Restart to update** replaced the AppImage with the feed's
file, byte for byte, under the new name. The Windows path is electron-updater's
standard NSIS updater over the same provider and was not run on Windows here.
The first release with the updater still has to be installed by hand; the
ones after it arrive through it.

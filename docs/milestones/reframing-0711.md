# 0.7.11 — "The Reframing"

**Built 2026-08-29, against `v0.7.10`. No engine changes.**

The release that answers a request 0.7.10 shipped without — and the user
caught it, which is its own lesson: scope recorded in a handoff is not scope
delivered. The ask, verbatim in spirit: the app is a **deck-playtesting
tool**, the way Moxfield's playtester is, not a game product; it is being
considered for a single friend to test, not a public launch.

## What changed

1. **Tagline → "AI-Powered Playtest Harness."** Swept README (headline and
   framing paragraph), `index.html` title/meta/keywords, `package.json`
   description, both SetupWizard passages, and the HomeScreen header, where
   the tagline now sits beside the wordmark. The OpenRouter `X-Title` header
   also stopped identifying the app as "ChuckleMagic Arena" — *Arena* is a
   WotC product name and had no business in an attribution header.

2. **A WotC non-affiliation disclaimer on the main screen** — a slim,
   always-visible strip directly under the header, not a settings pane:
   unofficial deck-playtesting tool, not a game product; not affiliated with,
   endorsed, sponsored, or approved by Wizards of the Coast; card names and
   text property of Wizards of the Coast LLC. Echoed in the README and the
   HTML meta description.

3. **The 32 loose milestone `.md` files moved** (`git mv`, nothing rewritten)
   from the repo root into `docs/milestones/` with a version-ordered index.
   Every pointer travelled — four docs, the precon-candidates README, and the
   six source files whose comments cite a milestone record by name. Verified
   by grep: zero bare references remain outside this directory.

## What deliberately did NOT change

**Game mechanics keep the word "Commander."** Command zone, commander tax,
commander damage, their log lines, and the mulligan help text are rules the
harness enforces — renaming them would make the logs lie about what the rules
do. The sweep removed the word from *branding*, not from *rules*.

**Author identity is not something a text sweep can reach.** It lives in commit
metadata, not in files, so renaming things in the tree does nothing to it. Only
a full history rewrite removes it — every SHA changes, every tag and release
invalidates — which is why a flatten is the cheap answer when one is planned
anyway.

## Verification

Suite 2416 + 1 expected fail (176 files, re-run with `.scryfall-cache` moved
out of the tree — identical). Lint 0 errors. Build clean. The §4a deb proof
ran because `package.json`'s description is an electron-builder input:
`npx electron-builder --linux deb --publish never` produced the package.
Rendering verified in the live app: tagline, disclaimer strip, tab title.
No engine files changed beyond comments, so no routing sweep was owed.

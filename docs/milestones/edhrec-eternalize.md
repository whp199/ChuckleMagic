# EDHREC cluster 41 — graveyard token copies

Fanatic of Rhonas can now eternalize from the graveyard at sorcery speed. The
activation pays mana and exiles the card before opponents receive priority. Its
resolution creates a black 4/4 Zombie copy with no mana cost and mana value zero;
those exceptions are copied by later copy effects. The token has summoning sickness
and its own four power satisfies ferocious once it can tap. The shared mechanism
also handles mana-only embalm costs, preserving printed stats and making a white
Zombie. Unread additional keyword costs are still refused.

Token creation uses the normal replacement and entry pipeline. Countering the
activation leaves its costs paid; moving the exiled card later does not erase the
stack's snapshot. A copied activation creates another token without another
payment. These behaviors follow the official
[Hour of Devastation release notes](https://magic.wizards.com/en/news/feature/hour-devastation-release-notes-2017-06-30).

Browser validation exposed a related import failure: looking up a token's art
saved its printing under the creature's ordinary cache name. Subsequent imports
then loaded the token instead of the card. Token art now has a separate cache
namespace. Ordinary and bulk card lookups reject and refresh old token-polluted
entries. Existing valid creature data remains cached.

Twenty-one engine regressions and four cache regressions cover payment, every
seat, timing, copied/countered activations, source movement, token doubling,
copiable characteristics, token death, capture and Practice selection. Four browser
cases cover paid activation plus capture/Resume, a real Stifle, paid Greaves
allowing the token's ferocious activation, and Doubling Season. Full suite:
10,195 passing tests plus one expected failure across 542 files. Lint/build pass
with standing warnings; browser logs are clean.

The fixed audit records 897 executable card buckets and 1,632/1,836 served
ability/access rows; 154 cards retain listed gaps. Version stays 0.14.0 pending
completion of the remaining fixed corpus.

Harnesses: `src/engine/__tests__/edhrec-eternalize.test.js`, the token-cache cases
in `src/services/__tests__/scryfall-rate-limit.test.js`, and
`scripts/drive-eternalize.mjs`. Audit: `tmp/edhrec-eternalize.json` and `.md`.

A fresh four-seat Practice game completed in 102 seconds with zero stalls or
validator refusals. Game/chat audits passed; its complete 1,570-line log has no
unresolved-effect fallbacks.

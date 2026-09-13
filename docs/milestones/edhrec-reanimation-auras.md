# EDHREC cluster 56 — the reanimation Auras

Animate Dead and Necromancy now play their printed behavior through one shared
module. Animate Dead is cast at a creature card in any graveyard (CR 303.4):
it enters attached to that card while its entry trigger waits, so the CR
704.5m sweep leaves it alone, and the trigger returns the card to the
battlefield under the Aura's controller's control and attaches the Aura to
it, with the printed -1/-0. A target that left its graveyard before the spell
resolves fizzles the spell; one that leaves before the trigger resolves
leaves the Aura attached to nothing, which the sweep bins; an Aura removed in
response returns nothing. Rules reference: [official Comprehensive
Rules](https://magic.wizards.com/en/rules).

"When this Aura leaves the battlefield, that creature's controller sacrifices
it" is printed on both cards inside the entry paragraph and never fired: the
compiler now splits it into its own trigger, the bus lets a departed Aura's
own leave trigger stack for exactly this shape, and the creature is read from
the Aura's last known attachment (CR 608.2h) and sacrificed by whoever
controls it. Necromancy's practice-seat reanimation also attaches itself now
(the human path did since 0.7.7); an attached Necromancy reads as the Aura its
text says it becomes, so it orphans when its creature leaves and its
destruction takes the creature with it.

Necromancy's "You may cast this spell as though it had flash" is a standing
permission of its own. A cast at a time a sorcery couldn't have been cast —
another player's turn, outside a main phase, or with the stack non-empty — is
recorded on the entering permanent, and the beginning of the next cleanup
step puts the sacrifice on the stack (CR 514.3a gives priority, then a fresh
cleanup follows); the record follows the object, so a Necromancy that left and
returned is not sacrificed.

Fifteen focused tests cover compilation and the shared shape answers, real
paid casts for all four seats with the return, the attachment and the -1/-0,
the leave-sacrifice into the owner's graveyard, the fizzle and the orphan
arms, an Aura destroyed in response, target validation and the practice
policy, capture/Resume with the Aura attached to its graveyard card and the
trigger pending, Necromancy's registry reanimation with its attach and
leave-sacrifice for two seats, the orphan arm, the instant-timing cleanup
sacrifice against a sorcery-timing cast, a record that follows the object, a
human cast and the two-seat table. Two browser cases verify the human's
graveyard target with capture/Resume mid-trigger and a paid Naturalize
sacrificing the creature, and a Necromancy cast on an opponent's turn that
reanimates, attaches and is sacrificed at the next cleanup with its creature.

The full suite passes 10,568 tests plus one expected failure across 560
files. Lint/build pass with the standing warnings. All five precons retain
zero classified gaps across 353 unique cards. The fixed top-1,000 audit keeps
909 executable buckets and advances from 1,662/1,836 to 1,666/1,838 served
rows (the split leave clause adds one row per card, both served); 137 cards
retain gaps, down from 139. Deck D's merged corpus advances from 508/584 to
512/586 served rows. Presets are unchanged, with no regressions anywhere.

A fresh four-seat Practice pod (`--capture --chat-audit --max-rejections 0`)
reached GAME OVER on turn 10 after 74 seconds (the human seat won on life)
with zero stalls, zero validator refusals and all eighteen criteria held; the
live log read from the page has 1,150 lines with zero fallback lines, and the
chat audit stayed within its caps across 10 turns (chain 150, 124 refused).

Copying Animate Dead with a copy spell still aims the copy at a battlefield
host, and a reanimation Aura entering from a graveyard by another effect
enters attached to nothing; both are outside this cluster.

Harnesses: `src/engine/__tests__/edhrec-reanimation-auras.test.js`,
`src/engine/reanimationAura.js` and `scripts/drive-reanimation-auras.mjs` with
`scenarios/reanimation-auras.json`.

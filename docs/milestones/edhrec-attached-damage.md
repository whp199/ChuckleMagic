# EDHREC cluster 49 — attached tap-damage abilities

Viridian Longbow, Hermetic Study, Psionic Gift, Power of Fire and Fire Whip now
grant their quoted tap-to-deal-damage ability to the equipped or enchanted
creature. Its controller chooses any legal player, creature or planeswalker;
the creature pays the tap cost and is the damage source, including infect,
lifelink and deathtouch. Fire Whip retains its separate sacrifice ability.

The grant is continuous: detaching, phasing, losing the donor or losing abilities
removes the offer. Attachment timestamps determine whether a grant survives
ability loss. Multiple grants retain distinct identities when an attachment
leaves. Payment revalidates the live grant and source; an already-paid ability
continues after its attachment leaves. Stifle stops it without refunding the tap.

Eighteen focused tests cover all five cards, all four seats, opposing Aura
controllers, costs, invalid targets, stale choices, multiple attachments,
timestamps, capture and seat views. Three browser cases cover paid Longbow
casting/equip, capture and ordinary Resume on the stack, Naturalize in response,
Stifle, and paid Psionic Gift attachment followed by noncombat infect damage.

The full suite passes 10,430 tests plus one expected failure across 553 files.
Lint/build pass with standing warnings. All five precons retain zero classified
gaps across 353 unique cards. Top-1,000, presets and the merged supplied-deck
corpus have no regressions or changes; the fixed audit remains 902 executable
card buckets, 1,650/1,836 served rows and 148 cards with gaps.

A fresh four-seat Practice pod finishes in 103 seconds with zero stalls or
validator refusals. All game/chat criteria pass; its full 1,649-line log contains
no unresolved-effect fallbacks.

Only the complete quoted tap-to-deal-a-fixed-amount-to-any-target shape is served
here; conditional grants, additional instructions and different quoted effects
remain separate work. The response test exposed Krosan Grip's split-second gap,
which is next.

Harnesses: `src/engine/__tests__/edhrec-attached-damage.test.js` and
`scripts/drive-attached-damage.mjs`.

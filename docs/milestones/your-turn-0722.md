# 0.7.22 — "Your Turn"

**Tagged 2026-09-01.** One live report from the 0.7.21 playtest, one roadmap
cluster, and the two long-term goals written down and sized. Prefixes ZM–ZN.

## ZN — "If I remove stops … it forces me to skip my turn"

The per-step stop toggles governed the player's OWN turn-based windows. With
the main-phase stops off, `shouldStop` answered "no stop set for main1" and
the priority loop auto-passed a main phase the player had lands and spells
for — the game played the player's turn away.

The toggle governs EMPTY windows now. `turnActionAvailable` asks what the
window holds: a land drop still available with a land to play (hand, or a
ghost-hand zone), a spell payable at any speed, an ability activatable at any
speed (equip and loyalty included — the response walk skips those by design,
so it gained an `anySpeed` option for this question), a creature that can
attack. A window with any of those holds whatever the toggle says, and the
trace says why ("your main1 — a land to play"). The toggle's tooltip says so.

## ZM — play lands from your graveyard

"You may play lands from your graveyard" (Ramunap Excavator, Crucible of
Worlds, Icetill Explorer, Conduit of Worlds, Ancient Greenwarden): a static
permission read off the printed text in the import leaf, consulted at every
surface a land is played from — the ghost hand lists the graveyard's lands
while it holds, the player's land play and the AI's PLAY_LAND re-read it at
removal, the validator re-derives it from the board, and the prompt names the
lands. A land is played, not cast. Also: the prompt's "castable from exile"
section now includes the AI's own graveyard, so Emry's stamp (0.7.21) is
visible to the model that has to use it.

## The long-term goals, sized

PROJECT_STATE §5a: four-player pods (one human vs three AIs) and an AI in the
human seat. The two-seat assumption is 16 per-side state keys across 35
files, 136 `controller === 'player'` forks, 65 of them the request-vs-policy
forks in `resolution.js`. Order: AI in the human seat first (one
`seatIsAi(state, side)` predicate; it is the automated playtester the pod work
needs), then a seat model, then pods.

| | 0.7.21 | 0.7.22 |
|---|---|---|
| merged playtest (cards · abilities) | 260/310 · 455/579 | 260/310 · 455/579 |
| presets (cards) | 418/553 | **419/553** |
| top 1000 (cards · abilities) | 703/1000 · 1251/1790 | **707/1000 · 1256/1790** |

## The rule this release adds

**A stop setting is a preference about empty windows.** A turn-based window
with something to do is the player's whatever the setting says; only the
window with nothing in it may be passed on their behalf.

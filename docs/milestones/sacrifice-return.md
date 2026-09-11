# Returning opponents' sacrificed permanents

It That Betrays now implements both printed abilities. Its second ability
creates one separate, counterable trigger for each opponent's sacrificed
nontoken permanent. The return is mandatory and does not target. The sacrificed
card keeps its owner and enters under the trigger controller's control.

The observer reads the battlefield and controllers immediately before the
sacrifice, including collectors that leave in the same simultaneous event.
Sacrificing as an activation cost works through the same path. Destroying,
discarding, milling, sacrificing tokens and the collector's own sacrifices do
not produce these triggers. Applicable creature trigger doublers work; Teysa
does not double an ability triggered by sacrifice merely because a creature dies.

The trigger tracks the card in the first public zone it enters. A sacrifice
redirected to exile by Unearth can still be returned, as a fresh permanent.
Leaving that first graveyard or exile zone breaks the link permanently, even
if the same physical card returns there. This includes bulk graveyard exile
and casting from exile. Competing or copied triggers can return that arrival
only once. A commander subsequently moved to the command zone cannot be
collected; declining commander recovery leaves it available.

Returned Auras and copy creatures use shared pre-entry decisions. The physical
card remains in its owner's zone until the required choices finish. Exact
captures and ordinary Resume preserve the return trigger, card-name choices,
Aura attachments and a copy choice followed by another pre-entry choice.

The implementation follows [CR 400.7e, 603.6c and 903.9a](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).
The commander recovery move is a second zone change under the current rules.

Validation:

- **41 new behavioral tests** cover all seats, ownership, simultaneous and
  paid sacrifices, competing/countered triggers, replacements, stale objects,
  commander recovery, entry events, captures and deferred choices.
- The full suite passes **8,869 tests plus one expected failure across 456
  files**. Lint and the production build pass with their standing warnings.
- Seven human browser cases pass, including ordinary Resume for the trigger,
  returned Revoker, Aura attachment and both stages of returning Sculpting
  Steel as Revoker. The card-name screen was inspected visually.
- The six Annihilator browser cases pass with the full sacrifice-to-return
  sequence. Multiple human-controlled return triggers identify their respective
  cards and offer a saved ordering choice before any return resolves.
- A fresh four-seat Practice pod completes in **136 seconds** with zero
  stalls or validator refusals; all game and chat-audit criteria pass. The full
  2,102-line live log contains three remaining fallbacks: Archfiend of Despair's
  end-step trigger and Piru's upkeep and death triggers. It That Betrays is
  reanimated and attacks, then leaves before it can collect sacrifices. Its
  return behavior is verified by the targeted tests and browser scenarios.
- The supplied corpus has **278/310 executable card buckets**, **487/576
  served effect rows** and 68 cards with unserved rows. Deck D has **89/100
  card buckets**, **150/177 effect rows** and 20 cards with unserved rows.
  The only coverage change is the newly served sacrifice-return row.
- All five included precons retain zero classified gaps. The other supplied
  decks, seven presets and cached top 1,000 are unchanged.

Review the observed Archfiend and Piru gaps, then continue the remaining
reanimation and creature-entry mechanics, followed by supplied
decks C and A, then EDHREC. Arbitrary Commander support remains in progress.

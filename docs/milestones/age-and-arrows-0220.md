# 0.22.0 — Age and Arrows

This release answers the first play reports against 0.21.0 — a free Gemini
key at a four-seat table, the stack's targets, a dual land that would not tap
in the packaged app — and adds three Commander rules clusters (104–106):
cumulative upkeep, the removal riders, and the hand as the resource.

## From the play reports

- **The AI backend's rate limit is retried on the provider's clock.** A free
  AI Studio key answered six 429s in 25 seconds; each was retried after a
  fixed two seconds and each retry was a second 429. The retry now reads the
  wait the provider wrote (Google's `RetryInfo`, an OpenRouter reset epoch, a
  Retry-After header, or a "retry in 23.5s" phrase), waits it out under a
  30-second cap, and does not retry at all when the provider asks for longer.
  Every choice is a line in the debug capture, and a failure's whole body
  (keys blanked) reaches the capture — the old 300-character message cut
  Google's "Quota exceeded for metric: …, limit: N" line in half.
- **The free Gemini tier is described honestly.** It covers a one-on-one game;
  three AI seats make more requests than a free key allows per minute. The
  rate-limit message, the wizard and the README say so and name the fix
  (billing on the key's project, or Gemini through OpenRouter).
- **Every object on the stack points at its target.** An arrow from each
  stack card to the permanent (with a ring), the player, or the other spell it
  is aimed at, in the caster's colour, at any table size; hovering a stack card
  picks out its arrows. The cascade strip names every target, on any seat's
  battlefield — it used to search only two.
- **A multi-colour land taps again in the packaged app.** The colour choice
  was a `window.prompt`, which Electron does not implement, so every dual
  land's tap died silently. It now goes through the mana-colour picker.

## Commander rules additions

- **Cumulative upkeep** ([cluster 104](edhrec-cumulative-upkeep.md)): Mystic
  Remora's age counters and priced bill on echo's upkeep-payment rung, Glacial
  Chasm's life form; a human chooses "Pay {2}" or sacrifices, an engine seat
  pays {1} and {2} and lets a Remora go at {3}. Elspeth had been keeping hers
  for free.
- **The removal riders** ([cluster 105](edhrec-removal-riders.md)): Tear
  Asunder's kicked target, with the kicker question now asked for every
  printed Kicker line before targets; Sundering Eruption's "creatures without
  flying can't block this turn" riding its land destruction.
- **The hand as the resource** ([cluster 106](edhrec-hand-and-diamond.md)):
  Last March of the Ents' toughness-sized draw and any-number creature put;
  Lion's Eye Diamond's instant-timing line no longer refuses the card.

## Validation

11,400 passing tests plus one expected failure across 624 files; lint and the
vite build pass with the standing warnings. The fixed top-1,000 audit moves
from 958 to 962 executable buckets, 1,745 to 1,748 of 1,830 served rows and 65
to 62 gap cards, with no regressions; the seven presets and the supplied
corpus are unchanged. Every new choice — the cumulative-upkeep bill, the
kicked target, the drawn-hand pick — was driven in the dev browser through the
real controls.

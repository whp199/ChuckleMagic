# EDHREC gaps through protection from a chosen colour

The sixteenth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: the protection grants the
engine could read only when the colour was printed. Five cards, five rows,
two of them in the top 550.

- **Mother of Runes** and **Sejiri Shelter** — "Target creature you control
  gains protection from the color of your choice until end of turn." The
  keyword-list reader accepted only a printed colour; "the color of your
  choice" is now a marker the ONE target-grant template hands to its rung
  as a rung-only atom (`chosenColorProtection`), aimed at activation or
  cast like any target grant, refused by every other grant shape rather
  than granting a colour called "chosen". At resolution the colour is the
  question: a human is asked through the chooseOne request with each
  colour's grant as its option; an AI seat takes the first, which
  `protectionColor.js` orders — the colour of whatever on the stack is
  aimed at the creature (the reason the Mother is tapped in response), else
  the colour most present among its opponents' creatures, then their other
  permanents, then the printed order. The grant is the ordinary temporary
  protection the targeting checks read; a target gone by resolution
  fizzles through the generic target check ahead of the rung.
- **Commander's Plate** — "Equipped creature gets +3/+3 and has protection
  from each color that's not in your commander's color identity." The
  attach-clause parameter reader flags the phrase; the statics scan, where
  the Equipment's controller is known, resolves it from that seat's command
  zone to the colours outside the identity — every colour when the seat has
  no commander, as the card's ruling says — and stamps them beside a printed
  colour list.
- **Sword of Feast and Famine** and **Sword of Hearth and Home** — "protection
  from black and from green" has reached the host through the statics map
  since 0.8.2; the report's partial-static arm still named every "protection
  from" a dropped restriction. It now asks the parameter reader: a carried
  protection (a colour list, the Plate's identity list, "from everything")
  is served, and only a "from" nobody reads (hexproof from monocolored) is
  still named.

The implementation follows [CR 702.16 and 613.1](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **12 new behavioral tests** (`edhrec-protection-color.test.js`) cover the
  compiled atom (aimed at a creature you control, claimed by the activated
  decision arm, emitting nothing inline), the spell form's escape, the mass
  grant's refusal; the AI's colour taking the stack's aimed spell first,
  then the opponents' creatures, then their other permanents, with the
  printed order breaking ties and the controller's own spell ignored; an AI
  seat's Mother answering a black removal so the Bears is untargetable by
  it and still targetable by a red one, the resolving ability leaving the
  removal on the stack; the human's request carrying the five colours and
  an applied option granting that colour; a gone target fizzling; the Plate
  granting the colours outside a red-white identity and every colour with
  no commander; and the report's arm keeping the Swords and the Plate while
  still naming an unread "hexproof from".
- **Four real-browser cases** (`scripts/drive-protection-color.mjs`,
  `scenarios/protection-color.json`): the human's Mother of Runes aimed at
  Grizzly Bears through click-to-target, the colour prompt taking Red, and
  Lightning Bolt's resolution decision no longer offering the Bears (the
  Mother takes the Bolt instead); Sejiri Shelter giving green while the red
  Bolt may still take the Bears; Commander's Plate under a red-white
  commander refusing the green Rancor on the Bears with the rules line
  (the Rancor lands on the Sorcerer) and letting the Bolt through; and the
  Sword of Feast and Famine doing the same.
- The full suite passes **9,197 tests plus one expected failure across 482
  files**. Lint and the production build pass with their standing warnings;
  `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **97 seconds** with zero stalls, zero validator refusals and zero
  fallbacks, every game and chat-audit criterion held.
- The cached top 1,000 is **829/1000 executable card buckets** (from 827)
  and **1478/1773 served effect rows** (from 1473), 249 cards with unserved
  rows (from 253): Mother of Runes and Sejiri Shelter became executable,
  and the Plate's and both Swords' static rows are served. The seven presets
  and the merged corpus (285/310 · 500/574) are unchanged; no card or row
  regressed.

Known limitations, recorded rather than claimed:

- Protection is still the engine's targeting half: a protected creature
  cannot be targeted by a source of the colour, and the combat and damage
  halves (blocking restrictions, damage prevention) remain where 0.3.4 left
  them.
- The AI's colour is a heuristic (the aimed spell, then the opponents'
  boards); it does not read what is in opponents' hands.
- Sword of Hearth and Home's combat-damage trigger (exile a creature you
  own, then fetch a basic, both onto the battlefield) is still refused.

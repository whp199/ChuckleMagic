# EDHREC cluster 136 — transforming double-faced cards

Bloodline Keeper, Westvale Abbey, Urabrask, Sheoldred, Fable of the
Mirror-Breaker, Dowsing Dagger, Kefka, Venat, Matzalantli and two of the Ojer
Temples. Before this cluster the engine could transform all of them, but none
of them could reach its back face.

## Back faces the audit can reach

A back face counts as reachable when a front activated or triggered ability
carries a transform anywhere in its effects, including inside "if you do" and
conditional riders, and that ability's own row is served. Before, the ability
had to have exactly one effect, and its row was never checked. So Venat's
exile-then-transform could not reach Hydaelyn, while Bloodline Keeper's
transform could have reached its back face with its condition unread.

A permanent turned back to its front face now has the name a fresh copy has
(`transformFace`). A Temple of Civilization turned back into Ojer Taq and a
second Ojer Taq are grouped by the legend rule. Before, they were not.

## Activation conditions

A generic "Activate only if …" template, with an optional "as a sorcery"
before or after, runs after the specific ones. It reads a closed list of six
bodies; any other body stays unread:

- "you control N or more Vampires" (a creature type, Changeling included):
  Bloodline Keeper;
- "you control N or more permanents": Temple of Cultivation;
- "there are N or more permanent types among cards in your graveyard"
  (kindred is not one): Matzalantli;
- "a player has N or fewer cards in hand" (an eliminated seat aside): Temple of
  the Dead;
- "an opponent has N or more cards in their graveyard": Sheoldred;
- "you've cast N or more instant and/or sorcery spells this turn": Urabrask.
  Casts are counted per seat per turn (`spellsCastThisTurn[seat].instantSorcery`),
  by the face that was cast, so an Adventure or a split half counts. Copies
  are not casts.

A failing condition says how many you have in the card menu.

## Transform, then untap, and "this Equipment"

- Westvale Abbey's "Transform this land, then untap it" is one sentence
  (`transformSelf{untap}`). The untap carries the Abbey's entry stamp, so a
  blinked Abbey is neither transformed nor untapped. The cost prompt reads
  "Sacrifice 5 creatures".
- Dowsing Dagger's "you may transform this Equipment" names the card. The
  exception is narrow: `transformSelf` only, on a card whose type line says
  Equipment. Lost Vale is unattached by the state-based check.

## Exile, then return transformed

"Exile Urabrask, then return it to the battlefield transformed under its
owner's control" (Urabrask, Sheoldred, and Fable of the Mirror-Breaker's
chapter III under "your" control) is one `EXILE_RETURN_SELF` mutation. It acts
only on the same object: an Urabrask killed in response stays in the
graveyard, and a blinked one is left alone. The card enters as a new object
(CR 400.7), with no counters, summoning sick, and under its owner unless the
card says "your". A Saga back face enters with its first lore counter and
chapter I. A token copy of Fable ceases to exist in exile and returns nothing.
The exile and the return share one deferred context, so no state-based action
and no commander zone choice lands between them. The triggers both moves make
are ordered and announced together after the return.

## Kefka: an edict, then transform

"Each opponent sacrifices a nonland permanent … Then transform Kefka" runs in
printed order (CR 608.2c). The transform rides the keep-sacrifice walk as an
`after` rider, built from the activation snapshot. A Kefka exiled in response
does not transform. The rider:

- survives a pod walk's parked answer and a two-seat human request;
- runs when nobody had anything to sacrifice;
- is checked when a save is restored: only a transform of the source can ride
  the edict.

Tabletop's keep-sacrifice answer for two seats moved into the engine
(`completeTwoSeatKeepSacrifice`).

## The seats

- **Practice seat:**
  - transforms into a creature face with more power;
  - never transforms into a Saga face (The Great Work, The True Scriptures),
    whose chapters are unread;
  - aims Venat's exile at the best opposing permanent;
  - activates Kefka while an opponent has a permanent;
  - activates Westvale Abbey only in its first main phase, and only when the
    five creatures it sacrifices have less total power than Ormendahl's 9
    (five 1/1 Clerics, not five Bears);
  - still weighs a transform printed beside another effect (Arlinn Kord's
    Wolf) by that effect.
- **Model seat:** told the other face of a transforming permanent, and when it
  is transformed.
- **Human seat:** the card menu's flip label names the face you are looking
  at, and a transformed permanent wears a chip.

## Approximations

- The Core's "X mana of any one color" is credited by the audit but makes one
  mana. It belongs to the X-mana family (Kami of Whispered Hopes, Sanctum
  Weaver, Baldur's Gate, Arbor Adherent), which is over-credited today, so it is
  not claimed here.

## Found in review

An adversarial review confirmed four defects, all fixed with tests:

- **The practice seat's Westvale Abbey check crashed.** It read the cost
  choices as a list, but they are keyed by cost. The seat threw on every main
  phase in which it could pay, and took no action. Its threshold of 4 total
  power also ruled out even five 1/1 tokens. It now compares against the power
  of the face it becomes.
- **Triggers from an exile and return were never ordered or announced.** Both
  moves hold their triggers back, and nothing announced them afterwards. The
  human was not asked to order Reflection of Kiki-Jiki's entry triggers
  (Impact Tremors and Warstorm Surge), and announced targets waited until
  resolution. `EXILE_RETURN_SELF` now orders and announces them after the
  return. Phthisis's destroy-and-drain mutation, which the new code copied,
  had the same gap and is fixed the same way.
- **The practice seat stopped using a transform printed beside another
  effect.** Arlinn Kord's 0 (a Wolf, then transform) was worth nothing, so the
  seat never used the walker. Only a transform into a Saga face is refused
  now; any other effect beside a transform is weighed as before.
- **The transformed chip sat under the counter chips.** Every Saga back face
  has a lore counter, so the chip was always covered there. It sits middle
  right now; the drive checks that it clears The Great Work's lore counter.

The review also raised The Core's X mana, which is the over-credit recorded
above.

## Validation

Twenty-seven tests (`edhrec-transform-136.test.js`, fixture
`edhrec-transform-136.json`, real Scryfall text). Pins changed on purpose:

- The three name pins in `edhrec-return-transformed.test.js` and the one in
  `drive-return-transformed.mjs`: a Temple turned back to Ojer Taq carries the
  full card name.
- Two `seats-statics.test.js` pins now count an instant.

12,063 passing tests plus one expected failure across 661 files; lint and the
vite build pass. Lint also caught an unused import that cluster 134 left in
`e9b-reveal-route.test.js`, now removed.

Driven in the browser (`scripts/drive-transform-136.mjs`,
`scenarios/transform-136.json`), six scenes, through the real controls:

- Bloodline Keeper refused at four Vampires and transformed at five.
- Westvale Abbey's five sacrifices in the cost prompt, then Ormendahl untapped.
- Urabrask refused after two instants, then The Great Work with its lore
  counter, its transformed chip clear of the counter chip.
- Fable's chapter III returning as Reflection of Kiki-Jiki.
- Dowsing Dagger's may-gate accepted and Lost Vale unattached.
- An engine seat's Kefka: the human keeps one permanent, sacrifices the other,
  and Kefka transforms after.

`drive-return-transformed.mjs` still passes all four scenes. Fresh four-seat
Practice pods passed in 105 s and 78 s with no stalls or refusals.

The fixed top 1,000 is unchanged at 976/1,000 and 1,782/1,825. The supplied
corpus gains Kefka (532/586). The live top 3,000 reads 2,332/3,000 and
4,630/5,935, up from 2,331 and 4,601, with no regressions. Fable of the
Mirror-Breaker is the card gained. Rows gained on cards with other lines
still unread: Westvale Abbey, Matzalantli, Urabrask, Sheoldred, Ojer Kaslem,
Dowsing Dagger, Bloodline Keeper, Aclazotz, Venat and Kefka.

A corpus routing sweep named only the target cards.

## Deferred

- **Rooms** (unlocking doors): their own cluster.
- **Primal Amulet and Brass's Tunnel-Grinder:** the counter-threshold transform
  rider.
- **Thousand Moons Smithy:** an optional tap cost before an "if you do"
  transform.
- **Sephiroth:** needs a per-ability resolution count, an "as it transforms"
  hook, and the emblem.
- **Temple of Power:** needs a red-source damage tracker.
- **Battles:** Invasion of Ikoria.
- **Meld:** Brisela.
- **The Saga chapters left unread:**
  - The Great Work's chapters I and III;
  - The True Scriptures' three chapters, including the "front face up" return;
  - Fable's chapters I and II.
- **Other separate mechanisms:** Hydaelyn's Blessing of Light, and Kefka, Ruler
  of Ruin's draw.
- **The X-mana family, as an honesty task.**

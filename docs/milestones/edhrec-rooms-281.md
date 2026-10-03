# EDHREC cluster 281 — Rooms

A Room's locked door could never be unlocked, so its "When you unlock this
door" never triggered:
- Unholy Annex // Ritual Chamber: "At the beginning of your end step, draw a
  card. If you control a Demon, each opponent loses 2 life and you gain 2
  life. Otherwise, you lose 2 life." // "When you unlock this door, create a
  6/6 black Demon creature token with flying.";
- Funeral Room // Awakening Hall: "When you unlock this door, return all
  creature cards from your graveyard to the battlefield.";
- Mirror Room // Fractured Realm: "When you unlock this door, create a token
  that's a copy of target creature you control, except it's a Reflection in
  addition to its other creature types." // "If a triggered ability of a
  permanent you control triggers, that ability triggers an additional
  time.";
- Walk-In Closet // Forgotten Cellar: "When you unlock this door, you may
  cast spells from your graveyard this turn, and if a card would be put into
  your graveyard from anywhere this turn, exile it instead.";
- Dazzling Theater // Prop Room: "Creature spells you cast have convoke.";
- Inquisitive Glimmer: "Unlock costs you pay cost {1} less."

**The Room** (`engine/rooms.js`). A Room permanent has the characteristics
of its unlocked doors only:
- with one door unlocked, that half's;
- with both unlocked, the two names, costs and texts joined, and the mana
  values summed;
- with none, no text at all.
Casting a door is casting that half, and the Room enters with that door
unlocked. Put onto the battlefield any other way, it enters with both doors
locked. When it leaves the battlefield it is the whole card again.

**Unlocking** (`engine/roomAction.js`). A Room's controller may unlock a
locked door as a sorcery: in their main phase, with the stack empty and
priority, paying the door's mana cost. It is a special action and does not
use the stack. "When you unlock this door" then triggers for that door only.
A door that unlocks as the Room enters does not trigger it.
- The human unlocks a door from the Room's card menu. A Room with a locked
  door wears a DOOR LOCKED badge.
- Engine seats send `UNLOCK_DOOR`, which the validator checks.
- The practice seat unlocks the dearer payable door when it has nothing to
  cast.
- A model seat's prompt lists each locked door, with its text and how to
  unlock it.
- Inquisitive Glimmer takes {1} off each unlock.

**The payoffs.**
- "Otherwise, …" after a conditional sentence is now its other branch
  (Unholy Annex).
- Fractured Realm doubles the triggers of every permanent its controller
  controls.
- Dazzling Theater gives its controller's creature spells convoke.
- Forgotten Cellar is Yawgmoth's Will's turn, without lands.

**Validation.** 18 focused tests:
- the reads;
- at three engine seats: Unholy Annex cast and Ritual Chamber unlocked
  (the Demon, and the end step with and without one), and Ritual Chamber
  cast (no Demon);
- at three engine seats: a Room put onto the battlefield is locked and does
  nothing, and Awakening Hall's unlock returns the creatures while Funeral
  Room stays locked;
- at three engine seats: the validator refuses an unlock outside a main
  phase, with a spell on the stack, of another seat's Room, of an unlocked
  door, and without the mana;
- at three engine seats: Mirror Room's Reflection, and Fractured Realm
  doubling Elvish Visionary's draw;
- at three engine seats: Dazzling Theater's convoke, a Lightning Bolt cast
  from the graveyard after Forgotten Cellar (then exiled), and Inquisitive
  Glimmer's discount;
- a human unlocking Bottomless Pool (its trigger's target), a bounced Room
  becoming the whole card again, and the practice seat's unlock.

The browser drive `scripts/drive-keywords-279-283.mjs` adds one flow: the
human casts Unholy Annex, unlocks Ritual Chamber from the card menu for
{3}{B}{B}, and its trigger creates the Demon.

The full suite passes 14,569 tests plus one expected failure across 838
files. A fresh four-seat Practice game finishes in 141 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,720 to 2,723
executable buckets and from 5,351 to 5,359 served rows: Unholy Annex //
Ritual Chamber, Funeral Room // Awakening Hall, Mirror Room // Fractured
Realm, Walk-In Closet // Forgotten Cellar, Dazzling Theater // Prop Room and
Inquisitive Glimmer. The fixed top 1,000, the presets and the supplied
corpus are unchanged.

Not yet served: Charred Foyer // Warped Space's "Once each turn, you may pay
{0} rather than pay the mana cost for a spell you cast from exile."

This is the third cluster toward 0.60.0. Arbitrary valid Commander deck
support remains in progress.

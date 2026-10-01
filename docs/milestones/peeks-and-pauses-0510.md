# 0.51.0 — Peeks and Pauses

A table-feel release: no new rules clusters, a lot of the interface. Combat
reads as one row with one obvious next action, every choice can step aside
to show the battlefield, the hover zoom works in every dialog and no longer
sticks, you can stop on any step of an opponent's turn, AI seats stop
spending model calls on windows they have nothing to do in, and battlefield
creatures show their keywords, summoning sickness and live power and
toughness at a glance.

## Combat in one row

The combat dashboard (two columns, about 120 pixels of board) is replaced by
a single combat bar. It says whose combat it is, what the step is for, and
offers one primary action for the step: **Attack (n)** or **No attacks**
while you declare, **Confirm Blocks** in your block window, **Pass to
Damage** before damage, then **To blocks**, **End combat** or **To Main 2**.
**Attack with all**, **Band**, **Clear** and **Change target** appear only
when they apply.

- AI seats declare their blockers on their own; **AI Declare Blockers** now
  appears only if that declaration stalls for three seconds. Pressing it
  early used to make the AI skip blocking for the whole combat.
- **AI Attack All** and **Clear AI Attackers** are Sandbox tools again, and
  in a pod they act for the seat whose turn it is.
- During your declaration or block window, **double-click** a creature to
  mark it as an attacker or to arm it as a blocker.
- A marked attacker wears a dashed red ring; the attack and block badges sit
  below the card's name.
- Committing marks with **Next Step** keeps a band the marks formed.

## Keyboard

- **Space** presses the combat bar's primary action, or Next Step / Pass
  Priority outside combat. It does nothing while you type, while a dialog is
  open, or for an AI playing your seat.
- **Escape** cancels an armed blocker, closes the zone browser, or closes the
  Settings & Judge panel.
- In a choice dialog, **Space** steps the dialog aside to show the
  battlefield (below).

## View the battlefield from any choice

Every choice dialog — sacrifices, discards, library searches, scry, mana
payment, attack targets, kicker and the other cast choices, the mulligan —
has a **View battlefield** handle at the top. Click it or press Space: the
dialog steps aside with everything you had picked kept, the board can be
read and hovered but not clicked, the candidates of the question are ringed
on the board, and Space, Escape, Enter or **Back to choice** returns. Holding
Space peeks only while it is held.

## Hover zoom

- The zoom works for every card shown in a dialog: discarding to hand size,
  sacrifice and edict choices, cost picks, the trigger-order panel, mana
  payment sources, damage order and division, attack targets, ability and
  face pickers, cast choices, the stack, the commander damage grid and the
  graveyard and exile piles.
- It no longer sticks. A stack item set the zoom and never cleared it, and a
  card that left the screen under a still pointer (cast, picked, resolved)
  left its zoom up until another card was hovered. The preview now clears
  itself whenever the card it shows is no longer under the pointer.

## Stops on opponents' turns

Stops now come in two rows, **Your turn** and **Opponents' turns**, each with
all ten steps that give priority. Set them in the new **Stops** panel beside
the phase ribbon, by clicking a step on the ribbon during an opponent's turn,
or in Settings & Judge. An opponent-turn stop pauses only when you could act
there: an instant, a flash card, or an ability such as a commander's
{T} ability — Beamtown Bullies at an opponent's upkeep or beginning of
combat, say. While you are stopped, the ribbon shows **Your stop · step**
and Pass Priority continues.

- Every step-walking timer now asks the stop policy before it ends a step.
  The opponents' end-step stop used to close after about a second; it now
  holds until you pass.
- When an AI seat declares attackers, the declare attackers step gives
  everyone priority before blockers, so an opponents' Declare Attackers stop
  is a real window for combat tricks.

## AI seats pass through

- An AI seat with nothing it could do in a main phase or its declare
  attackers step — no land, no castable spell, no usable ability, nothing
  able to attack — passes without a model call.
- A model can end its turn's decisions with
  `{"type": "PASS_PHASE", "until": "endOfTurn"}` and is not asked again that
  turn unless a new card reaches its hand. From a response window on another
  seat's turn it means "sit this turn out unless something targets me, a
  sweeper would hit me, or I am attacked".
- Response windows: by default a model seat is now asked only in windows that
  concern it (it is targeted or attacked, a sweeper is coming, it holds a
  counter or a redirect for the object on top, or it is the end step before
  its turn); the practice actor answers the rest. **Every window** in
  Settings & Judge restores the old behaviour.
- A model seat was asked twice for almost every response window; it is now
  asked once. A response window could also hang the table when an
  opponent's trigger landed on top of the seat's own answer; it no longer
  can.
- The debug capture counts every window answered without a model call.

### A poker face

None of this may give a seat's hand away. A seat that passes without asking
its model writes exactly the public lines a model's pass writes — the game
log no longer says a seat is "done for this turn" or "sitting out", and pass
lines are left out of the recent moves other AIs read — and, with **AI poker
face** on (the default, in Settings & Judge), it shows the same thinking
indicator for a pause drawn from that seat's own recent real decisions. Only
a seat that visibly cannot act at all (no cards in hand, nothing untapped,
nothing castable from a public zone) passes at once. The pause runs only
while a human is at the table; turn the setting off for faster AI turns.

- A pause is drawn from the seat's real decisions this match — or those of
  another seat on the same model, or that model's latencies remembered from
  earlier matches on this computer — with no low ceiling, so a slow model's
  long thinks are matched too.
- An AI's refused action used to be written to the game log, naming the card
  from its hidden hand. Refusals are now private: the refused seat is told in
  its own next prompt, and the debug capture keeps them.
- Table talk no longer carries a remark attached to a pass, at any talk
  level, so chatter cannot show which windows a model was asked in.
- A seat's own declare-blockers window counts by public facts (an unblocked
  attacker), not by whether it secretly holds a ninjutsu card.

## Battlefield indicators

Creatures on the battlefield show small icons for **flying, reach, double
strike, first strike, deathtouch and trample** — printed or granted, and gone
when an effect removes them — plus **summoning sick** (dimmed on other
players' turns, when it only stops {T} abilities) and **haste** while haste
is what lets the creature act. Each creature also shows its **live power and
toughness**: green when raised, red when lowered, with marked damage
subtracted from toughness.

## The board fits

- Two-seat lanes scale their cards to fit the lane, lands included, instead
  of pushing the land row below the fold. Tapped cards get the room their
  rotation needs and no longer cover their neighbours.
- The header fits at every common width; table speed, Settings & Judge,
  Appearance & profile, Leave table and Concede live in a **⋯** menu.
- Your lane's third column is gone outside Sandbox; **Untap all** is a
  Sandbox tool. Clicking your library opens its tools rather than drawing a
  card; drawing by hand is in that menu.
- Turning rules enforcement off asks first, and manual life changes are
  written to the game log.
- The stack shows triggers and abilities with their source's art, keeps
  names readable, and asks before **Resolve manually…** outside Sandbox.
- The game log shows readable step dividers and persona names, and stays
  where you scrolled while new lines arrive (a **↓ new** pill jumps back).
- Copy: "No lands" and "No permanents", "Tax +N" for commander tax, the
  mulligan screen counts lands and spells, and a pay or may prompt
  double-clicks to confirm.
- Choice dialogs draw tapped permanents upright and centred, with a TAPPED
  chip. The armed-blocker ring frames the card, and block arrows no longer
  strike through the combat bar.
- Equipment and Auras tucked under a creature stay clear of its icons and its
  power and toughness.
- Table speed reads the same everywhere (1× normal, 3× brisk, ⚡ instant), and
  the targeting hint disappears when targeting ends.
- In a pod at small sizes the table-talk panel keeps room to type.

## Fixed along the way

- A land on the back of a spell//land card (and one playable from exile, a
  graveyard or the top of a library) now counts as a land you can play, for
  your stops and for an AI seat's turn.
- The practice AI no longer aims "counter target spell" at a triggered
  ability.

- The overload prompt's Cancel did nothing.
- The library search box overflowed onto its filter checkbox.
- A two-seat log line told you to press a button that no longer existed.
- Opponent lanes re-rendered on every table update.

## Validation

The full suite passes 14,018 tests plus one expected failure across 795 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

Every new browser drive passes — the combat bar, hover and board peek,
opponent-turn stops, AI pass-through, the poker face, keyword badges, lane
fit, theme contrast, the response-stall and declare-attackers-round
regressions — along with the older drives that touch the changed controls,
and four-seat and two-seat Practice games finish with zero stalls and zero
refusals.

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 988/1,000, unchanged | 1,808/1,822, unchanged |
| Top 3,000 | 2,663/3,000, unchanged | 5,259/5,911, unchanged |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 547/584, unchanged |

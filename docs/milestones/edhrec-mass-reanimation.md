# EDHREC cluster 64 — the symmetric mass reanimation

Living Death, Twilight's Call, Rally the Ancestors, Thrilling Encore and
Balthor the Defiled's activation play whole. Five sentences the compiler
refused before read now (`src/engine/abilities.js`): "Each player exiles all
creature cards from their graveyard, then sacrifices all creatures they
control, then puts all cards they exiled this way onto the battlefield" is
one applier (`LIVING_DEATH` in `src/engine/mutations.js`) that exiles every
seat's creature cards in APNAP order, sacrifices every creature on the
battlefield as one simultaneous batch through the wipe applier (tokens
cease to exist, and the look-back lets a creature see the others die beside
it), then returns the exiled cards under their owners' control, each a new
object whose entry trigger fires; the return is its own step
(`LIVING_DEATH_RETURN`) so an entry question parks only that step. "Each
player returns all creature cards from their graveyard to the battlefield"
(Twilight's Call) and "all black and all red creature cards" (Balthor,
behind an "Exile Balthor" cost the short-name reader now accepts on a
legendary permanent) extend the mass-return applier to every live seat's own
pile under its own control, with a colour list. "Return each creature card
with mana value X or less from your graveyard to the battlefield" caps the
pile by the spell's X, and "Exile those creatures at the beginning of your
next upkeep" rides it as one delayed exile per returned object
(`src/engine/delayedDepartures.js`): the record names the turn it was
written, so a spell resolved during its caster's own upkeep waits for the
next one, another seat's upkeep passes it by, and an object that left and
came back is not the one it names. "Put onto the battlefield under your
control all creature cards in all graveyards that were put there from the
battlefield this turn" (Thrilling Encore) reads a stamp the graveyard card
carries from the move and the wipe appliers, scrubbed when it leaves the
graveyard. Rules reference: [official Comprehensive
Rules](https://magic.wizards.com/en/rules).

The upkeep records and the graveyard stamp ride a save and a capture
(`src/services/scenario.js`). The two new appliers are named withheld from
the enactor in `src/services/aiValidation.js`.

Thirteen focused tests (`src/engine/__tests__/edhrec-mass-reanimation.test.js`)
cover the compile of every card and the rider's refusal alone, Living
Death from every seat (owners preserved, lands untouched, tokens gone, the
spell binned), the returning creature's entry trigger beside a sacrificed
watcher's death trigger, the empty swap, Twilight's Call for every seat,
Balthor's colour pair, Rally's cap and its self-exile with one record per
object, the exile that waits for the caster's next upkeep and names only the
same object, the capture, and Thrilling Encore's stamp from a sacrifice, a
wipe, not a discard, and not last turn's death.

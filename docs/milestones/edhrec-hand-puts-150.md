# EDHREC cluster 150 — puts from hand

The hand-to-battlefield put (cluster 59's Sneak Attack and Elvish Piper) put
ONE card for its controller. This cluster serves the rest of the family.

**Several cards, or several putters.** `putFromHand` learns `count` ("any
number of", "up to N") and `putter` ("each opponent may put …", "each other
player may put …"); `putTypeWords` reads the card types a put names ("artifact,
creature, enchantment, and/or land"). `handPutWalkShape` (handPuts.js) is the
put as the last atom after atoms that emit on their own (Ugin's gain and
draw). `engine/handPutWalk.js` walks the putters in APNAP order: a human is
asked which of their cards (a 'cards' resolution choice, none required), an
engine seat puts by policy (`aiPutPicks`: the costliest first, as many as the
put allows — every legal card when an opponent's effect gives the put away),
and the chosen cards enter together once everyone has chosen. Ghalta,
Stampede Tyrant; Wrenn and Seven's 0 (lands, tapped); Ugin, the Spirit
Dragon's −10; Tempting Wurm; Hunted Wumpus.

**Kodama of the East Tree.** "Whenever another permanent you control enters,
if it wasn't put onto the battlefield with this ability, you may put a
permanent card with equal or lesser mana value from your hand onto the
battlefield." The put's cap is the entering permanent's mana value
(`mvMax: 'subjectMv'`, read off the trigger's subject as `mvCap`); the put
stamps the permanent it brings (`putBy`, through the put riders, scrubbed on a
new object), and the intervening condition `notPutBySource`
(boardTriggerConditions.js) keeps that entry from firing Kodama again.

**The activated put-land.** The put-land rung served spells and triggers;
Horizon of Progress's "{3}, {T}: You may put a land card from your hand onto
the battlefield tapped" and PuPu UFO's "{T}: …" now resolve through it too.

**Drive.** `scripts/drive-hand-puts-150.mjs`: an engine seat's Tempting Wurm
asks the human which cards (the engine seats put theirs, all entering
together); Horizon of Progress's land enters tapped; Wrenn and Seven's 0 puts
two lands tapped.

**Not done.** Tooth and Nail's and Smuggler's Surprise's put modes (a modal
mode served by an adapter, not a walk), The Ur-Dragon's "draw that many"
before its put, Ilharg's "tapped and attacking" put, Kona's second-main-phase
trigger, Spelunking's Cave rider, Boldwyr Heavyweights' opponents' searches.

import {creatureTypeNames} from './creatureTypeEffects';
import {allOf,findPermanent,opponentsOf,zoneKey,liveSeats} from './seats';
import {computeStatics,effectiveStats,currentNames} from './statics';
import {effectiveTypeLine} from './replacements';
import {spellManaValue} from './delayedMana';
import {cardColors} from './colors';
import {ownerOf} from './ownership';
import {normalizeCounters,hasKeywordWithStatics} from '../services/rules';
import {distinctCardTypes,cardTypeLinesOf} from './cardTypes';
import {turnOrdinal} from './phases';
import {commandersInZone} from './commandZone';
import {playerCountersOf} from './playerCounters';
import {hasCityBlessing} from './ascend';
import {readConditionHolds} from './triggerChecks';

const conditions=[
 [/^if you control four or more creatures,\s*(.+)$/i,'fourCreatures'],
 [/^if an opponent lost 2 or more life this turn,\s*(.+)$/i,'opponentLostTwoLife'],
 [/^if you control no Snakes,\s*(.+)$/i,'noSnakes'],
 [/^if this (?:artifact|permanent) is untapped,\s*(.+)$/i,'sourceUntapped'],
 [/^if an opponent controls more lands than you,\s*(.+)$/i,'opponentMoreLands'],
 [/^if you control seven or more lands with different names,\s*(.+)$/i,'sevenLandNames'],
 [/^if you control the artifact with the greatest mana value or tied for the greatest mana value,\s*(.+)$/i,'greatestArtifact'],
 [/^if it doesn['’]t have the same name as another creature you control or a creature card in your graveyard,\s*(.+)$/i,'uniqueCreatureName'],
 // EDHREC cluster 284 — the turn's ledgers (events.js) and the board: Lunar
 // Convocation, The Chain Veil, Luminarch Ascension, Scytheclaw Raptor and
 // March of the World Ooze ("their turn"), Tataru Taru ("that player's
 // turn"), The Raven Man; and High Score's trailing condition.
 [/^if you gained and lost life this turn,\s*(.+)$/i,'lifeGainedAndLost'],
 [/^if you didn['’]t activate a loyalty ability of a planeswalker this turn,\s*(.+)$/i,'noLoyaltyActivated'],
 [/^if you didn['’]t lose life this turn,\s*(.+)$/i,'noLifeLost'],
 [/^if it['’]s not their turn,\s*(.+)$/i,'notSubjectTurn'],
 [/^if it isn['’]t that player['’]s turn,\s*(.+)$/i,'notSubjectTurn'],
 [/^if a player discarded a card this turn,\s*(.+)$/i,'anyDiscard'],
 // EDHREC cluster 301 — delirium (Fear of Missing Out).
 [/^if there are four or more card types among cards in your graveyard,\s*(.+)$/i,'delirium'],
 // EDHREC cluster 309 — Carpet of Flowers: the turn its source last added
 // mana, stamped by the ADD_CHOSEN_MANA applier.
 [/^if you haven['’]t added mana with this ability this turn,\s*(.+)$/i,'sourceManaNotAddedThisTurn'],
 [/^(draw a card) if you control a creature with the greatest power among creatures on the battlefield\.?$/i,'greatestPower'],
 // EDHREC cluster 353 — eminence ("if Edgar is in the command zone or on the
 // battlefield") and Oloro's "if Oloro is in the command zone": the source's
 // own place, which also lets the clause work from the command zone (events.js).
 [/^if [^,]+? is in the command zone or on the battlefield,\s*(.+)$/i,'sourceCommandOrBattlefield'],
 [/^if [^,]+? is in the command zone,\s*(.+)$/i,'sourceInCommandZone'],
 // EDHREC cluster 421 — Twilight Prophet's upkeep: the city's blessing (engine/ascend.js).
 [/^if you have the city['’]s blessing,\s*(.+)$/i,'cityBlessing'],
 // EDHREC cluster 534 — the older Werewolves' upkeep (Duskwatch Recruiter //
 // Krallenhorde Howler): the previous turn's casts, every seat's — "a player
 // cast two or more" is one player casting two (the turn wrap keeps
 // `spellsCastLastTurn`, absent when nobody cast a spell).
 [/^if no spells were cast last turn,\s*(.+)$/i,'noSpellsLastTurn'],
 [/^if a player cast two or more spells last turn,\s*(.+)$/i,'twoSpellsLastTurn'],
 // EDHREC cluster 541 — descend (Brass's Tunnel-Grinder; CR 700.11): a
 // permanent card was put into this player's graveyard from anywhere this
 // turn (engine/graveyardArrivalLedger.js keeps `descendedThisTurn`).
 [/^if you descended this turn,\s*(.+)$/i,'descended'],
 // EDHREC cluster 555 — a dungeon completed (engine/venture.js), and the
 // initiative (engine/initiative.js).
 [/^if you['’]ve completed a dungeon,\s*(.+)$/i,'completedDungeon'],
 [/^if you have the initiative,\s*(.+)$/i,'hasInitiative']
];
/** EDHREC cluster 353 — the conditions under which a clause functions from the command zone. */
export const COMMAND_ZONE_CONDITIONS=new Set(['sourceCommandOrBattlefield','sourceInCommandZone']);
// EDHREC cluster 144 — the intervening "if" of a trigger, read off the
// board and this turn's trackers (every one kept by the one applier that
// changes it): the life gained or lost this turn, a token created, an attack
// declared, a life total, a hand, the monarch, the creatures a player
// controls, the cards in a graveyard, the permanents you control but don't
// own, a colour or basic type on your side, and the source's own counters.
// Each entry is [pattern, kind, params]; the effect is the last group.
const WORDS={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,
 fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50};
const num=w=>{const n=/^\d+$/.test(w)?Number(w):WORDS[String(w).toLowerCase()];return Number.isSafeInteger(n)?n:null;};
const PERMANENT_WORD='(?:enchantment|artifact|creature|permanent|land)';
const PERMANENT_CARD=/\b(?:artifact|battle|creature|enchantment|land|planeswalker)\b/i;
// "Wolves" → "Wolf", "Werewolves" → "Werewolf", "Elves" → "Elf".
// "Plains" is one Plains as well as seven (CR 205.3i): Emeria counted a subtype
// "Plain", which no land has, and never offered its creature.
const singularType=w=>w==='Plains'?w:/ves$/.test(w)?w.replace(/ves$/,'f'):/(?:ll|cenar)ies$/.test(w)?w.replace(/ies$/,'y'):w.replace(/s$/,'');
const parameterized=[
 [/^if you(?:['’]ve| have)? gained life this turn,\s*(.+)$/i,'lifeGained',()=>({min:1})],
 [/^if you(?:['’]ve| have)? gained (\w+) or more life this turn,\s*(.+)$/i,'lifeGained',m=>({min:num(m[1])})],
 [/^if (a player|an opponent) lost (\w+) or more life this turn,\s*(.+)$/i,'lifeLost',m=>({who:/player/i.test(m[1])?'any':'opponent',min:num(m[2])})],
 [/^if you created a token this turn,\s*(.+)$/i,'tokenCreated',()=>({})],
 [/^if you attacked this turn,\s*(.+)$/i,'attacked',()=>({})],
 [/^if you have (\w+) or more life,\s*(.+)$/i,'lifeAtLeast',m=>({min:num(m[1])})],
 // EDHREC cluster 541 — Cryptolith Fragment: "if each player has 10 or less life".
 [/^if each player has (\w+) or less life,\s*(.+)$/i,'eachPlayerLifeAtMost',m=>({max:num(m[1])})],
 [/^if you have at least (\w+) life more than your starting life total,\s*(.+)$/i,'lifeOverStarting',m=>({over:num(m[1])})],
 [/^if you have exactly (\w+) cards? in your hand,\s*(.+)$/i,'handExactly',m=>({count:num(m[1])})],
 [/^if an opponent is the monarch,\s*(.+)$/i,'opponentMonarch',()=>({})],
 // EDHREC cluster 555 — Acererak the Archlich: one dungeon, by name, never completed.
 [/^if you haven['’]t completed (Lost Mine of Phandelver|Dungeon of the Mad Mage|Tomb of Annihilation|Undercity),\s*(.+)$/i,'notCompletedDungeon',m=>({name:m[1]})],
 [/^if that player controls more creatures than you,\s*(.+)$/i,'subjectMoreCreatures',()=>({})],
 [/^if that player has no cards in hand,\s*(.+)$/i,'subjectEmptyHand',()=>({})],
 [/^if an opponent controls (\w+) or more creatures,\s*(.+)$/i,'opponentCreatures',m=>({min:num(m[1])})],
 [/^if you have (\w+) or more creature cards in your graveyard,\s*(.+)$/i,'graveyardCreatures',m=>({min:num(m[1])})],
 // EDHREC cluster 380 — the prepare conditions: Grave Researcher's "there are
 // three or more creature cards in your graveyard", Emeritus of Woe's "two or
 // more creatures died this turn".
 [/^if there are (\w+) or more creature cards in your graveyard,\s*(.+)$/i,'graveyardCreatures',m=>({min:num(m[1])})],
 [/^if (\w+) or more creatures died this turn,\s*(.+)$/i,'creaturesDiedAtLeast',m=>({min:num(m[1])})],
 // EDHREC cluster 386 — corrupted on a trigger (Contaminant Grafter): some
 // live opponent has that much poison.
 [/^if an opponent has (\w+) or more poison counters,\s*(.+)$/i,'opponentPoisonAtLeast',m=>({min:num(m[1])})],
 // EDHREC cluster 558 — Norn's Decree: a player the declaration attacks is
 // poisoned (has one or more poison counters).
 [/^if one or more players being attacked are poisoned,\s*(.+)$/i,'attackedPlayerPoisoned',()=>({})],
 [/^if you control (\w+) or more permanents you don['’]t own,\s*(.+)$/i,'permanentsNotOwned',m=>({min:num(m[1])})],
 [/^if no creatures are on the battlefield,\s*(.+)$/i,'noCreatures',()=>({})],
 // EDHREC cluster 183 — Proft's Eidetic Memory: "if you've drawn more than one card this turn".
 [/^if you['’]ve drawn more than one card this turn,\s*(.+)$/i,'drawsAtLeast',()=>({min:2})],
 // EDHREC cluster 150 — Kodama of the East Tree: the entering permanent was
 // not put there by THIS source's put (the `putBy` stamp the put leaves).
 [/^if it wasn['’]t put onto the battlefield with this ability,\s*(.+)$/i,'notPutBySource',()=>({})],
 [/^if you control an? (white|blue|black|red|green) permanent,\s*(.+)$/i,'colorPermanent',m=>({color:m[1].toLowerCase()})],
 // EDHREC cluster 296 — "… other than Ajani" (Ajani, Nacatl Avenger's reflexive ability).
 [/^if you control an? (white|blue|black|red|green) permanent other than [^,]+,\s*(.+)$/i,'colorPermanent',m=>({color:m[1].toLowerCase(),other:true})],
// (Valakut's "at least five other Mountains" is not read yet: lands a search
// puts onto the battlefield enter one at a time, so the count would come up
// short for Mountains entering together.)
 [new RegExp(String.raw`^if this ${PERMANENT_WORD} has (\w+) or more ([\w+/-]+) counters on it,\s*(.+)$`,'i'),'sourceCounters',m=>({min:num(m[1]),counterType:m[2].toLowerCase()})],
 // EDHREC cluster 296 — "if it has four or more quest counters on it" (Earthbender Ascension's reflexive ability: its source).
 [/^if it has (\w+) or more ([\w+/-]+) counters on it,\s*(.+)$/i,'sourceCounters',m=>({min:num(m[1]),counterType:m[2].toLowerCase()})],
 [new RegExp(String.raw`^if this ${PERMANENT_WORD} has fewer than (\w+) ([\w+/-]+) counters on it,\s*(.+)$`,'i'),'sourceCounters',m=>({below:num(m[1]),counterType:m[2].toLowerCase()})],
 // EDHREC cluster 284 — Helix Pinnacle's "if there are 100 or more tower
 // counters on this enchantment", Jadar's "no creatures with decayed",
 // Glimmervoid's "no artifacts", Éowyn's "another Human entered …", and
 // Bandit's Talent's "that player has one or fewer cards in hand".
 [new RegExp(String.raw`^if there are (\w+) or more ([\w+/-]+) counters on this ${PERMANENT_WORD},\s*(.+)$`,'i'),'sourceCounters',m=>({min:num(m[1]),counterType:m[2].toLowerCase()})],
 // EDHREC cluster 546 — the prepare conditions: "if this creature isn't
 // prepared" (Woodwork Prodigy), "an opponent has more cards in hand than
 // you" (Joined Researchers), "a player has one or fewer cards in hand"
 // (Naktamun Lorespinner), "there are three or more artifact and/or creature
 // cards in your graveyard" (Lorehold Archivist: a card that is both counts once).
 [/^if this creature isn['’]t prepared,\s*(.+)$/i,'sourceNotPrepared',()=>({})],
 [/^if an opponent has more cards in hand than you,\s*(.+)$/i,'opponentMoreCards',()=>({})],
 [/^if a player has (\w+) or fewer cards in hand,\s*(.+)$/i,'anyHandAtMost',m=>({max:num(m[1])})],
 [/^if there are (\w+) or more (artifact|creature|enchantment|land) and\/or (artifact|creature|enchantment|land) cards in your graveyard,\s*(.+)$/i,'graveyardTypesAtLeast',
  m=>({min:num(m[1]),types:[m[2].toLowerCase(),m[3].toLowerCase()]})],
 // EDHREC cluster 546 — Kitsune Mystic: "if this creature is enchanted by two
 // or more Auras" — the Auras attached to the source, now.
 [/^if this creature is enchanted by (\w+) or more Auras,\s*(.+)$/i,'sourceAurasAtLeast',m=>({min:num(m[1])})],
 [/^if you control no creatures with (\w+),\s*(.+)$/i,'noKeywordCreatures',m=>({keyword:m[1].toLowerCase()})],
 [/^if you control no (artifacts|creatures|enchantments|lands|planeswalkers),\s*(.+)$/i,'noneControlled',m=>({type:m[1].toLowerCase().replace(/s$/,'')})],
 [/^if another ([A-Z][a-z]+) entered the battlefield under your control this turn,\s*(.+)$/,'typeEnteredThisTurn',m=>({type:m[1]})],
 // EDHREC cluster 555 — Wandering Troubadour: "if you had a land enter the battlefield under your control this turn".
 [/^if you had a land enter the battlefield under your control this turn,\s*(.+)$/i,'typeEnteredThisTurn',()=>({type:'Land'})],
 [/^if that player has (\w+) or fewer cards in hand,\s*(.+)$/i,'subjectHandAtMost',m=>({max:num(m[1])})],
 // EDHREC cluster 334 — Betor, Kin to All: "if creatures you control have
 // total toughness 10 or greater".
 [/^if creatures you control have total toughness (\w+) or greater,\s*(.+)$/i,'totalToughness',m=>({min:num(m[1])})],
 // EDHREC cluster 366 — and total power (Finneas, Ace Archer).
 [/^if creatures you control have total power (\w+) or greater,\s*(.+)$/i,'totalPower',m=>({min:num(m[1])})],
 // …and Liliana's Contract's "four or more Demons with different names".
 [/^if you control (\w+) or more ([A-Z][a-z]+)s with different names,\s*(.+)$/,'distinctNamedType',m=>({min:num(m[1]),type:m[2]})],
 // EDHREC cluster 352 — Lord of the Nazgûl's "if you control nine or more Wraiths".
 [/^if you control (\w+) or more ([A-Z][a-z]+s),\s*(.+)$/,'typeCountAtLeast',m=>({min:num(m[1]),type:singularType(m[2])})],
 // EDHREC cluster 418 — Valakut, the Molten Pinnacle: "if you control at least
 // five other Mountains" — permanents of that type, the one that entered not counted.
 [/^if you control at least (\w+) other ([A-Z][a-z]+)s,\s*(.+)$/,'otherTypeCountAtLeast',m=>({min:num(m[1]),type:m[2]})],
 // EDHREC cluster 534 — Tovolar, Dire Overlord: "if you control three or more
 // Wolves and/or Werewolves" — permanents that are either, each counted once.
 [/^if you control (\w+) or more ([A-Z][a-z]+) and\/or ([A-Z][a-z]+),\s*(.+)$/,'eitherTypeCountAtLeast',m=>({min:num(m[1]),types:[singularType(m[2]),singularType(m[3])]})],
 // EDHREC cluster 548 — the conditions under which a double-faced permanent
 // turns over: the permanent cards (The Everflowing Well, Exdeath) or all the
 // cards (Sidequest: Card Collection) in its controller's graveyard; other
 // legendary creatures (Serah Farron), creature tokens (Poppet Stitcher),
 // tokens of a subtype (Voldaren Bloodcaster's Blood) and creatures with
 // toughness greater than their power (Catapult Fodder) they control; a life
 // total at most a number (Arguel's Blood Fast) or exactly one (Jerren); a
 // discard of theirs this turn (Ragged Recluse); the source equipped
 // (Avacynian Missionaries) or not having attacked this turn (Homicidal
 // Brute); a player dealt that much combat damage this turn (Sidequest: Play
 // Blitzball); and a creature dead under an opponent's control this turn
 // (Sidequest: Hunt the Mark).
 [/^if there are (\w+) or more permanent cards in your graveyard,\s*(.+)$/i,'graveyardPermanents',m=>({min:num(m[1])})],
 [/^if (\w+) or more cards are in your graveyard,\s*(.+)$/i,'graveyardCards',m=>({min:num(m[1])})],
 [/^if you control (\w+) or more other legendary creatures,\s*(.+)$/i,'otherLegendaryCreatures',m=>({min:num(m[1])})],
 [/^if you control (\w+) or more creature tokens,\s*(.+)$/i,'creatureTokens',m=>({min:num(m[1])})],
 [/^if you control (\w+) or more ([A-Z][a-z]+) tokens,\s*(.+)$/,'subtypeTokens',m=>({min:num(m[1]),type:m[2]})],
 [/^if you control (\w+) or more creatures that each have toughness greater than their power,\s*(.+)$/i,'toughCreatures',m=>({min:num(m[1])})],
 [/^if you have (\w+) or less life,\s*(.+)$/i,'lifeAtMost',m=>({max:num(m[1])})],
 [/^if you have exactly (\w+) life,\s*(.+)$/i,'lifeExactly',m=>({count:num(m[1])})],
 [/^if you discarded a card this turn,\s*(.+)$/i,'discarded',()=>({})],
 [/^if this creature is equipped,\s*(.+)$/i,'sourceEquipped',()=>({})],
 [/^if this creature didn['’]t attack this turn,\s*(.+)$/i,'sourceDidNotAttack',()=>({})],
 [/^if a player was dealt (\w+) or more combat damage this turn,\s*(.+)$/i,'playerCombatDamage',m=>({min:num(m[1])})],
 [/^if a creature died under an opponent['’]s control this turn,\s*(.+)$/i,'opponentCreatureDied',()=>({})],
 // …and the two read as an instruction resolves: Cecil, Dark Knight's life at
 // or under half the starting total, Grizzled Angler's colorless creature card.
 [/^if your life total is less than or equal to half your starting life total,\s*(.+)$/i,'lifeAtMostHalfStarting',()=>({})],
 [/^if there is a colorless creature card in your graveyard,\s*(.+)$/i,'graveyardColorlessCreature',()=>({})]
];
export const boardTriggerCondition=text=>{
 for(const [re,kind] of conditions){const match=re.exec(text);if(match)return {kind,effect:match[1]};}
 for(const [re,kind,paramsOf] of parameterized){
  const match=re.exec(text);if(!match)continue;
  const params=paramsOf(match);
  if(Object.values(params).some(v=>v===null))return null;
  return {kind,effect:match[match.length-1],params};
 }
 return null;
};
export const sourceForCondition=ctx=>{
 const source=ctx.sourceCard,found=findPermanent(ctx.state,source?.instanceId)?.card;
 const current=found&&!ctx.sourceLastKnown&&(found.enteredAt??null)===(source?.enteredAt??null)?found:null;
 return current||ctx.sourceLastKnown||allOf(ctx.state,'PhasedOut').find(c=>c.instanceId===source?.instanceId&&(c.enteredAt??null)===(source?.enteredAt??null))||source;
};
export const boardTriggerConditionHolds=(kind,ctx,params={})=>{
 const {state,controller}=ctx;if(!state||!controller)return false;
 // A condition read word by word (triggerReading.js readIfCondition).
 if(kind==='read')return readConditionHolds(params.condition,{...ctx,sourceCard:sourceForCondition(ctx)||ctx.sourceCard});
 if(kind==='cityBlessing')return hasCityBlessing(state,controller);
 // EDHREC cluster 555 — the seat's completed dungeons, and who has the initiative.
 if(kind==='completedDungeon')return (state.dungeons?.[controller]?.completed||[]).length>0;
 if(kind==='notCompletedDungeon')return !(state.dungeons?.[controller]?.completed||[]).includes(params.name);
 if(kind==='hasInitiative')return state.initiative===controller;
 // EDHREC cluster 534 — last turn's casts, per seat.
 if(kind==='noSpellsLastTurn')return !Object.values(state.spellsCastLastTurn||{}).some(n=>Number(n)>0);
 if(kind==='twoSpellsLastTurn')return Object.values(state.spellsCastLastTurn||{}).some(n=>Number(n)>=2);
 // EDHREC cluster 541 — descended this turn; every player at or below a life total (Cryptolith Fragment).
 if(kind==='descended')return state.descendedThisTurn?.[controller]===true;
 if(kind==='eachPlayerLifeAtMost')return liveSeats(state).every(side=>(Number(state[zoneKey(side,'Life')])||0)<=params.max);
 // EDHREC cluster 548 — what turns a double-faced permanent over: the turn's
 // ledgers (a discard, the creatures that attacked, combat damage dealt to
 // one player, a death under an opponent's control), its controller's life
 // and graveyard, and the source's own Equipment.
 if(kind==='discarded')return (Number(state.discardsThisTurn?.[controller])||0)>0;
 if(kind==='opponentCreatureDied')return opponentsOf(state,controller).some(side=>(Number(state.creatureDeathsBySeatThisTurn?.[side])||0)>0);
 if(kind==='playerCombatDamage'){
  const dealt={};
  for(const hit of state.combatPlayerDamageThisTurn||[])dealt[hit.defender]=(dealt[hit.defender]||0)+(Number(hit.amount)||0);
  return Object.values(dealt).some(n=>n>=params.min);
 }
 if(kind==='lifeAtMost')return (Number(state[zoneKey(controller,'Life')])||0)<=params.max;
 if(kind==='lifeExactly')return (Number(state[zoneKey(controller,'Life')])||0)===params.count;
 if(kind==='lifeAtMostHalfStarting'){const start=state.startingLife?.[controller];return (Number(state[zoneKey(controller,'Life')])||0)*2<=(Number.isFinite(start)?start:40);}
 if(kind==='graveyardColorlessCreature')return (state[zoneKey(controller,'Graveyard')]||[]).some(c=>/\bcreature\b/i.test(c.typeLine||'')&&cardColors(c).size===0);
 if(kind==='graveyardPermanents'||kind==='graveyardCards'){
  const cards=(state[zoneKey(controller,'Graveyard')]||[]).filter(c=>!c.isToken&&!c.isCopy);
  return (kind==='graveyardCards'?cards:cards.filter(c=>PERMANENT_CARD.test(c.typeLine||''))).length>=params.min;
 }
 if(kind==='sourceEquipped'||kind==='sourceDidNotAttack'){
  const source=sourceForCondition(ctx);
  if(!source?.instanceId)return false;
  if(kind==='sourceDidNotAttack')return !(state.attackedCreatureRefsThisTurn||[]).some(r=>r.cardId===source.instanceId&&(r.enteredAt??null)===(source.enteredAt??null));
  const statics=computeStatics(state);
  return allOf(state,'Battlefield').some(c=>!c.phasedOut&&c.attachedTo===source.instanceId&&/\bequipment\b/i.test(effectiveTypeLine(c,statics)));
 }
 if(kind==='opponentLostTwoLife')return opponentsOf(state,controller).some(side=>(state.lifeLostThisTurn?.[side]||0)>=2);
 // EDHREC cluster 144 — the turn's trackers and the player's own numbers.
 if(kind==='lifeGained')return (state.lifeGainedThisTurn?.[controller]||0)>=params.min;
 if(kind==='lifeLost')return (params.who==='any'?liveSeats(state):opponentsOf(state,controller)).some(side=>(state.lifeLostThisTurn?.[side]||0)>=params.min);
 if(kind==='tokenCreated')return (state.tokensCreatedThisTurn?.[controller]||0)>0;
 // EDHREC cluster 284 — the turn's ledgers.
 if(kind==='lifeGainedAndLost')return (state.lifeGainedThisTurn?.[controller]||0)>0&&(state.lifeLostThisTurn?.[controller]||0)>0;
 if(kind==='noLifeLost')return !((state.lifeLostThisTurn?.[controller]||0)>0);
 if(kind==='noLoyaltyActivated')return !(Number(state.loyaltyActivationsThisTurn?.[controller])>0);
 if(kind==='notSubjectTurn')return !!ctx.subjectController&&state.activePlayer!==ctx.subjectController;
 if(kind==='sourceManaNotAddedThisTurn')return (sourceForCondition(ctx)?.manaAddedTurn??null)!==turnOrdinal(state);
 if(kind==='anyDiscard')return Object.values(state.discardsThisTurn||{}).some(n=>Number(n)>0);
 if(kind==='delirium')return distinctCardTypes((state[zoneKey(controller,'Graveyard')]||[]).flatMap(cardTypeLinesOf)).length>=4;
 if(kind==='subjectHandAtMost')return !!ctx.subjectController&&liveSeats(state).includes(ctx.subjectController)&&
  (state[zoneKey(ctx.subjectController,'Hand')]||[]).length<=params.max;
 if(kind==='typeEnteredThisTurn'){
  const source=sourceForCondition(ctx);
  return (state.entriesThisTurn?.[controller]||[]).some(e=>e.instanceId!==source?.instanceId&&new RegExp(`\\b${params.type}\\b`).test(e.typeLine||''));
 }
 if(kind==='attacked')return (state.attackedWithThisTurn?.[controller]||0)>0;
 if(kind==='creaturesDiedAtLeast')return (Number(state.creaturesDiedThisTurn)||(state.creatureDiedThisTurn?1:0))>=params.min;
 if(kind==='opponentPoisonAtLeast')return opponentsOf(state,controller).some(seat=>(Number(playerCountersOf(state,seat).poison)||0)>=params.min);
 // The players attacked, not a planeswalker's controller (the declaration's facts).
 if(kind==='attackedPlayerPoisoned'){
  const attacks=ctx.attacks??ctx.payload?.attacks,seats=Array.isArray(attacks)?attacks.filter(a=>!a.walker).map(a=>a.defender):(ctx.defenders??ctx.payload?.defenders??[]);
  return seats.some(seat=>liveSeats(state).includes(seat)&&(Number(playerCountersOf(state,seat).poison)||0)>0);
 }
 if(COMMAND_ZONE_CONDITIONS.has(kind)){
  const id=ctx.sourceCard?.instanceId;
  const commanded=!!id&&liveSeats(state).some(seat=>commandersInZone(state[zoneKey(seat,'CommandZone')]).some(e=>e.commander.instanceId===id));
  return commanded||kind==='sourceCommandOrBattlefield'&&!!id&&!!findPermanent(state,id);
 }
 // EDHREC cluster 334 — the creatures' total toughness, now.
 if(kind==='totalToughness'||kind==='totalPower'){
  const statics=computeStatics(state),stat=kind==='totalPower'?'power':'toughness';
  return (state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,statics)))
   .reduce((n,c)=>n+(Number(effectiveStats(state,c)[stat])||0),0)>=params.min;
 }
 const life=side=>state[zoneKey(side,'Life')]??0;
 if(kind==='lifeAtLeast')return life(controller)>=params.min;
 if(kind==='lifeOverStarting'){const start=state.startingLife?.[controller];return life(controller)>=(Number.isFinite(start)?start:40)+params.over;}
 if(kind==='handExactly')return (state[zoneKey(controller,'Hand')]||[]).length===params.count;
 if(kind==='opponentMonarch')return !!state.monarch&&opponentsOf(state,controller).includes(state.monarch);
 if(kind==='subjectEmptyHand')return !!ctx.subjectController&&liveSeats(state).includes(ctx.subjectController)&&
  !(state[zoneKey(ctx.subjectController,'Hand')]||[]).length;
 if(kind==='sourceCounters'){
  const counters=normalizeCounters(sourceForCondition(ctx))[params.counterType]||0;
  return params.below!=null?counters<params.below:counters>=params.min;
 }
 // EDHREC cluster 546 — the prepare conditions.
 if(kind==='sourceNotPrepared'){const source=sourceForCondition(ctx);return !!source&&!source.prepared;}
 if(kind==='opponentMoreCards')return opponentsOf(state,controller).some(side=>(state[zoneKey(side,'Hand')]||[]).length>(state[zoneKey(controller,'Hand')]||[]).length);
 if(kind==='anyHandAtMost')return liveSeats(state).some(side=>(state[zoneKey(side,'Hand')]||[]).length<=params.max);
 if(kind==='graveyardTypesAtLeast')return (state[zoneKey(controller,'Graveyard')]||[]).filter(c=>params.types.some(type=>new RegExp(`\\b${type}\\b`,'i').test(c.typeLine||''))).length>=params.min;
 if(kind==='sourceAurasAtLeast'){
  const source=sourceForCondition(ctx),statics=computeStatics(state);
  return !!source&&allOf(state,'Battlefield').filter(c=>!c.phasedOut&&c.attachedTo===source.instanceId&&/\baura\b/i.test(effectiveTypeLine(c,statics))).length>=params.min;
 }
 if(kind==='notPutBySource'){
  const source=sourceForCondition(ctx),mark=(ctx.subject||ctx.subjectLastKnown)?.putBy;
  return !(mark&&source&&mark.sourceId===source.instanceId);
 }
 if(kind==='sourceUntapped'){
  const snapshot=sourceForCondition(ctx);
  return !!snapshot&&!snapshot.tapped;
 }
 const statics=computeStatics(state),isType=(c,type)=>!c.phasedOut&&new RegExp(`\\b${type}\\b`,'i').test(effectiveTypeLine(c,statics));
 const own=state[zoneKey(controller,'Battlefield')]||[],lands=side=>(state[zoneKey(side,'Battlefield')]||[]).filter(c=>isType(c,'land'));
 const creatures=side=>(state[zoneKey(side,'Battlefield')]||[]).filter(c=>isType(c,'creature')).length;
 if(kind==='subjectMoreCreatures')return !!ctx.subjectController&&ctx.subjectController!==controller&&creatures(ctx.subjectController)>creatures(controller);
 if(kind==='opponentCreatures')return opponentsOf(state,controller).some(side=>creatures(side)>=params.min);
 if(kind==='graveyardCreatures')return (state[zoneKey(controller,'Graveyard')]||[]).filter(c=>/\bcreature\b/i.test(c.typeLine||'')).length>=params.min;
 if(kind==='permanentsNotOwned')return own.filter(c=>!c.phasedOut&&ownerOf(c,controller)!==controller).length>=params.min;
 if(kind==='drawsAtLeast')return (Number(state.drawsThisTurn?.[controller])||0)>=params.min;
 if(kind==='noCreatures')return !allOf(state,'Battlefield').some(c=>isType(c,'creature'));
 // EDHREC cluster 284 — Jadar, Glimmervoid, High Score.
 if(kind==='noKeywordCreatures')return !own.some(c=>isType(c,'creature')&&hasKeywordWithStatics(c,params.keyword,statics));
 if(kind==='noneControlled')return !own.some(c=>isType(c,params.type));
 if(kind==='distinctNamedType')return new Set(own.filter(c=>!c.phasedOut&&creatureTypeNames(c,statics).includes(params.type)).map(c=>c.name)).size>=params.min;
 // EDHREC cluster 548 — or a subtype no creature has (Sidequest: Hunt the Mark's Treasures), read off the type line.
 if(kind==='typeCountAtLeast')return own.filter(c=>!c.phasedOut&&(creatureTypeNames(c,statics).includes(params.type)||new RegExp(`[—–-].*\\b${params.type}\\b`).test(effectiveTypeLine(c,statics)))).length>=params.min;
 if(kind==='eitherTypeCountAtLeast')return own.filter(c=>!c.phasedOut&&params.types.some(t=>creatureTypeNames(c,statics).includes(t))).length>=params.min;
 if(kind==='otherTypeCountAtLeast')return own.filter(c=>c.instanceId!==ctx.subject?.instanceId&&isType(c,params.type)).length>=params.min;
 // EDHREC cluster 548 — the controller's permanents, now: legendary creatures
 // other than the source, creature tokens, tokens of a subtype, and creatures
 // whose toughness is greater than their power.
 if(kind==='otherLegendaryCreatures')return own.filter(c=>c.instanceId!==ctx.sourceCard?.instanceId&&isType(c,'creature')&&isType(c,'legendary')).length>=params.min;
 if(kind==='creatureTokens')return own.filter(c=>c.isToken&&isType(c,'creature')).length>=params.min;
 if(kind==='subtypeTokens')return own.filter(c=>c.isToken&&!c.phasedOut&&new RegExp(`[—–-].*\\b${params.type}\\b`).test(effectiveTypeLine(c,statics))).length>=params.min;
 if(kind==='toughCreatures')return own.filter(c=>{
  if(!isType(c,'creature'))return false;
  const stats=effectiveStats(state,c);
  return (Number(stats.toughness)||0)>(Number(stats.power)||0);
 }).length>=params.min;
 if(kind==='greatestPower'){
  const all=allOf(state,'Battlefield').filter(c=>isType(c,'creature'));
  if(!all.length)return false;
  const power=c=>effectiveStats(state,c).power,top=Math.max(...all.map(power));
  return own.some(c=>isType(c,'creature')&&power(c)===top);
 }
 if(kind==='colorPermanent')return own.some(c=>!c.phasedOut&&(!params.other||c.instanceId!==ctx.sourceCard?.instanceId)&&cardColors(c,statics).has(params.color));
 if(kind==='fourCreatures')return own.filter(c=>isType(c,'creature')).length>=4;
 if(kind==='opponentMoreLands')return opponentsOf(state,controller).some(side=>lands(side).length>lands(controller).length);
 if(kind==='noSnakes')return !own.some(c=>!c.phasedOut&&creatureTypeNames(c,statics).includes('Snake'));
 if(kind==='sevenLandNames')return new Set(lands(controller).map(c=>c.name)).size>=7;
 if(kind==='greatestArtifact'){
  const artifacts=allOf(state,'Battlefield').filter(c=>isType(c,'artifact'));
  const value=c=>spellManaValue({...c,xValue:0}),greatest=Math.max(...artifacts.map(value));
  return own.some(c=>isType(c,'artifact')&&value(c)===greatest);
 }
 if(kind==='uniqueCreatureName'){
  const before=ctx.subject,found=findPermanent(state,before?.instanceId)?.card;
  const current=found&&!ctx.subjectLastKnown&&!found.phasedOut&&(found.enteredAt??null)===(before?.enteredAt??null)?found:null;
  const subject=current||ctx.subjectLastKnown||before;if(!subject?.name)return false;
  const names=currentNames(state);
  return !own.some(c=>c!==current&&isType(c,'creature')&&names(c)===subject.name)&&
   !(state[zoneKey(controller,'Graveyard')]||[]).some(c=>/\bcreature\b/i.test(c.typeLine||'')&&c.name===subject.name);
 }
 return false;
};

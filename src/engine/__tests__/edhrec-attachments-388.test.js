// EDHREC cluster 388 — attachments and animations: an Equipment onto an
// entering creature of a type list (Sword of the Squeak), an Aura moved onto an
// entering creature (Shielded by Faith), an Equipment token named Sword
// (Blacksmith's Talent), a planeswalker Equipment attaching itself and its ten
// mana (The Aetherspark), Vehicles animated without crew (Mech Hangar,
// Peacewalker Colossus) and an entering Aura offered to a new token (Ajani's
// Chosen). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-attachments-388.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities, compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_at_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const view = (s, who, a) => [viewFor(s, who), swapAction(a, who, 'ai')];
const act = (s, who, a) => drain(fromView(applyAiAction(...view(s, who, a)).state, who));
const valid = (s, who, a) => validateAiAction(...view(s, who, a)).ok;
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const enter = (s, who, c) => drain(emitEvent(s, { type: 'etb', controller: who, subject: c }, { forceStackTriggers: true }).state);
const abilityOf = (s, c, kind) => activatableAbilities(c, computeStatics(s)).find(a => a.effects?.[0]?.kind === kind);
const manaTotal = p => Object.values(p || {}).reduce((n, v) => n + (Number(v) || 0), 0);

describe('attachments and animations (EDHREC cluster 388)', () => {
  it.each(ENGINE)('%s: Sword of the Squeak attaches to an entering Mouse of its controller, not to a Bear', who => {
    const sword = card('Sword of the Squeak', who), hero = card('Heartfire Hero', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [sword, hero, bears] });
    expect(live(enter(s, who, bears), sword).attachedTo).toBeFalsy();
    expect(live(enter(s, who, hero), sword).attachedTo).toBe(hero.instanceId);
  });

  it.each(ENGINE)("%s: Shielded by Faith moves onto its controller's entering creature, and stays off an opponent's", who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), theirs = card('Hill Giant', foe);
    const faith = card('Shielded by Faith', who, { attachedTo: bears.instanceId });
    const s = board(who, { [who + 'Battlefield']: [bears, giant, faith], [foe + 'Battlefield']: [theirs] });
    expect(live(enter(s, foe, theirs), faith).attachedTo).toBe(bears.instanceId);
    expect(live(enter(s, who, giant), faith).attachedTo).toBe(giant.instanceId);
  });

  it.each(ENGINE)("%s: Blacksmith's Talent makes a Sword token that equips for {2} and gives +1/+1", who => {
    const talent = card("Blacksmith's Talent", who), bears = card('Grizzly Bears', who);
    const s = enter(board(who, { [who + 'Battlefield']: [talent, bears] }), who, talent);
    const sword = s[who + 'Battlefield'].find(c => c.isToken && c.name === 'Sword');
    expect(sword.typeLine).toBe('Token Artifact — Equipment');
    const ready = { ...s, [who + 'ManaPool']: pool({ C: 2 }) };
    const equip = activatableAbilities(sword, computeStatics(ready)).find(a => a.keyword === 'equip');
    const done = act(ready, who, { type: 'ACTIVATE_ABILITY', cardId: sword.instanceId, abilityId: equip.id, targetCardId: bears.instanceId });
    expect(live(done, sword).attachedTo).toBe(bears.instanceId);
    expect(effectiveStats(done, live(done, bears))).toMatchObject({ power: 3, toughness: 3 });
  });

  it.each(ENGINE)('%s: The Aetherspark attaches itself to a creature with a +1/+1 counter, and its −10 adds ten mana of one color', who => {
    const spark = card('The Aetherspark', who, { counters: { loyalty: 4 } }), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [spark, bears] });
    const [plusOne] = compileAbilities(spark).filter(a => a.kind === 'loyalty');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: spark.instanceId, abilityId: plusOne.id, targetCardId: bears.instanceId });
    expect(live(done, spark).attachedTo).toBe(bears.instanceId);
    expect(Number(normalizeCounters(live(done, bears))['+1/+1'] || 0)).toBe(1);
    const charged = card('The Aetherspark', who, { counters: { loyalty: 10 } });
    const minusTen = compileAbilities(charged).filter(a => a.kind === 'loyalty').at(-1);
    const rich = act(board(who, { [who + 'Battlefield']: [charged] }), who, { type: 'ACTIVATE_ABILITY', cardId: charged.instanceId, abilityId: minusTen.id });
    const pool10 = rich[who + 'ManaPool'];
    expect(manaTotal(pool10)).toBe(10);
    expect(Object.values(pool10).filter(v => Number(v) > 0)).toEqual([10]);
  });

  it.each(ENGINE)('%s: Mech Hangar animates a Vehicle without crewing it', who => {
    const hangar = card('Mech Hangar', who), copter = card("Smuggler's Copter", who);
    const s = board(who, { [who + 'Battlefield']: [hangar, copter], [who + 'ManaPool']: pool({ C: 3 }) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: hangar.instanceId, abilityId: abilityOf(s, hangar, 'vehicleAnimate').id, targetCardId: copter.instanceId });
    expect(effectiveTypeLine(live(done, copter), computeStatics(done))).toMatch(/\bCreature\b/);
    expect(effectiveStats(done, live(done, copter))).toMatchObject({ power: 3, toughness: 3 });
  });

  it.each(ENGINE)('%s: Peacewalker Colossus animates another Vehicle its controller controls, never itself', who => {
    const colossus = card('Peacewalker Colossus', who), copter = card("Smuggler's Copter", who);
    const s = board(who, { [who + 'Battlefield']: [colossus, copter], [who + 'ManaPool']: pool({ W: 1, C: 1 }) });
    const ability = abilityOf(s, colossus, 'vehicleAnimate');
    expect(valid(s, who, { type: 'ACTIVATE_ABILITY', cardId: colossus.instanceId, abilityId: ability.id, targetCardId: colossus.instanceId })).toBe(false);
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: colossus.instanceId, abilityId: ability.id, targetCardId: copter.instanceId });
    expect(effectiveTypeLine(live(done, copter), computeStatics(done))).toMatch(/\bCreature\b/);
  });

  it.each(ENGINE)("%s: Ajani's Chosen makes a Cat for an entering enchantment, and offers an Aura the token", who => {
    const [foe] = foesOf(who);
    const chosen = card("Ajani's Chosen", who), theirs = card('Hill Giant', foe);
    const pacifism = card('Pacifism', who, { attachedTo: theirs.instanceId });
    const s = board(who, { [who + 'Battlefield']: [chosen, pacifism], [foe + 'Battlefield']: [theirs] });
    const done = enter(s, who, pacifism);
    const cat = done[who + 'Battlefield'].find(c => c.isToken && /Cat/.test(c.typeLine));
    expect(cat).toBeTruthy();
    // An engine seat leaves the Aura where it was cast.
    expect(live(done, pacifism).attachedTo).toBe(theirs.instanceId);
    // Accepted, the Aura moves onto the new Cat.
    const moved = applyMutations(done, [{ type: 'ATTACH_TO_NEWEST_TOKEN', equipmentId: pacifism.instanceId, aura: true, optional: true, accepted: true, controller: who, tokenName: cat.name }], who);
    expect(live(moved, pacifism).attachedTo).toBe(cat.instanceId);
  });
});

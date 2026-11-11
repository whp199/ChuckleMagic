// EDHREC cluster 545 — craft (CR 702.167): "Craft with [materials] [cost]"
// is "[Cost], Exile this permanent, Exile [materials] from among permanents
// you control and/or cards in your graveyard: Return this card to the
// battlefield transformed under its owner's control. Activate only as a
// sorcery." The permanent crafting is never its own material; a material
// named by a type alone is a permanent or a graveyard card of that type (CR
// 702.167b); "the exiled cards used to craft it" are the materials still in
// exile (CR 702.167c). One describe per group of materials, each on real
// cards, the most played first. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-craft-545.json';
import { fourSeatState, SEATS, human, abilityItem } from './deckd.fixture';
import { compileAbilities, describeCost, toMutations } from '../abilities';
import { candidatesFor, costNeeds, payNonManaCosts, validateCosts, validExileCostChoices, autoCostChoices } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { craftMaterials, craftMaterialsPay, craftedWith, hasActivatedAbility } from '../craft';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { transformFace } from '../transform';
import { hasKeywordWithStatics } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { progressPhase } from '../../services/gameEngine';
import { loadScenario, toScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name.split(' // ')[0] === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_cr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const token = (name, owner, extra = {}) => card(name, owner, { isToken: true, cmc: 0, manaCost: '', ...extra });
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const craftOf = c => compileAbilities(c).find(a => a.keyword === 'craft');
// The crafts the practice seat chooses in its main phase, in its own chair.
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai'))
  .filter(a => a.type === 'ACTIVATE_ABILITY' && craftOf(s[who + 'Battlefield'].find(c => c.instanceId === a.cardId))?.id === a.abilityId);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const logged = (s, re) => s.logHistory.some(l => re.test(l));
const fallback = s => logged(s, /\[Enactor\]|\[Validator\]|Could not resolve/);
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield']).find(c => c.instanceId === id);
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', Array.from({ length: 6 }, () => card('Forest', seat))])), ...over });
const stats = (s, c) => { const { power, toughness } = effectiveStats(s, live(s, c.instanceId)); return [power, toughness]; };
const has = (s, c, keyword) => hasKeywordWithStatics(live(s, c.instanceId), keyword, computeStatics(s));
// The activation of `c`'s craft, and the materials its picker offers `who`.
const craft = (c, costChoices) => ({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: craftOf(c).id, ...(costChoices ? { costChoices: { 0: costChoices.map(m => m.instanceId) } } : {}) });
const offered = (s, who, c) => candidatesFor(s, who, costNeeds(craftOf(c), c)[0].atom, c);
const zones = cards => cards.map(c => [c.name, c.targetZoneLabel]);
// The table's activation for the human (Tabletop's beginAbilityActivation and
// finalizeAbilityActivation): the materials picked in the one picker, the
// costs paid, the ability on the stack with what it paid.
const humanCraft = (s, source, materials) => {
  const ab = craftOf(source), chosen = { 0: materials.map(m => m.instanceId) };
  expect(validExileCostChoices(s, ab, source, 'player', chosen)).toBe(true);
  const paid = payNonManaCosts(s, ab, source, 'player', chosen);
  const pushed = { ...paid.state, stack: [...paid.state.stack, abilityItem(source, ab, 'player', { costPaid: paid.paid })] };
  return applyMutations(pushed, paid.mutations, 'player', {});
};

describe('Craft with artifact — Unstable Glyphbridge, Braided Net, Clay-Fired Bricks (EDHREC cluster 545)', () => {
  it('reads the line as one activated ability: the mana, the exile of the permanent, the materials; the return transformed, as a sorcery', () => {
    const bridge = card('Unstable Glyphbridge', 'ai'), ab = craftOf(bridge);
    expect(ab).toMatchObject({ kind: 'activated', keyword: 'craft', activationZone: 'battlefield', timing: 'sorcery', confidence: 'exact', effects: [{ kind: 'craft' }],
      effectText: "Return this card to the battlefield transformed under its owner's control." });
    expect(ab.costs).toEqual([{ kind: 'mana', cost: expect.objectContaining({ generic: 3, pips: expect.objectContaining({ W: 2 }) }) }, { kind: 'exileSelf' },
      { kind: 'craft', materials: { text: 'artifact', filter: { types: ['artifact'] }, min: 1, max: 1 } }]);
    expect(describeCost(ab)).toBe('{3}{W}{W}, Exile this, Exile artifact');
    expect([craftOf(card('Braided Net', 'ai')).costs[2], craftOf(card('Clay-Fired Bricks', 'ai')).costs[2]]).toEqual([ab.costs[2], ab.costs[2]]);
    // The back face prints no craft, and its own lines are compiled as that face's.
    expect(craftOf(transformFace(bridge, 1))).toBe(undefined);
  });

  it('reads every printed materials phrase, and leaves one it does not know unparsed', () => {
    expect(craftMaterials('creature')).toEqual({ text: 'creature', filter: { types: ['creature'] }, min: 1, max: 1 });
    expect(craftMaterials('Island')).toMatchObject({ filter: { subtype: 'Island', land: true }, min: 1, max: 1 });
    expect(craftMaterials('Cave')).toMatchObject({ filter: { subtype: 'Cave', land: true } });
    expect(craftMaterials('two creatures')).toMatchObject({ filter: { types: ['creature'] }, min: 2, max: 2 });
    expect(craftMaterials('six artifacts')).toMatchObject({ filter: { types: ['artifact'] }, min: 6, max: 6 });
    expect(craftMaterials('one or more')).toMatchObject({ filter: {}, min: 1, max: null });
    expect(craftMaterials('one or more creatures')).toMatchObject({ filter: { types: ['creature'] }, min: 1, max: null });
    expect(craftMaterials('one or more Dinosaurs')).toMatchObject({ filter: { subtype: 'Dinosaur' }, min: 1, max: null });
    expect(craftMaterials('four or more red instant and/or sorcery cards')).toMatchObject({ filter: { types: ['instant', 'sorcery'], color: 'red' }, min: 4, max: null });
    expect(craftMaterials('four or more nonlands with activated abilities')).toMatchObject({ filter: { nonland: true, activated: true }, min: 4, max: null });
    expect(craftMaterials('two that share a card type')).toMatchObject({ filter: {}, min: 2, max: 2, share: 'cardType' });
    expect(craftMaterials('a Dinosaur, a Merfolk, a Pirate, and a Vampire').slots).toEqual([{ subtype: 'Dinosaur' }, { subtype: 'Merfolk' }, { subtype: 'Pirate' }, { subtype: 'Vampire' }]);
    for (const text of ['a noncreature, nonland permanent', 'two', 'historic permanent', 'Gizmo', 'artifact you own'])
      expect([text, craftMaterials(text)]).toEqual([text, null]);
    const odd = { ...card('Sol Ring', 'ai'), rulesText: 'Craft with a noncreature, nonland permanent {2}' };
    expect(compileAbilities(odd)).toMatchObject([{ confidence: 'unparsed', effects: [{ kind: 'unparsed' }] }]);
  });

  it.each(ENGINE)('%s crafts Unstable Glyphbridge with the Ornithopter in its graveyard, keeping its Sol Ring: Sandswirl Wanderglyph returns under its control, a new object', who => {
    const bridge = card('Unstable Glyphbridge', who), ring = card('Sol Ring', who), thopter = card('Ornithopter', who), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [bridge, ring], [who + 'Graveyard']: [bears, thopter], [who + 'ManaPool']: pool({ W: 5 }) });
    // Two of the Wanderglyph's lines are not read yet, so the practice seat does not craft it by its own choice.
    expect([plan(s, who), validate(s, who, craft(bridge)).ok]).toEqual([[], true]);
    const paid = act(s, who, craft(bridge));
    // The costs are paid as it is activated: the Glyphbridge and the Ornithopter are in exile, the ability on the stack.
    expect([names(paid[who + 'Exile']), names(paid[who + 'Battlefield']), names(paid[who + 'Graveyard']), paid[who + 'ManaPool'].W, paid.stack.map(i => i.card.name)])
      .toEqual([['Unstable Glyphbridge // Sandswirl Wanderglyph', 'Ornithopter'], ['Sol Ring'], ['Grizzly Bears'], 0, ['Unstable Glyphbridge // Sandswirl Wanderglyph Ability']]);
    expect(paid.stack[0].costPaid.craft).toEqual({ key: `${bridge.instanceId}:${bridge.enteredAt}:craft`, materials: [{ cardId: thopter.instanceId, name: 'Ornithopter' }] });
    expect(logged(paid, /^\[Cost\] \w+ exiles "Ornithopter" to craft "Unstable Glyphbridge \/\/ Sandswirl Wanderglyph"\.$/)).toBe(true);
    const done = drain(paid), golem = live(done, bridge.instanceId);
    expect([golem.name, golem.typeLine, golem.owner, done[who + 'Battlefield'].includes(golem), golem.transformFaceIndex, golem.enteredAt > bridge.enteredAt, stats(done, bridge), has(done, bridge, 'flying')])
      .toEqual(['Sandswirl Wanderglyph', 'Artifact Creature — Golem', who, true, 1, true, [5, 3], true]);
    expect([names(done[who + 'Exile']), names(craftedWith(done, golem)), done.stack.length, fallback(done)]).toEqual([['Ornithopter'], ['Ornithopter'], 0, false]);
  });

  it.each(ENGINE)('%s with an empty graveyard gives up its Memnite, not its Mind Stone: Cosmium Kiln enters, makes two Gnomes and they get its +1/+1', who => {
    const bricks = card('Clay-Fired Bricks', who), stone = card('Mind Stone', who), memnite = card('Memnite', who);
    const s = table(who, { [who + 'Battlefield']: [bricks, stone, memnite], [who + 'ManaPool']: pool({ W: 7 }) });
    expect(plan(s, who)).toEqual([craft(bricks)]);
    const done = drain(act(s, who, craft(bricks)));
    const gnomes = done[who + 'Battlefield'].filter(c => c.isToken);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Exile']), gnomes.map(g => stats(done, g)), fallback(done)])
      .toEqual([['Mind Stone', 'Cosmium Kiln', 'Gnome Token', 'Gnome Token'], ['Memnite'], [[2, 2], [2, 2]], false]);
  });

  it('only as a sorcery, and only with another artifact: the permanent is never its own material', () => {
    const bridge = card('Unstable Glyphbridge', 'ai'), ring = card('Sol Ring', 'ai');
    const s = table('ai', { aiBattlefield: [bridge, ring], aiManaPool: pool({ W: 5 }) });
    expect(validate(s, 'ai', craft(bridge)).ok).toBe(true);
    expect(validate({ ...s, activePlayer: 'ai2' }, 'ai', craft(bridge)).ok).toBe(false);
    expect(validate({ ...s, currentPhase: 'declareAttackers' }, 'ai', craft(bridge)).ok).toBe(false);
    expect(validate({ ...s, stack: [{ instanceId: 'st_bolt', controller: 'ai2', card: card('Lightning Bolt', 'ai2') }] }, 'ai', craft(bridge)).ok).toBe(false);
    const alone = { ...s, aiBattlefield: [bridge, card('Grizzly Bears', 'ai')], aiGraveyard: [card('Lightning Bolt', 'ai')] };
    expect(validateCosts(craftOf(bridge), bridge, alone, 'ai', { manaSolvable: true })).toEqual({ ok: false,
      reason: 'Crafting "Unstable Glyphbridge // Sandswirl Wanderglyph" needs artifact among the other permanents you control and the cards in your graveyard.' });
    expect([offered(alone, 'ai', bridge), plan(alone, 'ai')]).toEqual([[], []]);
    // An opponent's artifact, and one phased out, are no materials either.
    expect(offered({ ...s, aiBattlefield: [bridge, { ...ring, phasedOut: true }], ai2Battlefield: [card('Sol Ring', 'ai2')] }, 'ai', bridge)).toEqual([]);
  });

  it('the practice seat keeps a material it would miss, and a craft whose back face the engine cannot play; a seat that names its own materials is taken at its word', () => {
    // Clay-Fired Bricks' craft costs seven: a Sol Ring it gives up, never a land or its commander.
    const bricks = card('Clay-Fired Bricks', 'ai'), citadelLand = card('Hidden Courtyard', 'ai'), commander = card('Universal Automaton', 'ai', { isCommander: true });
    const s = table('ai', { aiBattlefield: [bricks, citadelLand, commander], aiManaPool: pool({ W: 7 }) });
    expect(names(offered(s, 'ai', bricks))).toEqual(['Universal Automaton']);
    expect([plan(s, 'ai'), validate(s, 'ai', craft(bricks)).ok]).toEqual([[], true]);
    // An artifact that cost as much as the craft is not worth it either; a token beside it is.
    const dear = card('Mind Stone', 'ai', { cmc: 7 });
    const pricey = table('ai', { aiBattlefield: [bricks, dear], aiManaPool: pool({ W: 7 }) });
    expect(plan(pricey, 'ai')).toEqual([]);
    expect(plan({ ...pricey, aiBattlefield: [bricks, dear, token('Memnite', 'ai')] }, 'ai')).toEqual([craft(bricks)]);
    const bridge = card('Unstable Glyphbridge', 'ai');
    // Braided Quipu's line is not read yet: the practice seat leaves the Net alone.
    const net = card('Braided Net', 'ai');
    const quipu = table('ai', { aiBattlefield: [net], aiGraveyard: [card('Ornithopter', 'ai')], aiManaPool: pool({ U: 2 }) });
    expect([plan(quipu, 'ai'), validate(quipu, 'ai', craft(net)).ok]).toEqual([[], true]);
    // A model seat names the Mind Stone on the battlefield over the Ornithopter in the graveyard.
    const stone = card('Mind Stone', 'ai'), thopter = card('Ornithopter', 'ai');
    const named = drain(act(table('ai', { aiBattlefield: [bridge, stone], aiGraveyard: [thopter], aiManaPool: pool({ W: 5 }) }), 'ai', craft(bridge, [stone])));
    expect([names(named.aiBattlefield), names(named.aiExile), names(named.aiGraveyard)]).toEqual([['Sandswirl Wanderglyph'], ['Mind Stone'], ['Ornithopter']]);
    // …and a pick that is no artifact is dropped for the seat's own.
    const wrong = drain(act(table('ai', { aiBattlefield: [bridge, stone, card('Grizzly Bears', 'ai')], aiManaPool: pool({ W: 5 }) }), 'ai', craft(bridge, [{ instanceId: 'nothing' }])));
    expect(names(wrong.aiExile)).toEqual(['Mind Stone']);
  });

  it('the human is shown the artifacts on the battlefield and in the graveyard in one picker, and exiles the one they pick', () => {
    const bridge = card('Unstable Glyphbridge', 'player'), ring = card('Sol Ring', 'player'), thopter = card('Ornithopter', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(table('player', { playerBattlefield: [bridge, ring, bears], playerGraveyard: [thopter, card('Lightning Bolt', 'player')] }), 'player');
    const [need] = costNeeds(craftOf(bridge), bridge);
    expect(need).toMatchObject({ count: 1, prompt: 'Craft — exile artifact', description: 'Choose from among the permanents you control and the cards in your graveyard.' });
    expect(zones(offered(s, 'player', bridge))).toEqual([['Sol Ring', 'On the battlefield'], ['Ornithopter', 'In your graveyard']]);
    // One artifact pays it; none, two, or a creature that is no artifact do not.
    const pays = cards => validExileCostChoices(s, craftOf(bridge), bridge, 'player', { 0: cards.map(c => c.instanceId) });
    expect([pays([ring]), pays([thopter]), pays([]), pays([ring, thopter]), pays([bears]), pays([bridge])]).toEqual([true, true, false, false, false, false]);
    expect(payNonManaCosts(s, craftOf(bridge), bridge, 'player', { 0: [bears.instanceId] })).toMatchObject({ ok: false, mutations: [], logs: ['[Cost] The chosen materials no longer pay the craft.'] });
    const done = drain(humanCraft(s, bridge, [ring]));
    expect([names(done.playerBattlefield), names(done.playerExile), names(done.playerGraveyard), names(craftedWith(done, live(done, bridge.instanceId))), fallback(done)])
      .toEqual([['Grizzly Bears', 'Sandswirl Wanderglyph'], ['Sol Ring'], ['Ornithopter', 'Lightning Bolt'], ['Sol Ring'], false]);
  });

  it('a card that is no longer in exile does not return; a card with no other face stays there; with nothing paid the ability does nothing', () => {
    const bridge = card('Unstable Glyphbridge', 'ai'), ring = card('Sol Ring', 'ai');
    const paid = act(table('ai', { aiBattlefield: [bridge, ring], aiManaPool: pool({ W: 5 }) }), 'ai', craft(bridge));
    // Something moved it out of exile in response: it stays where it went.
    const moved = drain(applyMutations(paid, [{ type: 'MOVE_CARD', cardId: bridge.instanceId, to: 'graveyard' }], 'ai2', {}));
    expect([names(moved.aiBattlefield), names(moved.aiGraveyard), names(moved.aiExile)]).toEqual([[], ['Unstable Glyphbridge // Sandswirl Wanderglyph'], ['Sol Ring']]);
    expect(logged(moved, /^\[Craft\] "Unstable Glyphbridge \/\/ Sandswirl Wanderglyph" is no longer in exile — nothing returns\.$/)).toBe(true);
    // A token copy ceased to exist as it was exiled.
    const copy = token('Unstable Glyphbridge', 'ai'), gone = drain(act(table('ai', { aiBattlefield: [copy, ring], aiManaPool: pool({ W: 5 }) }), 'ai', craft(copy)));
    expect([names(gone.aiBattlefield), names(gone.aiExile)]).toEqual([[], ['Sol Ring']]);
    // A permanent that is not a double-faced card (a copy of one) is exiled and stays exiled.
    const flat = { ...card('Unstable Glyphbridge', 'ai'), layout: 'normal', cardFaces: undefined };
    const stuck = drain(act(table('ai', { aiBattlefield: [flat, ring], aiManaPool: pool({ W: 5 }) }), 'ai', craft(flat)));
    expect([names(stuck.aiBattlefield), names(stuck.aiExile)]).toEqual([[], ['Unstable Glyphbridge // Sandswirl Wanderglyph', 'Sol Ring']]);
    expect(logged(stuck, /^\[Craft\] "Unstable Glyphbridge \/\/ Sandswirl Wanderglyph" has no other face — it stays in exile\.$/)).toBe(true);
    expect(toMutations(craftOf(bridge), { controller: 'ai', sourceCard: bridge, state: paid })).toEqual([{ type: 'CRAFT_RETURN', cardId: bridge.instanceId, name: bridge.name, craftKey: null }]);
  });

  it('a Treasure sacrificed for the craft\'s mana is no material: with nothing else to exile the engine seat\'s activation is taken back whole', () => {
    const bridge = card('Unstable Glyphbridge', 'ai2'), plains = Array.from({ length: 4 }, () => card('Plains', 'ai2'));
    const treasure = { instanceId: 'ai2_cr_treasure', owner: 'ai2', name: 'Treasure Token', typeLine: 'Token Artifact — Treasure', rulesText: '{T}, Sacrifice this token: Add one mana of any color.',
      manaCost: '', cmc: 0, isToken: true, colors: [], keywords: [], counters: {}, tapped: false, summoningSickness: false, enteredAt: 990 };
    const s = table('ai2', { ai2Battlefield: [bridge, ...plains, treasure] });
    expect(names(offered(s, 'ai2', bridge))).toEqual(['Treasure Token']);
    // The refusal is the seat's own note, not a line of the table's log.
    const attempt = applyAiAction(viewFor(s, 'ai2'), swapAction(craft(bridge), 'ai2', 'ai'), ctx), back = fromView(attempt.state, 'ai2');
    expect([names(back.ai2Battlefield), back.ai2Battlefield.filter(c => c.tapped).length, back.ai2Exile.length, back.stack.length, back.logHistory]).toEqual([names(s.ai2Battlefield), 0, 0, 0, []]);
    expect(attempt.notes).toEqual(['[Validator] Blocked AI crafting "Unstable Glyphbridge // Sandswirl Wanderglyph": its mana payment took the materials.']);
    // With a fifth Plains the Treasure is kept for the craft and exiled as its material (a token: it is gone).
    const paid = drain(act({ ...s, ai2Battlefield: [bridge, ...plains, card('Plains', 'ai2'), treasure] }, 'ai2', craft(bridge)));
    expect([names(paid.ai2Battlefield).filter(n => n !== 'Plains'), paid.ai2Exile.length, fallback(paid)]).toEqual([['Sandswirl Wanderglyph'], 0, false]);
  });
});

describe('Craft with one or more, two, or N of a kind — Altar of the Wretched, Eye of Ojer Taq, Sunbird Standard (EDHREC cluster 545)', () => {
  it.each(ENGINE)('%s crafts Altar of the Wretched with every creature card in its graveyard and no creature of its own: Wretched Bonemass is their total power', who => {
    const altar = card('Altar of the Wretched', who), angel = card('Serra Angel', who), wurm = card('Craw Wurm', who), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [altar, bears], [who + 'Graveyard']: [angel, card('Lightning Bolt', who), wurm], [who + 'ManaPool']: pool({ B: 4 }) });
    // The Bonemass's keyword line is not read yet, so the practice seat does not craft it by its own choice.
    expect(plan(s, who)).toEqual([]);
    const done = drain(act(s, who, craft(altar))), bonemass = live(done, altar.instanceId);
    expect([bonemass.name, bonemass.typeLine, names(done[who + 'Exile']).sort(), names(done[who + 'Battlefield']), names(done[who + 'Graveyard']), stats(done, altar), fallback(done)])
      .toEqual(['Wretched Bonemass', 'Creature — Skeleton Horror', ['Craw Wurm', 'Serra Angel'], ['Grizzly Bears', 'Wretched Bonemass'], ['Lightning Bolt'], [10, 10], false]);
    // A material that leaves exile is no longer one of them; with none left the Bonemass is 0/0 and dies.
    const fewer = applyMutations(done, [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'graveyard' }], who, {});
    expect([stats(fewer, altar), names(craftedWith(fewer, live(fewer, altar.instanceId))), fewer[who + 'Graveyard'].find(c => c.name === 'Craw Wurm').exiledBy]).toEqual([[4, 4], ['Serra Angel'], undefined]);
    const none = applyMutations(fewer, [{ type: 'MOVE_CARD', cardId: angel.instanceId, to: 'hand' }], who, {});
    expect([names(none[who + 'Battlefield']), names(none[who + 'Graveyard']).includes('Altar of the Wretched // Wretched Bonemass')]).toEqual([['Grizzly Bears'], true]);
    // In the graveyard it is the Altar again, and remembers no craft.
    expect(none[who + 'Graveyard'].find(c => c.instanceId === altar.instanceId)).toMatchObject({ name: 'Altar of the Wretched // Wretched Bonemass', typeLine: 'Artifact' });
    expect(none[who + 'Graveyard'].find(c => c.instanceId === altar.instanceId).craftedWith).toBe(undefined);
  });

  it('the human sizes "one or more creatures" by their picks, from both zones; a new craft of the same card counts only its own materials', () => {
    const altar = card('Altar of the Wretched', 'player'), bears = card('Grizzly Bears', 'player'), angel = card('Serra Angel', 'player'), wurm = card('Craw Wurm', 'player');
    const s = human(table('player', { playerBattlefield: [altar, bears, card('Sol Ring', 'player')], playerGraveyard: [angel, wurm] }), 'player');
    const [need] = costNeeds(craftOf(altar), altar);
    expect(need).toMatchObject({ variable: true, min: 1, count: null, prompt: 'Craft — exile one or more creatures' });
    expect(zones(offered(s, 'player', altar))).toEqual([['Grizzly Bears', 'On the battlefield'], ['Serra Angel', 'In your graveyard'], ['Craw Wurm', 'In your graveyard']]);
    expect(validExileCostChoices(s, craftOf(altar), altar, 'player', { 0: [] })).toBe(false);
    const done = drain(humanCraft(s, altar, [bears, angel]));
    expect([names(done.playerExile), names(done.playerGraveyard), stats(done, altar), has(done, altar, 'flying')]).toEqual([['Grizzly Bears', 'Serra Angel'], ['Craw Wurm'], [6, 6], false]);
    // Returned to hand, cast and crafted again with the Craw Wurm: 6/6 by the Wurm alone, the first two still exiled.
    const again = applyMutations(done, [{ type: 'MOVE_CARD', cardId: altar.instanceId, to: 'hand' }], 'player', {});
    expect(again.playerHand[0]).toMatchObject({ name: 'Altar of the Wretched // Wretched Bonemass', typeLine: 'Artifact' });
    const recast = { ...again, playerHand: [], playerBattlefield: [...again.playerBattlefield, { ...again.playerHand[0], enteredAt: 900 }] };
    const second = drain(humanCraft(recast, recast.playerBattlefield.at(-1), [recast.playerGraveyard[0]]));
    expect([names(second.playerExile), names(craftedWith(second, live(second, altar.instanceId))), stats(second, altar)]).toEqual([['Grizzly Bears', 'Serra Angel', 'Craw Wurm'], ['Craw Wurm'], [6, 6]]);
  });

  it('Eye of Ojer Taq takes two objects that share a card type: the human\'s pair is checked as a pair, and an engine seat exiles the pair it misses least', () => {
    const eye = card('Eye of Ojer Taq', 'player'), bears = card('Grizzly Bears', 'player'), thopter = card('Ornithopter', 'player'), forest = card('Forest', 'player'), bolt = card('Lightning Bolt', 'player');
    const s = human(table('player', { playerBattlefield: [eye, bears, forest], playerGraveyard: [thopter, bolt] }), 'player');
    expect(costNeeds(craftOf(eye), eye)[0]).toMatchObject({ count: 2, prompt: 'Craft — exile two that share a card type' });
    const pool2 = offered(s, 'player', eye), pick = (...ns) => ns.map(n => pool2.find(c => c.name === n));
    expect(names(pool2)).toEqual(['Grizzly Bears', 'Forest', 'Ornithopter', 'Lightning Bolt']);
    const atom = craftOf(eye).costs[2];
    expect([craftMaterialsPay(atom, pick('Grizzly Bears', 'Ornithopter')), craftMaterialsPay(atom, pick('Grizzly Bears', 'Forest')), craftMaterialsPay(atom, pick('Forest', 'Lightning Bolt')),
      craftMaterialsPay(atom, pick('Grizzly Bears')), craftMaterialsPay(atom, pick('Grizzly Bears', 'Ornithopter', 'Forest'))]).toEqual([true, false, false, false, false]);
    const done = drain(humanCraft(s, eye, [bears, thopter]));
    expect([names(done.playerBattlefield), names(done.playerExile), names(craftedWith(done, live(done, eye.instanceId)))]).toEqual([['Forest', 'Apex Observatory'], ['Grizzly Bears', 'Ornithopter'], ['Grizzly Bears', 'Ornithopter']]);
    // An engine seat: the two instants in its graveyard, not its creature and the creature card.
    const e2 = card('Eye of Ojer Taq', 'ai2'), board = table('ai2', { ai2Battlefield: [e2, card('Grizzly Bears', 'ai2')], ai2Graveyard: [card('Craw Wurm', 'ai2'), card('Shock', 'ai2'), card('Lightning Bolt', 'ai2')], ai2ManaPool: pool({ C: 6 }) });
    const auto = drain(act(board, 'ai2', craft(e2)));
    expect([names(auto.ai2Exile).sort(), names(auto.ai2Battlefield)]).toEqual([['Lightning Bolt', 'Shock'], ['Grizzly Bears', 'Apex Observatory']]);
    // No two share a type: it cannot be crafted.
    expect(validate({ ...board, ai2Battlefield: [e2], ai2Graveyard: [card('Shock', 'ai2'), card('Forest', 'ai2')] }, 'ai2', craft(e2)).ok).toBe(false);
  });

  it.each(ENGINE)('%s crafts Sunbird Standard with anything at all: Sunbird Effigy is as large as the colors among what was exiled', who => {
    const standard = card('Sunbird Standard', who), angel = card('Serra Angel', who), bolt = card('Lightning Bolt', who), forest = card('Forest', who);
    const s = table(who, { [who + 'Battlefield']: [standard], [who + 'Graveyard']: [angel, bolt, forest], [who + 'ManaPool']: pool({ C: 5 }) });
    const done = drain(act(s, who, craft(standard)));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Exile']).sort(), stats(done, standard), has(done, standard, 'flying'), has(done, standard, 'haste'), fallback(done)])
      .toEqual([['Sunbird Effigy'], ['Forest', 'Lightning Bolt', 'Serra Angel'], [2, 2], true, true, false]);
    // Its mana ability is not read yet, so the practice seat does not craft it on its own.
    expect(plan(s, who)).toEqual([]);
  });

  it.each(ENGINE)('%s crafts Saheeli\'s Lattice with the Dinosaur card in its graveyard: Mastercraft Raptor has its power; a changeling on the battlefield is a Dinosaur too', who => {
    const lattice = card("Saheeli's Lattice", who), maw = card('Colossal Dreadmaw', who), shape = card('Universal Automaton', who), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [lattice, shape, bears], [who + 'Graveyard']: [maw, card('Craw Wurm', who)], [who + 'ManaPool']: pool({ R: 5 }) });
    expect(zones(offered(s, who, lattice))).toEqual([['Universal Automaton', 'On the battlefield'], ['Colossal Dreadmaw', 'In your graveyard']]);
    expect(plan(s, who)).toEqual([craft(lattice)]);
    const done = drain(act(s, who, craft(lattice)));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Exile']), stats(done, lattice), fallback(done)]).toEqual([['Universal Automaton', 'Grizzly Bears', 'Mastercraft Raptor'], ['Colossal Dreadmaw'], [6, 4], false]);
    // Both, named: 6 + 1.
    const both = drain(act(s, who, craft(lattice, [shape, maw])));
    expect([names(both[who + 'Exile']).sort(), stats(both, lattice)]).toEqual([['Colossal Dreadmaw', 'Universal Automaton'], [7, 4]]);
  });

  it('counts are counts: four red instants and sorceries for Ore-Rich Stalactite, six artifacts for Tetzin, four nonlands with activated abilities for The Enigma Jewel', () => {
    const rock = card('Ore-Rich Stalactite', 'ai'), reds = ['Lightning Bolt', 'Shock', 'Lava Axe', 'Fiery Temper', 'Faithless Looting'].map(n => card(n, 'ai'));
    const s = table('ai', { aiBattlefield: [rock, card('Grizzly Bears', 'ai')], aiGraveyard: [...reds, card('Opt', 'ai'), card('Craw Wurm', 'ai')], aiManaPool: pool({ R: 5 }) });
    expect(names(offered(s, 'ai', rock))).toEqual(['Lightning Bolt', 'Shock', 'Lava Axe', 'Fiery Temper', 'Faithless Looting']);
    const done = drain(act(s, 'ai', craft(rock)));
    expect([names(done.aiBattlefield), done.aiExile.length, names(done.aiGraveyard)]).toEqual([['Grizzly Bears', 'Cosmium Catalyst'], 5, ['Opt', 'Craw Wurm']]);
    expect(validateCosts(craftOf(rock), rock, { ...s, aiGraveyard: reds.slice(0, 3) }, 'ai', { manaSolvable: true }).reason)
      .toBe('Crafting "Ore-Rich Stalactite // Cosmium Catalyst" needs four or more red instant and/or sorcery cards among the other permanents you control and the cards in your graveyard.');
    // Tetzin: exactly six, of the seven artifacts it could exile.
    const tetzin = card('Tetzin, Gnome Champion', 'ai'), artifacts = ['Sol Ring', 'Mind Stone', 'Memnite', 'Ornithopter', 'Bonesplitter', 'Universal Automaton', 'Tithing Blade'].map(n => card(n, 'ai'));
    const six = table('ai', { aiBattlefield: [tetzin, ...artifacts.slice(0, 3)], aiGraveyard: artifacts.slice(3), aiManaPool: pool({ C: 4 }) });
    expect(autoCostChoices(six, craftOf(tetzin), tetzin, 'ai')[0]).toHaveLength(6);
    const colossus = drain(act(six, 'ai', craft(tetzin)));
    expect([live(colossus, tetzin.instanceId).name, stats(colossus, tetzin), colossus.aiExile.length, colossus.aiGraveyard.length]).toEqual(['The Golden-Gear Colossus', [6, 6], 6, 0]);
    expect(validate({ ...six, aiGraveyard: artifacts.slice(3, 5) }, 'ai', craft(tetzin)).ok).toBe(false);
    // The Enigma Jewel: a mana ability, an equip and a craft are activated abilities; a vanilla creature and a land have none.
    const jewel = card('The Enigma Jewel', 'ai'), field = ['Sol Ring', 'Bonesplitter', 'Grizzly Bears', 'Forest', 'Tithing Blade'].map(n => card(n, 'ai'));
    const j = table('ai', { aiBattlefield: [jewel, ...field], aiGraveyard: [card('Mind Stone', 'ai'), card('Serra Angel', 'ai'), card('Lightning Bolt', 'ai')], aiManaPool: pool({ U: 9 }) });
    expect(names(offered(j, 'ai', jewel))).toEqual(['Sol Ring', 'Bonesplitter', 'Tithing Blade // Consuming Sepulcher', 'Mind Stone']);
    expect([hasActivatedAbility(card('Grizzly Bears', 'ai')), hasActivatedAbility(card('Forest', 'ai')), hasActivatedAbility({ rulesText: 'Enchanted creature has "{T}: Add {G}."' }),
      hasActivatedAbility({ rulesText: 'Cycling {2} ({2}, Discard this card: Draw a card.)' }), hasActivatedAbility({ rulesText: '+1: Draw a card.' }), hasActivatedAbility({ rulesText: 'Flying (This creature can block: only fliers.)' })])
      .toEqual([false, false, false, true, true, false]);
    const locus = drain(act(j, 'ai', craft(jewel)));
    expect([names(locus.aiBattlefield), names(locus.aiExile).sort()]).toEqual([['Grizzly Bears', 'Forest', 'Locus of Enlightenment'], ['Bonesplitter', 'Mind Stone', 'Sol Ring', 'Tithing Blade // Consuming Sepulcher']]);
  });
});

describe('Craft with a named or typed object — Tithing Blade, Throne of the Grim Captain, Jade Seedstones (EDHREC cluster 545)', () => {
  it.each(ENGINE)('%s crafts Tithing Blade with a creature card from its graveyard: at its upkeep Consuming Sepulcher takes 1 life from each opponent and gives it 1', who => {
    const blade = card('Tithing Blade', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who);
    const s = table(who, { [who + 'Battlefield']: [blade, wurm], [who + 'Graveyard']: [bears], [who + 'ManaPool']: pool({ B: 5 }) });
    expect(craftOf(blade).costs[2]).toEqual({ kind: 'craft', materials: { text: 'creature', filter: { types: ['creature'] }, min: 1, max: 1 } });
    expect(plan(s, who)).toEqual([craft(blade)]);
    const done = drain(act(s, who, craft(blade))), sepulcher = live(done, blade.instanceId);
    expect([sepulcher.name, sepulcher.typeLine, names(done[who + 'Battlefield']), names(done[who + 'Exile']), fallback(done)]).toEqual(['Consuming Sepulcher', 'Artifact', ['Craw Wurm', 'Consuming Sepulcher'], ['Grizzly Bears'], false]);
    // Round the table to its next upkeep.
    let n = done; for (let i = 0; i < 80 && !(n.activePlayer === who && n.currentPhase === 'upkeep' && n.turnNumber > done.turnNumber); i++) n = progressPhase(n);
    const drained = drain(beginPhaseTriggers(n, ctx));
    expect(SEATS.map(seat => drained[seat + 'Life'] - done[seat + 'Life'])).toEqual(SEATS.map(seat => (seat === who ? 1 : -1)));
  });

  it('the practice seat does not give up a Craw Wurm for the Sepulcher, but a creature token it does; the human may exile either', () => {
    const blade = card('Tithing Blade', 'ai'), wurm = card('Craw Wurm', 'ai');
    const s = table('ai', { aiBattlefield: [blade, wurm], aiManaPool: pool({ B: 5 }) });
    expect([plan(s, 'ai'), validate(s, 'ai', craft(blade)).ok]).toEqual([[], true]);
    const saproling = token('Grizzly Bears', 'ai'), withToken = { ...s, aiBattlefield: [blade, wurm, saproling] };
    expect(plan(withToken, 'ai')).toEqual([craft(blade)]);
    const done = drain(act(withToken, 'ai', craft(blade)));
    // The token ceased to exist in exile: the Sepulcher was crafted with nothing that remains.
    expect([names(done.aiBattlefield), names(done.aiExile), craftedWith(done, live(done, blade.instanceId))]).toEqual([['Craw Wurm', 'Consuming Sepulcher'], [], []]);
    const mine = card('Tithing Blade', 'player'), big = card('Craw Wurm', 'player');
    const h = human(table('player', { playerBattlefield: [mine, big], playerGraveyard: [card('Grizzly Bears', 'player'), card('Sol Ring', 'player')] }), 'player');
    expect(zones(offered(h, 'player', mine))).toEqual([['Craw Wurm', 'On the battlefield'], ['Grizzly Bears', 'In your graveyard']]);
    expect(names(drain(humanCraft(h, mine, [big])).playerExile)).toEqual(['Craw Wurm']);
  });

  it.each(ENGINE)('%s crafts Jade Seedstones with the Craw Wurm card: Jadeheart Attendant enters and its controller gains 6, the Wurm\'s mana value', who => {
    const stones = card('Jade Seedstones', who), wurm = card('Craw Wurm', who);
    const s = table(who, { [who + 'Battlefield']: [stones], [who + 'Graveyard']: [wurm], [who + 'ManaPool']: pool({ G: 7 }) });
    expect(compileAbilities(transformFace(stones, 1))).toMatchObject([{ kind: 'triggered', trigger: 'When this creature enters', effects: [{ kind: 'life', who: 'you', sign: 1, xFrom: { kind: 'craftedManaValue' } }] }]);
    expect(plan(s, who)).toEqual([craft(stones)]);
    const paid = act(s, who, craft(stones)), entered = resolveScriptedItem(paid, paid.stack.at(-1), ctx).state;
    expect(entered.stack.map(i => [i.card.name, i.controller])).toEqual([['Jadeheart Attendant ETB Trigger', who]]);
    const done = drain(entered);
    expect([live(done, stones.instanceId).name, stats(done, stones), done[who + 'Life'] - s[who + 'Life'], fallback(done)]).toEqual(['Jadeheart Attendant', [7, 7], 6, false]);
    // The Wurm gone from exile before the trigger resolves: nothing is gained.
    const empty = drain(applyMutations(entered, [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'graveyard' }], who, {}));
    expect(empty[who + 'Life'] - s[who + 'Life']).toBe(0);
  });

  it('Throne of the Grim Captain takes four different objects, one for each type: a changeling stands in for one of them, never for two', () => {
    const throne = card('Throne of the Grim Captain', 'player');
    const maw = card('Colossal Dreadmaw', 'player'), merfolk = card('Coral Merfolk', 'player'), frigate = card('Steam Frigate', 'player'), child = card('Child of Night', 'player'), shape = card('Universal Automaton', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(table('player', { playerBattlefield: [throne, maw, shape, bears], playerGraveyard: [merfolk, frigate, child] }), 'player');
    expect(costNeeds(craftOf(throne), throne)[0]).toMatchObject({ count: 4, prompt: 'Craft — exile a Dinosaur, a Merfolk, a Pirate, and a Vampire' });
    expect(zones(offered(s, 'player', throne))).toEqual([['Colossal Dreadmaw', 'On the battlefield'], ['Universal Automaton', 'On the battlefield'], ['Coral Merfolk', 'In your graveyard'], ['Steam Frigate', 'In your graveyard'], ['Child of Night', 'In your graveyard']]);
    const pays = cards => validExileCostChoices(s, craftOf(throne), throne, 'player', { 0: cards.map(c => c.instanceId) });
    expect([pays([maw, merfolk, frigate, child]), pays([shape, merfolk, frigate, child]), pays([maw, merfolk, frigate, shape]), pays([maw, merfolk, frigate]), pays([maw, merfolk, frigate, bears]), pays([maw, shape, merfolk, child, frigate])])
      .toEqual([true, true, true, false, false, false]);
    // Without the Vampire and the Pirate the one changeling cannot be both.
    const short = { ...s, playerGraveyard: [merfolk] };
    expect(validateCosts(craftOf(throne), throne, short, 'player', { manaSolvable: true }).ok).toBe(false);
    const done = drain(humanCraft(s, throne, [maw, merfolk, frigate, child])), captain = live(done, throne.instanceId);
    expect([captain.name, captain.typeLine, stats(done, throne), ['menace', 'trample', 'lifelink', 'hexproof'].map(k => has(done, throne, k)), names(done.playerBattlefield), names(craftedWith(done, captain)).sort()])
      .toEqual(['The Grim Captain', 'Legendary Creature — Skeleton Spirit Pirate', [7, 7], [true, true, true, true], ['Universal Automaton', 'Grizzly Bears', 'The Grim Captain'], ['Child of Night', 'Colossal Dreadmaw', 'Coral Merfolk', 'Steam Frigate']]);
    // An engine seat keeps its Dreadmaw on the battlefield when the changeling card in its graveyard will do.
    const t2 = card('Throne of the Grim Captain', 'ai3'), own = n => card(n, 'ai3');
    const board = table('ai3', { ai3Battlefield: [t2, own('Colossal Dreadmaw')], ai3Graveyard: [own('Coral Merfolk'), own('Steam Frigate'), own('Child of Night'), own('Universal Automaton')], ai3ManaPool: pool({ C: 4 }) });
    const auto = drain(act(board, 'ai3', craft(t2)));
    expect([names(auto.ai3Battlefield), names(auto.ai3Exile).sort()]).toEqual([['Colossal Dreadmaw', 'The Grim Captain'], ['Child of Night', 'Coral Merfolk', 'Steam Frigate', 'Universal Automaton']]);
  });

  it('an Island or a Cave is a land of that type, on the battlefield or in the graveyard: Waterlogged Hulk and Kaslem\'s Stonetree', () => {
    const hulk = card('Waterlogged Hulk', 'player'), island = card('Island', 'player'), sunk = card('Island', 'player');
    const s = human(table('player', { playerBattlefield: [hulk, island, card('Forest', 'player')], playerGraveyard: [sunk, card('Hidden Courtyard', 'player')] }), 'player');
    expect(zones(offered(s, 'player', hulk))).toEqual([['Island', 'On the battlefield'], ['Island', 'In your graveyard']]);
    const gondola = drain(humanCraft(s, hulk, [sunk]));
    expect([names(gondola.playerBattlefield), live(gondola, hulk.instanceId).typeLine, names(gondola.playerExile)]).toEqual([['Island', 'Forest', 'Watertight Gondola'], 'Artifact — Vehicle', ['Island']]);
    // An engine seat with the Cave card in its graveyard crafts the Stonetree into a 5/5; its Cave on the battlefield it would not give up.
    const tree = card("Kaslem's Stonetree", 'ai'), cave = card('Hidden Courtyard', 'ai');
    const board = table('ai', { aiBattlefield: [tree, card('Forest', 'ai')], aiGraveyard: [cave], aiManaPool: pool({ G: 6 }) });
    expect(plan(board, 'ai')).toEqual([craft(tree)]);
    const strider = drain(act(board, 'ai', craft(tree)));
    expect([names(strider.aiBattlefield), stats(strider, tree), names(strider.aiExile)]).toEqual([['Forest', "Kaslem's Strider"], [5, 5], ['Hidden Courtyard']]);
    const fielded = { ...board, aiBattlefield: [tree, cave], aiGraveyard: [] };
    expect([plan(fielded, 'ai'), validate(fielded, 'ai', craft(tree)).ok]).toEqual([[], true]);
  });
});

describe('the materials are remembered (EDHREC cluster 545)', () => {
  const crafted = who => {
    const altar = card('Altar of the Wretched', who), angel = card('Serra Angel', who), wurm = card('Craw Wurm', who);
    const s = table(who, { [who + 'Battlefield']: [altar], [who + 'Graveyard']: [angel, wurm], [who + 'ManaPool']: pool({ B: 4 }) });
    return { altar, angel, wurm, done: drain(act(s, who, craft(altar))) };
  };

  it('each material carries the craft\'s key on its exile stamp and the permanent carries the key; both read the same from every chair', () => {
    const { altar, done } = crafted('ai2'), bonemass = live(done, altar.instanceId), key = `${altar.instanceId}:${altar.enteredAt}:craft`;
    expect([bonemass.craftedWith, done.ai2Exile.map(c => c.exiledBy)]).toEqual([key, [0, 1].map(() => ({ id: altar.instanceId, enteredAt: null, name: 'Altar of the Wretched // Wretched Bonemass', craft: key }))]);
    for (const seat of SEATS) {
      const view = viewFor(done, seat), mine = seat === 'ai2' ? 'ai' : seat === 'ai' ? 'ai2' : 'ai2';
      const seen = view[mine + 'Battlefield'].find(c => c.name === 'Wretched Bonemass');
      expect([seat, names(craftedWith(view, seen)).sort(), effectiveStats(view, seen).power]).toEqual([seat, ['Craw Wurm', 'Serra Angel'], 10]);
      expect(fromView(view, seat)).toEqual(done);
    }
  });

  it('a material owned by another player is exiled to its owner\'s exile and still counts', () => {
    const altar = card('Altar of the Wretched', 'ai'), stolen = card('Craw Wurm', 'ai3');
    const s = table('ai', { aiBattlefield: [altar, stolen], aiManaPool: pool({ B: 4 }) });
    const done = drain(act(s, 'ai', craft(altar, [stolen])));
    expect([names(done.aiExile), names(done.ai3Exile), stats(done, altar)]).toEqual([[], ['Craw Wurm'], [6, 6]]);
  });

  it('a scenario names the permanent each material crafted, and a capture reloads the board with the link whole', async () => {
    const { altar, done } = crafted('player'), named = toScenario(done);
    expect(named.player.exile.map(e => [e.name, e.craftSource])).toEqual([['Serra Angel', { seat: 'player', index: 0, name: 'Wretched Bonemass' }], ['Craw Wurm', { seat: 'player', index: 0, name: 'Wretched Bonemass' }]]);
    expect(named.player.battlefield[0]).toMatchObject({ name: 'Altar of the Wretched // Wretched Bonemass', transformed: true });
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(done, { mode: 'capture' }))));
    expect(loaded.state).toEqual(done);
    const again = live(loaded.state, altar.instanceId);
    expect([names(craftedWith(loaded.state, again)), effectiveStats(loaded.state, again).power]).toEqual([['Serra Angel', 'Craw Wurm'], 10]);
  });
});

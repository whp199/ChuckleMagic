import { describe, expect, it } from 'vitest';
import { accepted, activation, aimed, card, check, drain, names, onStack, play, refused, table } from './aim-helpers';
import { spellAimCandidates } from '../spellAim';
import { graveyardVariableSelection } from '../graveyardVariable';
import { compileAbilities, compiledSpellTargetSpec, toMutations, triggerTargetSpec } from '../abilities';
import { generateDummyResponse } from '../../services/dummyAi';

const cast = (spell, target = null, more = {}) => ({ type: 'CAST_SPELL', cardId: spell.instanceId, ...(target ? { targetCardId: target.instanceId || target } : {}), ...more });

describe('a card in a graveyard as the target (CR 115.1, 601.2c, 602.2b)', () => {
  it('a spell takes the card that was named, and only one it may name', () => {
    const regrowth = card('Regrowth'), mine = card('Divination'), other = card('Sol Ring'), theirs = card('Murder', 'ai2');
    const s = table('ai', { aiHand: [regrowth], aiGraveyard: [other, mine], ai2Graveyard: [theirs], aiBattlefield: [card('Grizzly Bears')] });
    expect(aimed(s, id => check(s, 'ai', cast(regrowth, id)).ok)).toEqual(['Divination', 'Sol Ring']);
    expect(names(spellAimCandidates(s, regrowth, 'ai'))).toEqual(['Divination', 'Sol Ring']);
    const done = drain(play(s, 'ai', cast(regrowth, mine)));
    expect([names(done.aiHand), names(done.aiGraveyard)]).toEqual([['Divination'], ['Regrowth', 'Sol Ring']]);
    // With nothing to take back it is not cast.
    expect(refused(table('ai', { aiHand: [regrowth], ai2Graveyard: [theirs] }), 'ai', cast(regrowth))).toBe(true);
  });

  it.each([
    ['Academy Ruins', 'Sol Ring', 'Glorious Anthem', /artifact card/],
    ["Hall of Heliod's Generosity", 'Glorious Anthem', 'Sol Ring', /enchantment card/],
    ["Volrath's Stronghold", 'Grizzly Bears', 'Sol Ring', /creature card/]
  ])('%s puts the named card on top, and is not used for another or for none', (land, yes, no, pick) => {
    const source = card(land), good = card(yes), bad = card(no), first = card(yes);
    const s = table('ai', { aiBattlefield: [source], aiGraveyard: [first, good, bad], ai2Graveyard: [card(yes, 'ai2')], aiLibrary: [card('Island')] });
    expect(aimed(s, id => check(s, 'ai', activation(source, id, pick)).ok)).toEqual([yes, yes]);
    const done = drain(play(s, 'ai', activation(source, good, pick)));
    expect([done.aiLibrary[0].instanceId, names(done.aiGraveyard)]).toEqual([good.instanceId, [yes, no].sort()]);
    const bare = { ...s, aiGraveyard: [bad], ai2Graveyard: s.ai2Graveyard };
    const next = play(bare, 'ai', activation(source, null, pick));
    expect([check(bare, 'ai', activation(source, null, pick)).ok, next.stack.length, next.aiBattlefield[0].tapped || false]).toEqual([false, 0, false]);
  });

  it('a card gone before it resolves is gone (CR 608.2b)', () => {
    const regrowth = card('Regrowth'), mine = card('Divination'), other = card('Sol Ring');
    const s = play(table('ai', { aiHand: [regrowth], aiGraveyard: [other, mine] }), 'ai', cast(regrowth, mine));
    const done = drain({ ...s, aiGraveyard: [other], aiExile: [mine] });
    expect([names(done.aiHand), names(done.aiGraveyard)]).toEqual([[], ['Regrowth', 'Sol Ring']]);
  });
});

describe('"target player" is any player, yourself too (CR 115.1)', () => {
  it('a draw goes to the player it was aimed at', () => {
    for (const seat of ['ai', 'ai2', 'player']) {
      const deep = card('Deep Analysis'), s = table('ai', { aiHand: [deep] });
      for (const who of ['player', 'ai', 'ai2']) s[`${who}Library`] = [card('Island', who), card('Island', who), card('Island', who)];
      const done = drain(play(s, 'ai', cast(deep, seat)));
      expect([seat, done.aiHand.length, done.ai2Hand.length, done.playerHand.length]).toEqual([seat, seat === 'ai' ? 2 : 0, seat === 'ai2' ? 2 : 0, seat === 'player' ? 2 : 0]);
    }
  });
  it('a graveyard is exiled from the player it was aimed at', () => {
    for (const seat of ['ai', 'ai2']) {
      const crypt = card("Tormod's Crypt"), s = table('ai', { aiBattlefield: [crypt], aiGraveyard: [card('Divination')], ai2Graveyard: [card('Divination', 'ai2')], playerGraveyard: [card('Divination', 'player')] });
      expect(aimed(s, id => check(s, 'ai', activation(crypt, id)).ok)).toEqual(['ai', 'ai2', 'ai3', 'player']);
      const done = drain(play(s, 'ai', activation(crypt, seat)));
      expect([seat, names(done.aiExile.filter(c => c !== crypt && c.name !== crypt.name)), names(done.ai2Exile), names(done.playerExile)]).toEqual([seat, seat === 'ai' ? ['Divination'] : [], seat === 'ai2' ? ['Divination'] : [], []]);
    }
  });
  it('"target opponent" is not', () => {
    const duress = card('Duress'), s = table('ai', { aiHand: [duress], ai2Hand: [card('Divination', 'ai2')] });
    expect(aimed(s, id => check(s, 'ai', cast(duress, id)).ok)).toEqual(['ai2', 'ai3', 'player']);
  });
});

describe('a mode of a spell has its own target (CR 700.2, 601.2c)', () => {
  const modal = (spell, chosenModes, targets = []) => ({ type: 'CAST_SPELL', cardId: spell.instanceId, chosenModes, targetCardIds: targets.map(([, t]) => t.instanceId), modeTargets: targets.map(([mode, t]) => ({ mode, targetId: t.instanceId })) });
  it('"Destroy target artifact and target enchantment" destroys both, and needs both', () => {
    const hull = card('Hull Breach'), ring = card('Sol Ring', 'ai2'), anthem = card('Glorious Anthem', 'ai2'), bears = card('Grizzly Bears', 'ai2');
    const s = table('ai', { aiHand: [hull], ai2Battlefield: [ring, anthem, bears] });
    const done = drain(play(s, 'ai', modal(hull, [2], [[2, ring], [2, anthem]])));
    expect([names(done.ai2Battlefield), names(done.ai2Graveyard)]).toEqual([['Grizzly Bears'], ['Glorious Anthem', 'Sol Ring']]);
    expect(refused(s, 'ai', modal(hull, [2], [[2, ring], [2, bears]]))).toBe(true);
    expect(refused(s, 'ai', modal(hull, [2], [[2, ring]]))).toBe(true);
    const bare = table('ai', { aiHand: [hull], ai2Battlefield: [ring] });
    expect([refused(bare, 'ai', modal(hull, [2], [[2, ring]])), accepted(bare, 'ai', modal(hull, [0], [[0, ring]]))]).toEqual([true, true]);
  });
  it('and one of them gone, the other is still destroyed (CR 608.2b)', () => {
    const hull = card('Hull Breach'), ring = card('Sol Ring', 'ai2'), anthem = card('Glorious Anthem', 'ai2');
    const s = play(table('ai', { aiHand: [hull], ai2Battlefield: [ring, anthem] }), 'ai', modal(hull, [2], [[2, ring], [2, anthem]]));
    expect(names(drain({ ...s, ai2Battlefield: [anthem] }).ai2Graveyard)).toEqual(['Glorious Anthem']);
  });
  it('"up to one" and "up to two" may be none', () => {
    const heritage = card('Heritage Reclamation'), s = table('ai', { aiHand: [heritage], aiLibrary: [card('Island')] });
    const done = drain(play(s, 'ai', modal(heritage, [2])));
    expect([check(s, 'ai', modal(heritage, [2])).ok, names(done.aiHand), names(done.aiGraveyard)]).toEqual([true, ['Island'], ['Heritage Reclamation']]);
    const gone = card('Divination', 'ai2'), with1 = drain(play({ ...s, ai2Graveyard: [gone] }, 'ai', modal(heritage, [2], [[2, gone]])));
    expect([names(with1.ai2Exile), names(with1.aiHand)]).toEqual([['Divination'], ['Island']]);
    const fire = card('Cast into the Fire'), elves = card('Llanowar Elves', 'ai2'), bears = card('Grizzly Bears', 'ai2'), ring = card('Sol Ring', 'ai2');
    const t = table('ai', { aiHand: [fire], ai2Battlefield: [elves, bears, ring] });
    const burnt = drain(play(t, 'ai', modal(fire, [0], [[0, elves], [0, bears]])));
    expect([names(burnt.ai2Graveyard), burnt.ai2Battlefield.find(c => c.name === 'Grizzly Bears').damageMarked]).toEqual([['Llanowar Elves'], 1]);
    expect(refused(t, 'ai', modal(fire, [0], [[0, elves], [0, ring]]))).toBe(true);
  });
  it('"Each creature deals 1 damage to its controller"', () => {
    const charm = card('Rakdos Charm'), s = table('ai', { aiHand: [charm], aiBattlefield: [card('Grizzly Bears')], ai2Battlefield: [card('Grizzly Bears', 'ai2'), card('Llanowar Elves', 'ai2'), card('Sol Ring', 'ai2')] });
    const done = drain(play(s, 'ai', modal(charm, [2])));
    expect(['player', 'ai', 'ai2', 'ai3'].map(seat => s[`${seat}Life`] - done[`${seat}Life`])).toEqual([0, 1, 2, 0]);
  });
});

describe('whether it may be cast or used at all', () => {
  it('a legendary sorcery wants a legendary creature or planeswalker of its caster (CR 205.4e)', () => {
    const blast = card("Urza's Ruinous Blast"), s = more => table('ai', { aiHand: [blast], ...more });
    expect(refused(s({ aiBattlefield: [card('Grizzly Bears')], ai2Battlefield: [card('Emry, Lurker of the Loch', 'ai2')] }), 'ai', cast(blast))).toBe(true);
    expect(accepted(s({ aiBattlefield: [card('Emry, Lurker of the Loch')] }), 'ai', cast(blast))).toBe(true);
    expect(accepted(s({ aiBattlefield: [card('Jace Beleren', 'ai', { counters: { loyalty: 3 } })] }), 'ai', cast(blast))).toBe(true);
  });
  it('a cost counted in the colours of a commander cannot be paid without one (CR 903.4f)', () => {
    const room = card('War Room'), pay = activation(room, null, /colors in your commanders' color identity/);
    const bare = table('ai', { aiBattlefield: [room], aiLibrary: [card('Island')] });
    expect([check(bare, 'ai', pay).ok, play(bare, 'ai', pay).aiBattlefield[0].tapped || false]).toEqual([false, false]);
    const led = { ...bare, aiCommandZone: { commander: card('Emry, Lurker of the Loch', 'ai', { isCommander: true }), taxCount: 0, inZone: true } };
    expect(check(led, 'ai', pay).ok).toBe(true);
  });
  it('an ability is used only in the part of the turn its text names (CR 602.5b)', () => {
    const emry = card('Emry, Lurker of the Loch');
    const at = (source, activePlayer, currentPhase) => check({ ...table('ai', { aiBattlefield: [source], aiGraveyard: [emry] }), activePlayer, currentPhase }, 'ai', activation(source, emry)).ok;
    const caretaker = card("Hell's Caretaker"), loyal = card('Loyal Retainers');
    expect([['ai', 'upkeep'], ['ai', 'main1'], ['ai2', 'upkeep']].map(when => at(caretaker, ...when))).toEqual([true, false, false]);
    expect([['ai', 'main1'], ['ai', 'main2'], ['ai2', 'main1']].map(when => at(loyal, ...when))).toEqual([true, false, false]);
  });
  it('a line of a station band is there once the band is reached (CR 702.184)', () => {
    // "8+ | … Once during each of your turns, you may cast a permanent spell from your graveyard by sacrificing a land …"
    const bears = card('Grizzly Bears'), s = charge => table('ai', { aiBattlefield: [card('Exploration Broodship', 'ai', { counters: { charge } }), card('Island')], aiGraveyard: [bears] });
    expect([7, 8].map(charge => check(s(charge), 'ai', cast(bears)).ok)).toEqual([false, true]);
  });
  it('an X paid by sacrifices is no larger than there is to sacrifice (CR 601.2b, 602.2b)', () => {
    const grim = card('Grim Hireling'), foe = card('Serra Angel', 'ai2'), treasure = n => ({ instanceId: `treasure_${n}`, name: 'Treasure', isToken: true, owner: 'ai', typeLine: 'Token Artifact — Treasure', rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.', counters: {} });
    const s = table('ai', { aiBattlefield: [grim, treasure(1), treasure(2)], ai2Battlefield: [foe] });
    expect([1, 2, 3].map(xValue => check(s, 'ai', activation(grim, foe, null, { xValue })).ok)).toEqual([true, true, false]);
    const done = drain(play(s, 'ai', activation(grim, foe, null, { xValue: 1 })));
    expect(done.aiBattlefield.filter(c => c.name === 'Treasure')).toHaveLength(1);
  });
});

describe('"up to one target" may be none (CR 115.6)', () => {
  it('an ability does the rest of what it says', () => {
    // "Return up to one other target creature you control …" with none there.
    const kogla = card('Kogla and Yidaro'), s = table('ai', { aiHand: [kogla], aiLibrary: [card('Island')] });
    const destroy = { type: 'CYCLE_CARD', cardId: kogla.instanceId, abilityId: compileAbilities(kogla).find(a => a.kind === 'activated').id };
    const done = drain(play(s, 'ai', destroy));
    // Kogla and Yidaro itself is shuffled in, so either card may be the one drawn.
    expect([check(s, 'ai', destroy).ok, done.aiHand.length, done.aiGraveyard.length, done.stack.length]).toEqual([true, 1, 0, 0]);
    const relic = card('Sol Ring', 'ai2'), hit = drain(play({ ...s, ai2Battlefield: [relic] }, 'ai', { ...destroy, targetCardId: relic.instanceId }));
    expect([names(hit.ai2Battlefield), hit.aiHand.length]).toEqual([[], 1]);
  });
  it('a counter on itself is put there with or without one on the target', () => {
    const mole = card('Drillworks Mole'), chief = card('Emry, Lurker of the Loch', 'ai', { isCommander: true }), other = card('Grizzly Bears');
    const s = table('ai', { aiBattlefield: [mole, chief, other] }), count = done => done.aiBattlefield.map(c => c.counters?.['+1/+1'] || 0);
    expect(aimed(s, id => check(s, 'ai', activation(mole, id)).ok)).toEqual(['Emry, Lurker of the Loch']);
    expect([count(drain(play(s, 'ai', activation(mole)))), count(drain(play(s, 'ai', activation(mole, chief))))]).toEqual([[1, 0, 0], [1, 1, 0]]);
  });
  it('"two other target" creatures are never the card itself', () => {
    const ioreth = card('Ioreth of the Healing House'), first = card('Emry, Lurker of the Loch', 'ai', { tapped: true }), second = card("Saryth, the Viper's Fang", 'ai', { tapped: true });
    const s = table('ai', { aiBattlefield: [ioreth, first, second] }), untap = ids => activation(ioreth, null, /two other target/, { targetCardIds: ids.map(c => c.instanceId) });
    expect([check(s, 'ai', untap([first, second])).ok, check(s, 'ai', untap([ioreth, second])).ok]).toEqual([true, false]);
    expect(drain(play(s, 'ai', untap([first, second]))).aiBattlefield.filter(c => c.tapped).map(c => c.name)).toEqual(['Ioreth of the Healing House']);
  });
});

describe('a spell in the graveyard', () => {
  it('has left it before its target is chosen (CR 601.2a, 601.2c)', () => {
    const revival = card("Dryad's Revival"), bears = card('Grizzly Bears'), s = table('ai', { aiGraveyard: [revival, bears] });
    expect(aimed(s, id => check(s, 'ai', cast(revival, id)).ok)).toEqual(['Grizzly Bears']);
    expect(check({ ...s, aiGraveyard: [revival] }, 'ai', cast(revival)).ok).toBe(false);
    expect(names(drain(play(s, 'ai', cast(revival, bears))).aiHand)).toEqual(['Grizzly Bears']);
  });
  it('a promised gift changes what the spell may be aimed at (CR 702.174)', () => {
    const [one, two, three] = ['Grizzly Bears', 'Sol Ring', 'Murder'].map(name => card(name));
    const recycling = giftPromised => card('Peerless Recycling', 'ai', { giftPromised });
    const s = table('ai', { aiGraveyard: [one, two, three] }), may = (spell, cards) => graveyardVariableSelection(s, spell, 'ai', cards.map(c => c.instanceId), 0);
    expect([may(recycling('ai2'), [one, two]), may(recycling('ai2'), [one])]).toEqual([true, false]);
    expect(names(spellAimCandidates(s, recycling(false), 'ai'))).toEqual(['Grizzly Bears', 'Sol Ring']);
  });
});

describe('a spell with a target on the stack and another beside it (CR 601.2c)', () => {
  const facing = (spell, answered) => table('ai', { aiHand: [spell], stack: [answered], aiBattlefield: [card('Llanowar Elves')], ai2Battlefield: [card('Ornithopter', 'ai2')] });
  it.each([['Lost in the Mist', 'ai2Hand'], ['Suffocating Blast', 'ai2Graveyard']])('%s needs both, and does both', (name, zone) => {
    const spell = card(name), foe = onStack(card('Divination', 'ai2'), 'ai2'), s = facing(spell, foe), bird = s.ai2Battlefield[0];
    const both = [{ group: 0, targetId: foe.instanceId }, { group: 1, targetId: bird.instanceId }];
    expect([refused(s, 'ai', cast(spell, foe)), refused({ ...s, stack: [] }, 'ai', cast(spell, bird)), check(s, 'ai', { ...cast(spell), targetGroups: both }).ok]).toEqual([true, true, true]);
    const done = drain(play(s, 'ai', { ...cast(spell), targetGroups: both }));
    expect([names(done[zone]).includes('Ornithopter'), names(done.ai2Graveyard).includes('Divination'), done.stack.length]).toEqual([true, true, 0]);
    // The practice seat names both as well.
    expect(generateDummyResponse(s).actions[0]?.targetGroups?.map(g => g.targetId)).toEqual([foe.instanceId, bird.instanceId]);
  });
  it('"up to one target creature you control" gets the counter only when it was named', () => {
    const spell = card('Essence Capture'), foe = onStack(card('Grizzly Bears', 'ai2'), 'ai2'), s = facing(spell, foe), elves = s.aiBattlefield[0];
    const plus = action => drain(play(s, 'ai', action)).aiBattlefield[0].counters['+1/+1'] || 0;
    expect([plus(cast(spell, foe)), plus({ ...cast(spell), targetGroups: [{ group: 0, targetId: foe.instanceId }, { group: 1, targetId: elves.instanceId }] })]).toEqual([0, 1]);
    expect(refused(facing(spell, onStack(card('Divination', 'ai2'), 'ai2')), 'ai', cast(spell))).toBe(true);
  });
});

describe('a spell that prints two targets needs both (CR 601.2c)', () => {
  it('an exchange is one of mine for one of theirs (CR 701.12)', () => {
    const helm = card('Trade the Helm'), mine = card('Sol Ring'), foe = card('Serra Angel', 'ai2');
    const s = table('ai', { aiHand: [helm], aiBattlefield: [mine], ai2Battlefield: [foe] });
    const swap = (a, b) => ({ ...cast(helm), targetGroups: [{ group: 0, targetId: a.instanceId }, { group: 1, targetId: b.instanceId }] });
    expect([refused(s, 'ai', cast(helm)), check(s, 'ai', swap(foe, mine)).ok, check(s, 'ai', swap(mine, foe)).ok]).toEqual([true, false, true]);
    const done = drain(play(s, 'ai', swap(mine, foe)));
    expect([names(done.aiBattlefield), names(done.ai2Battlefield)]).toEqual([['Serra Angel'], ['Sol Ring']]);
    // One of them gone, nothing changes hands (CR 608.2b, 701.12b).
    const late = drain({ ...play(s, 'ai', swap(mine, foe)), ai2Battlefield: [] });
    expect([names(late.aiBattlefield), names(late.ai2Battlefield)]).toEqual([['Sol Ring'], []]);
  });
  it('"Destroy target nonblack creature and target land. They can\'t be regenerated."', () => {
    const spores = card('Plague Spores'), foe = card('Serra Angel', 'ai2', { regenerationShields: 1 }), land = card('Mountain', 'ai2'), black = card('Baleful Strix', 'ai2');
    const s = table('ai', { aiHand: [spores], ai2Battlefield: [foe, land, black] });
    const both = (a, b) => ({ ...cast(spores), targetGroups: [{ group: 0, targetId: a.instanceId }, { group: 1, targetId: b.instanceId }] });
    expect([refused(s, 'ai', cast(spores, foe)), check(s, 'ai', both(black, land)).ok, check(s, 'ai', both(foe, land)).ok]).toEqual([true, false, true]);
    expect(names(drain(play(s, 'ai', both(foe, land))).ai2Battlefield)).toEqual(['Baleful Strix']);
  });
  it('a creature, and up to one instant or sorcery card in a graveyard', () => {
    const rise = card('Rise of Extus'), foe = card('Serra Angel', 'ai2'), spell = card('Divination', 'ai2'), body = card('Grizzly Bears', 'ai2');
    const s = table('ai', { aiHand: [rise], ai2Battlefield: [foe], ai2Graveyard: [body, spell] });
    const at = (...ids) => ({ ...cast(rise), targetGroups: ids.map((c, group) => ({ group, targetId: c.instanceId })) });
    expect([refused(s, 'ai', cast(rise)), check(s, 'ai', at(foe, body)).ok, check(s, 'ai', at(foe, spell)).ok]).toEqual([true, false, true]);
    const both = drain(play(s, 'ai', at(foe, spell))), one = drain(play(s, 'ai', at(foe)));
    expect([names(both.ai2Exile), names(both.ai2Graveyard)]).toEqual([['Divination', 'Serra Angel'], ['Grizzly Bears']]);
    expect([names(one.ai2Exile), names(one.ai2Graveyard)]).toEqual([['Serra Angel'], ['Divination', 'Grizzly Bears']]);
  });
  it('any target, and up to one creature that is tapped', () => {
    const outburst = card('Vibrant Outburst'), foe = card('Serra Angel', 'ai2'), s = table('ai', { aiHand: [outburst], ai2Battlefield: [foe] });
    const at = (...ids) => ({ ...cast(outburst), targetGroups: ids.map((targetId, group) => ({ group, targetId })) });
    const both = drain(play(s, 'ai', at('ai3', foe.instanceId))), one = drain(play(s, 'ai', at('ai3')));
    expect([refused(s, 'ai', cast(outburst)), both.ai3Life, !!both.ai2Battlefield[0].tapped, one.ai3Life, !!one.ai2Battlefield[0].tapped]).toEqual([true, s.ai3Life - 3, true, s.ai3Life - 3, false]);
  });
  it('"any target" and "any other target"', () => {
    const welcome = card('Explosive Welcome'), foe = card('Serra Angel', 'ai2'), s = table('ai', { aiHand: [welcome], ai2Battlefield: [foe] });
    const at = (a, b) => ({ ...cast(welcome), targetGroups: [{ group: 0, targetId: a }, { group: 1, targetId: b }] });
    expect([refused(s, 'ai', cast(welcome)), check(s, 'ai', at('ai2', 'ai2')).ok, check(s, 'ai', at(foe.instanceId, 'ai3')).ok]).toEqual([true, false, true]);
    const done = drain(play(s, 'ai', at(foe.instanceId, 'ai3')));
    expect([names(done.ai2Graveyard), done.ai3Life, done.aiManaPool.R >= 3]).toEqual([['Serra Angel'], s.ai3Life - 3, true]);
    const bond = card('Bond of Passion'), t = table('ai', { aiHand: [bond], ai2Battlefield: [foe] });
    const stolen = drain(play(t, 'ai', { ...cast(bond), targetGroups: [{ group: 0, targetId: foe.instanceId }, { group: 1, targetId: 'ai3' }] }));
    expect([refused(t, 'ai', cast(bond, foe)), names(stolen.aiBattlefield), stolen.ai3Life]).toEqual([true, ['Serra Angel'], t.ai3Life - 2]);
  });
});

describe('a line that asks for more than its one target takes is not carried out by half', () => {
  const left = (name, target) => {
    const spell = card(name), foe = card('Serra Angel', 'ai2'), s = table('ai', { aiHand: [spell], ai2Battlefield: [foe] });
    const next = drain(play(s, 'ai', cast(spell, target || foe)));
    return [next.stack.length, next.ai2Battlefield.map(c => c.damageMarked || 0), next.ai2Life - s.ai2Life];
  };
  it('damage to a creature, and to its controller besides or unless that player would rather take it', () => {
    // Both halves are read, in the order printed (CR 608.2c).
    expect(left("Chandra's Outrage")).toEqual([0, [], -2]);
    expect(left('Blazing Salvo')).toEqual([1, [0], 0]);
    expect(left('Flame Wave', 'ai2')).toEqual([1, [0], 0]);
    // And so is the rest: "If that creature would die this turn, exile it instead."
    expect(left('Burn the Accursed')).toEqual([0, [], -2]);
    const burn = card('Burn the Accursed'), angel = card('Serra Angel', 'ai2');
    const burnt = drain(play(table('ai', { aiHand: [burn], ai2Battlefield: [angel] }), 'ai', cast(burn, angel)));
    expect([names(burnt.ai2Exile), names(burnt.ai2Graveyard)]).toEqual([['Serra Angel'], []]);
    // With nothing behind the target it is dealt (Heat Ray, X is 3).
    const ray = card('Heat Ray'), foe = card('Serra Angel', 'ai2'), s = table('ai', { aiHand: [ray], ai2Battlefield: [foe] });
    expect(drain(play(s, 'ai', { ...cast(ray, foe), xValue: 3 })).ai2Battlefield[0].damageMarked).toBe(3);
  });
  it('and a target chosen at random, or held to what happened this turn, is not simply any target', () => {
    const aim = name => compileAbilities(card(name)).filter(a => ['activated', 'spell'].includes(a.kind) && /any target/.test(a.raw)).map(a => a.kind === 'spell' ? compiledSpellTargetSpec(card(name)) : triggerTargetSpec(a, card(name)));
    expect([aim('Goblin Test Pilot'), aim('Needle Drop')]).toEqual([[null], [null]]);
    expect(aim('Prodigal Pyromancer')[0].zone).toBe('damageTargets');
  });
  it('nor is a limit on the target left out that nothing keeps', () => {
    const spell = card('You Cannot Pass!'), foe = card('Serra Angel', 'ai2'), s = table('ai', { aiHand: [spell], ai2Battlefield: [foe] });
    expect(names(drain(play(s, 'ai', cast(spell, foe))).ai2Battlefield)).toEqual(['Serra Angel']);
  });
  it('nor is an exile that a second target ends made one for good (CR 610.3)', () => {
    const calix = card("Calix, Destiny's Hand", 'ai', { counters: { loyalty: 4 } }), foe = card('Serra Angel', 'ai2'), own = card('Glorious Anthem');
    const s = table('ai', { aiBattlefield: [calix, own], ai2Battlefield: [foe] }), minus = compileAbilities(calix).find(a => /until target/.test(a.raw));
    const done = drain(play(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: calix.instanceId, abilityId: minus.id, targetCardId: foe.instanceId }));
    expect([names(done.ai2Battlefield), names(done.ai2Exile)]).toEqual([['Serra Angel'], []]);
  });
  it('nor does an X of 0 make such a line look carried out', () => {
    const shaman = card('Sunflare Shaman'), foe = card('Serra Angel', 'ai2'), state = table('ai', { aiBattlefield: [shaman], ai2Battlefield: [foe] });
    const does = (source, pick) => toMutations(compileAbilities(source).find(a => pick.test(a.raw)), { controller: 'ai', sourceCard: source, targetId: foe.instanceId, state });
    expect(does(shaman, /damage to any target/)).toEqual([]);
  });
});

describe('what is asked as an ability is used is asked then, and by all alike (CR 602.2, 602.5b)', () => {
  it('"Activate only during your turn, before attackers are declared" is no part of what it does', () => {
    const tuo = card('Hua Tuo, Honored Physician'), bears = card('Grizzly Bears'), spell = card('Divination');
    const s = table('ai', { aiBattlefield: [tuo], aiGraveyard: [spell, bears], aiLibrary: [card('Island')] });
    expect([check(s, 'ai', activation(tuo, bears)).ok, check(s, 'ai', activation(tuo, spell)).ok, check({ ...s, currentPhase: 'main2', attackedThisTurn: true, combatSkipped: false }, 'ai2', activation(tuo, bears)).ok]).toEqual([true, false, false]);
    const done = drain(play(s, 'ai', activation(tuo, bears)));
    expect([done.aiLibrary[0].name, names(done.aiGraveyard)]).toEqual(['Grizzly Bears', ['Divination']]);
  });
  it('a land with a trap counter on it is sacrificed, and no other', () => {
    const digger = card('Trap Digger'), plain = card('Mountain'), trapped = card('Forest', 'ai', { counters: { trap: 1 } }), foe = card('Grizzly Bears', 'ai2', { attacking: 'ai' });
    const s = table('ai', { aiBattlefield: [digger, plain, trapped], ai2Battlefield: [foe] }), shot = activation(digger, foe, /3 damage/);
    expect(check({ ...s, aiBattlefield: [digger, plain] }, 'ai', shot).ok).toBe(false);
    const done = drain(play(s, 'ai', shot));
    expect([names(done.aiBattlefield), names(done.ai2Graveyard)]).toEqual([['Mountain', 'Trap Digger'], ['Grizzly Bears']]);
  });
  it('a computer seat that leaves out the target or the mode is told so, and pays nothing', () => {
    const cinder = card('Cinder Elemental'), charm = card('Boros Charm'), s = table('ai', { aiBattlefield: [cinder], aiHand: [charm] });
    const bare = { ...activation(cinder), xValue: 2 };
    expect([check(s, 'ai', bare).ok, names(play(s, 'ai', bare).aiBattlefield), check(s, 'ai', { ...activation(cinder, 'ai2'), xValue: 2 }).ok]).toEqual([false, ['Cinder Elemental'], true]);
    expect([refused(s, 'ai', cast(charm)), /modes/.test(check(s, 'ai', cast(charm)).reason)]).toEqual([true, true]);
  });
});

describe('"For any number of opponents, destroy target nonland permanent that player controls."', () => {
  it('is up to one for each of them, and never two of one player (CR 601.2c)', () => {
    const spell = card("Windgrace's Judgment"), a = card('Sol Ring', 'ai2'), b = card('Serra Angel', 'ai2'), c = card('Grizzly Bears', 'ai3'), land = card('Mountain', 'ai3'), own = card('Baleful Strix');
    const s = table('ai', { aiHand: [spell], aiBattlefield: [own], ai2Battlefield: [a, b], ai3Battlefield: [c, land] });
    const at = (...ids) => ({ ...cast(spell), targetCardIds: ids.map(x => x.instanceId) });
    expect([at(a, c), at(b), at(a, b), at(a, land), at(own)].map(x => check(s, 'ai', x).ok)).toEqual([true, true, false, false, false]);
    const done = drain(play(s, 'ai', at(a, c)));
    expect([names(done.ai2Battlefield), names(done.ai3Battlefield)]).toEqual([['Serra Angel'], ['Mountain']]);
  });
});

describe('a spell copies only what it may target', () => {
  it('Reverberate at an instant, not at a creature spell', () => {
    const copy = card('Reverberate'), bolt = onStack(card('Divination', 'ai2'), 'ai2'), bears = onStack(card('Grizzly Bears', 'ai2'), 'ai2');
    const s = table('ai', { aiHand: [copy], stack: [bolt, bears], aiLibrary: [card('Island'), card('Island'), card('Island')] });
    expect(aimed(s, id => check(s, 'ai', cast(copy, id)).ok)).toEqual(['Divination']);
  });
});

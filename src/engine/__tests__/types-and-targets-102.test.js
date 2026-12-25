// 0.102 — what a permanent is after an effect changed its types, and which
// permanents a card may aim at.
import { describe, it, expect } from 'vitest';
import { card, table, cast, activate, drain, live, where, names, mutate } from './zone-changes.fixture';
import { compileAbilities, modalTargetSpecs, triggerTargetSpec, compiledSpellTargetSpec } from '../abilities';
import { effectiveTypeLine } from '../replacements';
import { computeStatics } from '../statics';

const typeOf = (s, c) => effectiveTypeLine(live(s, c), computeStatics(s));

describe('types', () => {
  it('Song of the Dryads and Darksteel Mutation leave a legendary permanent legendary (CR 205.4b)', () => {
    const norin = card('Norin the Wary', 'ai2'), line = name => typeOf(table({ ai2Battlefield: [norin], aiBattlefield: [card(name, 'ai', { attachedTo: norin.instanceId })] }), norin);
    expect(line('Song of the Dryads')).toMatch(/^Legendary .*Land — Forest$/);
    expect(line('Song of the Dryads')).not.toMatch(/Human|Warrior/);
    expect(line('Darksteel Mutation')).toMatch(/^Legendary Artifact Creature — Insect$/);
  });
  it('Blood Moon: a nonbasic land becomes a Mountain and keeps what is no land type (CR 305.7)', () => {
    const arbor = card('Dryad Arbor', 'ai2'), gate = card('Gruul Guildgate', 'ai2'), forest = card('Forest', 'ai2');
    const s = table({ ai2Battlefield: [arbor, gate, forest], aiBattlefield: [card('Blood Moon')] });
    expect(typeOf(s, arbor)).toMatch(/Land Creature — (?=.*Mountain)(?=.*Dryad)(?!.*Forest)/);
    expect(typeOf(s, gate)).toBe('Land — Mountain'); // Gate is a land type (CR 205.3i)
    expect(typeOf(s, forest)).toMatch(/^Basic Land — Forest$/);
  });
  it('an Enduring creature comes back as an enchantment without its creature types (CR 205.1a)', () => {
    for (const name of ['Enduring Innocence', 'Enduring Vitality']) {
      const c = card(name), printed = c.typeLine;
      let s = drain(mutate(table({ aiBattlefield: [c] }), [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true }]));
      expect(where(s, c)).toEqual(['aiBattlefield']);
      expect(typeOf(s, c)).toBe('Enchantment');
      // It is not a creature: it does not come back a second time, and in any other zone it is the printed card.
      s = drain(mutate(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true }]));
      expect(where(s, c)).toEqual(['aiGraveyard']);
      expect(s.aiGraveyard[0].typeLine).toBe(printed);
    }
  });
  it('Necromancy becomes an Aura as it enters; the creature returns under its controller’s control', () => {
    const wurm = card('Craw Wurm', 'ai2'), aura = card('Necromancy');
    const s = drain(cast(table({ ai2Graveyard: [wurm] }), 'ai', aura));
    expect(where(s, wurm)).toEqual(['aiBattlefield']);
    expect(live(s, aura).attachedTo).toBe(wurm.instanceId);
    expect(typeOf(s, aura)).toMatch(/Aura/);
  });
  it('Necromancy may take a creature card from any graveyard', () => {
    const ability = compileAbilities(card('Necromancy')).find(a => a.kind === 'triggered');
    const spec = triggerTargetSpec(ability, card('Necromancy'));
    expect(spec?.zone === 'graveyard' && spec.ownSideOnly).toBeFalsy();
  });
});

describe('targets', () => {
  const untapped = () => card('Grizzly Bears', 'ai2'), tapped = () => card('Grizzly Bears', 'ai2', { tapped: true });
  it('Keep Out and Deadly Riposte ask for a tapped creature, and hit it', () => {
    const spec = modalTargetSpecs(card('Keep Out'))[0];
    expect([spec.legal(tapped()), spec.legal(untapped()), compiledSpellTargetSpec(card('Deadly Riposte')).legal(untapped())]).toEqual([true, false, false]);
    const bear = tapped(), s = drain(cast(table({ ai2Battlefield: [bear] }), 'ai', card('Keep Out'), { chosenModes: [0], targetCardIds: [bear.instanceId] }));
    expect(where(s, bear)).toEqual(['ai2Graveyard']);
  });
  it('Branching Bolt’s second mode: a creature without flying', () => {
    const spec = modalTargetSpecs(card('Branching Bolt'))[1];
    expect([spec.legal(card('Serra Angel')), spec.legal(card('Grizzly Bears'))]).toEqual([false, true]);
  });
  it('a target of an opponent’s choice stays unread: the caster never picks it for them', () => {
    for (const name of ['Volcanic Offering', 'Evangelize']) {
      expect(compiledSpellTargetSpec(card(name))).toBeNull();
      expect(compileAbilities(card(name)).filter(a => a.kind === 'spell').every(a => a.confidence === 'unparsed')).toBe(true);
    }
  });
  it('"up to one target" may be none (CR 115.6): Scrollshift still draws', () => {
    expect([compiledSpellTargetSpec(card('Scrollshift')).min, compiledSpellTargetSpec(card('Murder')).min]).toEqual([0, undefined]);
    expect(drain(cast(table(), 'ai', card('Scrollshift'))).aiHand).toHaveLength(1);
  });
  it('Codsworth attaches an Aura or Equipment, no other permanent', () => {
    const robot = card('Codsworth, Handy Helper'), bear = card('Grizzly Bears'), axe = card('Bonesplitter'), ring = card('Sol Ring');
    const s = table({ aiBattlefield: [robot, bear, axe, ring] }), index = 0;
    const done = c => live(drain(activate(s, 'ai', robot, index, { targetCardIds: [c.instanceId, bear.instanceId] })), c).attachedTo;
    expect([done(axe), done(ring) ?? null]).toEqual([bear.instanceId, null]);
  });
  it('Eldrazi Confluence does each chosen mode once: smaller, there and back tapped, a Scion', () => {
    const golem = card('Stone Golem', 'ai2'), bear = card('Grizzly Bears', 'ai2'), c = card('Eldrazi Confluence');
    const modes = compileAbilities(c)[0].modes, at = i => modes.findIndex(m => m.repeatOf === i);
    const s = drain(cast(table({ ai2Battlefield: [golem, bear] }), 'ai', c, { chosenModes: [at(0), at(1), at(2)], targetCardIds: [bear.instanceId, golem.instanceId] }));
    expect(where(s, bear)).toEqual(['ai2Graveyard']);
    expect(live(s, golem)).toMatchObject({ tapped: true });
    expect(live(s, golem).enteredAt).not.toBe(golem.enteredAt);
    expect(names(s.aiBattlefield)).toEqual([expect.stringMatching(/Scion/)]);
  });
  it('Long River’s Pull counters a creature spell, and any spell once the gift is promised', () => {
    const counters = (name, extra) => { const spell = card(name, 'ai2'); let s = cast(table({ activePlayer: 'ai2' }), 'ai2', spell);
      s = cast(s, 'ai', card("Long River's Pull"), { targetCardId: s.stack[0].instanceId, ...extra }); const n = s.stack.length; s = drain(s); return [n, where(s, spell), s.ai3Hand.length]; };
    expect(counters('Grizzly Bears')).toEqual([2, ['ai2Graveyard'], 0]);
    expect(counters('Divination', { giftPromised: 'ai3' })).toEqual([2, ['ai2Graveyard'], 1]);
  });
});

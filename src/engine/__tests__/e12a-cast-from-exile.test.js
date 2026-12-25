// 0.6.0 E12a — casting from a zone that is not your hand. The impulse
// exile (Villainous Wealth) exiles the top X of a target opponent's
// library and stamps a CAST PERMISSION on the cheap ones; the permission
// travels on the card, so the cast pipeline honours it wherever the card
// sits — exile is owner-keyed (CR 400.3), which means the caster is
// routinely casting out of the OPPONENT's pile.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { compiledSpellEffects, soleImpulseExile, castableFromExile, compileAbilities, decisionServedTrigger } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';

const WEALTH_TEXT = 'Target opponent exiles the top X cards of their library. You may cast any number of spells with mana value X or less from among them without paying their mana costs.';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `e12_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '', manaCost: over.manaCost || '',
  counters: 0, tapped: false, cmc: over.cmc ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai',
  ...over
});

const wealth = (over = {}) => card('Villainous Wealth', 'Sorcery', {
  rulesText: WEALTH_TEXT, manaCost: '{X}{B}{G}{U}', cmc: 3, instanceId: 'e12_vw', ...over
});

describe('E12a — the compiled shape', () => {
  it('Villainous Wealth escapes the spell guard as the impulse-exile pair', () => {
    const spells = compiledSpellEffects(wealth());
    expect(spells).toHaveLength(1);
    expect(spells[0].effects.map(e => e.kind)).toEqual(['exileTopTargetX', 'castExiledFreeX']);
    expect(soleImpulseExile(spells[0])).toEqual({ xFrom: 'spellX', free: true });
  });
});

// CR 608.2g — "you may cast any number of spells … from among them" without a
// duration: while the spell or ability resolves, and not later.
describe('E12a — resolution stamps the permission', () => {
  const aiLib = () => [
    card('Sol Ring', 'Artifact', { owner: 'ai', instanceId: 'e12_sr', cmc: 1 }),
    card('Swamp', 'Basic Land — Swamp', { owner: 'ai', instanceId: 'e12_sw', cmc: 0 }),
    card('Archon of Cruelty', 'Creature — Archon', { owner: 'ai', instanceId: 'e12_arc', cmc: 8 }),
    card('Grizzly Bears', 'Creature — Bear', { owner: 'ai', instanceId: 'e12_gb', cmc: 2 }),
    card('Doom Blade', 'Instant', { owner: 'ai', instanceId: 'e12_db', cmc: 2 })
  ];

  it('exiles the top X of the OPPONENT and marks only the castable ones', () => {
    const spell = wealth({ xValue: 4 });
    const item = { instanceId: 'e12_s1', card: spell, controller: 'player', targetCardId: null, countered: false };
    const res = resolveScriptedItem(baseState({ aiLibrary: aiLib(), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    // Top 4 leave the AI's library into the AI's OWN exile (owner-keyed).
    expect(res.state.aiLibrary.map(c => c.name)).toEqual(['Doom Blade']);
    expect(res.state.aiExile).toHaveLength(4);
    const marked = res.state.aiExile.filter(c => c.castPermission);
    // Sol Ring (1) and Grizzly Bears (2) qualify; the Swamp is a LAND (a
    // land is played, never cast) and the Archon is over the X cap.
    expect(marked.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Sol Ring']);
    expect(marked[0].castPermission).toMatchObject({ by: 'player', free: true, resolutionOnly: 'e12_s1', sourceName: 'Villainous Wealth' });
    expect(res.state.pendingResolutionCast).toMatchObject({ controller: 'player', multiple: true, cardIds: marked.map(c => c.instanceId), maxManaValueExclusive: 5 });
  });

  it('X = 0 exiles nothing, and says so', () => {
    const spell = wealth({ xValue: 0 });
    const item = { instanceId: 'e12_s2', card: spell, controller: 'player', targetCardId: null, countered: false };
    const res = resolveScriptedItem(baseState({ aiLibrary: aiLib(), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiExile).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/X=0 — nothing is exiled/);
  });

  it('an empty library is a whiff with a log line, never silence', () => {
    const spell = wealth({ xValue: 3 });
    const item = { instanceId: 'e12_s3', card: spell, controller: 'player', targetCardId: null, countered: false };
    const res = resolveScriptedItem(baseState({ aiLibrary: [], stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.logHistory.join('\n')).toMatch(/exiles nothing/);
  });

  it("the AI's Villainous Wealth casts the PLAYER's cards as it resolves — through the REAL AI path", () => {
    // E12a review — this used to hand-construct xValue, which masked the
    // fact that nothing on the AI path could ever set it: the spell always
    // resolved with X=0. Drive validator → executor → resolution instead.
    const spell = wealth({ owner: 'ai', instanceId: 'e12_aivw' });
    const lands = ['Swamp', 'Forest', 'Island', 'Swamp', 'Forest', 'Island'].map((n, i) =>
      card(n, `Basic Land — ${n}`, {
        owner: 'ai', instanceId: `e12_al${i}`, cmc: 0,
        rulesText: `{T}: Add {${n === 'Swamp' ? 'B' : n === 'Forest' ? 'G' : 'U'}}.`
      }));
    const state = baseState({
      activePlayer: 'ai', aiHand: [spell], aiBattlefield: lands,
      playerLibrary: [
        card('Llanowar Elves', 'Creature — Elf Druid', { instanceId: 'e12_pe', cmc: 1 }),
        card('Grizzly Bears', 'Creature — Bear', { instanceId: 'e12_pb', cmc: 2 }),
        card('Sol Ring', 'Artifact', { instanceId: 'e12_ps', cmc: 1 })
      ]
    });
    const action = { type: 'CAST_SPELL', cardId: 'e12_aivw', xValue: 3 };
    expect(validateAiAction(state, action).ok).toBe(true);
    const cast = applyAiAction(state, action, {});
    // X reached the stack item — the gap that made the whole AI half dead.
    const item = cast.state.stack[cast.state.stack.length - 1];
    expect(item.card.xValue).toBe(3);
    const res = resolveScriptedItem(cast.state, item, {});
    expect(res.state.playerExile).toEqual([]);
    expect(res.state.stack.map(i => [i.controller, i.card.name]).sort()).toEqual([['ai', 'Grizzly Bears'], ['ai', 'Llanowar Elves'], ['ai', 'Sol Ring']]);
  });
});

describe('E12b — Kotis, the Fangkeeper (COMMANDER #3)', () => {
  const KOTIS_TEXT = 'Indestructible\nWhenever Kotis deals combat damage to a player, exile the top X cards of their library, where X is the amount of damage dealt. You may cast any number of spells with mana value X or less from among them without paying their mana costs.';

  const kotisItem = (controller, damage) => {
    const original = card('Kotis, the Fangkeeper', 'Legendary Creature — Zombie Warrior', {
      owner: controller, instanceId: `e12b_k_${controller}`, cmc: 5, rulesText: KOTIS_TEXT
    });
    return {
      instanceId: `e12b_t_${controller}`,
      card: {
        name: 'Kotis, the Fangkeeper Combat Trigger', typeLine: 'Triggered Ability',
        rulesText: KOTIS_TEXT, instanceId: `e12b_tc_${controller}`, isTrigger: true,
        originalCard: original
      },
      controller, targetCardId: null, countered: false, isTrigger: true,
      triggerContext: {
        eventType: 'combatDamageToPlayer', subjectName: original.name,
        subjectController: controller,
        payload: damage === null ? null : { damage },
        subject: { name: original.name, typeLine: original.typeLine, power: 5, toughness: 5, rulesText: KOTIS_TEXT, manaCost: '', cmc: 5, color: '' }
      }
    };
  };

  it('the two members are narrowed at EVERY consumer, not just the rungs', () => {
    // E12b review — soleImpulseExile grew a second member, and a bare
    // truthy check is drift the moment a shape has more than one. A
    // TRIGGER carrying the spell-X member is served by nothing, so it
    // must not count as decision-served (coverage-report consumes that as
    // THE shared answer); a SPELL carrying the damage member must not
    // escape into the generic spell rung, which emits nothing.
    const wrongTrigger = compileAbilities(card('Odd Raider', 'Creature — Rogue', {
      rulesText: 'Whenever this creature deals combat damage to a player, target opponent exiles the top X cards of their library. You may cast any number of spells with mana value X or less from among them without paying their mana costs.'
    })).find(a => a.kind === 'triggered');
    expect(soleImpulseExile(wrongTrigger)?.xFrom).toBe('spellX');
    expect(decisionServedTrigger(wrongTrigger)).toBe(false);

    const wrongSpell = card('Odd Ritual', 'Sorcery', {
      rulesText: 'Exile the top X cards of their library, where X is the amount of damage dealt. You may cast any number of spells with mana value X or less from among them without paying their mana costs.'
    });
    expect(compiledSpellEffects(wrongSpell)).toEqual([]);
  });

  it('shares the impulse shape, distinguished by where X comes from', () => {
    const trig = compileAbilities(card('Kotis, the Fangkeeper', 'Legendary Creature — Zombie Warrior', { rulesText: KOTIS_TEXT }))
      .find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['exileTopDamageX', 'castExiledFreeX']);
    expect(soleImpulseExile(trig)).toEqual({ xFrom: 'damage', free: true });
    expect(decisionServedTrigger(trig)).toBe(true);
  });

  it("exiles X = the damage dealt from the DAMAGED player's library and stamps them", () => {
    const item = kotisItem('player', 3);
    const state = baseState({
      aiLibrary: [
        card('Sol Ring', 'Artifact', { owner: 'ai', instanceId: 'e12b_sr', cmc: 1 }),
        card('Grizzly Bears', 'Creature — Bear', { owner: 'ai', instanceId: 'e12b_gb', cmc: 2 }),
        card('Archon of Cruelty', 'Creature — Archon', { owner: 'ai', instanceId: 'e12b_ar', cmc: 8 }),
        card('Doom Blade', 'Instant', { owner: 'ai', instanceId: 'e12b_db', cmc: 2 })
      ],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiLibrary.map(c => c.name)).toEqual(['Doom Blade']);
    expect(res.state.aiExile).toHaveLength(3);
    // Mana value 3 or less, and the caster is Kotis' controller.
    const marked = res.state.aiExile.filter(c => c.castPermission?.by === 'player');
    expect(marked.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Sol Ring']);
    expect(res.state.pendingResolutionCast.maxManaValueExclusive).toBe(4);
  });

  it('a missing or zero payload exiles nothing and says so, never silence', () => {
    for (const dmg of [0, null]) {
      const item = kotisItem('player', dmg);
      const res = resolveScriptedItem(baseState({
        aiLibrary: [card('Sol Ring', 'Artifact', { owner: 'ai', instanceId: `e12b_z${dmg}`, cmc: 1 })],
        stack: [item]
      }), item, {});
      expect(res.handled).toBe(true);
      expect(res.state.aiExile).toEqual([]);
      expect(res.state.logHistory.join('\n')).toMatch(/no damage was dealt/);
    }
  });

  it('the NATURAL path: the combat-damage event stacks it WITH the payload, and the rung spends it', () => {
    // The E10a lesson — a hand-built stack item proves the rung, only the
    // bus proves delivery. Kotis' X lives on the event payload, so this is
    // the link that actually had to be checked: buildStackItem records
    // `payload`, which is why the compiled path's payload gap (it forwards
    // controller/subject/state only) never reaches this shape.
    const kotis = card('Kotis, the Fangkeeper', 'Legendary Creature — Zombie Warrior', {
      owner: 'player', instanceId: 'e12b_nat', cmc: 5, rulesText: KOTIS_TEXT
    });
    const state = baseState({
      playerBattlefield: [kotis],
      aiLibrary: [
        card('Sol Ring', 'Artifact', { owner: 'ai', instanceId: 'e12b_n1', cmc: 1 }),
        card('Grizzly Bears', 'Creature — Bear', { owner: 'ai', instanceId: 'e12b_n2', cmc: 2 }),
        card('Doom Blade', 'Instant', { owner: 'ai', instanceId: 'e12b_n3', cmc: 2 })
      ]
    });
    const fired = emitEvent(state, {
      type: 'combatDamageToPlayer', controller: 'player', subject: kotis, payload: { damage: 2 }
    }, {});
    expect(fired.stacked).toContain('Kotis, the Fangkeeper');
    const item = fired.state.stack[fired.state.stack.length - 1];
    expect(item.triggerContext.payload).toEqual({ damage: 2 });
    const res = resolveScriptedItem(fired.state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiExile.map(c => c.name)).toEqual(['Sol Ring', 'Grizzly Bears']);
    expect(res.state.aiExile.every(c => c.castPermission?.by === 'player')).toBe(true);
  });

  it("the AI's Kotis exiles the PLAYER's library for the AI to cast", () => {
    const item = kotisItem('ai', 2);
    const res = resolveScriptedItem(baseState({
      playerLibrary: [
        card('Llanowar Elves', 'Creature — Elf Druid', { instanceId: 'e12b_pe', cmc: 1 }),
        card('Grizzly Bears', 'Creature — Bear', { instanceId: 'e12b_pb', cmc: 2 })
      ],
      stack: [item]
    }), item, {});
    expect(res.state.playerLibrary).toEqual([]);
    expect(res.state.stack.map(i => [i.controller, i.card.name]).sort()).toEqual([['ai', 'Grizzly Bears'], ['ai', 'Llanowar Elves']]);
  });
});

describe('E12a — the AI casts from exile', () => {
  const exiled = () => card('Grizzly Bears', 'Creature — Bear', {
    owner: 'player', instanceId: 'e12_x1', cmc: 2, manaCost: '{1}{G}',
    castPermission: { by: 'ai', free: true, maxMv: 3, sourceName: 'Villainous Wealth' }
  });

  it('the validator accepts a stamped card and refuses an unstamped one', () => {
    const stamped = exiled();
    const plain = card('Doom Blade', 'Instant', { owner: 'player', instanceId: 'e12_x2', cmc: 2 });
    const state = baseState({ playerExile: [stamped, plain] });
    expect(validateAiAction(state, { type: 'CAST_SPELL', cardId: 'e12_x1' }).ok).toBe(true);
    const bad = validateAiAction(state, { type: 'CAST_SPELL', cardId: 'e12_x2' });
    expect(bad.ok).toBe(false);
    expect(bad.reason).toMatch(/exiled with a cast permission/);
  });

  it('the permission dies with the zone: a stamped card in a GRAVEYARD is not castable', () => {
    // The review drove the exploit: a stamped instant resolves, lands in a
    // graveyard still stamped, and the graveyard browser offered CAST FREE
    // forever. The permission is only worth anything while the card is in
    // an exile pile, and the same answer gates every read site.
    const spent = card('Doom Blade', 'Instant', {
      owner: 'ai', instanceId: 'e12_spent', cmc: 2,
      castPermission: { by: 'player', free: true, maxMv: 3, sourceName: 'Villainous Wealth' }
    });
    const inExile = { ...spent, instanceId: 'e12_live' };
    const state = baseState({ aiGraveyard: [spent], aiExile: [inExile] });
    expect(castableFromExile(spent, state, 'player')).toBe(false);
    expect(castableFromExile(inExile, state, 'player')).toBe(true);
    // …and it is the OWNER of the permission who may cast it.
    expect(castableFromExile(inExile, state, 'ai')).toBe(false);
  });

  it('an exile cast still pays the card\'s ADDITIONAL costs — free waives mana, not the rest', () => {
    // The charge used to live inside the hand-only branch, so a cast from
    // exile skipped its printed additional cost entirely.
    const stamped = card('Bitter Reunion', 'Enchantment', {
      owner: 'player', instanceId: 'e12_addl', cmc: 2, manaCost: '{1}{R}',
      rulesText: 'When this enchantment enters, draw a card.\nAs an additional cost to cast this spell, you may pay 3 life.',
      castPermission: { by: 'ai', free: true, maxMv: 3, sourceName: 'Villainous Wealth' }
    });
    const withLife = card('Costly Relic', 'Artifact', {
      owner: 'player', instanceId: 'e12_life', cmc: 2, manaCost: '{2}',
      rulesText: 'As an additional cost to cast this spell, pay 3 life.',
      castPermission: { by: 'ai', free: true, maxMv: 3, sourceName: 'Villainous Wealth' }
    });
    const state = baseState({ playerExile: [stamped, withLife], aiLife: 40 });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'e12_life' }, {});
    // The mana was waived; the 3 life was not.
    expect(res.state.aiLife).toBe(37);
    expect(res.state.logHistory.join('\n')).toMatch(/pays 3 life as an additional cost/);
  });

  it('casting leaves the right exile pile, charges no mana, and never touches the command zone', () => {
    const stamped = exiled();
    const state = baseState({
      playerExile: [stamped],
      aiCommandZone: { commander: card('Kotis, the Fangkeeper', 'Legendary Creature — Zombie Warrior', { owner: 'ai', instanceId: 'e12_cmd' }), taxCount: 0, inZone: true },
      aiManaPool: {}
    });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'e12_x1' }, {});
    const next = res.state;
    // It left the player's exile and reached the stack…
    expect(next.playerExile).toEqual([]);
    expect((next.stack || []).map(i => i.card?.name)).toEqual(['Grizzly Bears']);
    // …for free, and the commander is untouched (the old else-branch would
    // have bumped commander tax and left the card in exile).
    expect(next.aiCommandZone.inZone).toBe(true);
    expect(next.aiCommandZone.taxCount).toBe(0);
    expect(next.logHistory.join('\n')).toMatch(/without paying its mana cost/);
  });
});

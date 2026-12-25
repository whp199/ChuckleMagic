// A computer seat casts a spell that needs a target and names none. The target
// is part of casting it (CR 601.2c): without one Beast Within went to the stack
// and to the graveyard and did nothing. The cast is sent back now, with what it
// may be aimed at, and the model's instructions say that a target is needed.
import { describe, expect, it } from 'vitest';
import { act, settle, table } from '../../engine/__tests__/r3-freeze-table.fixture';
import { SEATS, perm } from '../../engine/__tests__/deckd.fixture';
import { faceDownObject } from '../../engine/faceDown';
import { swapAction, viewFor } from '../../engine/mirror';
import { refusalNote, responseDryRun } from '../../engine/tapPlan';
import aimed from '../../engine/__tests__/fixtures/aim-cards.json';
import effects from '../../engine/__tests__/fixtures/effect-cards.json';
import precons from '../../engine/__tests__/fixtures/included-precons.json';
import { validateAiAction } from '../aiValidation';
import { generateDummyActions, generateDummyResponse } from '../dummyAi';
import { compileGameStatePrompt } from '../gemini';
import { playKey } from '../playRefusal';
import { MODEL_ASKS, NO_REFUSALS, afterRun } from '../refusedPlays';

const TEXTS = {
  'Beast Within': ['Instant', '{2}{G}', 3, 'Destroy target permanent. Its controller creates a 3/3 green Beast creature token.'],
  'Swords to Plowshares': ['Instant', '{W}', 1, 'Exile target creature. Its controller gains life equal to its power.'],
  'Anguished Unmaking': ['Instant', '{1}{W}{B}', 3, 'Exile target nonland permanent. You lose 3 life.'],
  'Murder': ['Instant', '{1}{B}{B}', 3, 'Destroy target creature.'],
  'Cyclonic Rift': ['Instant', '{1}{U}', 2, "Return target nonland permanent you don't control to its owner's hand.\nOverload {6}{U} (You may cast this spell for its overload cost. If you do, change \"target\" in its text to \"each.\")"],
  'Lightning Helix': ['Instant', '{R}{W}', 2, 'Lightning Helix deals 3 damage to any target and you gain 3 life.'],
  'Magma Jet': ['Instant', '{1}{R}', 2, 'Magma Jet deals 2 damage to any target. Scry 2.'],
  'Massive Raid': ['Instant', '{1}{R}{R}', 3, 'Massive Raid deals damage to any target equal to the number of creatures you control.'],
  'Zombify': ['Sorcery', '{3}{B}', 4, 'Return target creature card from your graveyard to the battlefield.'],
  'Scale the Heights': ['Sorcery', '{2}{G}', 3, 'Put a +1/+1 counter on up to one target creature. You gain 2 life. You may play an additional land this turn.\nDraw a card.'],
  'Pacifism': ['Enchantment — Aura', '{1}{W}', 2, "Enchant creature\nEnchanted creature can't attack or block."]
};
const LANDS = ['Island', 'Forest', 'Mountain', 'Swamp', 'Plains'].flatMap(name => [name, name, name]);
const spell = (name, seat = 'ai') => { const [typeLine, manaCost, cmc, rulesText] = TEXTS[name]; return perm(seat, name.replace(/\W/g, ''), name, typeLine, { manaCost, cmc, rulesText }); };
const board = (hand, seat = 'ai', foe = 'ai2') => table({ [seat]: { bf: LANDS, hand, gy: ['Grizzly Bears'], lib: ['Forest', 'Forest'] }, [foe]: { bf: ['Serra Angel'], lib: ['Forest'] } }, { activePlayer: seat, priorityPlayer: seat });
const cast = (card, more = {}) => ({ type: 'CAST_SPELL', cardId: card.instanceId, ...more });
const asked = (name, more, seat = 'ai') => { const card = spell(name, seat), s = viewFor(board([card], seat, seat === 'ai2' ? 'ai3' : 'ai2'), seat); return { s, checked: validateAiAction(s, swapAction(cast(card, more), seat, 'ai')) }; };

describe('a cast that leaves its target out', () => {
  it.each(['Beast Within', 'Swords to Plowshares', 'Anguished Unmaking', 'Murder', 'Cyclonic Rift'])('%s is sent back with what it may be aimed at', name => {
    const { s, checked } = asked(name), angel = s.ai2Battlefield[0];
    expect(checked.ok).toBe(false);
    expect(checked.reason).toContain(`"${name}" needs a target and none was named. Pass targetCardId as one of: `);
    expect(checked.reason).toContain(`${angel.instanceId} ("Serra Angel")`);
    expect(validateAiAction(s, cast(s.aiHand[0], { targetCardId: angel.instanceId })).ok).toBe(true);
  });
  it('damage at any target is sent back too, players among the targets', () => {
    const { s, checked } = asked('Lightning Helix');
    expect(checked.ok).toBe(false);
    expect(checked.reason).toMatch(/"Lightning Helix" needs a target and none was named\. Pass targetCardId as one of: .*player \("\w+"\)/);
    expect(settle(act(s, 'ai', cast(s.aiHand[0], { targetCardId: 'ai3' }))).ai3Life).toBe(37);
  });
  it('is sent back to every seat, in the names of the table as that seat sees it', () => {
    for (const seat of SEATS) {
      const { checked } = asked('Beast Within', {}, seat);
      expect(checked.ok, seat).toBe(false);
      expect(checked.reason).toMatch(/\w+ \("Serra Angel"\)/);
    }
  });
  it('takes a list of one id for the target', () => {
    const { s } = asked('Beast Within'), id = s.ai2Battlefield[0].instanceId, checked = validateAiAction(s, cast(s.aiHand[0], { targetCardIds: [id] }));
    expect([checked.ok, checked.action.targetCardId]).toEqual([true, id]);
    const done = settle(act(s, 'ai', cast(s.aiHand[0], { targetCardIds: [id] })));
    expect(done.ai2Graveyard.map(c => c.name)).toContain('Serra Angel');
    expect(validateAiAction(s, cast(s.aiHand[0], { targetCardIds: ['nobody'] })).ok).toBe(false);
  });
  it('does not tell what lies face down', () => {
    const card = spell('Murder'), s = board([card]), hidden = { ...s, ai2Battlefield: [faceDownObject(s.ai2Battlefield[0], {})] };
    const { reason } = validateAiAction(hidden, cast(card));
    expect(reason).toContain(hidden.ai2Battlefield[0].instanceId);
    expect(reason).not.toContain('Serra Angel');
  });
});

describe('what may be cast without naming one', () => {
  it.each([
    ['"up to one target"', 'Scale the Heights', {}], ['each instead of a target', 'Cyclonic Rift', { isOverloaded: true }], ['the card in its graveyard is chosen for it', 'Zombify', {}]
  ])('%s: %s', (_, name, more) => expect(asked(name, more).checked).toMatchObject({ ok: true }));
  it('the Practice seat names every target, so nothing it plans is sent back for this', () => {
    const all = Object.values(Object.fromEntries([...precons.cards, ...Object.values(aimed), ...Object.values(effects)].map(c => [c.name, c]))).filter(c => /\b(?:Instant|Sorcery)\b/.test(c.typeLine || '') && /\btarget\b/.test(c.rulesText || ''));
    let planned = 0;
    const back = [];
    for (const raw of all) {
      const card = { keywords: [], colors: [], ...raw, instanceId: 'ai_plan', owner: 'ai', tapped: false, counters: {} }, s = board([card]);
      for (const { actions } of [generateDummyActions(s), generateDummyResponse({ ...s, activePlayer: 'ai2', priorityPlayer: 'ai' })]) for (const a of actions || []) {
        if (a.type !== 'CAST_SPELL' || a.cardId !== 'ai_plan') continue;
        planned += 1;
        const { reason = '' } = validateAiAction(s, a);
        if (/none was named/.test(reason)) back.push(raw.name);
      }
    }
    expect(back).toEqual([]);
    expect(planned).toBeGreaterThan(50);
  }, 30000);
});

describe('damage that the Practice seat casts at any target', () => {
  const life = s => ['player', 'ai2', 'ai3'].reduce((sum, seat) => sum + s[`${seat}Life`], 0);
  it.each([['Lightning Helix', 3, 43], ['Magma Jet', 2, 40]])('%s is dealt to an opponent', (name, damage, own) => {
    const card = spell(name), s = board([card]), plan = generateDummyActions(s).actions.find(a => a.cardId === card.instanceId);
    expect(['player', 'ai2', 'ai3']).toContain(plan.targetCardId);
    const done = settle(act(s, 'ai', plan));
    expect([life(s) - life(done), done.aiLife]).toEqual([damage, own]);
  });
  // CR 601.2c, 608.2b — counted damage was dealt to another opponent than the one named.
  it.each(['player', 'ai2', 'ai3'])('Massive Raid hits %s when it was cast at them', seat => {
    const card = spell('Massive Raid'), s = board([card, 'Shock']), at = { ...s, aiBattlefield: [...s.aiBattlefield, perm('ai', 'one', 'Grizzly Bears', 'Creature — Bear', { power: '2', toughness: '2' })] };
    const done = settle(act(at, 'ai', cast(card, { targetCardId: seat })));
    expect(['player', 'ai2', 'ai3'].map(x => done[`${x}Life`])).toEqual(['player', 'ai2', 'ai3'].map(x => (x === seat ? 39 : 40)));
    const angel = s.ai2Battlefield[0].instanceId, hit = settle(act(at, 'ai', cast(card, { targetCardId: angel })));
    expect([hit.playerLife, hit.ai2Life, hit.ai3Life, hit.ai2Battlefield.find(c => c.instanceId === angel).damageMarked ?? hit.ai2Battlefield.find(c => c.instanceId === angel).damage]).toEqual([40, 40, 40, 1]);
  });
  it('goes to the opponent such damage is meant for', () => {
    const card = spell('Lightning Helix'), s = { ...board([card]), ai3Life: 3 };
    expect(generateDummyActions(s).actions.find(a => a.cardId === card.instanceId).targetCardId).toBe('ai3');
  });
});

describe('what the model is told', () => {
  const { s, checked } = asked('Beast Within'), forgot = cast(s.aiHand[0]);
  it('its turn is not given away: it is asked again and reads the reason', () => {
    const after = afterRun(NO_REFUSALS, 'ai:1:main1', { refused: [forgot], passed: true });
    expect([after.again, after.record.plays]).toEqual([true, [playKey(forgot)]]);
    expect(MODEL_ASKS.passed).toBeGreaterThan(0);
    const prompt = compileGameStatePrompt(s, null, { refusals: [refusalNote(checked.reason)] });
    expect(prompt).toContain('"Beast Within" needs a target and none was named. Pass targetCardId as one of: ');
    expect(prompt).toContain('or you add what its line asks for');
  });
  it('a response without a target is the pass it would come to, and the card stays in hand', () => {
    const dry = responseDryRun({ ...s, activePlayer: 'ai2', priorityPlayer: 'ai' }, [forgot], { tokensData: {} });
    expect(dry.acts).toBe(false);
    expect(dry.notes.join(' ')).toContain('needs a target and none was named');
  });
  it('the format says that a target is needed, for more than counterspells', () => {
    const prompt = compileGameStatePrompt(s, null);
    expect(prompt).toMatch(/"targetCardId": "id_of_its_one_target", \/\/ REQUIRED when the spell targets one thing/);
    expect(prompt).not.toMatch(/ONLY if casting a counterspell/);
  });
});

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-jobselect-224.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_js_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };

describe('job select', () => {
  it('compiles as the entry trigger that makes a 1/1 Hero and attaches; a named equip line is an equip', () => {
    const katana = card("Samurai's Katana", 'ai');
    expect(compileAbilities(katana).find(a => a.keyword === 'job select')).toMatchObject({ kind: 'triggered', trigger: 'When this Equipment enters',
      effects: [{ kind: 'token', power: 1, toughness: 1, subtype: 'Hero', attachSourceEquipment: true }] });
    expect(compileAbilities(katana).find(a => a.keyword === 'equip')).toMatchObject({ kind: 'activated', costs: [{ kind: 'mana', cost: expect.objectContaining({ generic: 5 }) }] });
  });

  it.each(SEATS)('%s casts Samurai\'s Katana: a Hero token wears it as a 3/3 trample haste Samurai', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const katana = card("Samurai's Katana", who);
    s[who + 'Hand'] = [katana]; s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 2 };
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: katana.instanceId }));
    const hero = done[who + 'Battlefield'].find(c => c.isToken);
    const eq = done[who + 'Battlefield'].find(c => c.name === "Samurai's Katana");
    expect(hero).toBeTruthy();
    expect(eq.attachedTo).toBe(hero.instanceId);
    const st = computeStatics(done);
    expect(effectiveStats(done, hero)).toMatchObject({ power: 3, toughness: 3 });
    expect(hasKeywordWithStatics(hero, 'trample', st) && hasKeywordWithStatics(hero, 'haste', st)).toBe(true);
    expect(effectiveTypeLine(hero, st)).toMatch(/Hero/);
    expect(effectiveTypeLine(hero, st)).toMatch(/Samurai/);
  });

  it('the Equipment re-equips with its named equip ability', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const chakrams = card("Dancer's Chakrams", 'ai2');
    const bears = card('Grizzly Bears', 'ai2');
    s.ai2Hand = [chakrams]; s.ai2Battlefield = [bears]; s.ai2ManaPool = { W: 1, U: 0, B: 0, R: 0, G: 0, C: 6 };
    let n = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: chakrams.instanceId }));
    const equip = compileAbilities(chakrams).find(a => a.keyword === 'equip');
    n = drain(act(n, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: chakrams.instanceId, abilityId: equip.id, targetCardId: bears.instanceId }));
    expect(n.ai2Battlefield.find(c => c.name === "Dancer's Chakrams").attachedTo).toBe(bears.instanceId);
    expect(effectiveStats(n, n.ai2Battlefield.find(c => c.instanceId === bears.instanceId))).toMatchObject({ power: 4, toughness: 4 });
  });
});

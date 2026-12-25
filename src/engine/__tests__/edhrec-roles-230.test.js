import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-roles-230.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { declareAttackers } from '../attackers';
import { computeStatics, effectiveStats } from '../statics';
import { runStateBasedActions } from '../sba';
import { hasKeywordWithStatics } from '../../services/rules';
import { wardCosts } from '../targeting';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ro_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 10 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const roles = (s, who) => (s[who + 'Battlefield'] || []).filter(c => /\bRole\b/.test(c.typeLine || ''));
const live = (s, id) => SEATS.map(seat => (s[seat + 'Battlefield'] || []).find(c => c.instanceId === id)).find(Boolean);
const stats = (s, id) => { const c = live(s, id); const { power, toughness } = effectiveStats(s, c); return `${power}/${toughness}`; };
const roleAtoms = name => compileAbilities(card(name, 'ai')).flatMap(a => [...(a.effects || []), ...(a.modes || []).flatMap(m => m.effects || [])]).filter(e => e.kind === 'roleToken');

describe('Role tokens', () => {
  it('compiles the Role sentences and refuses a Role that needs a second target', () => {
    expect(roleAtoms("Witch's Mark")).toMatchObject([{ role: 'wicked', target: 'creature you control', targetMin: 0 }]);
    expect(roleAtoms('Monstrous Rage')).toMatchObject([{ role: 'monster', attach: 'it' }]);
    expect(roleAtoms('Asinine Antics')).toMatchObject([{ role: 'cursed', each: { side: 'opponents' } }]);
    expect(roleAtoms('Diminisher Witch')).toMatchObject([{ role: 'cursed', target: 'creature an opponent controls' }]);
    expect(roleAtoms('Syr Armont, the Redeemer')).toMatchObject([{ role: 'monster', target: 'another creature you control' }]);
    expect(roleAtoms('Charming Scoundrel')).toMatchObject([{ role: 'wicked', target: 'creature you control' }]);
    for (const n of ['Shatter the Oath', "Eriette's Whisper", 'Cut In', 'Twisted Fealty']) expect(roleAtoms(n)).toEqual([]);
  });

  it.each(SEATS)('%s: Monstrous Rage makes its target a 5/3 trampler wearing a Monster Role', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const rage = card('Monstrous Rage', who), bears = card('Grizzly Bears', who);
    s[who + 'Hand'] = [rage]; s[who + 'Battlefield'] = [bears]; s[who + 'ManaPool'] = pool({ R: 1 });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: rage.instanceId, targetCardId: bears.instanceId }));
    expect(roles(done, who)).toMatchObject([{ name: 'Monster Role', isToken: true, attachedTo: bears.instanceId }]);
    expect(stats(done, bears.instanceId)).toBe('5/3');
    expect(hasKeywordWithStatics(live(done, bears.instanceId), 'trample', computeStatics(done))).toBe(true);
  });

  it.each(SEATS)('%s: a newer Role replaces the older one its controller has on that creature; another player\'s stays', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const treat = card('Royal Treatment', who), rage = card('Monstrous Rage', who), bears = card('Grizzly Bears', who);
    const theirs = { ...card('Grizzly Bears', other(who)), instanceId: `${other(who)}_wicked_${++seq}`, name: 'Wicked Role', typeLine: 'Token Enchantment — Aura Role',
      rulesText: 'Enchant creature\nEnchanted creature gets +1/+1.', keywords: ['Enchant'], isToken: true, power: null, toughness: null, attachedTo: bears.instanceId, enteredAt: 2 };
    s[who + 'Hand'] = [treat, rage]; s[who + 'Battlefield'] = [bears]; s[other(who) + 'Battlefield'] = [theirs]; s[who + 'ManaPool'] = pool({ G: 1, R: 1 });
    const royal = drain(act(s, who, { type: 'CAST_SPELL', cardId: treat.instanceId, targetCardId: bears.instanceId }));
    expect(roles(royal, who).map(c => c.name)).toEqual(['Royal Role']);
    expect(wardCosts(live(royal, bears.instanceId), computeStatics(royal))).toEqual([1]);
    const both = drain(act(royal, who, { type: 'CAST_SPELL', cardId: rage.instanceId, targetCardId: bears.instanceId }));
    expect(roles(both, who).map(c => c.name)).toEqual(['Monster Role']);
    expect(roles(both, other(who)).map(c => c.name)).toEqual(['Wicked Role']);
    expect(both.logHistory.some(l => /\[Role\] Token "Royal Role" is put into the graveyard/.test(l))).toBe(true);
    expect(stats(both, bears.instanceId)).toBe('6/4');
  });

  it.each(SEATS)('%s: Lord Skitter\'s Blessing puts a Wicked Role on its controller\'s creature; put into a graveyard, it drains each opponent 1', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const blessing = card("Lord Skitter's Blessing", who), bears = card('Grizzly Bears', who), bolt = card('Lightning Bolt', other(who));
    s[who + 'Hand'] = [blessing]; s[who + 'Battlefield'] = [bears]; s[who + 'ManaPool'] = pool({ B: 1, C: 1 });
    s[other(who) + 'Hand'] = [bolt]; s[other(who) + 'ManaPool'] = pool({ R: 1 });
    const marked = drain(act(s, who, { type: 'CAST_SPELL', cardId: blessing.instanceId }));
    expect(roles(marked, who)).toMatchObject([{ name: 'Wicked Role', attachedTo: bears.instanceId }]);
    expect(stats(marked, bears.instanceId)).toBe('3/3');
    const lives = Object.fromEntries(SEATS.map(p => [p, marked[p + 'Life']]));
    const boltTurn = { ...marked, priorityPlayer: other(who) };
    const done = drain(runStateBasedActions(drain(act(boltTurn, other(who), { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId }))));
    expect(live(done, bears.instanceId)).toBeUndefined();
    expect(roles(done, who)).toEqual([]);
    for (const p of SEATS) expect(done[p + 'Life']).toBe(lives[p] - (p === who ? 0 : 1));
  });

  it('Asinine Antics curses every creature the opponents control and none of the caster\'s', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const antics = card('Asinine Antics', 'ai2');
    const angel = card('Serra Angel', 'player'), bears = card('Grizzly Bears', 'ai3'), mine = card('Serra Angel', 'ai2');
    s.ai2Hand = [antics]; s.playerBattlefield = [angel]; s.ai3Battlefield = [bears]; s.ai2Battlefield = [mine]; s.ai2ManaPool = pool({ U: 2, C: 2 });
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: antics.instanceId }));
    expect(roles(done, 'ai2').map(c => c.attachedTo).sort()).toEqual([angel.instanceId, bears.instanceId].sort());
    expect(stats(done, angel.instanceId)).toBe('1/1');
    expect(stats(done, bears.instanceId)).toBe('1/1');
    expect(stats(done, mine.instanceId)).toBe('4/4');
  });

  it('Cursed Courtier curses itself as it enters; Syr Armont gives another creature a Monster Role', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const courtier = card('Cursed Courtier', 'ai3');
    s.ai3Hand = [courtier]; s.ai3ManaPool = pool({ W: 1, C: 2 });
    const done = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: courtier.instanceId }));
    expect(roles(done, 'ai3')).toMatchObject([{ name: 'Cursed Role', attachedTo: courtier.instanceId }]);
    expect(stats(done, courtier.instanceId)).toBe('1/1');

    const a = fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' });
    const armont = card('Syr Armont, the Redeemer', 'player'), bears = card('Grizzly Bears', 'player');
    a.playerHand = [armont]; a.playerBattlefield = [bears]; a.playerManaPool = pool({ G: 1, W: 1, C: 3 });
    const cast = act(a, 'player', { type: 'CAST_SPELL', cardId: armont.instanceId });
    const resolved = resolveScriptedItem(cast, cast.stack.at(-1)).state;
    const trigger = resolved.stack.at(-1);
    const aimed = drain({ ...resolved, stack: [...resolved.stack.slice(0, -1), { ...trigger, targetCardId: bears.instanceId }] });
    expect(roles(aimed, 'player')).toMatchObject([{ name: 'Monster Role', attachedTo: bears.instanceId }]);
    // The Role's +1/+1 and Syr Armont's own for an enchanted creature.
    expect(stats(aimed, bears.instanceId)).toBe('4/4');
  });
});

describe('Role tokens — attack grants', () => {
  const attackWith = (s, who, id) => drain(declareAttackers(s, who, [{ cardId: id, defender: other(who) }]).state);
  const wearing = (who, roleName, text, hostExtra = {}) => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'beginCombat' });
    const bears = card('Grizzly Bears', who, hostExtra);
    const role = { instanceId: `${who}_role_${++seq}`, owner: who, name: roleName, typeLine: 'Token Enchantment — Aura Role', rulesText: `Enchant creature\n${text}`,
      keywords: ['Enchant'], isToken: true, power: null, toughness: null, manaCost: '', cmc: 0, colors: [], attachedTo: bears.instanceId, enteredAt: 2 };
    s[who + 'Battlefield'] = [bears, role];
    s[who + 'Library'] = [card('Forest', who), card('Island', who)];
    return { s, bears };
  };
  const YOUNG_HERO = 'Enchanted creature has "Whenever this creature attacks, if its toughness is 3 or less, put a +1/+1 counter on it."';

  it.each(SEATS)('%s: a Young Hero Role puts a +1/+1 counter on its attacker while its toughness is 3 or less', who => {
    const { s, bears } = wearing(who, 'Young Hero Role', YOUNG_HERO);
    const once = attackWith(s, who, bears.instanceId);
    expect(live(once, bears.instanceId).counters?.['+1/+1']).toBe(1);
    const { s: big, bears: bigBears } = wearing(who, 'Young Hero Role', YOUNG_HERO, { counters: { '+1/+1': 2 } });
    const none = attackWith(big, who, bigBears.instanceId);
    expect(live(none, bigBears.instanceId).counters?.['+1/+1']).toBe(2);
  });

  it('a Sorcerer Role scries 1 when its creature attacks', () => {
    const { s, bears } = wearing('ai', 'Sorcerer Role', 'Enchanted creature gets +1/+1 and has "Whenever this creature attacks, scry 1."');
    const done = attackWith(s, 'ai', bears.instanceId);
    expect(done.logHistory.some(l => /scr(y|ies)/i.test(l))).toBe(true);
    expect(stats(done, bears.instanceId)).toBe('3/3');
  });
});

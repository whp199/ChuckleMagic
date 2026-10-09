// EDHREC cluster 437 — Zul Ashur, Lich Lord: "{T}: You may cast target Zombie
// creature card from your graveyard this turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-zul-437.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_zl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe('Zul Ashur, Lich Lord (EDHREC cluster 437)', () => {
  it.each(ENGINE)('%s: the window opens on a Zombie creature card in the graveyard, never the Grizzly Bears', who => {
    const zul = card('Zul Ashur, Lich Lord', who), ghoul = card('Diregraf Ghoul', who), bears = card('Grizzly Bears', who);
    const ability = compileAbilities(zul).find(a => a.kind === 'activated');
    const done = act(table(who, { [who + 'Battlefield']: [zul], [who + 'Graveyard']: [bears, ghoul] }), who, { type: 'ACTIVATE_ABILITY', cardId: zul.instanceId, abilityId: ability.id });
    const yard = done[who + 'Graveyard'];
    expect(yard.find(c => c.instanceId === ghoul.instanceId)?.castPermission?.zone).toBe('graveyard');
    expect(yard.find(c => c.instanceId === bears.instanceId)?.castPermission).toBeUndefined();
    // No Zombie card: nothing opens.
    const none = act(table(who, { [who + 'Battlefield']: [card('Zul Ashur, Lich Lord', who)], [who + 'Graveyard']: [card('Grizzly Bears', who)] }), who,
      { type: 'ACTIVATE_ABILITY', cardId: zul.instanceId, abilityId: ability.id });
    expect(none[who + 'Graveyard'].some(c => c.castPermission)).toBe(false);
  });

  it('the human is offered only the Zombie creature cards', () => {
    const zul = card('Zul Ashur, Lich Lord', 'player'), ghoul = card('Diregraf Ghoul', 'player'), bears = card('Grizzly Bears', 'player');
    const ability = compileAbilities(zul).find(a => a.kind === 'activated');
    const s = { ...table('player', { playerBattlefield: [zul], playerGraveyard: [bears, ghoul],
      stack: [{ instanceId: 'stack_zul', controller: 'player', card: { name: 'Zul Ashur, Lich Lord', isAbility: true, originalCard: zul, ability, rulesText: ability.effectText } }] }),
      seats: { ...fourSeatState().seats, player: { kind: 'human' } } };
    const asked = resolveScriptedItem(s, s.stack[0], {});
    expect(asked.requests?.[0]?.candidateIds).toEqual([ghoul.instanceId]);
  });
});

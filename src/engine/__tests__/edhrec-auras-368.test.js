import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-auras-368.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { declareAttackers } from '../attackers';
import { stackPendingUntapTriggers } from '../events';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_au_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const library = (who, n = 5) => Array.from({ length: n }, () => card('Island', who));
const live = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const plus = c => Number(c?.counters?.['+1/+1'] || 0);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const attack = (who, others, attackers) => drain(declareAttackers(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [...others, ...attackers] }), who,
  attackers.map(a => ({ cardId: a.instanceId, defender: foesOf(who)[0] }))).state);

describe('the Auras (EDHREC cluster 368)', () => {
  it.each(ENGINE)("%s: Pemmin's Aura gives its creature flying, and shroud, until end of turn", who => {
    const bears = card('Grizzly Bears', who), aura = card("Pemmin's Aura", who, { attachedTo: bears.instanceId });
    const s = board(who, { [who + 'Battlefield']: [bears, aura], [who + 'ManaPool']: pool({ U: 2 }) });
    const grant = kw => activatableAbilities(aura, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'hostPumpGrant' && a.effects[0].keywords.includes(kw));
    const act = (st, kw) => drain(fromView(applyAiAction(viewFor(st, who), swapAction({ type: 'ACTIVATE_ABILITY', cardId: aura.instanceId, abilityId: grant(kw).id }, who, 'ai')).state, who));
    const flying = act(s, 'flying');
    expect(hasKeywordWithStatics(live(flying, who, bears), 'flying', computeStatics(flying))).toBe(true);
    const both = act(flying, 'shroud');
    expect(hasKeywordWithStatics(live(both, who, bears), 'shroud', computeStatics(both))).toBe(true);
  });

  it.each(ENGINE)("%s: Light of Promise puts counters on its creature as its controller gains life, not an opponent", who => {
    const [foe] = foesOf(who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [bears, card('Light of Promise', who, { attachedTo: bears.instanceId })] });
    const gained = drain(applyMutations(s, [{ type: 'CHANGE_LIFE', target: who, amount: 3 }], who, { forceStackTriggers: true }));
    expect(plus(live(gained, who, bears))).toBe(3);
    const theirs = drain(applyMutations(s, [{ type: 'CHANGE_LIFE', target: foe, amount: 3 }], foe, { forceStackTriggers: true }));
    expect(plus(live(theirs, who, bears))).toBe(0);
  });

  it.each(ENGINE)('%s: Well Rested: its creature untapping gives two counters, 2 life and a card, once each turn', who => {
    const bears = card('Grizzly Bears', who, { tapped: true });
    const s = board(who, { [who + 'Battlefield']: [bears, card('Well Rested', who, { attachedTo: bears.instanceId })], [who + 'Library']: library(who), [who + 'Hand']: [] });
    const untap = st => drain(stackPendingUntapTriggers(applyMutations(st, [{ type: 'TAP_UNTAP_CARD', cardId: bears.instanceId, tapped: false }], who, { forceStackTriggers: true })));
    const once = untap(s);
    expect(plus(live(once, who, bears))).toBe(2);
    expect(once[who + 'Life']).toBe(42);
    expect(once[who + 'Hand']).toHaveLength(1);
    const retap = applyMutations(once, [{ type: 'TAP_UNTAP_CARD', cardId: bears.instanceId, tapped: true }], who);
    const twice = untap(retap);
    expect(plus(live(twice, who, bears))).toBe(2);
    expect(twice[who + 'Hand']).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Idolized pumps its creature attacking alone by the nonland permanents its controller controls', who => {
    const bears = card('Grizzly Bears', who), idol = card('Idolized', who, { attachedTo: bears.instanceId });
    const alone = attack(who, [idol, card('Sol Ring', who), card('Forest', who)], [bears]);
    // Grizzly Bears, Idolized and Sol Ring: three nonland permanents.
    expect(effectiveStats(alone, live(alone, who, bears))).toMatchObject({ power: 5, toughness: 5 });
    const pair = card('Grizzly Bears', who), partner = card('Hill Giant', who);
    const together = attack(who, [card('Idolized', who, { attachedTo: pair.instanceId })], [pair, partner]);
    expect(effectiveStats(together, live(together, who, pair))).toMatchObject({ power: 2, toughness: 2 });
  });

  it.each(ENGINE)("%s: Martial Impetus pumps the other attackers when its creature attacks", who => {
    const host = card('Grizzly Bears', who), giant = card('Hill Giant', who), wurm = card('Craw Wurm', who);
    const s = attack(who, [card('Martial Impetus', who, { attachedTo: host.instanceId })], [host, giant, wurm]);
    expect(effectiveStats(s, live(s, who, giant))).toMatchObject({ power: 4, toughness: 4 });
    expect(effectiveStats(s, live(s, who, wurm))).toMatchObject({ power: 7, toughness: 5 });
    // The enchanted creature: its Aura's static +1/+1, and not its own trigger's.
    expect(effectiveStats(s, live(s, who, host))).toMatchObject({ power: 3, toughness: 3 });
  });
});

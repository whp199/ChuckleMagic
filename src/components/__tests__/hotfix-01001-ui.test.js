// 0.100.1 hotfix — regression coverage for all 8 UI / human-play bugs +
// splice reserved-cost parity in src/components/ (Tabletop.jsx,
// ManaPaymentModal.jsx, SeatLane.jsx, AttachmentFan.jsx).

import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import AttachmentFan from '../AttachmentFan';
import ManaPaymentModal from '../ManaPaymentModal';
import { cardMenuModel } from '../cardMenuModel';
import { canCastNow, parseManaCost } from '../../services/rules';
import { resolveScriptedItem, advancePendingSplice } from '../../engine/resolution';
import { completeLibraryEntry } from '../../engine/libraryEntry';
import { twoSeatState, perm, basic } from '../../engine/__tests__/deckd.fixture';

const h = React.createElement;
const dir = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(`${dir}/${name}`, 'utf8');
const code = (text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');

const TABLETOP_RAW = read('Tabletop.jsx');
const TABLETOP = code(TABLETOP_RAW);
const MANA_MODAL = code(read('ManaPaymentModal.jsx'));
const SEAT_LANE = code(read('SeatLane.jsx'));

const sliceBetween = (src, startMarker, endMarker) => {
  const from = src.indexOf(startMarker);
  expect(from, `marker ${startMarker}`).toBeGreaterThan(-1);
  const to = endMarker ? src.indexOf(endMarker, from + startMarker.length) : src.length;
  expect(to, `end marker ${endMarker}`).toBeGreaterThan(from);
  return src.slice(from, to);
};

describe('0.100.1 #1 — sequential CostChoiceModal prompts remount cleanly via keys', () => {
  it('keys both castCostChoice and abilityCostChoice CostChoiceModal instances per step', () => {
    const castBlock = sliceBetween(
      TABLETOP,
      "castCostChoice && ['sacrifice', 'tap', 'evidence', 'awaken', 'mutate', 'splice', 'spliceCost', 'behold'].includes(castCostChoice.mode)",
      "castCostChoice && ['discard', 'exile', 'pitch'].includes(castCostChoice.mode)"
    );
    expect(castBlock).toContain('<CostChoiceModal');
    expect(castBlock).toContain('key={`${tableGenRef.current}:${castCostChoice.mode}:${castCostChoice.card?.instanceId || \'\'}:${castCostChoice.spliceState?.idx ?? \'\'}:${castCostChoice.spliceState?.step ?? \'\'}:${castCostChoice.addlChoice?.sacrificeIds?.length ?? 0}:');

    const abilityBlock = sliceBetween(
      TABLETOP,
      '{abilityCostChoice && (',
      '{tokenCreatorOpen && ('
    );
    expect(abilityBlock).toContain('<CostChoiceModal');
    expect(abilityBlock).toContain('key={`${tableGenRef.current}:${abilityCostChoice.card?.instanceId || \'\'}:${abilityCostChoice.needIndex ?? 0}:${abilityCostChoice.need?.atom?.kind || \'\'}`}');
  });
});

describe('0.100.1 #2 — castWithPayment strips stale spliced stamp from castCard', () => {
  it('deletes castCard.spliced before creating the stack item', () => {
    const castBody = sliceBetween(TABLETOP, 'const castWithPayment = (card, opts = {}) => {', 'const stackItem = {');
    expect(castBody).toContain('delete castCard.spliced;');
  });
});

describe('0.100.1 #3 — splicePending & resumed splice UI requests survive across all interactive resolution channels', () => {
  it('engine + Tabletop contract: Reach Through Mists + Through the Breach preserves drawn card and splicePending; Kodama\'s Reach + Through the Breach parks pendingSplice.request', () => {
    const reach = perm('player', 'reach', 'Reach Through Mists', 'Instant — Arcane', {
      manaCost: '{U}', rulesText: 'Draw a card.'
    });
    const breach = perm('player', 'breach', 'Through the Breach', 'Instant — Arcane', {
      manaCost: '{4}{R}',
      rulesText: 'You may put a creature card from your hand onto the battlefield. That creature gains haste. Sacrifice that creature at the beginning of the next end step.\nSplice onto Arcane {2}{R}{R}'
    });
    const bear = perm('player', 'bear', 'Grizzly Bears', 'Creature — Bear', { manaCost: '{1}{G}', power: '2', toughness: '2' });
    const drawn = perm('player', 'drawn', 'Llanowar Elves', 'Creature — Elf Druid', { manaCost: '{G}', power: '1', toughness: '1' });

    const splicedBreach = {
      cardId: breach.instanceId,
      name: breach.name,
      manaCost: breach.manaCost,
      typeLine: breach.typeLine,
      rulesText: breach.rulesText
    };
    const item = {
      instanceId: 'stack_reach',
      controller: 'player',
      card: reach,
      spliced: [splicedBreach]
    };
    const state = twoSeatState({
      activePlayer: 'player',
      priorityPlayer: 'player',
      currentPhase: 'main1',
      playerHand: [bear, breach],
      playerLibrary: [drawn],
      stack: [item]
    });

    const probe = resolveScriptedItem(state, item, {});
    expect(probe.handled).toBe(true);
    expect(probe.requests?.[0]?.type).toBe('cardPick');
    expect(probe.splicePending).toMatchObject({ nextIndex: 2, controller: 'player' });
    // Part 0's drawn card is preserved on probe.state (not discarded when part 1 asks for UI input)
    expect(probe.state.playerHand.map(c => c.instanceId)).toContain(drawn.instanceId);

    // Kodama's Reach (search) + Through the Breach (cardPick) resumed through completeLibraryEntry + advancePendingSplice
    const kodama = perm('player', 'kodama', "Kodama's Reach", 'Sorcery — Arcane', {
      manaCost: '{2}{G}',
      rulesText: 'Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.'
    });
    const forest = basic('player', 'f1', 'Forest', 'G');
    const island = basic('player', 'i1', 'Island', 'U');
    const kItem = {
      instanceId: 'stack_kodama',
      controller: 'player',
      card: kodama,
      spliced: [splicedBreach]
    };
    const kState = twoSeatState({
      activePlayer: 'player',
      priorityPlayer: 'player',
      currentPhase: 'main1',
      playerHand: [bear, breach],
      playerLibrary: [forest, island],
      stack: [kItem]
    });
    const kProbe = resolveScriptedItem(kState, kItem, {});
    expect(kProbe.handled).toBe(true);
    expect(kProbe.requests?.[0]?.type).toBe('search');
    expect(kProbe.splicePending).toMatchObject({ nextIndex: 1, controller: 'player' });

    const afterSearch = completeLibraryEntry(
      { ...kState, stack: [], isSearchingLibrary: true, pendingSplice: kProbe.splicePending },
      {
        assignments: { battlefield: [forest], hand: [island] },
        newLibrary: [],
        request: {
          card: kodama,
          newStack: [],
          slotConfig: kProbe.requests[0].slotConfig,
          sourceCardName: kodama.name,
          deferSpellDisposal: true
        },
        controller: 'player'
      },
      { deferSpellDisposal: true }
    );
    // Resumed Through the Breach parks its cardPick request on pendingSplice.request
    // and host Kodama's Reach is NOT disposed prematurely while splice is still active.
    expect(afterSearch.pendingSplice?.request?.type).toBe('cardPick');
    expect(afterSearch.playerGraveyard.some(c => c.instanceId === kodama.instanceId)).toBe(false);

    // Once Tabletop consumes .request and the cardPick finishes, advancePendingSplice disposes host once.
    const cleared = { ...afterSearch, pendingSplice: { item: afterSearch.pendingSplice.item, nextIndex: afterSearch.pendingSplice.nextIndex, controller: 'player' } };
    const done = advancePendingSplice(cleared, {});
    expect(done.pendingSplice).toBeNull();
    expect(done.playerGraveyard.filter(c => c.instanceId === kodama.instanceId)).toHaveLength(1);
  });

  it('Tabletop opens pendingSplice.request via a hook placed before early returns and delegates priority/autosave gates', () => {
    const earlyReturnIdx = TABLETOP.indexOf('if (!gameState) return <div');
    const spliceEffectIdx = TABLETOP.indexOf('const ps = gameState?.pendingSplice;');
    expect(earlyReturnIdx).toBeGreaterThan(-1);
    expect(spliceEffectIdx).toBeGreaterThan(-1);
    expect(spliceEffectIdx).toBeLessThan(earlyReturnIdx);

    const pendingDecision = sliceBetween(TABLETOP, 'const pendingDecisionOf = (s) =>', 'const finishSpliceIfIdle =');
    expect(pendingDecision).toContain('hasPendingSlot(s)');

    const safeToSave = sliceBetween(TABLETOP, 'const isSafeToSave = ', 'useEffect(() => {\n    if (!isSafeToSave)');
    expect(safeToSave).toContain('canRestorePendingRequests(gameState)');
  });

  it('openResolutionRequest preserves activeSplicePending and defers disposal across every interactive request channel', () => {
    const opener = sliceBetween(TABLETOP, 'const openResolutionRequest = (initialRequest, {', 'openResolutionRequestRef.current = openResolutionRequest;');
    expect(opener).toContain('fromPendingSplice');
    expect(opener).toContain('st?.pendingSplice?.request === initialRequest');
    expect(opener).toContain('liveProbe?.state || probeState || prev');

    for (const branch of [
      "initialRequest.type === 'modal'",
      "initialRequest.type === 'keepSacrifice'",
      "initialRequest.type === 'cardPick'",
      "initialRequest.type === 'payGate'",
      "initialRequest.type === 'mayGate'",
      "initialRequest.type === 'lookPick'",
      "initialRequest.type === 'search' || initialRequest.type === 'fetchSearch'",
      "initialRequest.type === 'graveyardPick'",
      "initialRequest.type === 'choosePlayer'",
      "initialRequest.type === 'chooseOne' && initialRequest.resumeKey",
      "initialRequest.type === 'chooseOne'",
      "initialRequest.type === 'reorderTop'",
      "initialRequest.type === 'brainstorm'"
    ]) {
      expect(opener, `openResolutionRequest handles ${branch}`).toContain(branch);
    }

    // Every non-search interactive channel carries pendingSplice and defers disposal
    expect((opener.match(/pendingSplice: activeSplicePending/g) || []).length).toBeGreaterThanOrEqual(12);
    expect((opener.match(/deferSpellDisposal:/g) || []).length).toBeGreaterThanOrEqual(5);
  });

  it('all interactive resolution completion handlers forward deferSpellDisposal and invoke finishSpliceIfIdle', () => {
    const libSearch = sliceBetween(TABLETOP, 'const handleCompleteLibrarySearch = ', 'const pendingDiscard =');
    expect(libSearch).toContain("'deferSpellDisposal'");
    expect(libSearch).toContain('librarySearch.deferSpellDisposal ? { deferSpellDisposal: true } : {}');
    expect((libSearch.match(/finishSpliceIfIdle\(/g) || []).length).toBeGreaterThanOrEqual(2);

    const handlers = [
      ['handleAsEntersChoice', 'const manualMill ='],
      ['handleCompiledLookChoice', 'const modalTargetZoneFor ='],
      ['handleCompleteDiscard', 'const handleCompleteCastModal ='],
      ['handleCompleteMayGate', 'const handleCompletePayGate ='],
      ['handleCompletePayGate', 'const handleCompleteKeepSacrifice ='],
      ['handleCompleteKeepSacrifice', 'const handleCompleteCardPick ='],
      ['handleCompleteCardPick', 'const handleCompleteModalChoice ='],
      ['handleCompleteModalChoice', 'const handleCompleteChoicePrompt ='],
      ['handleCompleteChoicePrompt', 'const handleCompleteReorderTop ='],
      ['handleCompleteReorderTop', 'const handleCompleteBrainstorm ='],
      ['handleCompleteBrainstorm', 'const handlePlayerPlayLand ='],
      ['handleLandChoice', 'const activeTaxRequest ='],
      ['handleReanimatePickClose', 'const declareSolveCtxFor =']
    ];
    for (const [name, next] of handlers) {
      const body = sliceBetween(TABLETOP, `const ${name} = `, next);
      expect(body, `${name} resumes pending splice`).toContain('finishSpliceIfIdle(');
    }

    const brainstormBody = sliceBetween(TABLETOP, 'const handleCompleteBrainstorm = ', 'const handlePlayerPlayLand =');
    expect(brainstormBody).toContain('if (!brainstormState.deferSpellDisposal)');

    const reorderBody = sliceBetween(TABLETOP, 'const handleCompleteReorderTop = ', 'const handleCompleteBrainstorm =');
    expect(reorderBody).toContain('req.deferSpellDisposal ? { deferSpellDisposal: true } : {}');

    const modalBody = sliceBetween(TABLETOP, 'const handleCompleteModalChoice = ', 'const handleCompleteChoicePrompt =');
    expect(modalBody).toContain('pending.deferSpellDisposal ? { deferSpellDisposal: true } : {}');
  });
});

describe('0.100.1 #4 & #5 — handlePlayerCastCommander handles offeringOnly/sneakOnly, Command Zone Offering, and {X} commanders', () => {
  it('canCastNow returns offeringOnly: true for a Kamigawa Patron commander on an opponent\'s turn when controlling a matching creature', () => {
    const patron = perm('player', 'patron', 'Patron of the Moon', 'Legendary Creature — Spirit', {
      manaCost: '{5}{U}{U}', power: '5', toughness: '4', isCommander: true,
      rulesText: 'Moonfolk offering (You may cast this spell any time you could cast an instant by sacrificing a Moonfolk and paying the difference in mana costs between this and the sacrificed Moonfolk. Mana cost includes color.)\nFlying'
    });
    const moonfolk = perm('player', 'mf', 'Meloku the Clouded Mirror', 'Legendary Creature — Moonfolk Wizard', {
      manaCost: '{4}{U}', power: '2', toughness: '4'
    });
    const oppTurn = twoSeatState({
      activePlayer: 'ai',
      priorityPlayer: 'player',
      currentPhase: 'main1',
      playerBattlefield: [moonfolk]
    });
    expect(canCastNow(patron, oppTurn, 'player')).toMatchObject({ ok: true, offeringOnly: true });
    expect(canCastNow({ ...patron, offered: false }, oppTurn, 'player').ok).toBe(false);
    expect(canCastNow({ ...patron, offered: true }, oppTurn, 'player')).toMatchObject({ ok: true, reason: null });
  });

  it('handlePlayerCastCommander checks timing.sneakOnly, timing.offeringOnly, Offering sacrifice flow, and cost.x > 0', () => {
    const body = sliceBetween(TABLETOP, 'const handlePlayerCastCommander = ', 'const handleManaPaymentConfirm = ');
    expect(body).toContain('if (timing.sneakOnly)');
    expect(body).toContain('const offering = offeringOf(cmd);');
    expect(body).toContain('if (timing.offeringOnly)');
    expect(body).toContain("setEvokeChoice({ keyword: 'offering', card: cmd, cost: previewCost, from: offering.type, commanderCast });");
    expect(body).toContain("mode: 'sacrifice', card: cmd, commanderCast, addlChoice,");
    expect(body).toContain('addlChoice?.sacrificeIds ? { sacrificeIds: addlChoice.sacrificeIds } : null');
    expect(body).toContain('if (cost.x > 0 || !payment.ok || cost.phyrexian?.length');
    expect(body).toContain('reasonHint: cost.x > 0 ? null : payment.reason');
    expect(body).toContain('castWithPayment(cmd, { isCommander: true, payment, cost, addlChoice });');

    // evokeChoice routes offering back with { offered: ... } rather than { mutating: ... }
    expect(TABLETOP).toContain("c.keyword === 'offering' ? { offered: true } : { mutating: true }");
    expect(TABLETOP).toContain("c.keyword === 'offering' ? { offered: false } : { mutating: false }");
    expect(TABLETOP).toContain("c.keyword === 'offering' ? { offered: chosen } : { mutating: chosen }");

    // handleCompleteCastCost routes commander offering sacrifice back to handlePlayerCastCommander
    const completeCost = sliceBetween(TABLETOP, 'const handleCompleteCastCost = ', 'const handleChooseAdditionalCost = ');
    expect(completeCost).toContain("if (choice.mode === 'sacrifice' && choice.commanderCast)");

    // castWithPayment preserves xValue on commander stackItem.card
    const castBody = sliceBetween(TABLETOP, 'const castWithPayment = (card, opts = {}) => {', 'setGameState(prev => {');
    expect(castBody).toContain('card: isCommander ? { ...castCard, xValue } :');
  });
});

describe('0.100.1 #6 — ManaPaymentModal & handleManaPaymentConfirm preserve exact xValue (life-X, {X}, non-X)', () => {
  it('ManaPaymentModal hides X input when baseCost.x === 0, renders it when baseCost.x > 0, and emits 0 when baseCost.x === 0', () => {
    const swamp = basic('player', 's1', 'Swamp', 'B');
    const deluge = perm('player', 'deluge', 'Toxic Deluge', 'Sorcery', {
      manaCost: '{2}{B}',
      rulesText: 'As an additional cost to cast this spell, pay X life.\nAll creatures get -X/-X until end of turn.'
    });
    const mikaeus = perm('player', 'mik', 'Mikaeus, the Lunarch', 'Legendary Creature — Human Cleric', {
      manaCost: '{X}{W}', power: '0', toughness: '0'
    });

    const delugeHtml = renderToStaticMarkup(h(ManaPaymentModal, {
      card: deluge,
      baseCost: parseManaCost('{2}{B}'),
      pool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
      sources: [swamp],
      solveCtx: { battlefield: [swamp] },
      onConfirm: () => {},
      onCancel: () => {}
    }));
    expect(delugeHtml).not.toContain('Choose X:');

    const mikaeusHtml = renderToStaticMarkup(h(ManaPaymentModal, {
      card: mikaeus,
      baseCost: parseManaCost('{X}{W}'),
      pool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
      sources: [basic('player', 'p1', 'Plains', 'W')],
      solveCtx: { battlefield: [] },
      onConfirm: () => {},
      onCancel: () => {}
    }));
    expect(mikaeusHtml).toContain('Choose X:');

    // Confirm callback must emit 0 whenever baseCost.x === 0 (never default xValue = 1)
    expect(MANA_MODAL).toContain('onClick={() => attempt.ok && onConfirm(attempt, baseCost.x > 0 ? xValue : 0)}');
  });

  it('handleManaPaymentConfirm preserves addlChoice.xLife for life-X spells and 0 for non-X spells', () => {
    const confirmBody = sliceBetween(TABLETOP, 'const handleManaPaymentConfirm = (paymentSolution, xValue) => {', 'const multiTargetSpecFor = ');
    expect(confirmBody).toContain('const resolvedX = cost?.x > 0');
    expect(confirmBody).toContain('Number.isFinite(Number(manaPayment.addlChoice?.xLife)) ? Number(manaPayment.addlChoice.xLife) : 0');
    expect(confirmBody).toContain('xValue: resolvedX');
    expect(confirmBody).toContain('manaPayment.boundXValue ?? (cost?.x > 0 ? Math.max(0, Number(xValue) || 0) : 0)');
  });
});

describe('0.100.1 #7 — Overload flags survive ManaPaymentModal and click-to-target', () => {
  it('passes isOverloaded through setManaPayment & handleManaPaymentConfirm and skipOverload through click-to-target', () => {
    const execBody = sliceBetween(TABLETOP, 'const executeCastSpell = ', 'const playerSolveCtx = ');
    const manaSetCalls = execBody.match(/setManaPayment\(\{[\s\S]*?\}\);/g) || [];
    expect(manaSetCalls).toHaveLength(2);
    for (const call of manaSetCalls) expect(call).toContain('isOverloaded');

    expect(execBody).toContain('setTargeting({ card, isKicked, addlChoice, isOverloaded, skipOverload });');

    const confirmBody = sliceBetween(TABLETOP, 'const handleManaPaymentConfirm = (paymentSolution, xValue) => {', 'const multiTargetSpecFor = ');
    expect(confirmBody).toContain('isOverloaded = false');
    expect(confirmBody).toContain('castWithPayment(card, { isKicked, isCommander, payment: paymentSolution, cost, xValue: resolvedX, explicitTargetId, isOverloaded,');

    const completeTargetingBody = sliceBetween(TABLETOP, 'const completeTargeting = (t, targetCard) => {', 'const advanceModalTargeting = ');
    expect(completeTargetingBody).toContain('executeCastSpell(card, isKicked, targetCard.instanceId, addlChoice, { isOverloaded, skipOverload });');

    const handleTargetBody = sliceBetween(TABLETOP, 'const handleTargetSelected = ', 'const isPlayerCommanderCard = ');
    expect(handleTargetBody).toContain('executeCastSpell(card, isKicked, targetCard.instanceId, addlChoice, { isOverloaded, skipOverload });');
  });
});

describe('0.100.1 #8 — human Auras/Equipment attached to opponents\' permanents keep their card menu (Aura Swap)', () => {
  it('AttachmentFan enables cardProps only for viewer-controlled attachments on an opponent\'s creature, and cardMenuModel exposes Aura Swap', () => {
    const aiBear = perm('ai', 'ai_bear', 'Grizzly Bears', 'Creature — Bear', { power: '2', toughness: '2' });
    const arcanumWings = perm('player', 'wings', 'Arcanum Wings', 'Enchantment — Aura', {
      manaCost: '{1}{U}',
      rulesText: 'Enchant creature\nEnchanted creature has flying.\nAura swap {2}{U} ({2}{U}: Exchange this Aura with an Aura card in your hand.)',
      attachedTo: aiBear.instanceId,
      attachedToName: aiBear.name
    });
    const aiAura = perm('ai', 'ai_aura', 'Rancor', 'Enchantment — Aura', {
      manaCost: '{G}',
      rulesText: 'Enchant creature\nEnchanted creature gets +2/+0 and has trample.',
      attachedTo: aiBear.instanceId,
      attachedToName: aiBear.name
    });
    const handAura = perm('player', 'conscription', 'Eldrazi Conscription', 'Kindred Enchantment — Eldrazi Aura', {
      manaCost: '{8}', rulesText: 'Enchant creature\nEnchanted creature gets +10/+10 and has trample and annihilator 2.'
    });

    const state = twoSeatState({
      activePlayer: 'player',
      priorityPlayer: 'player',
      currentPhase: 'main1',
      aiBattlefield: [aiBear, aiAura],
      playerBattlefield: [arcanumWings, basic('player', 'i1', 'Island', 'U'), basic('player', 'i2', 'Island', 'U'), basic('player', 'i3', 'Island', 'U')],
      playerHand: [handAura]
    });

    // cardMenuModel exposes Aura Swap for player's Arcanum Wings attached to AI's creature
    const menu = cardMenuModel(state, { card: arcanumWings, zone: 'battlefield', seat: 'player' });
    const items = menu.sections.flatMap(s => s.items);
    const swapItem = items.find(i => /aura swap/i.test(`${i.label} ${i.detail || ''} ${i.title || ''}`));
    expect(swapItem).toBeTruthy();
    expect(swapItem.reason).toBeNull();

    // AttachmentFan calls cardProps ONLY for player's Arcanum Wings, NOT for AI's Rancor
    const cardPropsSpy = vi.fn(() => ({
      onClick: () => {},
      onTapToggle: () => {},
      onActivateAbility: () => {},
      menuContext: () => ({ state, sandbox: false }),
      sandbox: false
    }));
    renderToStaticMarkup(h(AttachmentFan, {
      host: aiBear,
      attached: [arcanumWings, aiAura],
      fanned: true,
      onToggle: () => {},
      onHover: () => {},
      targeting: null,
      onTarget: () => {},
      sideOf: (c) => (c.instanceId === arcanumWings.instanceId ? 'player' : 'ai'),
      ownSeat: 'player',
      cardProps: cardPropsSpy
    }));
    expect(cardPropsSpy).toHaveBeenCalledTimes(1);
    expect(cardPropsSpy).toHaveBeenCalledWith(arcanumWings);

    // SeatLane always passes ownSeat={mine ? seatId : 'player'} and binds cardProps to ownerSeat
    const fanBlock = sliceBetween(SEAT_LANE, '<AttachmentFan', '/>');
    expect(fanBlock).toContain("ownSeat={mine ? seatId : 'player'}");
    expect(fanBlock).toContain("const ownerSeat = mine ? seatId : 'player';");
    expect(fanBlock).toContain('handlers.battlefieldCardAction(c, action, ownerSeat)');
    expect(fanBlock).toContain('handlers.tapToggle(id, ownerSeat)');
  });
});

describe('0.100.1 parity — Tabletop reserves host additional costs & spliced costs against each other', () => {
  it('passes host reserved costs into validateAndPlanSplices in executeCastSpell and castWithPayment, and excludes spliced picks from host candidate pools', () => {
    const execBody = sliceBetween(TABLETOP, 'const executeCastSpell = ', 'const playerSolveCtx = ');
    expect(execBody).toContain('validateAndPlanSplices(card, state, \'player\', { splices: card.spliced }, { autoFill: false, reserved: hostReserved })');
    expect(execBody).toContain('!spUsedPerm.has(c.instanceId)');
    expect(execBody).toContain('!spUsedTap.has(c.instanceId)');
    expect(execBody).toContain('!spUsedExile.has(c.instanceId)');
    expect(execBody).toContain('!spUsedDiscard.has(c.instanceId)');

    const castBody = sliceBetween(TABLETOP, 'const castWithPayment = (card, opts = {}) => {', 'const executeCastSpell = ');
    expect(castBody).toContain('validateAndPlanSplices(card, prev, \'player\', { splices: card.spliced }, { payment, autoFill: false, reserved: spReserved })');
    expect(castBody).toContain('reservedExileIds:[...exileChoice.ids,...(spPlan?.reservedExileIds||[])]');

    const solveCtxBody = sliceBetween(TABLETOP, 'const playerSolveCtx = ', 'const handlePlayerCastCommander = ');
    expect(solveCtxBody).toContain('spell?.spliced?.flatMap(s=>s.exileIds||[])');
  });
});

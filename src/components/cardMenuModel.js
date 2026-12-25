// The card menu (0.28.0): what the human can do with ONE card, here, now.
//
// Reported: "the tiny little menu when clicking a card — tap, attack, etc —
// is ugly and doesn't respect context." It was a row of 14px icons drawn
// inside the card, so it shrank with every lane's scale, and it offered the
// same row everywhere: Attack and Block on a creature in a main phase, Tap on
// an opponent's land, and the table's manual tools (+1/+1 counter, return to
// hand, exile, destroy, discard) with the rules enforced.
//
// The model asks the questions the click handlers ask — the land drop, the
// cast timing, an ability's costs and window, the declare steps — so the
// menu offers what a click would do, and says why when something it would
// normally offer cannot be done right now. What never applies here is left
// out: combat actions outside their step, anything on another seat's card,
// and the manual tools, which belong to sandbox mode (where the handlers skip
// their checks, so nothing is disabled either).
//
// 0.101 — and to a player working out one effect by hand (`byHand`,
// ByHandPanel.jsx): the same tools on every card, while the rules stay on for
// everything else in the menu.
//
// Pure: the state and the card's place in, sections of items out. Each item
// names an action (`action.type`); CardWidget's menu maps the type to the
// handler it was given and drops an item whose handler it does not have.

import { zoneKey, seatIsHuman, isEliminated, opponentsOf, labelFor } from '../engine/seats';
import { computeStatics } from '../engine/statics';
import { nothingReflectedReason } from '../engine/reflectedMana';
import { manaPalette } from '../engine/manaLine';
import {
  canPlayLandNow, canCastNow, canActivateSorcerySpeed, canDeclareAttacker,
  getManaProduction, formatBundle, hasKeywordWithStatics, formatManaCost
} from '../services/rules';
import { getExtraLandAllowance } from '../services/triggers';
import { compileAbilities, handActivatableAbilities, manuallyActivatedAbilities, describeCost, compiledSpellEffects } from '../engine/abilities';
import { countNoteFor } from '../engine/countNotes';
import { validateCosts } from '../engine/abilityCosts';
import { canActivateLoyalty } from '../engine/planeswalkers';
import { declarationPending, normalizeStep } from '../engine/phases';
import { DECLARE_FIRST_RULE } from '../engine/attackers';
import { suspendCost } from '../engine/suspend';
import { suspendActionError } from '../engine/suspendAction';
import { faceDownCastOf, faceDownObject, faceUpOptions, FACE_DOWN_CAST_COST } from '../engine/faceDown';
import { turnFaceUpError } from '../engine/faceDownAction';
import { lockedDoors, doorFace } from '../engine/rooms';
import { unlockDoorError, unlockCost } from '../engine/roomAction';
import { foretellCostOf, foretellActionError, FORETELL_ACTION_COST } from '../engine/foretell';
import { plotCostOf, plotActionError } from '../engine/plot';
import { modalLandFaces } from '../engine/modalFaces';
import { castFaceOf, faceForCast, faceChoicesOf, castZoneWord } from '../engine/castFaces';
import { canCastFromTop } from '../engine/libraryCasting';
import { namedActivationLockError, withoutActivationLocks } from '../engine/namedActivations';
import { effectiveTypeLine } from '../engine/replacements';
import { commanderIdentity } from '../engine/commandZone';
import { blockWindowOf } from '../services/tableSeats';
import { blockChooserFor } from '../engine/blockingControl';

const ZONE_WORD = { graveyard: 'graveyard', exile: 'exile', library: 'library' };

const capital = word => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * A hand ability's name: the printed keyword ("Cycling", "Swampcycling",
 * "Basic landcycling", "Channel", "Transmute", "Ninjutsu"), "Exile for mana"
 * for a Spirit Guide. The item's title reads "Name — cost", as the old icon's
 * tooltip did.
 */
export const handAbilityVerb = (ability) => {
  const keyword = ability?.keyword;
  if (keyword === 'transmute') return 'Transmute';
  if (keyword === 'channel') return 'Channel';
  if (keyword === 'ninjutsu') return 'Ninjutsu';
  if (ability?.kind === 'mana') return 'Exile for mana';
  if (keyword === 'cycling' || keyword === 'landcycling') {
    const printed = /^((?:basic )?[a-z]*cycling)\b/i.exec(String(ability.raw || '').trim())?.[1];
    return printed ? capital(printed.toLowerCase()) : capital(keyword);
  }
  return keyword ? capital(keyword) : 'Activate from hand';
};

// The seat's land drops, as handlePlayerPlayLand counts them.
const landDropProblem = (state, seat) => {
  const now = canPlayLandNow(state, seat);
  if (!now.ok) return now.reason;
  if (state.activePlayer !== seat) return 'You can only play lands during your own turn.';
  const max = 1 + getExtraLandAllowance(state[zoneKey(seat, 'Battlefield')] || [], state) + (state.extraLandDrops?.[seat] || 0);
  const played = state.landsPlayedThisTurn || (state.hasPlayedLandThisTurn ? 1 : 0);
  return played >= max ? `You have already played ${max === 1 ? 'a land' : `${max} lands`} this turn.` : null;
};

// The cast gate handlePlayerCastSpell applies before any cost is asked.
const castProblem = (state, card, seat, castZone, face = null) => {
  if (declarationPending(state, seat)) return DECLARE_FIRST_RULE;
  const timing = canCastNow(face == null ? castFaceOf(card, castZone) : faceForCast(card, face), state, seat);
  return timing.ok ? null : timing.reason;
};

// An activated ability's gates, in the order handlePlayerActivateAbility and
// beginAbilityActivation apply them.
const abilityProblem = (state, card, ability, seat, statics) => {
  const named = namedActivationLockError(card, statics, ability);
  if (named) return named;
  if (card.activationLocked) return `"${card.name}"'s activated abilities can't be activated this turn.`;
  const check = validateCosts(ability, card, state, seat);
  if (!check.ok) return check.reason;
  if (declarationPending(state, seat)) return DECLARE_FIRST_RULE;
  if (ability.kind === 'loyalty') {
    const limit = canActivateLoyalty(card, state);
    if (!limit.ok) return limit.reason;
  }
  if (ability.timing === 'sorcery') {
    const timing = canActivateSorcerySpeed(state, seat);
    if (!timing.ok) return `${card.name}'s ability is sorcery-speed — ${timing.reason.replace(/^You can only do that/, 'use it only')}`;
  }
  return null;
};

const manaContext = (state, seat, statics) => ({
  battlefield: state[zoneKey(seat, 'Battlefield')] || [],
  opponentBattlefields: opponentsOf(state, seat).map(s => state[zoneKey(s, 'Battlefield')] || []),
  commanderIdentity: commanderIdentity(state[zoneKey(seat, 'CommandZone')]),
  staticsMap: statics
});

/** What a free tap floats: "{G}", "{W} or {U}", "one mana of any color". */
export const manaOptionsText = (options) => {
  const texts = [...new Set((options || []).map(o => formatBundle(o.bundle || {})))].filter(t => t !== '{0}');
  if (texts.length >= 5 && ['W', 'U', 'B', 'R', 'G'].every(c => texts.includes(`{${c}}`))) return 'one mana of any color';
  return texts.join(' or ');
};

const floated = (card) => card?.floatingFrom && Object.values(card.floatingFrom).some(n => n > 0);

// The tap a mana source offers in rules mode: tap it to float its mana, or
// untap it to take back what it floated. A tapped land with nothing floating
// is not untapped by hand, and a Signet's paid tap is left to the payment,
// which uses it when a cost needs it.
const manaTapItem = (state, card, seat, statics) => {
  const id = card.instanceId;
  if (card.tapped) {
    return floated(card)
      ? { key: 'untap', domId: `btn-tap-${id}`, icon: 'untap', label: 'Untap', detail: `take back ${formatBundle(card.floatingFrom)}`, action: { type: 'tap' },
        ...(card.floatingRider ? { reason: `"${card.name}" did more than add mana. Use Undo to take the tap back.` } : {}) }
      : null;
  }
  const named = namedActivationLockError(card, statics);
  // EDHREC cluster 132 — the preview lifts both lock records.
  const unlocked = named ? withoutActivationLocks(statics, id) : statics;
  const production = getManaProduction(card, manaContext(state, seat, unlocked));
  const free = production ? production.options.filter(o => o.cost === 0) : [];
  if (!free.length) {
    // Exotic Orchard with no land to copy keeps its entry and says why.
    const nothing = production || card.activationLocked || statics?.get(id)?.losesAbilities ? null : nothingReflectedReason(card);
    return nothing ? { key: 'tap', domId: `btn-tap-${id}`, icon: 'tap', label: 'Tap for mana', detail: '', action: { type: 'tap' }, reason: named || nothing } : null;
  }
  const sick = !production.usableWhileSick && card.summoningSickness && !hasKeywordWithStatics(card, 'haste', unlocked);
  return {
    key: 'tap', domId: `btn-tap-${id}`, icon: 'tap', label: 'Tap for mana', detail: manaOptionsText(free),
    action: { type: 'tap' },
    reason: sick ? `"${card.name}" has summoning sickness — it can't tap for mana yet.` : named || null
  };
};

// "{T}: Add {R}, {G}, or {W}." (Jungle Shrine, Noble Hierarch) is a mana
// ability the activation path cannot produce, while the tap above offers each
// of its colours: a second entry would only say that the game cannot read it.
// The paid line of a filter land is left to the payment, like a Signet's. An ability that does more than add plain mana, or makes
// what the tap does not, keeps its entry.
const PLAIN_MANA = /^add (?:(?:\{[WUBRGC]\})+(?:(?:,? or |, )(?:\{[WUBRGC]\})+)*(?:,? or one mana of the chosen colou?r)?|one mana of any colou?r|(?:one|two|three|four|five) mana of the chosen colou?r)\.?$/i;
const tapOffersIt = (state, card, ability, seat, statics) => {
  if (ability.kind === 'mana') return false;
  const says = String(ability.effectText || '').replace(/\([^)]*\)/g, '').trim().split(/(?<=\.)\s+/)
    .filter(sentence => !/^(?:activate only|spend this mana only)\b/i.test(sentence));
  // "Add two mana in any combination of {U}, {B}, and/or {R}" (Relic of Sauron) is as plain: the tap offers each pair.
  if (says.length !== 1 || !(PLAIN_MANA.test(says[0]) || manaPalette(says[0].replace(/^add /i, ''))?.palette)) return false;
  const made = source => (getManaProduction(source, manaContext(state, seat, statics))?.options || [])
    .filter(o => o.cost === 0 || o.costColors).map(o => formatBundle(o.bundle));
  const own = made({ ...card, typeLine: String(card.typeLine || '').split('—')[0], rulesText: ability.raw });
  const offered = made(card);
  return own.length > 0 && own.every(mana => offered.includes(mana));
};

// Attack: only in the seat's own declare attackers step, before the
// declaration (the step and the once-per-combat rule of declarationRefusal).
const attackItem = (state, card, seat, statics, sandbox) => {
  const id = card.instanceId;
  if (card.attacking) return null;
  if (!sandbox && !declarationPending(state, seat)) return null;
  if (card.proposedAttack) return { key: 'attack', domId: `btn-attack-${id}`, icon: 'attack', label: 'Remove from attack', action: { type: 'attack' } };
  const legality = sandbox ? { ok: true } : canDeclareAttacker(card, statics);
  return { key: 'attack', domId: `btn-attack-${id}`, icon: 'attack', tone: 'attack', label: 'Attack', action: { type: 'attack' }, reason: legality.ok ? null : legality.reason };
};

// Block: the seat is one of the attacked seats, in the declare blockers step.
const blockItem = (state, card, statics, { seat, sandbox, armedBlockerId, nameOf }) => {
  const id = card.instanceId;
  const step = normalizeStep(state.currentPhase);
  const win = blockWindowOf(state);
  if (!sandbox && (step !== 'declareBlockers' || state.activePlayer === seat || !win.attacked.includes(seat))) return null;
  if (sandbox && !card.blocking && !Object.keys(state).some(k => /Battlefield$/.test(k) && (state[k] || []).some(c => c.attacking))) return null;
  if (card.blocking) return { key: 'block', domId: `btn-block-${id}`, icon: 'block', label: 'Cancel block', action: { type: 'block' } };
  if (armedBlockerId === id) return { key: 'block', domId: `btn-block-${id}`, icon: 'block', label: 'Stop choosing a block', action: { type: 'block' } };
  if (card.attacking) return null;
  let reason = null;
  if (!sandbox) {
    const chooser = blockChooserFor(state, seat);
    if (card.tapped) reason = `"${card.name}" is tapped and can't block.`;
    else if (card.cantBlock || statics.get(id)?.cantBlock) reason = `"${card.name}" can't block.`;
    // EDHREC cluster 132 — Void Winnower.
    else if (statics.get(id)?.evenBlockLockBy) reason = `"${card.name}" can't block: "${statics.get(id).evenBlockLockBy}" — even mana value.`;
    else if (chooser !== seat) reason = `${nameOf(chooser)} chooses these blockers.`;
    else if (win.pendingSeat && win.pendingSeat !== seat) reason = `Blocks are declared in turn — ${nameOf(win.pendingSeat)} has not declared yet.`;
  }
  return { key: 'block', domId: `btn-block-${id}`, icon: 'block', tone: 'block', label: 'Block…', detail: 'then click the attacker', action: { type: 'block' }, reason };
};

const handSections = (state, card, ctx) => {
  const { seat, sandbox, byHand, acting, ghostZone, landPlayOnly, canPlayLand } = ctx;
  const id = card.instanceId;
  const play = [];
  const abilities = [];
  if (acting) {
    const frontLand = /\bland\b/i.test(card.typeLine || '');
    const landReason = sandbox ? null : landDropProblem(state, seat);
    if (frontLand && canPlayLand) {
      play.push({ key: 'play_land', domId: `btn-cast-${id}`, icon: 'land', tone: 'primary', label: ghostZone ? `Play from ${ZONE_WORD[ghostZone] || ghostZone}` : 'Play land', action: { type: 'play_land' }, reason: landReason });
    }
    // EDHREC cluster 129 — a card with a face to choose (an adventurer and its
    // Adventure, a split card's halves, a modal double-faced card's nonland
    // faces) offers each castable face as its own item, with its own cost and
    // its own timing: Brazen Borrower's Petty Theft is an instant while the
    // Faerie is not, and a Town's Adventure is cast while its land is played.
    const castZone = castZoneWord(ghostZone || 'hand');
    const faces = landPlayOnly ? [] : faceChoicesOf(card, castZone);
    if (faces.length > 1 || (faces.length === 1 && faces[0].index !== 0)) {
      faces.forEach(face => play.push({
        key: `cast_face:${face.index}`, domId: face.index === 0 ? `btn-cast-${id}` : `btn-cast-face-${id}-${face.index}`, icon: 'cast', tone: 'primary',
        label: `Cast ${face.name}${face.adventure ? ' — Adventure' : face.omen ? ' — Omen' : ''}${ghostZone ? ` from ${ZONE_WORD[ghostZone] || ghostZone}` : ''}`,
        detail: face.manaCost || '', action: { type: 'cast_face', index: face.index },
        reason: sandbox ? null : castZone === 'library' && !canCastFromTop(state, faceForCast(card, face.index), seat)
          ? 'Casting from the top of your library does not cover this face.' : castProblem(state, card, seat, castZone, face.index)
      }));
    } else if (!frontLand && !landPlayOnly) {
      // EDHREC cluster 137 — a spell sized by a count says the count now
      // (Brass's Bounty's lands); information, never a refusal.
      const spellNote = compiledSpellEffects(card).map(a => countNoteFor(state, a, card, seat)).find(Boolean);
      play.push({
        key: 'cast', domId: `btn-cast-${id}`, icon: 'cast', tone: 'primary',
        label: ghostZone ? `Cast from ${ZONE_WORD[ghostZone] || ghostZone}` : 'Cast',
        detail: [card.manaCost || '', spellNote].filter(Boolean).join(' — '), action: { type: 'cast' },
        reason: sandbox ? null : castProblem(state, card, seat, castZone)
      });
    }
    // EDHREC cluster 209 — morph, megamorph, disguise: cast face down for {3}
    // from the hand, with the face-down spell's own timing (no flash).
    const faceDownCast = !ghostZone && !landPlayOnly ? faceDownCastOf(card) : null;
    if (faceDownCast) {
      play.push({
        key: 'cast_face_down', domId: `btn-cast-face-down-${id}`, icon: 'faceDown', label: 'Cast face down',
        detail: `${FACE_DOWN_CAST_COST} — a 2/2${faceDownCast.keyword === 'disguise' ? ' with ward {2}' : ''}; ${faceDownCast.keyword} ${faceDownCast.cost}`,
        action: { type: 'cast_face_down' },
        reason: sandbox ? null : castProblem(state, { ...faceDownObject(card, faceDownCast.keyword), castFaceDown: true }, seat, 'hand')
      });
    }
    const backLand = canPlayLand ? modalLandFaces(card).find(face => face.index === 1) : null;
    if (backLand) {
      play.push({ key: 'play_land_back', domId: `btn-play-back-${id}`, icon: 'land', label: `Play ${backLand.name}`, detail: 'back face', action: { type: 'play_land_back' }, reason: landReason });
    }
    if (!ghostZone) {
      const statics = computeStatics(state);
      handActivatableAbilities(card).forEach((ability, index) => {
        const verb = handAbilityVerb(ability);
        const cost = describeCost(ability) || 'no cost';
        abilities.push({
          key: `hand_ability:${index}`, domId: index ? `btn-cycle-${id}-${index}` : `btn-cycle-${id}`,
          icon: ability.keyword === 'cycling' || ability.keyword === 'landcycling' ? 'cycle' : 'ability',
          label: verb, detail: cost, title: `${verb} — ${cost}`, action: { type: 'hand_ability', index, id: ability.id },
          reason: sandbox ? null : abilityProblem(state, card, ability, seat, statics)
        });
      });
      // EDHREC cluster 212 — foretell: pay {2} and exile it face down, during your turn.
      const foretell = foretellCostOf(card);
      if (foretell) {
        abilities.push({
          key: 'foretell', domId: `btn-foretell-${id}`, icon: 'faceDown', label: 'Foretell',
          detail: `${FORETELL_ACTION_COST} now — cast it on a later turn for ${foretell}`, title: `Foretell — ${FORETELL_ACTION_COST}; later ${foretell}`,
          action: { type: 'foretell' }, reason: sandbox ? null : foretellActionError(state, card, seat)
        });
      }
      // EDHREC cluster 213 — plot: pay its plot cost and exile it, as a sorcery.
      const plot = plotCostOf(card);
      if (plot) {
        abilities.push({
          key: 'plot', domId: `btn-plot-${id}`, icon: 'suspend', label: 'Plot',
          detail: `${plot} now — cast it free on a later turn, as a sorcery`, title: `Plot — ${plot}`,
          action: { type: 'plot' }, reason: sandbox ? null : plotActionError(state, card, seat)
        });
      }
      const suspend = suspendCost(card);
      if (suspend) {
        abilities.push({
          key: 'suspend', domId: `btn-suspend-${id}`, icon: 'suspend', label: `Suspend ${suspend.count}`,
          detail: suspend.manaCost, title: `Suspend ${suspend.count} — ${suspend.manaCost}`, action: { type: 'suspend' },
          reason: sandbox ? null : suspendActionError(state, card, seat)
        });
      }
    }
  }
  return [
    { key: 'play', items: play },
    { key: 'hand-abilities', label: 'From hand', items: abilities },
    ...viewSections(card, ctx),
    { key: 'manual', label: manualLabel(ctx), items: (sandbox || byHand) && !ghostZone ? [
      { key: 'discard', domId: `btn-discard-${id}`, icon: 'discard', label: 'Discard', action: { type: 'discard' } }
    ] : [] }
  ];
};

// EDHREC cluster 136 — a transformed permanent shows its back face; the other
// face in view is its front, and flipping back shows it as it is now.
const flipLabel = (card, flipped) => card?.transformFaceIndex === 1
  ? (flipped ? 'Show current face' : 'Show front face')
  : (flipped ? 'Show front face' : 'Show back face');
const viewSections = (card, { flipped }) => [{
  key: 'view', items: (card.backImageUrl || card.backRulesText)
    ? [{ key: 'flip', domId: `btn-flip-${card.instanceId}`, icon: 'flip', label: flipLabel(card, flipped), action: { type: 'flip' } }]
    : []
}];

const manualLabel = ({ sandbox }) => (sandbox ? 'Manual · sandbox' : 'By hand');

const battlefieldSections = (state, card, ctx) => {
  const { seat, viewer, sandbox, byHand, acting } = ctx;
  const id = card.instanceId;
  const statics = computeStatics(state);
  const own = seat === viewer && acting;
  const main = [];
  const abilities = [];
  const combat = [];
  // Sandbox mode's Tap is in the manual section, for any permanent. Working by
  // hand, a permanent of your own that can make mana still says so here.
  const manaTap = own && !sandbox ? manaTapItem(state, card, seat, statics) : null;
  const tapsForMana = !!manaTap && !(byHand && manaTap.reason);
  if (tapsForMana) main.push(manaTap);
  if (own) {
    // The list is compiled through the statics map, so a permanent that has
    // lost its abilities (Imprisoned in the Moon) lists only what it was
    // granted — handlePlayerActivateAbility refuses exactly when it is empty.
    manuallyActivatedAbilities(card, 'battlefield', statics).forEach((ability, index) => {
      if (tapOffersIt(state, card, ability, seat, statics)) return;
      const cost = describeCost(ability);
      // EDHREC cluster 137 — and an ability sized by a count (Basilisk Gate).
      const countNote = countNoteFor(state, ability, card, seat);
      abilities.push({
        key: `activate:${index}`, domId: index ? `btn-activate-${id}-${index}` : `btn-activate-${id}`,
        icon: ability.kind === 'loyalty' ? 'loyalty' : 'ability',
        // EDHREC cluster 231 — an exhaust ability says so (activated once).
        label: ability.exhaust ? `Exhaust — ${cost}` : cost || 'Activate', title: ability.raw || undefined,
        // EDHREC cluster 143 — and where a granted ability comes from.
        detail: [ability.effectText || ability.raw || '', countNote, ability.activationGrant ? `From ${ability.activationGrant.sourceName}` : ''].filter(Boolean).join(' — '),
        multiline: true, action: { type: 'activate', index, id: ability.id },
        reason: sandbox ? null : abilityProblem(state, card, ability, seat, statics)
      });
    });
    // EDHREC cluster 209 — a face-down permanent's controller may turn it
    // face up any time they have priority, once per payable way.
    faceUpOptions(card).forEach(option => abilities.push({
      key: `face_up:${option.kind}`, domId: option.kind === faceUpOptions(card)[0].kind ? `btn-face-up-${id}` : `btn-face-up-${id}-${option.kind}`,
      icon: 'faceUp', label: 'Turn face up', detail: `${option.cost} — ${option.kind === 'manaCost' ? 'its mana cost' : option.kind}${option.kind === 'megamorph' ? ' (+1/+1 counter)' : ''}`,
      action: { type: 'turn_face_up', kind: option.kind },
      reason: sandbox ? null : turnFaceUpError(state, card, seat)
    }));
    // EDHREC cluster 281 — a Room's locked door is unlocked as a sorcery by
    // paying its mana cost (a special action; engine/roomAction.js).
    lockedDoors(card).forEach(door => abilities.push({
      key: `unlock:${door}`, domId: `btn-unlock-${id}-${door}`, icon: 'unlock',
      label: `Unlock ${doorFace(card, door).name}`, detail: [state ? formatManaCost(unlockCost(state, card, seat, door)) : doorFace(card, door).manaCost, doorFace(card, door).rulesText].filter(Boolean).join(' — '),
      multiline: true, action: { type: 'unlock_door', door },
      reason: sandbox ? null : unlockDoorError(state, card, seat, door)
    }));
    // A trigger whose words the engine cannot read is the player's to call
    // (engine/quietTriggers.js): in Practice Mode, and with an AI at the table
    // too, which is not asked about every one and can be wrong.
    if (!sandbox && !byHand && !statics.get(id)?.losesAbilities) compileAbilities(card).filter(a => a.unreadTrigger).forEach((ability, index) => abilities.push({
      key: `trigger_by_hand:${index}`, domId: index ? `btn-trigger-by-hand-${id}-${index}` : `btn-trigger-by-hand-${id}`, icon: 'ability',
      label: 'Do its trigger by hand', detail: ability.raw, multiline: true, action: { type: 'trigger_by_hand', id: ability.id }
    }));
    if (/\bcreature\b/i.test(effectiveTypeLine(card, statics))) {
      const attack = attackItem(state, card, seat, statics, sandbox);
      if (attack) combat.push(attack);
      const block = blockItem(state, card, statics, ctx);
      if (block) combat.push(block);
    }
  }
  const manual = [];
  if (sandbox || byHand) {
    // Tapping by hand is what an effect does to a permanent: it makes no mana.
    // Sandbox mode plays every side, so its Tap is each side's own.
    const production = sandbox ? getManaProduction(card, manaContext(state, seat, statics)) : null;
    const free = production ? production.options.filter(o => o.cost === 0) : [];
    if (!tapsForMana) manual.push({ key: 'tap', domId: `btn-tap-${id}`, icon: card.tapped ? 'untap' : 'tap', label: card.tapped ? 'Untap' : 'Tap',
      detail: !card.tapped && free.length ? `adds ${manaOptionsText(free)}` : '', action: { type: 'tap' } });
    manual.push({ key: 'counter_add', domId: `btn-counter-${id}`, icon: 'counterAdd', label: 'Add a +1/+1 counter', action: { type: 'counter_add' } });
    if ((card.counters?.['+1/+1'] || 0) > 0) manual.push({ key: 'counter_remove', domId: `btn-counter-remove-${id}`, icon: 'counterRemove', label: 'Remove a +1/+1 counter', action: { type: 'counter_remove' } });
    manual.push({ key: 'to_hand', domId: `btn-bounce-${id}`, icon: 'toHand', label: 'Return to hand', action: { type: 'move', to: 'hand' } });
    manual.push({ key: 'to_exile', domId: `btn-exile-${id}`, icon: 'exile', label: 'Exile', action: { type: 'move', to: 'exile' } });
    manual.push({ key: 'to_graveyard', domId: `btn-destroy-${id}`, icon: 'graveyard', label: 'Put into graveyard', action: { type: 'move', to: 'graveyard' } });
  }
  return [
    { key: 'main', items: main },
    { key: 'combat', label: 'Combat', items: combat },
    { key: 'abilities', label: 'Abilities', items: abilities },
    ...viewSections(card, ctx),
    { key: 'manual', label: manualLabel(ctx), items: manual }
  ];
};

/** One line under the name: the type line and what state the permanent is in. */
const statusOf = (card, zone, statics) => {
  if (zone !== 'battlefield') return [];
  const out = [];
  if (card.attacking) out.push('Attacking');
  else if (card.proposedAttack) out.push('Marked to attack');
  if (card.blocking) out.push('Blocking');
  if (card.tapped) out.push('Tapped');
  if (card.summoningSickness && /\bcreature\b/i.test(effectiveTypeLine(card, statics)) &&
      !hasKeywordWithStatics(card, 'haste', statics)) out.push('Summoning sick');
  // EDHREC cluster 138 — Wrecking Ball Arm's floor on the blockers' power.
  const floor = statics?.get?.(card.instanceId)?.minBlockerPower;
  if (Number.isFinite(floor)) out.push(`Blockers need power ${floor}+`);
  return out;
};

/**
 * The menu for `card` in `zone` ('hand' — the hand fan, a ghost from a
 * permission zone included — or 'battlefield'), sitting with `seat`, seen by
 * `viewer` (the human's chair).
 *
 * Returns { title, subtitle, status, sections, primary }: `sections` are
 * `{ key, label?, items }` with at least one item; an item is `{ key, domId,
 * icon, label, detail?, title?, tone?, reason?, action }`, disabled when it
 * has a `reason`. `primary` is the key a double-click on a battlefield card
 * runs (its Attack or Block while the seat's own declaration or blocks
 * window is open, otherwise its tap), or null.
 */
export const cardMenuModel = (state, {
  card, zone = 'battlefield', seat = 'player', viewer = 'player', sandbox = false, byHand = false,
  ghostZone = null, landPlayOnly = false, canPlayLand = true, armedBlockerId = null, flipped = false,
  nameOf = labelFor
} = {}) => {
  if (!state || !card) return { title: card?.name || '', subtitle: '', status: [], sections: [], primary: null };
  const acting = sandbox || (seatIsHuman(state, viewer) && !isEliminated(state, viewer) && !state.gameOver && !state.mulliganPhase);
  const ctx = { seat, viewer, sandbox, byHand, acting, ghostZone, landPlayOnly, canPlayLand, armedBlockerId, flipped, nameOf };
  const statics = zone === 'battlefield' ? computeStatics(state) : null;
  const raw = zone === 'hand' ? handSections(state, card, ctx) : battlefieldSections(state, card, ctx);
  const sections = raw.filter(s => s.items.length > 0);
  const enabled = sections.flatMap(s => s.items).filter(i => !i.reason);
  const tap = enabled.find(i => i.action.type === 'tap');
  // 0.51.0 — in your own declaration and your own blocks window a
  // double-click is the combat shortcut: it marks or unmarks an attacker, and
  // arms or cancels a block. Attack exists only in the undeclared
  // declaration, but Block… and Cancel block stay on the menu for the rest of
  // the step (blocks are editable until damage), so the block shortcut is
  // asked for the window itself: open, yours, and chosen by you. After
  // Confirm Blocks, in a response round, at a pod while a later seat
  // declares — and in sandbox, where the tools never close — the double-click
  // is the tap again, so floating mana from a blocking Llanowar Elves never
  // takes its block back. In the open window a mana creature that can block
  // arms the block; its menu still offers both.
  const ownBlockWindow = blockWindowOf(state).pendingSeat === seat && blockChooserFor(state, seat) === seat;
  const combat = zone === 'battlefield' && !sandbox
    ? enabled.find(i => i.key === 'attack' || (i.key === 'block' && ownBlockWindow))
    : null;
  return {
    title: card.name || 'Unknown Card',
    subtitle: card.typeLine || '',
    status: statusOf(card, zone, statics),
    sections,
    primary: combat ? combat.key : (zone === 'battlefield' && tap ? tap.key : null)
  };
};

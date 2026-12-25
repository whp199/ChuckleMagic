// EDHREC cluster 232 — speed (Aetherdrift): "Start your engines! (If you
// have no speed, it starts at 1. It increases once on each of your turns
// when an opponent loses life. Max speed is 4.)" and "Max speed — <ability>".
//
// A seat's speed is `state.speed[seat].level` (0 is no speed). The SBA pass
// (sweepSpeed) starts it at 1 while the seat controls a live permanent with
// start your engines!, and raises it once on each of the seat's turns after
// an opponent has lost life that turn. A loss before the seat had speed
// does not count (`mark`). Speed never goes down, and it stays when the
// permanents that started it leave.
//
// "Max speed — X" is X only while its controller's speed is 4. The compiler
// flags such activated and triggered abilities `maxSpeed`, which
// validateCosts and the trigger matcher check. Statics are conditional
// grants (staticConditions.js 'maxSpeed'), and mana and cost lines are read
// through speedGatedLines. A leaf over seats and phases.
import { zoneKey, liveSeats, opponentsOf, labelFor } from './seats';
import { turnOrdinal } from './phases';
import { rememberRules } from './rememberedReads';
import { saying } from './fieldTexts';

export const MAX_SPEED_PREFIX = /^max speed\s*[—–]\s*/i;
export const isMaxSpeedLine = line => MAX_SPEED_PREFIX.test(String(line || '').trim());
const START_RE = /^start your engines!/i;
export const startsEngines = rememberRules(text => text.split('\n').some(line => START_RE.test(line.trim())));
const saysStart = text => startsEngines({ rulesText: text });

export const speedOf = (state, seat) => Math.max(0, Math.min(4, Number(state?.speed?.[seat]?.level) || 0));
export const hasMaxSpeed = (state, seat) => speedOf(state, seat) >= 4;

/** Rules-text lines as `seat` has them: a "Max speed —" line only at max speed, prefix dropped. */
export const speedGatedLines = (lines, state, seat) => (lines || []).flatMap(line => {
  if (!isMaxSpeedLine(line)) return [line];
  return hasMaxSpeed(state, seat) ? [String(line).trim().replace(MAX_SPEED_PREFIX, '')] : [];
});
export const speedGatedText = (text, state, seat) =>
  /max speed/i.test(text || '') ? speedGatedLines(String(text || '').split('\n'), state, seat).join('\n') : String(text || '');

const opponentsLost = (state, seat) => opponentsOf(state, seat)
  .reduce((n, other) => n + Math.max(0, Number(state?.lifeLostThisTurn?.[other]) || 0), 0);

/** The state-based speed check: start your engines, then the turn's increase. */
export const sweepSpeed = (state, isLive = () => true) => {
  if (!state) return { state, changed: false };
  const turn = turnOrdinal(state);
  let speed = state.speed || {};
  const logs = [];
  for (const seat of liveSeats(state)) {
    const was = { level: 0, ...(speed[seat] || {}) };
    let now = was;
    if (!now.level && saying(state[zoneKey(seat, 'Battlefield')], saysStart).some(c => !c.phasedOut && isLive(c))) {
      now = { ...now, level: 1, mark: { turn, lost: opponentsLost(state, seat) } };
      logs.push(`[Speed] ${labelFor(seat)} starts their engines: speed 1.`);
    }
    if (now.level >= 1 && now.level < 4 && state.activePlayer === seat && now.raisedTurn !== turn &&
        opponentsLost(state, seat) > (now.mark?.turn === turn ? now.mark.lost : 0)) {
      now = { ...now, level: now.level + 1, raisedTurn: turn };
      logs.push(`[Speed] ${labelFor(seat)}'s speed increases to ${now.level}${now.level === 4 ? ' (max speed)' : ''}.`);
    }
    if (now !== was) speed = { ...speed, [seat]: now };
  }
  return logs.length ? { state: { ...state, speed, logHistory: [...(state.logHistory || []), ...logs] }, changed: true } : { state, changed: false };
};

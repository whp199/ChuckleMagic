import { describe, it, expect } from 'vitest';
import { auditGameCapture, formatGameAudit } from '../gameAudit';
import { summarizeState } from '../debugLog';

describe('playtest mechanics audit', () => {
  it('distinguishes casting a spell from executing its effects and from judge narration', () => {
    const audit = auditGameCapture({ version: 'test', entries: [
      { kind: 'log', line: 'AI2 casts "Mana Drain" onto the Stack.' },
      { kind: 'log', line: 'Judge: "Mana Drain resolves!"' },
      { kind: 'log', line: '[Spell] "Mana Drain" resolves from its own text.' },
      { kind: 'ai-request', purpose: 'actor', prompt: 'Mana Drain' },
      { kind: 'ai-request', purpose: 'enactor', seat: 'ai2', prompt: 'RESOLVING CARD:\n- Name: "Mana Drain"\n' }
    ] });
    expect(audit.cards).toEqual([{ name: 'Mana Drain', engineEvents: 1, judge: 1, seats: ['ai2'] }]);
    expect(audit.partial).toBe(true);
  });

  it('flags missing-target claims and refusals for review without calling them rules bugs', () => {
    const audit = auditGameCapture({ entries: [
      { kind: 'session', message: 'capture started' },
      { kind: 'ai-request', purpose: 'enactor', prompt: 'RESOLVING CARD:\n- Name: "Mana Drain"\nCard with ID "stack_x" was targeted, but is no longer in any public zone.' },
      { kind: 'log', line: '[Validator] Rejected: creature has summoning sickness.' }
    ] });
    expect(audit.review.map(r => r.entry)).toEqual([1, 2]);
    expect(audit.partial).toBe(false);
    expect(formatGameAudit(audit)).toContain('can be correct rules enforcement');
    expect(audit.cards[0].seats).toEqual([]);
  });

  it('captures both stack identifiers and delayed mana for any pod seat', () => {
    const summary = summarizeState({ stack: [{ instanceId: 'stack_terror', controller: 'ai3', card: { instanceId: 'ai3_terror', name: 'Terror of the Peaks' } }], delayedMana: [{ controller: 'ai2', sourceName: 'Mana Drain', amount: 5 }] });
    expect(summary.stack[0]).toMatchObject({ instanceId: 'stack_terror', cardId: 'ai3_terror', controller: 'ai3' });
    expect(summary.delayedMana[0]).toMatchObject({ controller: 'ai2', amount: 5 });
  });

  it('flags an enactor failure even when no separate transport error was captured', () => {
    const line = '[Enactor] Could not resolve "Cyberdrive Awakener ETB Trigger" dynamically (timeout). Running standard resolution.';
    expect(auditGameCapture({ entries: [{ kind: 'log', line }] }).review).toEqual([
      { entry: 0, kind: 'Game log', message: line }
    ]);
  });
});

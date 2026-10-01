// 0.51.0 — fix pass 2 (the AI poker face): an AI seat's REFUSED actions are
// its own business. Their lines named cards from its hidden hand ("Blocked AI
// casting \"Counterspell\": …", "TAP_CARD: \"Forest\" is in your HAND") and
// appeared only in windows its model had been asked in, so the public log —
// read by the human, and by every other seat's model through RECENT MOVES —
// told the table what the seat held and that it had tried to play.
//
//   applyAiAction   — hands an action's refusal lines back as `notes`, never
//                     in the state's log (aiExecutor.js `PRIVATE_REFUSAL_RE`);
//   refusedOnly     — did an apply only refuse (Tabletop then skips the
//                     action without its beat: a refused list is as quick as
//                     a pass);
//   responseDryRun  — would a RESPONSE list do anything? One that comes to
//                     nothing is answered as the pass it is, its notes kept
//                     for the seat alone;
//   refusalsBlock   — the seat's own next prompt carries them ("YOUR REFUSED
//                     ACTIONS"), and a prompt with none is byte-for-byte the
//                     old one;
//   auditGameCapture — the debug report reviews them from the capture's
//                     `validator` entries, as it reviewed the log lines.
//
// The wiring (`noteRefusals`, `takeRefusals`) is pinned in
// components/__tests__/ai-poker-face-source.test.js; the live behaviour by
// scripts/drive-poker-face.mjs (leg R).

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../debugLog', () => ({ record: vi.fn(), recordDecks: vi.fn() }));
vi.mock('../aiConfig', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, getAiConfig: vi.fn(() => ({ provider: 'openrouter', apiKey: 'k', model: 'test-model' })) };
});

import { record } from '../debugLog';
import { applyAiAction, isPrivateRefusalLine } from '../../engine/aiExecutor';
import { responseDryRun, refusedOnly, refusalNote, droppedTapsNote } from '../../engine/tapPlan';
import { compileGameStatePrompt, refusalsBlock, queryGeminiAi } from '../gemini';
import { auditGameCapture } from '../gameAudit';
import { fourSeatState } from '../../engine/__tests__/deckd.fixture';
import { twoSeatState } from './seats-prompts.fixture';

const forest = (id) => ({ instanceId: id, owner: 'ai', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)', manaCost: '', cmc: 0, counters: {}, tapped: false, summoningSickness: false, enteredAt: 1, keywords: [], colors: [] });
const creature = (id, name, manaCost, cmc) => ({ instanceId: id, owner: 'ai', name, typeLine: 'Creature — Bear', rulesText: '', manaCost, cmc, power: '2', toughness: '2', counters: {}, keywords: [], colors: ['G'] });
/** The seat `ai` in its own main phase: two Forests up, Grizzly Bears, Dungrove Elder and a Forest in hand. */
const ownTurn = (over = {}) => fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', landsPlayedThisTurn: {},
  aiBattlefield: [forest('ai_f1'), forest('ai_f2')], aiHand: [creature('ai_bears', 'Grizzly Bears', '{1}{G}', 2), creature('ai_elder', 'Dungrove Elder', '{2}{G}', 3), forest('ai_f3')], aiManaPool: {}, ...over });
const tap = (id) => ({ type: 'TAP_CARD', cardId: id, addMana: 'G' });
const publicLines = (before, after) => (after.logHistory || []).slice((before.logHistory || []).length);

describe('applyAiAction — a refusal comes back as `notes`, never as a log line', () => {
  it('a second land: refused, the line names the hand card — in `notes` only', () => {
    const s = ownTurn({ landsPlayedThisTurn: 1, hasPlayedLandThisTurn: true });
    const r = applyAiAction(s, { type: 'PLAY_LAND', cardId: 'ai_f3' }, {});
    expect(r.notes.length).toBeGreaterThan(0);
    expect(r.notes.every(isPrivateRefusalLine)).toBe(true);
    expect(r.notes.join(' ')).toMatch(/Forest/);
    expect(publicLines(s, r.state)).toEqual([]);
    expect(refusedOnly(s, r)).toBe(true);
  });
  it('a cast that goes through writes its public lines and no note', () => {
    const s = ownTurn();
    const r = applyAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_bears', payMana: { G: 2 } }, {});
    expect(r.notes).toEqual([]);
    expect(publicLines(s, r.state).some(l => /Grizzly Bears/.test(l))).toBe(true);
    expect(refusedOnly(s, r)).toBe(false);
  });
  it('the private shapes are exactly the validator\'s and the land rule\'s', () => {
    expect(isPrivateRefusalLine('[Validator] Blocked AI casting "Counterspell": not enough mana.')).toBe(true);
    expect(isPrivateRefusalLine('[Rule Violation Blocked] AI attempted to play an illegal land: "Forest". Action ignored.')).toBe(true);
    expect(isPrivateRefusalLine('[Cost] AI pays 2 life as an additional cost.')).toBe(false);
    expect(isPrivateRefusalLine('AI casts "Counterspell" targeting "Grizzly Bears".')).toBe(false);
  });
});

describe('responseDryRun — would this list do anything?', () => {
  it('a cast that goes through: it acts, and the run goes ahead (no notes taken)', () => {
    expect(responseDryRun(ownTurn(), [{ type: 'CAST_SPELL', cardId: 'ai_bears', payMana: { G: 2 } }])).toEqual({ acts: true, notes: [] });
    expect(responseDryRun(ownTurn(), [tap('ai_f1'), tap('ai_f2'), { type: 'CAST_SPELL', cardId: 'ai_bears', payMana: { G: 2 } }]).acts).toBe(true);
    expect(responseDryRun(ownTurn(), [{ type: 'PLAY_LAND', cardId: 'ai_f3' }]).acts).toBe(true);
  });
  it('every action refused: nothing — the taps it would have dropped and each refusal are its notes', () => {
    const r = responseDryRun(ownTurn(), [tap('ai_f1'), tap('ai_f2'), { type: 'CAST_SPELL', cardId: 'ai_elder', payMana: { G: 2 } }]);
    expect(r.acts).toBe(false);
    expect(r.notes[0]).toBe(droppedTapsNote(['Forest', 'Forest']));
    expect(r.notes.slice(1).join(' ')).toMatch(/Dungrove Elder/);
    expect(r.notes.every(isPrivateRefusalLine)).toBe(true);
  });
  it('only mana taps, or nothing at all: a pass', () => {
    expect(responseDryRun(ownTurn(), [tap('ai_f1')])).toEqual({ acts: false, notes: [droppedTapsNote(['Forest'])] });
    expect(responseDryRun(ownTurn(), [])).toEqual({ acts: false, notes: [] });
    expect(responseDryRun(ownTurn(), [{ type: 'PASS_PHASE' }])).toEqual({ acts: false, notes: [] });
  });
  it('a validator refusal is a note in the seat\'s own words (the land still in hand)', () => {
    const r = responseDryRun(ownTurn(), [{ type: 'TAP_CARD', cardId: 'ai_f3' }]);
    expect(r.acts).toBe(false);
    expect(r.notes).toHaveLength(1);
    expect(r.notes[0]).toMatch(/^\[Validator\] Rejected AI action: TAP_CARD: "Forest" is in your HAND/);
    expect(refusalNote('x')).toBe('[Validator] Rejected AI action: x');
  });
  it('another seat\'s turn: a creature spell at a stack is refused — the window comes to nothing', () => {
    const s = ownTurn({ activePlayer: 'ai2', priorityPlayer: 'ai',
      stack: [{ instanceId: 'stack_1', controller: 'ai2', card: { ...creature('ai2_s1', 'Grizzly Bears', '{1}{G}', 2), owner: 'ai2' } }] });
    const r = responseDryRun(s, [{ type: 'CAST_SPELL', cardId: 'ai_bears', payMana: { G: 2 } }]);
    expect(r.acts).toBe(false);
    expect(r.notes).toEqual(['[Validator] Rejected AI action: CAST_SPELL: a sorcery-speed spell cannot be cast with something on the stack.']);
  });
  it('the seat\'s real board is untouched: nothing is applied', () => {
    const s = ownTurn();
    responseDryRun(s, [tap('ai_f1'), { type: 'CAST_SPELL', cardId: 'ai_bears', payMana: { G: 2 } }]);
    expect(s.aiBattlefield.every(c => !c.tapped)).toBe(true);
    expect(s.aiHand).toHaveLength(3);
  });
});

describe('the seat\'s own next prompt — YOUR REFUSED ACTIONS', () => {
  beforeEach(() => record.mockClear());
  it('with none, the prompt is byte-for-byte what it was', () => {
    expect(compileGameStatePrompt(twoSeatState(), 'jace', { refusals: [] })).toBe(compileGameStatePrompt(twoSeatState(), 'jace'));
    expect(refusalsBlock([])).toBe('');
    expect(refusalsBlock(undefined)).toBe('');
    expect(refusalsBlock(['', '  '])).toBe('');
  });
  it('with some, after RECENT MOVES and before the instructions, each line as kept', () => {
    const lines = ['[Validator] Rejected AI action: CAST_SPELL: "Cultivate" can only be cast at sorcery speed.'];
    const prompt = compileGameStatePrompt(twoSeatState(), 'jace', { refusals: lines });
    const at = prompt.indexOf('-- YOUR REFUSED ACTIONS (only you see these');
    expect(at).toBeGreaterThan(prompt.indexOf('-- RECENT MOVES LOG --'));
    expect(at).toBeLessThan(prompt.indexOf('LEGAL ACTIONS & INSTRUCTIONS'));
    expect(prompt).toContain(lines[0]);
    // …and the RECENT MOVES slice itself carries no refusal (the log no longer holds one)
    const moves = prompt.slice(prompt.indexOf('-- RECENT MOVES LOG --'), at);
    expect(moves).not.toMatch(/Validator/);
  });
  it('the instructions say the reason goes to the seat alone, not to the table', () => {
    const prompt = compileGameStatePrompt(twoSeatState(), 'jace');
    expect(prompt).toContain('are DROPPED, and only you are told why (YOUR REFUSED ACTIONS, in your next prompt)');
    expect(prompt).not.toMatch(/logged publicly/);
  });
  it('queryGeminiAi renders the `refusals` it is handed into the prompt it sends', async () => {
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => '',
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ thoughtProcess: '', dialogue: '', actions: [{ type: 'PASS_PHASE' }] }) } }] }) }));
    await queryGeminiAi('k', twoSeatState(), 'jace', { seat: 'ai', refusals: ['[Validator] Rejected AI action: nope.'] });
    const sent = record.mock.calls.filter(([kind]) => kind === 'ai-request').map(([, p]) => p.prompt).join('\n');
    expect(sent).toContain('-- YOUR REFUSED ACTIONS');
    expect(sent).toContain('[Validator] Rejected AI action: nope.');
  });
});

describe('the debug report reads refusals from the capture', () => {
  it('a `validator` entry is reviewed as the log line was', () => {
    const audit = auditGameCapture({ entries: [
      { kind: 'session', message: 'capture started' },
      { kind: 'validator', seat: 'ai2', line: '[Validator] Rejected AI2 action: CAST_SPELL: "Counterspell": not enough mana.' }
    ] });
    expect(audit.review).toEqual([{ entry: 1, kind: 'Validator', message: 'ai2: [Validator] Rejected AI2 action: CAST_SPELL: "Counterspell": not enough mana.' }]);
  });
});

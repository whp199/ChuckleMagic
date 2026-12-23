// The persona library (0.8.0 S3) — planeswalkers the USER adds, as character
// cards: a portrait, a description the model plays from, a greeting, and
// sample dialogue. Stored like the deck box (`deckLibrary.js`): a JSON file
// under userData through the Electron bridge, localStorage in a plain
// browser. Registered into `services/opponents.js` on load so every existing
// reader resolves them through `getOpponent`.
//
// SillyTavern character cards are the import format, because they already
// exist by the thousand and the fields map one to one: the card's
// `description` + `personality` + `scenario` become the persona prompt,
// `first_mes` the greeting, `mes_example` the sample dialogue, and the PNG the
// card is embedded in becomes the portrait. Both spec v1 (a flat object) and
// v2/v3 (`{ spec, data: {...} }`) are read; the JSON rides in a PNG `tEXt`
// chunk keyed `chara` (base64) — `ccv3` on v3 cards — or arrives as a bare
// `.json` file.

import { normalizePersona, registerCustomOpponents } from './opponents';
import { attempt, oneAtATime, readSaved, storageAdvice } from './savedData';
const currentVersion = () => (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'unknown');

const STORAGE_KEY = 'chucklemagic_personas_v1';
const nativeBridge = () => (typeof window !== 'undefined' ? window.chuckleNative : null);

// 0.101.0 — a library that could not be read is not an empty one: every
// function here throws instead, the roster keeps what it had, and nothing is
// written over the file (`savedData.js`).
const readRaw = async () => {
  const native = nativeBridge();
  const read = await readSaved({
    id: 'personas',
    key: STORAGE_KEY,
    ask: native?.readPersonas ? () => native.readPersonas() : null,
    holds: (data) => Array.isArray(data?.personas)
  });
  if (!read.ok) throw new Error(storageAdvice(read.error));
  return (read.data?.personas || []).map(normalizePersona);
};

const writeRaw = async (personas) => {
  const text = JSON.stringify({ app: 'ChuckleMagic', version: currentVersion(), personas });
  const native = nativeBridge();
  const res = await attempt(() => {
    if (native?.writePersonas) return native.writePersonas(text);
    localStorage.setItem(STORAGE_KEY, text);
    return { ok: true };
  });
  if (!res.ok) throw new Error(storageAdvice(res.error));
};

// Loads too: one that read before a save and registered after it would take
// the new persona off the roster again.
const inTurn = oneAtATime();

/** Read the library and register it with the roster. Returns the personas. */
export const loadPersonaLibrary = () => inTurn(async () => {
  const list = await readRaw();
  registerCustomOpponents(list);
  return list;
});

const change = (alter, failure) => inTurn(async () => {
  try {
    const list = alter(await readRaw());
    await writeRaw(list);
    registerCustomOpponents(list);
    return list;
  } catch (err) {
    throw new Error(`${failure} ${err.message}`, { cause: err });
  }
});

/** Add or replace one persona (matched by id). Returns the new library. */
export const savePersona = async (raw) => {
  const persona = normalizePersona(raw);
  return change(list => [...list.filter(p => p.id !== persona.id), persona], 'Not saved.');
};

/** Remove one persona by id. Returns the new library. */
export const deletePersona = (id) => change(list => list.filter(p => p.id !== id), 'Not deleted.');

// ---------------------------------------------------------------- import

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const latin1 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
};

const utf8FromBase64 = (b64) => {
  const bin = typeof atob === 'function' ? atob(b64) : globalThis.Buffer.from(b64, 'base64').toString('binary');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
};

/**
 * The `tEXt` chunks of a PNG as { keyword: text }. Walks the chunk table
 * only; never decodes pixels. Returns {} for anything that is not a PNG.
 */
export const pngTextChunks = (buffer) => {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length < 8 || PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) return {};
  const out = {};
  let pos = 8;
  while (pos + 8 <= bytes.length) {
    const length = ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
    const type = latin1(bytes.subarray(pos + 4, pos + 8));
    const dataStart = pos + 8;
    if (dataStart + length > bytes.length) break;
    if (type === 'tEXt') {
      const data = bytes.subarray(dataStart, dataStart + length);
      const nul = data.indexOf(0);
      if (nul > 0) out[latin1(data.subarray(0, nul))] = latin1(data.subarray(nul + 1));
    }
    if (type === 'IEND') break;
    pos = dataStart + length + 4; // + CRC
  }
  return out;
};

/** The character-card JSON embedded in a PNG, or null. */
export const characterCardFromPng = (buffer) => {
  const chunks = pngTextChunks(buffer);
  const raw = chunks.ccv3 || chunks.chara;
  if (!raw) return null;
  try {
    return JSON.parse(utf8FromBase64(raw));
  } catch {
    try { return JSON.parse(raw); } catch { return null; }
  }
};

/**
 * A persona from a SillyTavern character card (any spec), plus the portrait
 * the card came in. Rules text the model must not be handed — the card's
 * `system_prompt`/`post_history_instructions` — is deliberately ignored: the
 * persona is a VOICE at a Magic table, and the game prompt says the rest.
 */
export const personaFromCharacterCard = (card, { portrait = null } = {}) => {
  if (!card || typeof card !== 'object') return null;
  const data = card.data && typeof card.data === 'object' ? card.data : card;
  const name = String(data.name || '').trim();
  if (!name) return null;
  const description = [data.description, data.personality, data.scenario]
    .map(s => String(s || '').trim()).filter(Boolean).join('\n\n');
  const greeting = String(data.first_mes || '').trim();
  const sampleDialogue = String(data.mes_example || '').trim();
  const tags = Array.isArray(data.tags) ? data.tags.map(String) : [];
  return normalizePersona({
    name,
    description,
    greeting,
    sampleDialogue,
    tagline: String(data.creator_notes || '').split('\n')[0].slice(0, 120) || undefined,
    style: tags.slice(0, 3).join(' · ') || 'Character card',
    portrait
  });
};

/**
 * The prompt a custom persona plays from: the description as written, and
 * the sample dialogue as examples of its voice. Built-ins already carry a
 * finished `prompt`; this is only for cards, whose fields are separate.
 */
export const personaPromptOf = (persona) => {
  if (!persona?.custom) return persona?.prompt || '';
  const parts = [`You are playing as ${persona.name}.`];
  if (persona.description) parts.push(persona.description);
  if (persona.sampleDialogue) parts.push(`Examples of how ${persona.short} speaks:\n${persona.sampleDialogue}`);
  return parts.join('\n\n');
};

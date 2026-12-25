// Set up before every test file (vitest.config.js). The second and third
// computer seats act on a copy of the table on which their name is exchanged
// with "ai", and the copy is exchanged back (src/engine/mirror.js). Only the
// fields named in its lists are: a player written into any other field stays
// behind under the wrong name, and an effect of AI2 waits for the turn of AI.
//
// So every table and every instruction the tests put through the engine is
// looked over here. A field that holds a seat's name and is in neither list
// fails the test that wrote it. Register the field in SIDE_VALUE_KEYS or
// SIDE_KEYED_MAPS and give it a value in the four-seat table of
// s2b-transposition.test.js. If what it holds is a word and never a player,
// say so below. A seat written into a longer text ("ai2|Card|words") is never
// exchanged: give it a field of its own.
//
// A Map or a Set is reported too, because it comes out of the exchange empty,
// and so is a function, which no save and no database can hold.
import { types } from 'node:util'
import { afterEach } from 'vitest'
import { SIDE_KEYED_MAPS, SIDE_VALUE_KEYS } from './src/engine/mirror.js'

/** The fields that hold a word spelled like a seat, with the words and what they mean. */
const WORDS = {
  kind: [['player', 'ai'], 'who sits in a chair, a person or the computer, or that a target is a player and not a card'],
  targetKind: [['player'], 'that damage was dealt to a player and not to a permanent'],
  targets: [['player'], 'the kinds of things a damage trigger counts ("a player or planeswalker")'],
  scope: [['player'], 'that a printed instruction speaks of a player'],
  targetPlayer: [['player'], 'that a printed instruction targets a player'],
}
/** Maps that may have the one key "player", which is a word there: what may be aimed at. */
const PLAYER_WORDS = new Set(['target'])
/** A name for one request, only ever compared as a whole. */
const NAMES = new Set(['pickId'])
/** A turn's stamp ("5:ai2:upkeep"), which mirror.js takes apart. */
const TURN_STAMP = /^\d+:(?:player|ai\d*)(?=:|$)/
/** Fields that name a seat on tables that are never exchanged. */
const NEVER_EXCHANGED = {
  attacking: 'older tests write whom a creature attacks here; the engine reads only whether it does, and keeps the player in attackingPlayer',
  attackTarget: 'the boards Practice Mode tries a card on are built and read by one seat (practiceBoard.js)',
}

/** Texts, not names: what the game log says and what a player wrote about themselves. */
const TEXTS = new Set(['logHistory', 'profile'])
/** Printed words. */
const WORDING = new Set(['rulesText', 'raw', 'text', 'effectText', 'trigger'])

const isSeat = text => text === 'player' || (text.length < 5 && text.startsWith('ai') && /^ai\d*$/.test(text))
// Between signs that join the parts of a key: "ai2|Card|words", "7:ai2". An id
// ("ai2_card") begins with its seat and is exchanged.
const holdsSeat = text => (text.includes('player') || text.includes('ai')) && /(?:^|[|:;,/#@=>+~])(?:player|ai\d*)(?:[|:;,/#@=>+~](?! )|$)/.test(text.replace(TURN_STAMP, ''))
// A map from seats to something. "player" beside other names is a common field.
const isSeatKey = field => field !== 'player' && isSeat(field)
const onlyPlayer = value => { let any = false; for (const field in value) { if (field !== 'player') return false; any = true } return any }
const allowed = (key, seat) => SIDE_VALUE_KEYS.has(key) || Object.hasOwn(NEVER_EXCHANGED, key) || (Object.hasOwn(WORDS, key) && WORDS[key][0].includes(seat))

// Tables share almost everything with the one before, so an object is looked
// over once. `way` holds the fields that lead to it.
const seen = new WeakSet(), found = new Map(), way = []
const note = (key, what) => { if (!found.has(key)) found.set(key, `"${key}" ${what} (${way.join('.')})`) }
const look = (value, key, isTable) => {
  if (typeof value === 'string') {
    if (isSeat(value)) { if (!allowed(key, value)) note(key, `names the seat "${value}"`) }
    else if (!NAMES.has(key) && !WORDING.has(key) && holdsSeat(value)) note(key, `names a seat inside a text, "${value.slice(0, 60)}"`)
    return
  }
  if (typeof value === 'function') { note(key, 'holds a function'); return }
  if (value === null || typeof value !== 'object' || seen.has(value)) return
  seen.add(value)
  if (value instanceof Map || value instanceof Set) { note(key, `is a ${value.constructor.name}`); return }
  if (Array.isArray(value)) { for (const item of value) look(item, key, false); return }
  const isMap = isTable === 'map'
  if (isTable === false && !PLAYER_WORDS.has(key) && onlyPlayer(value)) note(key, 'is a map with the only key "player"')
  for (const field in value) {
    const mapped = isMap || isSeatKey(field)
    if (mapped && !isMap) note(key ?? field, `is a map with the key "${field}"`)
    const it = value[field], type = typeof it
    if (it === null || (type !== 'object' && type !== 'string' && type !== 'function') || TEXTS.has(field)) continue
    way.push(field)
    look(it, mapped ? key : field, isTable === true && SIDE_KEYED_MAPS.has(field) ? 'map' : false)
    way.pop()
  }
}

/**
 * Called by the engine as the tests load it (vitest.config.js): a table, or a
 * list of instructions. A reader that is watched (rememberedReads.js) passes a
 * stand-in for the table, which would take the look for a reading of it all.
 */
globalThis.__lookForSeatNames = (tableOrList, isList) => {
  if (tableOrList && typeof tableOrList === 'object' && !types.isProxy(tableOrList)) look(tableOrList, isList ? 'mutations' : null, !isList)
}

/** What was found since the last call, as one text, or null. */
export const strayed = () => {
  const fields = [...found.values()].join('; ')
  found.clear()
  return fields || null
}

afterEach(() => {
  const fields = strayed()
  if (fields) throw new Error(`A field holds a seat's name but is not in the lists of src/engine/mirror.js, so AI2 and AI3 leave it behind under the wrong name, or something a match cannot be saved with: ${fields}. What to do is explained in vitest.seat-names.js.`)
})

// src/services/hangoutTypes.js — the shapes Brew Night is built from (0.96.0).
//
// Brew Night is the room where you sit down with one to three planeswalkers,
// open simulated packs and build a Commander deck together. A dozen modules
// meet in it — the card catalogue, the pack collation, the brief's rules, the
// room reducer, the planeswalkers' turn, the scripted partner, the screen —
// and every one of them passes the same few records around. They are written
// down ONCE, here, so a module can be read against the shape it promises
// rather than against whatever its neighbour happened to build.
//
// DATA ONLY: a handful of frozen vocabularies and the JSDoc typedefs. No
// React, no fetch, no storage, nothing that runs. Node-side tests import it
// as freely as components do.

/** The slots of a deck's skeleton, and the role a card is filed under. */
export const ROLES = Object.freeze(['land', 'ramp', 'draw', 'removal', 'wipe', 'theme', 'win', 'other']);

/** How a planeswalker is taking it. Shown as an icon AND a word, never as colour alone. */
export const MOODS = Object.freeze(['keen', 'wary', 'amused', 'sour', 'idle']);

/** What a planeswalker can think of one card. `love`/`want` read as a tick, `meh`/`nope` as a cross. */
export const FEELINGS = Object.freeze(['love', 'want', 'laugh', 'meh', 'nope']);

/** The kinds of pack the room opens. All of them are simulated random pools. */
export const PACK_KINDS = Object.freeze(['legends', 'brew', 'guest', 'set', 'shelf']);

/** What an offer asks of the player. A planeswalker never changes the deck; it offers. */
export const OFFER_KINDS = Object.freeze(['add', 'cut', 'crown', 'rule', 'name']);

/** The five colours in the order every identity string is written in. */
export const COLOR_ORDER = Object.freeze(['W', 'U', 'B', 'R', 'G']);

/** The basic land that pays for each colour, and the one a colourless deck runs. */
export const BASIC_FOR = Object.freeze({ W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest', C: 'Wastes' });

/** Who an action came from. Only the player may break a creative rule, and only by saying so. */
export const SOURCES = Object.freeze(['player', 'guest', 'auto']);

/**
 * A card as the room knows it: everything `extractCardProperties` keeps (so
 * the hover preview and the engine's commander checks read it unchanged) plus
 * what a deckbuilder needs and the game never did.
 *
 * @typedef {object} CatCard
 * @property {string} id            Scryfall's id for THIS printing.
 * @property {string} oracleId      The same card across printings; singleton is counted on it.
 * @property {string} name          Scryfall's full name ("Front // Back" for two-faced cards).
 * @property {string} frontName     The front face's name — what a decklist line carries.
 * @property {string} typeLine
 * @property {string} manaCost
 * @property {number} cmc
 * @property {string[]} colors
 * @property {string[]} colorIdentity
 * @property {string} rulesText     Front face only (see scryfall.js).
 * @property {string} backRulesText
 * @property {string|null} power
 * @property {string|null} toughness
 * @property {string|null} loyalty
 * @property {string[]} keywords
 * @property {string} [layout]
 * @property {object[]} [cardFaces]
 * @property {boolean} isLegendary
 * @property {string} rarity        'common' | 'uncommon' | 'rare' | 'mythic' | 'special' | 'bonus'
 * @property {string} imageUrl      The legacy JPEG the table and the hover preview read.
 * @property {string} backImageUrl
 * @property {{thumb: string, grid: string, display: string}} images       WebP first, the JPEG as fallback; '' when there is none.
 * @property {{thumb: string, grid: string, display: string}|null} backImages
 * @property {string} set           Set code of this printing.
 * @property {string} setName
 * @property {string} collectorNumber
 * @property {string} releasedAt    'YYYY-MM-DD' of this printing.
 * @property {boolean} reprint
 * @property {number|null} usd
 * @property {number|null} usdFoil
 * @property {number|null} usdEtched
 * @property {number|null} edhrecRank
 * @property {'legal'|'banned'|'not_legal'|'restricted'|null} legalCommander   null = not known.
 * @property {boolean|null} [digital]   Only exists in a digital game (Arena, MTGO). null/absent = not known.
 * @property {string[]} [games]         Where the printing exists: 'paper' | 'arena' | 'mtgo'.
 * @property {string} [setType]         Scryfall's set type ('expansion', 'alchemy', 'funny', …).
 *   The three say WHY a card is not legal, for a sentence a player can use. A record from before
 *   they were kept simply does not have them.
 * @property {string} artist
 * @property {string} scryfallUri
 * @property {{price: boolean, rank: boolean, legality: boolean}} known
 *   False where the record came from somewhere that never carried the fact
 *   (a card read back from the match cache has no price). An unknown fact is
 *   "unverified" in the room: it neither passes nor fails a rule.
 */

/**
 * One rule of the brief. At most one per kind.
 *
 * @typedef {object} Constraint
 * @property {string} kind     A key of CONSTRAINT_KINDS (hangoutConstraints.js).
 * @property {object} params
 * @property {'player'|'brief'|string} by   Who set it: the player, the dealt brief, or a guest id.
 */

/**
 * @typedef {object} Brief
 * @property {string} title
 * @property {Constraint[]} constraints
 * @property {{cardId: string, kinds: string[]}[]} exceptions   Cards the player added anyway, and the rules each breaks.
 * @property {boolean} rule0   The table plays Rule 0: cards Commander's list keeps out, and a commander the
 *   rules would not let lead, may be in the deck — by the player's leave. Set by the player alone; which
 *   cards are in under it is read off the deck (`ruleZeroCards`), never stored.
 * @property {{state: 'idle'|'checking'|'ok'|'tight'|'unknown', commanders: number|null, cards: number|null}} probe
 */

/**
 * @typedef {object} PackSlot
 * @property {string} cardId
 * @property {string} slot     What the slot was for: a role, a rarity, 'deepcut', 'signpost', 'legend', 'wildcard'.
 */

/**
 * @typedef {object} Pack
 * @property {string} id
 * @property {'legends'|'brew'|'guest'|'set'|'shelf'} kind
 * @property {string} label
 * @property {string|null} by        The guest who brought it, for a guest's pack.
 * @property {string|null} setCode
 * @property {number} seed
 * @property {PackSlot[]} slots      In REVEAL order: the last slot is the one the table holds its breath for.
 * @property {number} revealed       How many slots have been turned face up. Cosmetic: every card is in the pool from the moment the pack opens.
 */

/**
 * The candidates the app has dealt for a planeswalker to choose from. Cards
 * are referred to by `ref` ("c1".."c15") in a prompt and in a reply, so a
 * name the model invented has nowhere to land.
 *
 * @typedef {object} Spread
 * @property {string} id
 * @property {number} beat
 * @property {{role?: string, text?: string, type?: string, tribe?: string, maxUsd?: number, deep?: boolean}|null} ask
 * @property {{ref: string, cardId: string, fresh: boolean}[]} cards   `fresh` marks the deep cuts dealt beside the solid picks.
 * @property {'pack'|'scryfall'|'edhrec'|'pool'} source
 */

/**
 * @typedef {object} DeckEntry
 * @property {string} cardId
 * @property {number} qty
 * @property {string} role       One of ROLES.
 * @property {'player'|string} by  The player, or the guest whose offer it was.
 * @property {string} why        The reason given with the offer, '' otherwise.
 * @property {number} beat
 */

/**
 * @typedef {object} Deck
 * @property {string} name
 * @property {string|null} commanderId
 * @property {string|null} backgroundId
 * @property {DeckEntry[]} entries   The ninety-nine (or ninety-eight). Never holds the commander or the Background.
 */

/**
 * @typedef {object} Offer
 * @property {string} id
 * @property {number} beat
 * @property {string} by            Guest id.
 * @property {'add'|'cut'|'crown'|'rule'|'name'} kind
 * @property {string|null} cardId   For add / cut / crown.
 * @property {Constraint|null} rule For rule.
 * @property {string|null} name     For name.
 * @property {string} why
 * @property {string|null} role     The role an add would be filed under.
 * @property {Object<string, 'yes'|'no'>} votes   What the OTHER guests make of it, by guest id.
 * @property {'open'|'taken'|'passed'|'refused'} status
 * @property {{code: string, reason: string}|null} refusal   Why the table said no, for a refused offer.
 */

/**
 * @typedef {object} TalkLine
 * @property {string} id
 * @property {number} beat
 * @property {'player'|'notice'|string} from   A guest id, the player, or the app speaking out of character.
 * @property {string|null} to
 * @property {'say'|'aside'|'greeting'|'notice'} kind
 * @property {string} text
 * @property {string[]} cardIds   Cards the line is about, drawn as chips under it.
 */

/**
 * The room. A plain serialisable object: everything in it survives a save and
 * a reload. What is only happening RIGHT NOW (who is thinking, which way a
 * portrait is looking, a card in flight) lives in the screen's own state and
 * is never written here.
 *
 * @typedef {object} Room
 * @property {1} v
 * @property {string} id
 * @property {number} seed
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {number} beat          Counts the things the player did that the table could react to.
 * @property {'packs'|'build'} view
 * @property {string[]} guests      Persona ids, one to three.
 * @property {Brief} brief
 * @property {Object<string, CatCard>} cards   Every card the room refers to, by id, and no others.
 * @property {Pack[]} packs
 * @property {string[]} pool        Card ids of everything opened, in the order it was opened.
 * @property {Spread|null} spread
 * @property {Deck} deck
 * @property {{cardId: string, reason: string}[]} maybe
 * @property {Offer[]} offers
 * @property {TalkLine[]} transcript
 * @property {{id: string, text: string, from: string}[]} wishes   What the player said they wanted. Quoted to every guest; deletable.
 * @property {{likes: string[], dislikes: string[], rankFloor: number}} steer   Oracle ids the player took or passed, and how weird to go.
 * @property {{calls: number, cap: number, scripted: boolean, fails: Object<string, number>, demoted: string[]}} ai
 * @property {{code: string, reason: string, cardId: string|null, overridable: boolean, breaks: {kind: string, text: string}[], beat: number}|null} refusal
 *   The last thing the room would not do, and why. Cleared by the next thing it does.
 * @property {object[]} undo        Deck snapshots, newest last, at most twenty.
 * @property {{deckId: string, at: string}|null} saved
 */

/**
 * What a planeswalker's turn hands back, whether a model wrote it or the
 * scripted partner did. `say` is already clamped; `offers` have already been
 * through the room's rules.
 *
 * @typedef {object} WalkerTurn
 * @property {string} say
 * @property {string|null} to
 * @property {string} mood          One of MOODS.
 * @property {string|null} remember A wish the guest noted from what the player said.
 * @property {Offer[]} offers
 * @property {{cardId: string, feeling: string}[]} reactions
 * @property {{code: string, text: string}[]} refusals   Picks the table refused, in the app's words.
 * @property {number} calls         Model calls spent.
 * @property {boolean} scripted     True when the scripted partner answered.
 * @property {{kind: string, title: string, detail: string}|null} failure
 */

export {};

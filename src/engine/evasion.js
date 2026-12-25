import { readStaticCondition } from './staticConditions';
import { liveStationText } from './station';
import creatureCatalog from './creatureTypes.json';

// The landwalk forms for which combat can inspect a defending battlefield.
export const LANDWALK_KEYWORDS = ['swampwalk','islandwalk','forestwalk','mountainwalk','plainswalk','nonbasic landwalk'];

// Whole printed self-restrictions only. Conditions and additional instructions
// must not become unconditional evasion or a partial coverage claim.
// EDHREC cluster 178 — the card's own name reads as "this creature" (Skrelv,
// Defector Mite: "Skrelv can't block."): the whole name or the part before
// its comma.
const selfNamed = (line, name) => {
  // CR 207.2c — an ability word or a flavor word before the line says nothing
  // of its own ("Fear Gas — Wraith can't be blocked.").
  const text = String(line || '').trim().replace(/^[A-Z][\w'’ -]{1,40} — (?=\S)/, '');
  const full = String(name || '').trim(), short = full.split(',')[0].trim();
  // EDHREC cluster 330 — a double-faced card's face by its own name ("Norman
  // Osborn can't be blocked." on Norman Osborn // Green Goblin).
  const faces = full.includes(' // ') ? full.split(' // ').flatMap(f => [f.trim(), f.split(',')[0].trim()]) : [];
  for (const n of [full, short, ...faces]) if (n && text.startsWith(`${n} `)) return `This creature ${text.slice(n.length + 1)}`;
  return text;
};
export const selfBlockingRestriction = (line, name = null) => {
  // EDHREC cluster 333 — and "This land can't be blocked." (Secret Tunnel, a creature once animated).
  const match=/^this (?:creature|token|land) can't (block and can't be blocked|block or be blocked|be blocked|block)\.?$/i.exec(selfNamed(line, name));
  if(!match)return null;
  const text=match[1].toLowerCase();
  return {cantBlock:text!=='be blocked',unblockable:text!=='block'};
};
// EDHREC cluster 226 — read the live text: a band (level up, station) the
// permanent has not reached prints no restriction.
export const hasSelfBlockingRestriction = (card,property) => String(liveStationText(card)||'').split('\n')
  .some(line=>selfBlockingRestriction(line,card?.name)?.[property]);
// EDHREC cluster 178 — "This creature can't attack or block unless you have
// the city's blessing" (Wayward Swordtooth), "… unless you control seven or
// more lands" (Topiary Stomper): the restriction holds while the condition
// (staticConditions.js) does not. computeStatics marks it.
export const conditionalCombatRestriction = (line, name = null) => {
  const m = /^this creature can't (attack or block|attack|block) unless (.+?)\.?$/i.exec(selfNamed(line, name));
  const condition = m && readStaticCondition(m[2]);
  if (!condition) return null;
  const what = m[1].toLowerCase();
  return { attack: what !== 'block', block: what !== 'attack', condition };
};

// EDHREC cluster 535 — "This creature can't attack unless defending player
// controls an Island." (Dandân, Pirate Ship, Sea Serpent): a restriction per
// attack target (CR 508.1c) — the creature may attack a player who controls
// one, and that player's planeswalkers, and no other. The kinds read: a basic
// land type, "a snow land" (Ronom Serpent), "a creature with flying" (Lurking
// Green Dragon), "a blue permanent" (Whimwader), "an enchantment or an
// enchanted permanent" (Godhunter Octopus); and the converse "can't attack if
// defending player controls an untapped creature with power 3 or greater"
// (Goblin Mutant, Orgg). computeStatics marks the seats it can't attack.
export const defenderAttackRestriction = (line, name = null) => {
  const text = selfNamed(String(line || '').replace(/\([^)]*\)/g, '').replace(/[‘’]/g, "'").trim(), name);
  const unless = /^this creature can't attack unless defending player controls an? (.+?)\.?$/i.exec(text);
  if (unless) {
    const what = unless[1].trim();
    const land = /^(Plains|Island|Swamp|Mountain|Forest)$/i.exec(what);
    if (land) return { needs: { kind: 'landType', type: land[1][0].toUpperCase() + land[1].slice(1).toLowerCase() } };
    if (/^snow land$/i.test(what)) return { needs: { kind: 'snowLand' } };
    if (/^creature with flying$/i.test(what)) return { needs: { kind: 'flyingCreature' } };
    const colored = /^(white|blue|black|red|green) permanent$/i.exec(what);
    if (colored) return { needs: { kind: 'colorPermanent', color: colored[1].toLowerCase() } };
    if (/^enchantment or an enchanted permanent$/i.test(what)) return { needs: { kind: 'enchantmentOrEnchanted' } };
    return null;
  }
  const iff = /^this creature can't attack if defending player controls an untapped creature with power (\d+) or greater\.?$/i.exec(text);
  return iff ? { forbids: { kind: 'untappedCreaturePower', min: Number(iff[1]) } } : null;
};
export const hasDefenderAttackRestriction = card => String(card?.rulesText || '').split('\n').some(line => !!defenderAttackRestriction(line, card?.name));

// EDHREC cluster 535 — "This creature can't be blocked by Walls." (Juggernaut),
// "… by Humans" (Stromkirk Noble), "… by Knights or Walls" (Rampart Smasher),
// "… by Eldrazi Scions" (Kor Castigator: a creature that is both), "… by
// artifact creatures" (Clockwork Steed), "… by creature tokens" (Rubblebelt
// Runner), "… by creatures with flying" (Skyscythe Engulfer): what a blocker
// may not be, read off the attacker's own line. A kind it does not know (the
// monarch's creatures, enchanted creatures) is not read.
const CREATURE_TYPE_OF = new Map(creatureCatalog.types.map(t => [t.toLowerCase(), t]));
const singularType = word => {
  const w = String(word || '').toLowerCase();
  for (const guess of [w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ves$/, 'f'), w.replace(/ies$/, 'y'), w.replace(/en$/, ''), w.replace(/men$/, 'man')])
    if (CREATURE_TYPE_OF.has(guess)) return CREATURE_TYPE_OF.get(guess);
  return null;
};
export const blockedByRestriction = (line, name = null) => {
  const m = /^this creature can't be blocked by (.+?)\.?$/i.exec(selfNamed(String(line || '').replace(/\([^)]*\)/g, '').replace(/[‘’]/g, "'").trim(), name));
  if (!m) return null;
  const what = m[1].trim();
  if (/^artifact creatures$/i.test(what)) return { artifactCreatures: true, label: 'artifact creatures' };
  if (/^(?:creature )?tokens$/i.test(what)) return { tokens: true, label: what.toLowerCase() };
  const keyword = /^creatures with (flying|horsemanship)$/i.exec(what);
  if (keyword) return { keyword: keyword[1].toLowerCase(), label: what.toLowerCase() };
  // One or more creature types, each named in the plural as printed.
  if (!/^[A-Z]/.test(what)) return null;
  const types = what.split(/\s*,\s*(?:or\s+)?|\s+or\s+/).map(part => part.trim().split(/\s+/).map(singularType));
  return types.length && types.every(all => all.length && all.every(Boolean)) ? { types, label: what } : null;
};
export const blockedByRestrictionsOf = card => String(liveStationText(card) || '').split('\n').map(line => blockedByRestriction(line, card?.name)).filter(Boolean);

// EDHREC cluster 535 — "This creature can't block creatures with power 2 or
// greater." (Zurgo Bellstriker by his first name, Ironclaw Orcs), "… with
// power 2 or less." (Sunweb, Cyclops Tyrant), "… with power greater than this
// creature's power." (Spitfire Handler): the blocker's own restriction, read
// against the attacker's power as blocks are declared. A way to pay past it
// (Hipparion's "unless you pay {1}") is not read.
export const blockPowerRestriction = (line, name = null) => {
  let text = selfNamed(String(line || '').replace(/\([^)]*\)/g, '').replace(/[‘’]/g, "'").trim(), name);
  const first = String(name || '').split(/[ ,]/)[0];
  if (first && text.startsWith(`${first} can't block `)) text = `This creature ${text.slice(first.length + 1)}`;
  const bound = /^this creature can't block creatures with power (\d+) or (greater|less)\.?$/i.exec(text);
  if (bound) return /greater/i.test(bound[2]) ? { min: Number(bound[1]) } : { max: Number(bound[1]) };
  return /^this creature can't block creatures with power greater than this creature's power\.?$/i.test(text) ? { overOwn: true } : null;
};
export const blockPowerRestrictionsOf = card => String(liveStationText(card) || '').split('\n').map(line => blockPowerRestriction(line, card?.name)).filter(Boolean);
// "Creatures your opponents control without flying or reach can't block
// creatures with power 2 or less." (Sidar Kondo of Jamuraa): the same bound,
// put on each such creature by computeStatics (`cantBlockPowerAtMost`).
export const opponentsBlockPowerLock = line => {
  const m = /^creatures your opponents control without flying or reach can't block creatures with power (\d+) or less\.?$/i.exec(String(line || '').replace(/[‘’]/g, "'").trim());
  return m ? { max: Number(m[1]) } : null;
};

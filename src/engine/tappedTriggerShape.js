export const selfTapDamage=ability=>ability?.kind==='triggered'&&
 /^whenever this (?:land|creature|artifact|permanent) becomes tapped$/i.test(ability.trigger||'')&&
 ability.effects?.length===1&&ability.effects[0].kind==='damage'&&ability.effects[0].target==='you'&&
 Number.isFinite(ability.effects[0].amount)&&ability.effects[0].amount>0?ability.effects[0]:null;

// EDHREC cluster 178 — Magda, Brazen Outlaw: "Whenever a Dwarf you control
// becomes tapped, …" — another permanent watching its controller's
// creatures of a type (or any creature) tap.
export const observedTapType=ability=>{
 if(ability?.kind!=='triggered'||!ability.effects?.length||ability.effects.some(e=>e.kind==='unparsed'))return null;
 const m=/^[Ww]henever an? (creature|[A-Z][a-z]+) you control becomes tapped$/.exec(String(ability.trigger||''));
 return m?m[1]:null;
};

// EDHREC cluster 185 — Manabarbs: "Whenever a player taps a land for mana,
// this enchantment deals 1 damage to that player." — any seat's land, tapped
// for mana; "that player" is the land's controller.
// EDHREC cluster 433 — and an OPPONENT's land (Vorinclex, Voice of Hunger) or
// artifact (Treasure Nabber) tapped for mana: whose, and what was tapped.
export const manaTapWatcherShape=ability=>{
 if(ability?.kind!=='triggered'||!ability.effects?.length||ability.effects.some(e=>e.kind==='unparsed'))return null;
 const m=/^[Ww]henever (a player|an opponent) taps (a land|an artifact) for mana$/.exec(ability.trigger||'');
 return m?{opponent:m[1]==='an opponent',type:m[2]==='a land'?'land':'artifact'}:null;
};
export const manaTapWatcher=ability=>!!manaTapWatcherShape(ability);

export const selfManaTapToken=ability=>ability?.kind==='triggered'&&
 /^whenever you tap this (?:land|creature|artifact|permanent) for mana$/i.test(ability.trigger||'')&&
 ability.effects?.length===1&&ability.effects[0].kind==='targetPlayerTokens'?ability.effects[0]:null;

// EDHREC cluster 373 — Zhur-Taa Druid: "Whenever you tap this creature for
// mana, it deals 1 damage to each opponent." Any other fully read effect of
// the self mana-tap trigger, recorded when the tap happens as the token form
// above is, and resolved as its compiled effects.
export const selfManaTapAbility=ability=>ability?.kind==='triggered'&&!selfManaTapToken(ability)&&
 /^whenever you tap this (?:land|creature|artifact|permanent) for mana$/i.test(ability.trigger||'')&&
 !!ability.effects?.length&&ability.effects.every(e=>e.kind==='damage'&&Number.isFinite(e.amount)&&/^each opponent$/i.test(e.target||''));

// EDHREC cluster 378 — Kilo, Apogee Mind: "Whenever Kilo becomes tapped,
// proliferate." The source's own tap, by its name or "this …", recorded when
// the tap happens as the damage form above is.
export const selfTapAbility=(ability,card)=>{
 if(ability?.kind!=='triggered'||selfTapDamage(ability))return false;
 const m=/^whenever (.+?) becomes tapped$/i.exec(String(ability.trigger||''));
 if(!m)return false;
 const who=m[1].toLowerCase(),name=String(card?.name||'').split(' // ')[0].toLowerCase();
 return (/^this (?:land|creature|artifact|permanent)$/.test(who)||!!name&&[name,name.split(',')[0]].includes(who))&&
  !!ability.effects?.length&&ability.effects.every(e=>e.kind==='proliferate'||
   // EDHREC cluster 558 — Phyrexian Atlas: corrupted's loss for the opponents with the poison.
   e.kind==='life'&&e.minPoison>0&&e.who==='opponent'&&e.scope==='each');
};

// EDHREC cluster 543 — an emblem's "Whenever an artifact you control becomes
// tapped, draw a card." (Tezzeret, Betrayer of Flesh's −6): the emblem
// watches its controller's artifacts, as Magda watches her Dwarves.
export const emblemTapType=ability=>ability?.kind==='triggered'&&!!ability.effects?.length&&!ability.effects.some(e=>e.kind==='unparsed')&&
 /^whenever an artifact you control becomes tapped$/i.test(String(ability.trigger||''))?'artifact':null;

// EDHREC cluster 558 — Relic Putrescence: "Whenever enchanted artifact
// becomes tapped, its controller gets a poison counter." The Aura watches the
// permanent it is attached to; "its controller" is that permanent's.
// EDHREC cluster 562 — Darksteel Garrison ("Whenever fortified land becomes
// tapped, …") and C.A.M.P. ("Whenever fortified land is tapped for mana, …").
// A pay-or-suffer rider folded into a target ("… to that creature's
// controller unless that player pays {3}", Seizures) is read by nobody: the
// trigger keeps refusing rather than resolving to nothing.
export const attachedTapType=ability=>{
 if(ability?.kind!=='triggered'||!ability.effects?.length||ability.effects.some(e=>e.kind==='unparsed'||/\bunless\b/i.test(String(e.target||''))))return null;
 const m=/^whenever (?:enchanted|fortified) (artifact|creature|land|permanent) becomes tapped$/i.exec(String(ability.trigger||''));
 return m?m[1].toLowerCase():null;
};
export const attachedManaTapType=ability=>{
 if(ability?.kind!=='triggered'||!ability.effects?.length||ability.effects.some(e=>e.kind==='unparsed'||/\bunless\b/i.test(String(e.target||''))))return null;
 const m=/^whenever (?:enchanted|fortified) (artifact|creature|land|permanent) is tapped for mana$/i.exec(String(ability.trigger||''));
 return m?m[1].toLowerCase():null;
};

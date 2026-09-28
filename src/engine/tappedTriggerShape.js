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
export const manaTapWatcher=ability=>ability?.kind==='triggered'&&/^[Ww]henever a player taps a land for mana$/.test(ability.trigger||'')&&
 !!ability.effects?.length&&!ability.effects.some(e=>e.kind==='unparsed');

export const selfManaTapToken=ability=>ability?.kind==='triggered'&&
 /^whenever you tap this (?:land|creature|artifact|permanent) for mana$/i.test(ability.trigger||'')&&
 ability.effects?.length===1&&ability.effects[0].kind==='targetPlayerTokens'?ability.effects[0]:null;

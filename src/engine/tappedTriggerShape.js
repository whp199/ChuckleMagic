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

export const selfManaTapToken=ability=>ability?.kind==='triggered'&&
 /^whenever you tap this (?:land|creature|artifact|permanent) for mana$/i.test(ability.trigger||'')&&
 ability.effects?.length===1&&ability.effects[0].kind==='targetPlayerTokens'?ability.effects[0]:null;

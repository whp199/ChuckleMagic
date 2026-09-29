// The full Braids instruction stays together so its optional payment gates
// every opponent's choice and the reward counts only actual nonpayments.
export const sharedSacrificeText = text => /^you may sacrifice an artifact, creature, enchantment, land, or planeswalker\. if you do, each opponent may sacrifice a permanent(?: of their choice)? that shares a card type with it\. for each opponent who doesn't, that player loses 2 life and you draw a card\.?$/i.test(String(text || '').trim());
export const sharedSacrificeShape = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'sharedSacrifice';

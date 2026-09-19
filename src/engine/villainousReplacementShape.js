// CR 701.55c: each applicable replacement adds one complete choice, in order.
export const extraVillainousChoice = text => /^if an opponent would face a villainous choice, they face that choice an additional time\.(?:\s*\([^)]*\))?$/i.test(String(text || '').trim());

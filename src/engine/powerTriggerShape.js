export const powerTriggerShape = ability => ability?.kind === 'triggered' && ability.effects?.length === 1 &&
 ['entryPowerBranch', 'counterThenPowerTokens', 'entryGreatestPowerDraw'].includes(ability.effects[0].kind) ? ability.effects[0] : null;

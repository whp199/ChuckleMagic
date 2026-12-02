// EDHREC cluster 560 — leaf shape helpers for Provoke (CR 702.39) so
// compiler modules can construct/detect provoke abilities without pulling in
// combat/targeting resolution dependencies.

export const PROVOKE_TRIGGER = 'Whenever this creature attacks';

export const isProvokeAbility = (ability) =>
  ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'provoke';

export const provokeAbility = (card, index = null) => ({
  id: index == null
    ? `${card?.instanceId || card?.name}#provoke`
    : `${card?.instanceId || card?.name}#provokeGrant.${index}`,
  kind: 'triggered',
  timing: 'triggered',
  keyword: 'provoke',
  ...(index != null ? { grantedKeyword: true } : {}),
  trigger: PROVOKE_TRIGGER,
  raw: 'Provoke',
  effectText: 'You may have target creature defending player controls untap and block this creature this combat if able.',
  costs: [],
  effects: [{ kind: 'provoke' }],
  confidence: 'exact'
});

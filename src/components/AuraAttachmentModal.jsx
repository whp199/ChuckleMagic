import CostChoiceModal from './CostChoiceModal';
import { findPermanent } from '../engine/seats';
import { auraEntryPlan } from '../engine/auraEntry';

// These are attachment choices during entry, not spell targets or costs.
// Keep the actual object reference separate from the card used by the picker.
export default function AuraAttachmentModal({ request, state, seatLabel, onChoose }) {
  const deferred = request.deferredMutation || request.deferredTransaction || request.deferredEntry || request.deferredBatch;
  const plan = auraEntryPlan(state, request.choiceCard || request.preparedAura, request.controller, {
    eligibleHosts: deferred?.eligibleHosts || deferred?.payload?.eligibleHosts || deferred?.overrides?.eligibleHosts
  });
  const candidates = (plan.options || []).flatMap(attachment => {
    if (attachment.kind === 'player') return [{
      instanceId: `aura-player-${attachment.controller}`, name: seatLabel(attachment.controller),
      isPlayerTarget: true, attachment
    }];
    const found = findPermanent(state, attachment.cardId);
    if (!found || (found.card.enteredAt ?? null) !== (attachment.enteredAt ?? null)) return [];
    return [{ ...found.card, attachment, targetZoneLabel: seatLabel(found.seat) }];
  });
  return <CostChoiceModal key={JSON.stringify(candidates.map(card => card.attachment))}
    sourceName={request.cardName}
    need={{ atom: { kind: 'choice' }, count: candidates.length ? 1 : 0,
      prompt: 'Choose what the Aura enchants',
      description: `${request.cardName} will enter attached to your choice.`,
      emptyText: 'No legal attachment remains. Confirm to finish resolving this effect.' }}
    candidates={candidates}
    onConfirm={ids => onChoose(candidates.find(card => card.instanceId === ids[0])?.attachment ?? null)}
  />;
}

import CardNameChoiceModal from './CardNameChoiceModal';
import BrainstormModal from './BrainstormModal';
import CostChoiceModal from './CostChoiceModal';
import ModalChoiceModal from './ModalChoiceModal';
import DamageOrderModal from './DamageOrderModal';

export default function ResolutionChoiceModal({request,onAnswer}) {
  if (!request) return null;
  if (request.kind==='cardName') return <CardNameChoiceModal sourceName={request.sourceCardName} options={request.names} nonland={request.nonland} onChoose={(name,card)=>onAnswer({name,card})} />;
  if(request.kind==='cards'&&request.orderCards)return <BrainstormModal key={`${request.resumeKey}:${request.payload?.stage}`} isOpen hand={request.cards} count={request.max}
    title={request.orderTitle || `${request.sourceCardName} — Put Back in Any Order`}
    instruction={request.orderInstruction || 'back on top of your library — your FIRST pick is the next card you draw'}
    confirmLabel="Confirm Order" onComplete={({selectedInstanceIds})=>onAnswer(selectedInstanceIds)} />;
  if(request.kind==='damage')return <DamageOrderModal assignments={request.assignments} onComplete={onAnswer} />;
  // EDHREC cluster 112 — keyed by the question: two card choices in a row of
  // the same kind (Breach the Multiverse, one graveyard after another) must
  // not share one mounted modal, whose picks from the first question would
  // otherwise stand when the second opens.
  // EDHREC cluster 134 — and by the stage: a dig's second slot (Planar
  // Genesis, Ojer Kaslem) offers the same cards as its first.
  if (request.kind==='cards') return <CostChoiceModal key={`${request.resumeKey}:${request.payload?.stage??''}:${(request.cards||[]).map(c=>c.instanceId).join('|')}`} candidates={request.cards} selectableIds={request.selectableIds} sourceName={request.sourceCardName}
    showAbilityText={request.resumeKey==='triggerOrder'}
    need={{description:request.choiceDescription,emptyText:'No cards to choose.',atom:{kind:'choice'},count:request.max,min:request.min,exactOrNone:request.exactOrNone,prompt:request.prompt || request.choiceLabel,
      // EDHREC cluster 238 — a total to reach (collect evidence's mana value); declining answers none.
      ...(Number.isFinite(request.totalPowerMax) ? { totalPowerMax: request.totalPowerMax, powers: request.powers } : {}),
      ...(request.threshold ? { metric: request.metric, threshold: request.threshold } : {}), ...(request.declinable ? { cancelLabel: 'Decline' } : {})}}
    onConfirm={onAnswer} onCancel={request.declinable ? () => onAnswer([]) : undefined} />;
  // And by the card asked about: after the first of two commanders on their
  // way to a hand its answer must not stand chosen for the second.
  return <ModalChoiceModal key={`${request.resumeKey}:${request.payload?.cardId??''}:${request.payload?.to??''}`} isOpen sourceCardName={request.sourceCardName} modes={request.labels}
    confirmLabel={['chosenBlocks','chosenBlocksTax'].includes(request.resumeKey)?'Continue':'Resolve'}
    choiceNote={request.choiceNote} choiceLabel={request.choiceLabel || 'option'}
    min={request.multiple ? request.min : 1} max={request.multiple ? request.max : 1}
    onComplete={({selectedIndices})=>onAnswer(request.multiple ? selectedIndices : selectedIndices[0])} />;
}

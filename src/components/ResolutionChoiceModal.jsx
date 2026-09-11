import CostChoiceModal from './CostChoiceModal';
import ModalChoiceModal from './ModalChoiceModal';
import DamageOrderModal from './DamageOrderModal';

export default function ResolutionChoiceModal({request,onAnswer}) {
  if (!request) return null;
  if(request.kind==='damage')return <DamageOrderModal assignments={request.assignments} onComplete={onAnswer} />;
  if (request.kind==='cards') return <CostChoiceModal candidates={request.cards} sourceName={request.sourceCardName}
    showAbilityText={request.resumeKey==='triggerOrder'}
    need={{atom:{kind:'choice'},count:request.max,min:request.min,exactOrNone:request.exactOrNone,prompt:request.prompt || request.choiceLabel}} onConfirm={onAnswer} />;
  return <ModalChoiceModal isOpen sourceCardName={request.sourceCardName} modes={request.labels}
    confirmLabel={['chosenBlocks','chosenBlocksTax'].includes(request.resumeKey)?'Continue':'Resolve'}
    choiceNote={request.choiceNote} choiceLabel={request.choiceLabel || 'option'} min={1} max={1} onComplete={({selectedIndices})=>onAnswer(selectedIndices[0])} />;
}

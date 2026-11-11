// Physical faces are independent of copy effects and battlefield bookkeeping.
const FIELDS = ['name','typeLine','rulesText','manaCost','cmc','power','toughness','loyalty',
  'colors','color','keywords','imageUrl','backImageUrl','backRulesText','isLegendary'];
const snapshot = card => Object.fromEntries(FIELDS.flatMap(key => {
  const stamp='original'+key[0].toUpperCase()+key.slice(1);
  if (Object.hasOwn(card,stamp)) return card[stamp] == null ? [] : [[key,card[stamp]]];
  return Object.hasOwn(card,key) ? [[key,card[key]]] : [];
}));
const physical = card => card?.copyOriginal ? {...card,...card.copyOriginal} : card?.temporaryCopy
  ? {...card,layout:card.originalLayout,cardFaces:card.originalCardFaces} : card;
export const canTransform = card => {
  const base = physical(card);
  return !!base && base.layout === 'transform' && base.cardFaces?.length === 2 &&
    (!card.isToken || card.transformingToken === true);
};

export const transformFace = (card,index) => {
  if (!canTransform(card) || ![0,1].includes(index)) return null;
  const base=physical(card),front=card.transformFront || snapshot(base),face=base.cardFaces[index];
  // EDHREC cluster 136 — the front face keeps the whole card's name ("Front
  // // Back", as a fresh copy is named), so a permanent transformed back and a
  // fresh copy are grouped by the legend rule.
  const values={name:index===0 ? (front.name ?? face.name) : face.name,typeLine:face.typeLine,rulesText:face.rulesText,manaCost:face.manaCost || '',
    cmc:front.cmc ?? base.cmc,power:face.power ?? null,toughness:face.toughness ?? null,loyalty:face.loyalty ?? null,
    colors:face.colors || [],color:'',keywords:face.keywords,imageUrl:face.imageUrl ?? (index ? front.backImageUrl : front.imageUrl),
    backImageUrl:index ? front.imageUrl : front.backImageUrl,backRulesText:base.cardFaces[1-index].rulesText,
    isLegendary:/\blegendary\b/i.test(face.typeLine || '')};
  const next={...card,transformFront:front,transformFaceIndex:index};
  if (card.copyOriginal) next.copyOriginal={...card.copyOriginal,...values};
  else for (const field of FIELDS) {
    const stamp='original'+field[0].toUpperCase()+field.slice(1);
    // Animation and temporary copies continue to apply after transformation;
    // their cleanup restores the new face rather than the former face.
    if (Object.hasOwn(card,stamp)) next[stamp]=values[field] ?? null;
    else if (values[field] === undefined) delete next[field];
    else next[field]=values[field];
  }
  return next;
};

export const transformPermanent = (card,expected={}) => {
  if (!canTransform(card) || card.phasedOut ||
    Object.hasOwn(expected,'enteredAt') && (card.enteredAt ?? null)!==expected.enteredAt ||
    Object.hasOwn(expected,'count') && (card.transformCount || 0)!==expected.count) return card;
  return {...transformFace(card,card.transformFaceIndex === 1 ? 0 : 1),transformCount:(card.transformCount || 0)+1};
};

export const restoreTransformFront = card => {
  if (!card?.transformFront) return card;
  const next={...card};
  for (const field of FIELDS) delete next[field];
  Object.assign(next,card.transformFront);
  delete next.transformFront;delete next.transformFaceIndex;delete next.transformCount;
  // EDHREC cluster 545 — and the craft that returned it: a new object was crafted with nothing (CR 400.7).
  delete next.craftedWith;
  return next;
};

// Copy exceptions apply to both faces of a transforming token and become
// copiable values for later copies of that token.
export const withTransformCopyExceptions = (spec,{nonLegendary,exceptKeywords}={}) => {
  if (!spec?.transformingToken) return spec;
  const change=face=>({...face,
    ...(nonLegendary?{typeLine:String(face.typeLine || '').replace(/\bLegendary\s+/i,''),isLegendary:false}:{}),
    ...(exceptKeywords?.length?{
      rulesText:[face.rulesText,...exceptKeywords].filter(Boolean).join('\n'),
      ...(Array.isArray(face.keywords)?{keywords:[...new Set([...face.keywords,...exceptKeywords])]}:{})
    }:{})});
  return {...spec,cardFaces:spec.cardFaces.map(change),
    ...(spec.transformFront?{transformFront:change(spec.transformFront)}:{})};
};

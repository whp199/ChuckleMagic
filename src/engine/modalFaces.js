import { restorePrototype } from './prototype';
import { restoreCleave } from './cleave';
import {restoreTransformFront,restoreFlipFront} from './transform';
import {spellManaValue} from './delayedMana';
import {restoreSplitFace} from './splitFaces';
import {restoreFaceDown} from './faceDown';
import {restoreEarthbent} from './earthbend';
import {restoreReconfigured} from './reconfigure';
// Printed face choice is a play decision. Previewing a face never changes it.
// This leaf is shared by the UI, land plays and zone-change restoration.
const CHARACTERISTICS=['name','typeLine','rulesText','manaCost','cmc','power','toughness','loyalty','colors','color','keywords',
 'imageUrl','backImageUrl','backRulesText','isLegendary'];

export const restoreModalFront=card=>{
 // EDHREC cluster 209 — a face-down object is its printed card in every other zone (CR 708.9).
 // EDHREC cluster 216 — so is an earthbent land (CR 400.7).
 // EDHREC cluster 219 — and a reconfigured Equipment is a creature card again.
 // EDHREC cluster 244 — and a prototyped permanent or spell is its printed card.
 // EDHREC cluster 546 — and a flipped permanent is its unflipped half (CR 710.2).
 card=restoreFlipFront(restoreTransformFront(restoreFaceDown(restoreEarthbent(restoreReconfigured(restorePrototype(restoreCleave(card)))))));
 if(!card?.modalFront)return card;
 const restored={...card};for(const key of CHARACTERISTICS)delete restored[key];
 Object.assign(restored,card.modalFront);delete restored.modalFront;delete restored.modalFaceIndex;
 // EDHREC cluster 129 — a back face that was CAST carries its cast stamps;
 // the front a zone sees again was never cast.
 delete restored.castFace;delete restored.chosenHalf;
 return restored;
};

export const modalLandFaces=card=>{
 if(!card||card.isToken||card.layout!=='modal_dfc'||card.cardFaces?.length!==2)return [];
 const front=restoreModalFront(card);
 return front.cardFaces.flatMap((face,index)=>{
  const typeLine=face.typeLine||(index===0?front.typeLine:null);
  const rulesText=face.rulesText??(index===0?front.rulesText:front.backRulesText);
  return /\bland\b/i.test(typeLine||'')&&typeof rulesText==='string'
   ?[{index,name:face.name,typeLine,rulesText,colors:face.colors||[],imageUrl:face.imageUrl??(index===0?front.imageUrl:front.backImageUrl)}]:[];
 });
};

export const landFaceForPlay=(card,index)=>{
 if(!card)return null;
 // Faceoff 2026-09-14 — a model that attaches `faceIndex` to a single-faced
 // land (Glimmer's Forest with faceIndex 1) meant "play this land": the index
 // only means something on a modal double-faced card, so here it is ignored.
 if(card.layout!=='modal_dfc')return /\bland\b/i.test(card.typeLine||'')?card:null;
 const faces=modalLandFaces(card),face=faces.find(f=>f.index===(index??faces[0]?.index));
 if(!face)return null;
 const front=restoreModalFront(card);
 return {...front,name:face.name,typeLine:face.typeLine,rulesText:face.rulesText,manaCost:'',cmc:0,
  power:null,toughness:null,loyalty:null,colors:face.colors,color:'',keywords:[],imageUrl:face.imageUrl,
  backImageUrl:face.index===1?front.imageUrl:front.backImageUrl,
  backRulesText:face.index===1?front.rulesText:front.backRulesText,
  modalFaceIndex:face.index,modalFront:Object.fromEntries(CHARACTERISTICS.filter(k=>Object.hasOwn(front,k)).map(k=>[k,front[k]]))};
};

export const hasLandFace=card=>!!landFaceForPlay(card);

// EDHREC cluster 129 — a modal double-faced card's NONLAND face as the card
// (CR 712.12): its own name, cost, mana value, type, text, stats and colours,
// with the front kept in `modalFront` exactly as a played land face keeps it —
// so a Harnfel on the battlefield stays Harnfel, and every zone sweep and
// departure turns it back into Birgi. `cast` stamps the face index for the
// cast paths (the executor re-derives the face from it).
export const modalFaceCard=(card,index,{cast=false}={})=>{
 if(!card||card.layout!=='modal_dfc'||card.cardFaces?.length!==2)return null;
 const front=restoreModalFront(card),face=front.cardFaces[index];
 if(!face)return null;
 if(index===0)return front;
 const typeLine=face.typeLine||'',manaCost=face.manaCost||'';
 return {...front,name:face.name,typeLine,rulesText:face.rulesText??front.backRulesText??'',manaCost,
  cmc:spellManaValue({manaCost,xValue:0}),power:face.power??null,toughness:face.toughness??null,loyalty:face.loyalty??null,
  colors:face.colors||[],color:'',keywords:[...(face.keywords||[])],isLegendary:/\blegendary\b/i.test(typeLine),
  imageUrl:face.imageUrl||front.backImageUrl||front.imageUrl,
  backImageUrl:front.imageUrl,backRulesText:front.rulesText,
  modalFaceIndex:index,...(cast?{castFace:index}:{}),
  modalFront:Object.fromEntries(CHARACTERISTICS.filter(k=>Object.hasOwn(front,k)).map(k=>[k,front[k]]))};
};

// Direct bulk moves do not always pass through MOVE_CARD. Public/hidden zones
// contain only the front face, regardless of the face previously played.
export const restoreModalZoneFaces=state=>{
 let next=state;
 for(const [key,cards] of Object.entries(state)){
  // EDHREC cluster 129 — a split half or an Adventure filed raw by a path
  // that forgot to restore it is the whole card again here too.
  if(!/^(player|ai\d*)(Hand|Library|Graveyard|Exile|CommandZone)$/.test(key)||!Array.isArray(cards)||!cards.some(c=>c.modalFront||c.transformFront||c.flipFront||c.splitPhysical||c.faceDownFront||c.earthbentOf||c.reconfiguredOf||c.prototypeOriginal||c.cleaveOriginal||c.prototyped===false||c.cleaved===false))continue;
  next={...next,[key]:cards.map(c=>c.splitPhysical?restoreSplitFace(c):restoreModalFront(c))};
 }
 return next;
};

import {faceLayoutOf} from '../engine/castFaces';
import {formatManaCost, parseManaCost} from '../services/rules';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

// EDHREC cluster 114 — which half of a split card to cast (CR 709.3). One
// button per half the zone allows, with that half's cost and text; Cancel
// casts nothing. Fuse — both halves at once — is not offered.
// EDHREC cluster 129 — the same question for an adventurer (the permanent or
// its Adventure, CR 715) and a modal double-faced card with a nonland back
// face (CR 712). `faces` are the rows `faceChoicesOf` gives, each with the
// timing `reason` the table read for it: a face the timing forbids is shown
// and disabled, with why.
const WORDING={
 split:{title:'cast which half?',body:"A split card is cast as one half, for that half's cost."},
 adventure:{title:'cast which face?',body:'Cast the card, or cast its Adventure. An Adventure that resolves goes into exile, and you may cast the card from there later.'},
 omen:{title:'cast which face?',body:"Cast the card, or cast its Omen. An Omen that resolves is shuffled into its owner's library."},
 modal_dfc:{title:'cast which face?',body:"A modal double-faced card is cast as one face, for that face's cost."}
};
export default function SplitFaceModal({card,faces=[],onChoose,onCancel}){
 const words=faces.some(face=>face.omen)?WORDING.omen:WORDING[faceLayoutOf(card)]||WORDING.split;
 const text=face=>String(face?.rulesText||'').split('\n').filter(line=>!/^(?:fuse|aftermath)\b/i.test(line)).join(' ');
 return <ChoiceOverlay label={card.name} role="dialog" aria-modal="true" aria-labelledby="split-face-title" style={{position:'fixed',inset:0,zIndex:3000,
  background:'rgba(7,5,12,.92)',color:'var(--text-heading)',display:'grid',placeItems:'center',padding:24,fontFamily:'Outfit, Inter, sans-serif'}}>
  <div style={{width:'min(560px,100%)',background:'#15121e',padding:24,border:'1px solid #475569',borderRadius:12}}>
   <h2 id="split-face-title" style={{marginTop:0}}><CardHover card={card} className="cm-hover-name" /> — {words.title}</h2>
   <p>{words.body}</p>
   <div style={{display:'grid',gap:12}}>
    {faces.map(face=>{
     const disabled=!!face.reason;
     // 0.51.0 — each face previews the card, a back face turned over.
     return <CardHover as="button" card={face.index===1&&card.backImageUrl?{...card,activeFaceFlipped:true}:card} key={face.index} id={`btn-split-face-${face.index}`} data-face-name={face.name} disabled={disabled} title={face.reason||undefined}
      onClick={()=>!disabled&&onChoose(face.index)} style={{textAlign:'left',padding:'12px 14px',borderRadius:8,
      border:'1px solid #64748b',background:'var(--bg-dark)',color:'var(--text-heading)',cursor:disabled?'not-allowed':'pointer',opacity:disabled?0.5:1}}>
      <div style={{fontWeight:700,fontSize:16}}>{face.name}{face.adventure?' (Adventure)':face.omen?' (Omen)':''} <span style={{fontWeight:400,color:'var(--text-secondary)'}}>— {formatManaCost(parseManaCost(face.manaCost||''))} · {face.typeLine}</span></div>
      <div style={{marginTop:4,fontSize:14,color:'var(--text-secondary)'}}>{text(face)}</div>
      {disabled&&<div style={{marginTop:4,fontSize:13,color:'#f59e0b'}}>{face.reason}</div>}
     </CardHover>;})}
   </div>
   <button id="btn-split-face-cancel" onClick={onCancel} style={{marginTop:16,width:'100%',padding:10,borderRadius:8,border:'1px solid #475569',
    background:'transparent',color:'var(--text-secondary)',cursor:'pointer'}}>Cancel</button>
  </div>
 </ChoiceOverlay>;
}

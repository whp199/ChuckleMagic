import {splitFacesOf} from '../engine/splitFaces';
import {formatManaCost, parseManaCost} from '../services/rules';

// EDHREC cluster 114 — which half of a split card to cast (CR 709.3). One
// button per half the zone allows, with that half's cost and text; Cancel
// casts nothing. Fuse — both halves at once — is not offered.
export default function SplitFaceModal({card,halves,onChoose,onCancel}){
 const faces=splitFacesOf(card)||[];
 const text=face=>String(face?.rulesText||'').split('\n').filter(line=>!/^(?:fuse|aftermath)\b/i.test(line)).join(' ');
 return <div role="dialog" aria-modal="true" aria-labelledby="split-face-title" style={{position:'fixed',inset:0,zIndex:3000,
  background:'rgba(7,5,12,.92)',color:'var(--text-heading)',display:'grid',placeItems:'center',padding:24,fontFamily:'Outfit, Inter, sans-serif'}}>
  <div style={{width:'min(560px,100%)',background:'#15121e',padding:24,border:'1px solid #475569',borderRadius:12}}>
   <h2 id="split-face-title" style={{marginTop:0}}>{card.name} — cast which half?</h2>
   <p>A split card is cast as one half, for that half's cost.</p>
   <div style={{display:'grid',gap:12}}>
    {halves.map(index=>{const face=faces[index];if(!face)return null;
     return <button key={index} id={`btn-split-face-${index}`} onClick={()=>onChoose(index)} style={{textAlign:'left',padding:'12px 14px',borderRadius:8,
      border:'1px solid #64748b',background:'var(--bg-dark)',color:'var(--text-heading)',cursor:'pointer'}}>
      <div style={{fontWeight:700,fontSize:16}}>{face.name} <span style={{fontWeight:400,color:'var(--text-secondary)'}}>— {formatManaCost(parseManaCost(face.manaCost||''))} · {face.typeLine}</span></div>
      <div style={{marginTop:4,fontSize:14,color:'var(--text-secondary)'}}>{text(face)}</div>
     </button>;})}
   </div>
   <button id="btn-split-face-cancel" onClick={onCancel} style={{marginTop:16,width:'100%',padding:10,borderRadius:8,border:'1px solid #475569',
    background:'transparent',color:'var(--text-secondary)',cursor:'pointer'}}>Cancel</button>
  </div>
 </div>;
}

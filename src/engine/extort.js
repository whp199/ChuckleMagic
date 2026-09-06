import { liveSeats, zoneKey } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { effectiveTypeLine } from './replacements';

const lines = card => String(card?.rulesText || '').replace(/\([^)]*\)/g,'').split('\n').map(l=>l.trim());
export const extortProperty = card => {
  const text = lines(card);
  return { own: text.filter(l=>/^extort\.?$/i.test(l)).length,
    grants: text.filter(l=>/^other creatures you control have extort\.?$/i.test(l)).length };
};
const effects = () => [
  {kind:'payGate',manaCost:'{W/B}'},
  {kind:'ifYouDo',then:[{kind:'life',amount:-1,who:'opponent',scope:'each'},{kind:'gainLifeLostThisWay'}]}
];
export const extortAbility = (id = 'extort') => ({
  id,kind:'triggered',keyword:'extort',trigger:'Whenever you cast a spell',raw:'Extort',
  costs:[],effects:effects(),confidence:'exact'
});
export const extortTriggersFor = (state,event,createItem) => {
  if(event.type!=='cast'||!liveSeats(state).includes(event.controller))return [];
  const side=event.controller,field=state[zoneKey(side,'Battlefield')]||[],statics=computeStatics(state);
  const active=field.filter(c=>!c.phasedOut&&!hasLostAllAbilities(statics,c));
  const granters=active.map(c=>({card:c,count:extortProperty(c).grants})).filter(x=>x.count);
  const items=[];
  for(const source of active){
    const own=extortProperty(source).own;
    const granted=/\bcreature\b/i.test(effectiveTypeLine(source,statics))
      ? granters.filter(g=>g.card.instanceId!==source.instanceId).reduce((n,g)=>n+g.count,0):0;
    for(let i=0;i<own+granted;i++)items.push(createItem(source,side,event,extortAbility(`${source.instanceId}:extort:${i}`)));
  }
  return items;
};

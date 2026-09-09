export const SACRIFICE_ARCHIVE_LINE=/^whenever you sacrifice another nontoken artifact or creature, exile it\.?$/i;
export const sacrificeArchiveAbility=card=>{
 const raw=String(card?.rulesText||'').split('\n').find(line=>SACRIFICE_ARCHIVE_LINE.test(line.trim()));
 return raw?{kind:'triggered',sacrificeArchive:true,trigger:'Whenever you sacrifice another nontoken artifact or creature',
  costs:[],effects:[{kind:'archiveSacrifice',raw}],raw,confidence:'exact'}:null;
};
export const archiveKey=source=>`${source?.instanceId}:${source?.enteredAt??'initial'}:sacrificeArchive`;
export const archiveReturnEffect=text=>/^roll a d10\. Return up to X cards from among cards exiled with this artifact to their owners['’] hands, where X is the result\.?$/i.test(text)
 ?{kind:'rollArchiveReturn',sides:10,raw:text}:null;

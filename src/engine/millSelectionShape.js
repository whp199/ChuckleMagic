const number=text=>({a:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10})[text.toLowerCase()]??Number(text);
export const parseMillSelection=text=>{
 const payment=String(text||'').match(/^(?:you )?mill (one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?\. Then you may pay ((?:\{[0-9WUBRGC]+\})+) and (\d+) life\. If you do, put a card from among those cards into your hand\.?$/i);
 if(payment&&number(payment[1])>0)return {kind:'millSelection',amount:number(payment[1]),filter:'card',payment:{manaCost:payment[2],life:Number(payment[3])}};
 const m=String(text||'').match(/^(?:you )?mill (one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?\. You may put (?:a|an) (land|creature|artifact|enchantment|instant|sorcery|planeswalker|permanent) card from among (?:them|the milled cards) into your hand\.?$/i);
 return m&&number(m[1])>0?{kind:'millSelection',amount:number(m[1]),filter:m[2].toLowerCase()}:null;
};
export const millSelectionShape=ability=>ability?.effects?.length===1&&ability.effects[0].kind==='millSelection'?ability.effects[0]:null;

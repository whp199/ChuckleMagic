const clean=text=>String(text||'').replace(/\([^)]*\)/g,'').trim();
export const lifeWardCost=text=>{
 const m=clean(text).match(/^ward\s*[—–-]\s*pay (\d+) life\.?$/i);
 return m?Number(m[1]):null;
};
export const lifeWardGrantOf=text=>{
 const m=clean(text).match(/^(other )?creatures you control have ["“]ward\s*[—–-]\s*pay (\d+) life\.["”]\.?$/i);
 return m?{other:!!m[1],amount:Number(m[2])}:null;
};
export const wardPaymentText=ward=>ward.lifeCost!==undefined?`${ward.lifeCost} life`:`{${ward.cost}}`;
export const wardPaymentLabels=(ward,canPay)=>canPay?[`Pay ${wardPaymentText(ward)}`,'Do not pay']:[`Do not pay (${wardPaymentText(ward)} unavailable)`];

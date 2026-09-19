export const parseConsultation = text => {
 if (/^Exile the top card of your library\. You may put that card into your hand unless it has the same name as another card exiled this way\. Repeat this process until you put a card into your hand or you exile two cards with the same name, whichever comes first\.?$/i.test(text)) return {kind:'exileUntil',mode:'pact'};
 const named=text.match(/^Choose a card name\. Exile the top (six|\d+) cards of your library, then reveal cards from the top of your library until you reveal a card with the chosen name\. Put that card into your hand and exile all other cards revealed this way\.?$/i);
 return named?{kind:'exileUntil',mode:'named',skip:named[1].toLowerCase()==='six'?6:Number(named[1])}:null;
};
export const consultationShape = abilities => abilities?.length===1&&abilities[0].effects?.length===1&&abilities[0].effects[0].kind==='exileUntil'
 ?abilities[0].effects[0]:null;

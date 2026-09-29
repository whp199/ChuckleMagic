export const boastTwiceClause = text => /^creatures you control can boast twice during each of your turns rather than once\.?$/i.test(String(text || '').trim());
export const boastDiscountClause = text => /^boast abilities you activate cost \{1\} less to activate for each Dragon you control\.?$/i.test(String(text || '').trim());

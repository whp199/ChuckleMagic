export const equipGrantOf=text=>{
 const match=String(text||'').replace(/\([^)]*\)/g,'').trim().match(/^(?:Metalcraft\s*[—-]\s*)?Equipment you control have equip ((?:\{[^}]+\})+)(?: as long as you control (three|\d+) or more artifacts)?\.?$/i);
 return match?{cost:match[1],artifacts:match[2]==='three'?3:Number(match[2]||0)}:null;
};

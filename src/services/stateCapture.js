// Exact local engine snapshots, separate from name-authored scenarios.
// No engine imports, card lookups, identity changes, event delivery, or evaluation.
export const CAPTURE_FORMAT = 'chucklemagic-state';
export const CAPTURE_VERSION = 1;
export const DEFAULT_LIMITS = Object.freeze({ maxBytes: 16 * 1024 * 1024, maxDepth: 100, maxNodes: 250000 });

const SEAT_RE = /^(player|ai\d*)$/;
const ZONES = ['Hand','Battlefield','Graveyard','Exile','Library'];
const EXTRA_ZONES = ['PhasedOut'];
const ZONE_KEY_RE = /^(player|ai\d*)(Hand|Battlefield|Graveyard|Exile|Library|PhasedOut|CommandZone)$/;
const FORBIDDEN_KEYS = new Set(['__proto__','prototype','constructor']);
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const utf8Bytes = text => new TextEncoder().encode(text).length;

export class StateCaptureError extends Error {
  constructor(code, path, detail) {
    super(`${path}: ${detail}`);
    this.name = 'StateCaptureError';
    this.code = code;
    this.path = path;
  }
}
const fail = (code,path,detail) => { throw new StateCaptureError(code,path,detail); };
const assert = (condition,code,path,detail) => { if (!condition) fail(code,path,detail); };
const limitsOf = overrides => {
  const limits = {...DEFAULT_LIMITS,...overrides};
  for(const [key,value] of Object.entries(limits))assert(Number.isSafeInteger(value)&&value>0,'INVALID_LIMIT',`limits.${key}`,'must be a positive safe integer');
  return limits;
};

// Match JSON's undefined handling without invoking getters or toJSON methods.
// Shared objects are copied at every occurrence; only ancestor cycles are invalid.
// effects.js memoizes one reconstructible callback on cards: __removalSpec.legal.
// Its targeting and resolution readers both call matchEffect first, rebuilding
// that predicate from rulesText. Keep the cache's JSON metadata, but omit only
// this callback, exactly as JSON does. Other functions remain capture errors.
const cloneJson = (value,limits) => {
  const ancestors = new Set();
  let nodes=0, bytes=0;
  const account = (amount,path) => {
    bytes+=amount;
    assert(bytes<=limits.maxBytes,'SIZE_LIMIT',path,`capture exceeds ${limits.maxBytes} UTF-8 bytes`);
  };
  const walk = (v,path,depth,arraySlot=false,cacheKind=null) => {
    assert(++nodes<=limits.maxNodes,'NODE_LIMIT',path,`capture exceeds ${limits.maxNodes} data nodes`);
    assert(depth<=limits.maxDepth,'DEPTH_LIMIT',path,`capture exceeds nesting depth ${limits.maxDepth}`);
    if(v===undefined){if(arraySlot)account(4,path);return arraySlot?null:undefined;}
    if(v===null){account(4,path);return null;}
    const type=typeof v;
    if(type==='string'||type==='boolean'){account(utf8Bytes(JSON.stringify(v)),path);return v;}
    if(type==='number'){
      assert(Number.isFinite(v),'INVALID_NUMBER',path,'JSON numbers must be finite');
      account(utf8Bytes(JSON.stringify(v)),path);return Object.is(v,-0)?0:v;
    }
    assert(type==='object','NON_JSON_VALUE',path,`unsupported JSON value: ${type}`);
    assert(!ancestors.has(v),'CYCLE',path,'cyclic data cannot be captured');
    const isArray=Array.isArray(v), prototype=Object.getPrototypeOf(v);
    assert(isArray||prototype===Object.prototype||prototype===null,'NON_JSON_OBJECT',path,'only plain objects and arrays can be captured');
    const descriptors=Object.getOwnPropertyDescriptors(v);
    const cardData=['instanceId','name','rulesText'].every(key=>typeof descriptors[key]?.value==='string');
    const removalCache=cacheKind==='removalSpec'&&['destroy','exile'].includes(descriptors.verb?.value)&&
      typeof descriptors.hint?.value==='string'&&descriptors.hint.value.startsWith(`${descriptors.verb.value} target `);
    assert(Object.getOwnPropertySymbols(v).length===0,'SYMBOL_KEY',path,'symbol properties cannot be captured');
    ancestors.add(v);account(2,path);
    let out;
    if(isArray){
      out=[];
      for(let i=0;i<v.length;i++){
        if(i)account(1,path);
        const descriptor=descriptors[i];
        assert(!descriptor||own(descriptor,'value'),'ACCESSOR',`${path}[${i}]`,'accessors cannot be captured');
        out.push(walk(descriptor?.value,`${path}[${i}]`,depth+1,true));
      }
      for(const key of Object.keys(descriptors))assert(key==='length'||String(Number(key))===key&&Number.isSafeInteger(Number(key))&&Number(key)>=0&&Number(key)<v.length,
        'NON_JSON_ARRAY',`${path}.${key}`,'named array properties would be lost in JSON');
    }else{
      out={};let first=true;
      for(const [key,descriptor] of Object.entries(descriptors)){
        if(!descriptor.enumerable)continue;
        assert(!FORBIDDEN_KEYS.has(key),'UNSAFE_KEY',`${path}.${key}`,'reserved object key is not accepted');
        assert(own(descriptor,'value'),'ACCESSOR',`${path}.${key}`,'accessors cannot be captured');
        if(descriptor.value===undefined)continue;
        if(removalCache&&key==='legal'&&typeof descriptor.value==='function')continue;
        if(!first)account(1,path);first=false;
        account(utf8Bytes(JSON.stringify(key))+1,path);
        out[key]=walk(descriptor.value,`${path}.${key}`,depth+1,false,
          cardData&&key==='__removalSpec'?'removalSpec':null);
      }
    }
    ancestors.delete(v);return out;
  };
  return walk(value,'capture',0);
};

const validateState = state => {
  assert(record(state),'INVALID_STATE','capture.state','must be a game-state object');
  const seats=state.turnOrder??['player','ai'];
  assert(Array.isArray(seats)&&seats.length>=2&&seats.every(s=>typeof s==='string'&&SEAT_RE.test(s))&&new Set(seats).size===seats.length,
    'INVALID_SEATS','capture.state.turnOrder','must contain at least two distinct valid seat IDs');
  assert(seats.includes('player')&&seats.includes('ai'),'INVALID_SEATS','capture.state.turnOrder','must include the default player and ai seats');
  if(state.seats!==undefined){
    assert(record(state.seats),'INVALID_SEATS','capture.state.seats','must be an object keyed by seat ID');
    for(const [seat,value] of Object.entries(state.seats)){
      assert(seats.includes(seat)&&record(value)&&['human','ai'].includes(value.kind),'INVALID_SEAT',`capture.state.seats.${seat}`,'seat record must belong to the table and have a human or ai kind');
    }
  }
  assert(seats.includes(state.activePlayer),'INVALID_ACTIVE_PLAYER','capture.state.activePlayer','must name a table seat');
  assert(state.priorityPlayer===null||seats.includes(state.priorityPlayer),'INVALID_PRIORITY','capture.state.priorityPlayer','must be null or name a table seat');
  assert(Number.isSafeInteger(state.turnNumber)&&state.turnNumber>=0,'INVALID_TURN','capture.state.turnNumber','must be a nonnegative integer');
  assert(typeof state.currentPhase==='string'&&state.currentPhase.length>0,'INVALID_PHASE','capture.state.currentPhase','must be a nonempty phase string');
  assert(Array.isArray(state.logHistory)&&state.logHistory.every(s=>typeof s==='string'),'INVALID_LOG','capture.state.logHistory','must be an array of strings');
  assert(Array.isArray(state.stack),'INVALID_STACK','capture.state.stack','must be an array');
  const occupiedIds=new Map(),stackIds=new Set();
  const card = (c,path,occupied=true) => {
    assert(record(c)&&typeof c.instanceId==='string'&&c.instanceId.length>0&&typeof c.name==='string'&&c.name.length>0,
      'INVALID_CARD',path,'must have nonempty instanceId and name strings');
    if(c.owner!==undefined)assert(seats.includes(c.owner),'INVALID_OWNER',`${path}.owner`,'must name a table seat');
    for(const field of ['tempActivatedAbilities','permanentActivatedAbilities'])if(c[field]!==undefined){
      assert(Array.isArray(c[field]),'INVALID_GRANT',`${path}.${field}`,'must be an array');
      for(const grant of c[field])assert(record(grant)&&record(grant.ability)&&
        ['activated','mana','loyalty'].includes(grant.ability.kind)&&Array.isArray(grant.ability.costs)&&Array.isArray(grant.ability.effects)&&
        typeof grant.donorName==='string'&&grant.donorName.length>0&&seats.includes(grant.controller)&&
        Number.isSafeInteger(grant.timestamp)&&grant.timestamp>=0&&Number.isSafeInteger(grant.index)&&grant.index>=0,
        'INVALID_GRANT',`${path}.${field}`,'must contain complete activated-ability grants');
    }
    if(occupied){
      assert(!occupiedIds.has(c.instanceId),'DUPLICATE_ZONE_ID',`${path}.instanceId`,`already occupies ${occupiedIds.get(c.instanceId)}`);
      occupiedIds.set(c.instanceId,path);
    }
  };
  for(const key of Object.keys(state)){
    const match=key.match(ZONE_KEY_RE);
    if(match)assert(seats.includes(match[1]),'UNKNOWN_ZONE_SEAT',`capture.state.${key}`,'zone belongs to a seat outside turnOrder');
  }
  for(const seat of seats){
    for(const zone of [...ZONES,...EXTRA_ZONES]){
      const key=seat+zone,value=state[key];
      if(value===undefined&&EXTRA_ZONES.includes(zone))continue;
      assert(Array.isArray(value),'INVALID_ZONE',`capture.state.${key}`,'must be an array');
      value.forEach((c,index)=>card(c,`capture.state.${key}[${index}]`));
    }
    assert(typeof state[seat+'Life']==='number'&&Number.isFinite(state[seat+'Life']),'INVALID_LIFE',`capture.state.${seat}Life`,'must be a finite number');
    if(state[seat+'ManaPool']!==undefined)assert(record(state[seat+'ManaPool']),'INVALID_MANA',`capture.state.${seat}ManaPool`,'must be an object');
    const command=state[seat+'CommandZone'];
    if(command!==undefined){
      assert(record(command),'INVALID_COMMAND_ZONE',`capture.state.${seat}CommandZone`,'must be a command-zone record');
      if(command.commander!=null)card(command.commander,`capture.state.${seat}CommandZone.commander`,command.inZone!==false);
      if(command.additional!==undefined){
        const path=`capture.state.${seat}CommandZone.additional`;
        assert(Array.isArray(command.additional)&&command.additional.length<=1,'INVALID_COMMAND_ZONE',path,'must contain at most one additional commander');
        command.additional.forEach((entry,index)=>{
          assert(record(entry)&&typeof entry.inZone==='boolean'&&Number.isInteger(entry.taxCount)&&entry.taxCount>=0,'INVALID_COMMAND_ZONE',`${path}[${index}]`,'must include presence and a nonnegative cast count');
          card(entry.commander,`${path}[${index}].commander`,entry.inZone);
        });
      }
    }
  }
  state.stack.forEach((item,index)=>{
    const path=`capture.state.stack[${index}]`;
    assert(record(item)&&typeof item.instanceId==='string'&&item.instanceId.length>0,'INVALID_STACK_ITEM',path,'must have a nonempty instanceId');
    assert(!stackIds.has(item.instanceId),'DUPLICATE_STACK_ID',path,'stack item IDs must be unique');stackIds.add(item.instanceId);
    assert(seats.includes(item.controller),'INVALID_CONTROLLER',`${path}.controller`,'must name a table seat');
    const synthetic=!!(item.isTrigger||item.isAbility||item.card?.isTrigger||item.card?.isAbility);
    card(item.card,`${path}.card`,!synthetic);
  });
};

// True for the format even when its version is unknown: callers must not
// accidentally fall back to the name-based scenario loader for a future capture.
export const isStateCapture = input => record(input)&&Object.getOwnPropertyDescriptor(input,'format')?.value===CAPTURE_FORMAT;

const validateCapture = copy => {
  assert(record(copy),'INVALID_ROOT','capture','must be an object');
  assert(copy.format===CAPTURE_FORMAT,'INVALID_FORMAT','capture.format',`expected ${CAPTURE_FORMAT}`);
  assert(copy.version===CAPTURE_VERSION,'UNSUPPORTED_VERSION','capture.version',`unsupported capture version ${String(copy.version)}`);
  assert(typeof copy.name==='string'&&copy.name.length>0,'INVALID_NAME','capture.name','must be a nonempty string');
  assert(typeof copy.note==='string','INVALID_NOTE','capture.note','must be a string');
  validateState(copy.state);
};

export const loadStateCapture = (input,{limits:overrides}={}) => {
  const limits=limitsOf(overrides);
  let value=input;
  if(typeof input==='string'){
    assert(utf8Bytes(input)<=limits.maxBytes,'SIZE_LIMIT','capture',`capture exceeds ${limits.maxBytes} UTF-8 bytes`);
    try{value=JSON.parse(input);}catch{fail('INVALID_JSON','capture','must contain valid JSON');}
  }
  const copy=cloneJson(value,limits);
  validateCapture(copy);
  return {state:copy.state,warnings:[]};
};

export const captureState = (state,{name='captured',note='',limits:overrides}={}) => {
  const limits=limitsOf(overrides);
  const capture=cloneJson({format:CAPTURE_FORMAT,version:CAPTURE_VERSION,name,note,state},limits);
  // One validator for generated captures and imports; a malformed live state
  // must not turn into an export that the same app subsequently rejects.
  validateCapture(capture);
  return capture;
};

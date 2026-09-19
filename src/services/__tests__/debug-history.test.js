import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {setDebugCapture,recordGameLogs,snapshot} from '../debugLog';
beforeEach(()=>{vi.stubGlobal('localStorage',{setItem:vi.fn()});setDebugCapture(true);});
afterEach(()=>{setDebugCapture(false);vi.unstubAllGlobals();});
const logs=()=>snapshot().entries.filter(e=>e.kind==='log');
describe('debug history across table remounts',()=>{
 it('records appended lines once even when a new table instance resubmits the whole history',()=>{
  recordGameLogs(['Game Started!','AI plays Forest']);recordGameLogs(['Game Started!','AI plays Forest']);
  recordGameLogs(['Game Started!','AI plays Forest','AI passes priority']);expect(logs().map(e=>e.line)).toEqual(['Game Started!','AI plays Forest','AI passes priority']);expect(logs().map(e=>e.logIndex)).toEqual([0,1,2]);
 });
 it('preserves legitimate repeated identical actions and marks a changed or rewound history',()=>{
  recordGameLogs(['start','pass','pass']);recordGameLogs(['start','land']);expect(logs().map(e=>e.line)).toEqual(['start','pass','pass','land']);
  expect(snapshot().entries.some(e=>e.message==='game log history changed'&&e.commonPrefix===1)).toBe(true);
  recordGameLogs(['start']);recordGameLogs(['start','land']);expect(logs().at(-1).line).toBe('land');
 });
 it('resets the cursor with a new capture and ignores disabled captures',()=>{
  recordGameLogs(['start']);setDebugCapture(false);recordGameLogs(['start','disabled']);setDebugCapture(true);recordGameLogs(['start','new']);expect(logs().map(e=>e.line)).toEqual(['start','new']);
 });
});

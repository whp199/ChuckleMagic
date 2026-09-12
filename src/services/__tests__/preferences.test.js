import { afterEach, describe, expect, it, vi } from 'vitest';
import { PREFERENCES_KEY, loadPreferences, savePreferences, normalizePlayerProfile, withPlayerProfile, playerProfilePrompt } from '../preferences';
import { compileChatPrompt, compileGameStatePrompt, seatShortOf } from '../gemini';
import { podState } from '../../engine/__tests__/precon-helpers';
import { swapSeats } from '../../engine/mirror';

afterEach(()=>vi.unstubAllGlobals());
const memoryStorage=()=>{
  const values=new Map();
  const store={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
  vi.stubGlobal('localStorage',store);return store;
};
const portrait='data:image/png;base64,YWJj';
describe('appearance and player preferences',()=>{
  it('uses safe defaults with missing, malformed, or unavailable storage',()=>{
    const store=memoryStorage();
    expect(loadPreferences()).toMatchObject({theme:'obsidian',playerProfile:{name:'',portrait:null}});
    for(const raw of ['{bad','null','[]','{"theme":"invented","playerProfile":{"name":42}}']) {
      store.setItem(PREFERENCES_KEY,raw);expect(loadPreferences().theme).toBe('obsidian');expect(loadPreferences().playerProfile.name).toBe('');
    }
    store.getItem=()=>{throw Error('denied');};expect(loadPreferences().theme).toBe('obsidian');
  });
  it('round-trips all themes and the whole profile',()=>{
    memoryStorage();
    for(const theme of ['obsidian','midnight','high-contrast']) {
      const saved=savePreferences({theme,playerProfile:{name:'  Elara  ',title:'Dreamer',description:'I collect strange artifacts.',portrait}});
      expect(loadPreferences()).toEqual(saved);expect(saved.playerProfile.name).toBe('Elara');expect(saved.playerProfile.portrait).toBe(portrait);
    }
  });
  it('surfaces failed saves rather than claiming persistence',()=>{
    memoryStorage().setItem=()=>{throw Error('Storage full');};
    expect(()=>savePreferences({theme:'midnight'})).toThrow('Storage full');
  });
  it('limits text and accepts only bounded local raster portraits',()=>{
    expect(normalizePlayerProfile({name:'n'.repeat(80),title:'t'.repeat(200),description:'d'.repeat(5000)})).toMatchObject({name:'n'.repeat(60),title:'t'.repeat(100),description:'d'.repeat(4000)});
    for(const bad of ['https://example.com/portrait.png','javascript:alert(1)','data:image/svg+xml;base64,YWJj',portrait+'a'.repeat(1500000)])expect(normalizePlayerProfile({portrait:bad}).portrait).toBeNull();
  });
});
describe('the human planeswalker at the table',()=>{
  const humanState=()=>{const s=podState();s.seats.player.kind='human';return s;};
  it('preserves state identity when no profile changed and leaves AI seats alone',()=>{
    const s=humanState();expect(withPlayerProfile(s,{})).toBe(s);
    const ai=podState();expect(withPlayerProfile(ai,{name:'Elara'})).toBe(ai);
    const named=withPlayerProfile(s,{name:'Elara',description:'Collector',portrait});
    expect(named.seats.player.profile).toEqual({name:'Elara',title:'',description:'Collector'});
    expect(withPlayerProfile(named,{name:'Elara',description:'Collector',portrait})).toBe(named);
    expect(named.seats.ai3).toBe(s.seats.ai3);
    expect(seatShortOf(named,'player')).toBe('Elara');
  });
  it('preserves arbitrary profile text under seat transposition and JSON round trips',()=>{
    const s=withPlayerProfile(humanState(),{name:'player_library',title:'ai3',description:'playerBattlefield'});
    const swapped=swapSeats(s,'player','ai2');
    expect(swapped.seats.ai2.profile).toEqual(s.seats.player.profile);
    expect(swapSeats(swapped,'player','ai2')).toEqual(s);
    expect(JSON.parse(JSON.stringify(s)).seats.player.profile).toEqual(s.seats.player.profile);
  });
  it('can clear profile text without replacing a human with an AI',()=>{
    const named=withPlayerProfile(humanState(),{name:'Elara'});
    const cleared=withPlayerProfile(named,{});expect(cleared.seats.player.kind).toBe('human');expect(seatShortOf(cleared,'player')).toBe('Player');
  });
  it('includes roleplay background and the human speaker name in both model prompts, never the portrait',()=>{
    const s=withPlayerProfile(humanState(),{name:'Elara',title:'Dreamer',description:'I collect strange artifacts.',portrait});
    const chat=compileChatPrompt(s,[{role:'player',text:'Hello'}],'Your move','jace');
    expect(chat).toContain('ELARA: Hello');
    for(const prompt of [chat,compileGameStatePrompt(s,'jace')]) {
      expect(prompt).toContain('I collect strange artifacts.');expect(prompt).toContain('roleplay background only');expect(prompt).not.toContain('data:image');
    }
    expect(playerProfilePrompt(podState())).toBe('');
  });
});

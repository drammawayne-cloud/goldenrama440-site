const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
function policy() {
  const ctx = vm.createContext({URL});
  for (const file of ['account-assets/release-catalog.js', 'account-assets/winning-player-access.js']) {
    vm.runInContext(fs.readFileSync(file, 'utf8').replace(/^import .*\n/gm, '').replace(/export /g, ''), ctx);
  }
  return vm.runInContext('({publicCatalogAsset,recordingAccess,playbackSource,playbackLimit,createPlaybackGuard,trackKey})',ctx);
}
const song = {title:'Integrity', memberOnly:true, preview:'/previews/integrity.mp3'};
test('guests and denied membership tiers receive only the published preview', () => {
  const p = policy();
  assert.equal(p.recordingAccess(song).kind, 'preview');
  assert.equal(p.recordingAccess(song, {members:[{id:'member', title:'Integrity', can_stream:false, playback:'stream'}]}).kind, 'preview');
  assert.equal(p.recordingAccess({...song,preview:''}).kind, 'unavailable');
});
test('authorized full member streams and purchased recordings use their protected endpoints', () => {
  const p = policy();
  const access = p.recordingAccess(song, {members:[{id:'member',title:'Integrity',can_stream:true,playback:'stream'}]});
  assert.equal(access.kind, 'member'); assert.equal(access.id,'member'); assert.equal(access.preview,false);
  const owned = p.recordingAccess({...song,productId:'paid'}, {purchases:[{id:'paid',title:'New title'}]});
  assert.equal(owned.kind,'purchase'); assert.equal(owned.preview,false);
});
test('preview-only membership remains a preview, including a downgraded stream response', () => {
  const p = policy();
  const access = p.recordingAccess(song, {members:[{id:'member',title:'Integrity',can_stream:true,playback:'preview'}]});
  assert.equal(access.preview,true);
  assert.equal(p.playbackSource({url:song.preview,playback:'preview'}, {preview:false}).preview,true);
  assert.equal(p.playbackLimit(240,true),30); assert.equal(p.playbackLimit(NaN,true),30);
  assert.equal(p.playbackLimit(240,false),240); assert.equal(p.playbackLimit(20,true),20);
});
test('a different product with the same title cannot unlock a recording', () => {
  const p = policy();
  assert.equal(p.recordingAccess({...song,productId:'expected'}, {purchases:[{id:'other',title:song.title}]}).kind,'preview');
});
test('full playback accepts only the approved signed private bucket', () => {
  const p = policy();
  const signed = 'https://vajjwfxbbncqzrdbbvgu.supabase.co/storage/v1/object/sign/rr-addon-private/test.mp3?token=fixture';
  assert.equal(p.playbackSource({url:signed}, {preview:false}).url,signed);
  for (const url of ['https://evil.example/test.mp3', song.preview, signed.replace('/sign/', '/public/'), signed.replace('https://','https://user:password@'), signed.split('?')[0], 'javascript:alert(1)']) assert.throws(()=>p.playbackSource({url},{preview:false}), /unavailable/);
  assert.throws(()=>p.playbackSource({url:signed},{preview:true}), /unavailable/);
});
test('stale signed responses are discarded on a track change, account change or logout', () => {
  const p=policy();let owner='first';const guard=p.createPlaybackGuard(()=>owner);
  const old=guard.begin(), newer=guard.begin(); assert.equal(old(),false);assert.equal(newer(),true);
  owner='second';assert.equal(newer(),false);
  const switched=guard.begin();owner='';assert.equal(switched(),false);
  const cancelled=guard.begin();guard.invalidate();assert.equal(cancelled(),false);
});

class Element {
  constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.attrs={};this.dataset={};this.value='';this.paused=true;this.currentTime=0;this.duration=240;this.classList={toggle(){}};}
  append(...nodes){this.children.push(...nodes);} replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);} dispatch(type){return Promise.all((this.listeners[type]||[]).map(fn=>fn()));}
  setAttribute(k,v){this.attrs[k]=v;} getAttribute(k){return k==='src'?this.src:this.attrs[k];} removeAttribute(k){if(k==='src')this.src='';delete this.attrs[k];}
  pause(){this.paused=true;void this.dispatch('pause');} async play(){this.paused=false;await this.dispatch('play');} load(){}
  all(tag){return this.children.flatMap(node=>node instanceof Element?[...(node.tag===tag?[node]:[]),...node.all(tag)]:[]);}
}
const flush=()=>new Promise(setImmediate);
async function mount(signedIn=false){
  const p=policy(),root=new Element('section'),requests=[],timers=[];let owner=signedIn?'account-one':'';
  const list=[song,{title:'Second song',preview:'/previews/second.mp3'}];
  const ctx=vm.createContext({...p,URL,AbortSignal,Date,console,sessionStorage:{getItem:()=>owner},accountIdentity:t=>t,
    document:{hidden:false,getElementById:()=>root,createElement:tag=>new Element(tag),addEventListener(){}},window:{addEventListener(){}},
    loadLiveCatalog:async()=>({tracks:list}),watchLiveCatalog(){},openGoldenSignIn:async()=>{},
    setInterval:fn=>timers.push(fn),siteFetch:path=>new Promise(resolve=>requests.push({path,resolve:(data,ok=true)=>resolve({ok,status:ok?200:403,json:async()=>data})})),
  });
  vm.runInContext(fs.readFileSync('winning-player.js','utf8').replace(/^import .*\n/gm,''),ctx);await flush();
  return {root,requests,timers,setOwner:v=>owner=v,audio:root.all('audio')[0],button:label=>root.all('button').find(b=>b.attrs['aria-label']===label)};
}
test('guest selection plays the preview and enforces its limit even after seeking', async()=>{
  const f=await mount();await f.button('Play Integrity').dispatch('click');await flush();
  assert.match(f.audio.src,/\/previews\/integrity.mp3$/);assert.equal(f.audio.paused,false);assert.equal(f.requests.length,0);
  f.audio.currentTime=80;await f.audio.dispatch('seeking');assert.equal(f.audio.paused,true);
});
test('rapid track selection prevents a delayed member response replacing the new preview',async()=>{
  const f=await mount(true);
  f.requests.splice(0).forEach(r=>r.resolve({items:r.path.includes('artist-member')?[{id:'member',title:'Integrity',can_stream:true,playback:'stream'}]:[]}));await flush();
  await f.button('Play Integrity').dispatch('click');await flush();
  const pending=f.requests.shift();assert.match(pending.path,/artist-member-stream/);
  await f.button('Play Second song').dispatch('click');await flush();
  pending.resolve({url:'https://vajjwfxbbncqzrdbbvgu.supabase.co/storage/v1/object/sign/rr-addon-private/test.mp3?token=fixture',playback:'stream'});await flush();
  assert.match(f.audio.src,/second.mp3$/);assert.equal(f.audio.paused,false);
});
test('logout stops protected audio and discards in-flight library and file responses',async()=>{
  const f=await mount(true);
  f.requests.splice(0).forEach(r=>r.resolve({items:r.path.includes('artist-member')?[{id:'member',title:'Integrity',can_stream:true,playback:'stream'}]:[]}));await flush();
  await f.button('Play Integrity').dispatch('click');await flush();const pending=f.requests.shift();
  f.setOwner('');f.timers[0]();
  pending.resolve({url:'https://vajjwfxbbncqzrdbbvgu.supabase.co/storage/v1/object/sign/rr-addon-private/test.mp3?token=fixture',playback:'stream'});await flush();
  assert.equal(f.audio.src,'');assert.equal(f.audio.paused,true);
});

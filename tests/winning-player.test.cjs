const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
function policy() {
  const ctx = vm.createContext({URL});
  for (const file of ['account-assets/release-catalog.js', 'account-assets/winning-player-access.js', 'account-assets/winning-player-model.js']) {
    vm.runInContext(fs.readFileSync(file, 'utf8').replace(/^import .*\n/gm, '').replace(/export /g, ''), ctx);
  }
  return vm.runInContext('({publicCatalogAsset,recordingAccess,playbackSource,playbackLimit,createPlaybackGuard,trackKey,playerSource,sourceLink,recordingShareURL,filterRecordings,savePlayerHandoff,readPlayerHandoff,nextRecording,catalogGroups})',ctx);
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
  append(...nodes){this.children.push(...nodes);} prepend(...nodes){this.children.unshift(...nodes);} replaceChildren(...nodes){this.children=[];this.append(...nodes);}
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
  return {root,requests,timers,setOwner:v=>owner=v,audio:root.all('audio')[0],button:label=>root.all('button').find(b=>b.attrs['aria-label']===label&&b.className==='winning-track')||root.all('button').find(b=>b.attrs['aria-label']===label)};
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

test('artist and collection filters use the actual catalog and preserve access filters',()=>{
  const p=policy(),items=[{title:'One',artist:'Artist A',collection:'Singles'},{title:'Two',artist:'Artist B',collection:'Collaborations',memberOnly:true}];
  assert.equal(p.filterRecordings(items,{artist:'Artist A'}).length,1);
  assert.equal(p.filterRecordings(items,{query:'collaborations'})[0].title,'Two');
  assert.equal(p.filterRecordings(items,{filter:'owned'},t=>({preview:t.title!=='One'}))[0].title,'One');
  assert.equal(p.filterRecordings(items,{artist:'Artist A',filter:'member'}).length,0);
  assert.equal(p.catalogGroups(items,'artist').length,2);
  assert.equal(p.catalogGroups(items,'url').length,0);
});
test('artist revenue context and commerce destinations cannot be replaced by a URL or catalog field',()=>{
  const p=policy();assert.equal(p.playerSource.site,'goldenrama440');
  assert.equal(p.sourceLink('membership'),'https://goldenrama440.com/membership.html');
  assert.equal(new URL(p.sourceLink('catalog','Song & site=another')).searchParams.get('site'),null);
  assert.equal(new URL(p.sourceLink('catalog','Song & site=another')).searchParams.get('q'),'Song & site=another');
  assert.throws(()=>p.sourceLink('https://untrusted.example'),/Unknown/);
  assert.equal(p.playerSource.artist_percent,undefined);
});
test('mini-to-full handoff contains no credentials or media URL and rejects stale or cross-site state',()=>{
  const p=policy(),data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  p.savePlayerHandoff(storage,{id:'track-123',position:12,playing:true,token:'secret',url:'signed-file'},1000);
  const raw=[...data.values()][0];assert.doesNotMatch(raw,/secret|signed-file|token/);
  const restored=p.readPlayerHandoff(storage,2000);assert.equal(restored.position,12);assert.equal(restored.id,'track-123');assert.equal(data.size,0);
  p.savePlayerHandoff(storage,{id:'song',position:4,playing:true},1000);assert.equal(p.readPlayerHandoff(storage,602000),null);
  data.set('winning-player.handoff.v1',raw.replace('goldenrama440','another-site'));assert.equal(p.readPlayerHandoff(storage,2000),null);
  assert.equal(p.readPlayerHandoff({getItem(){throw Error('Storage disabled');}},2000),null);
});
test('queue order, previous, shuffle and repeat do not escape the loaded catalog',()=>{
  const p=policy(),tracks=[{id:'a'},{id:'b'},{id:'c'}],base={tracks,currentKey:'b',keyOf:t=>t.id};
  assert.equal(p.nextRecording({...base,queued:[tracks[0]]}).track.id,'a');
  assert.equal(p.nextRecording({...base,direction:-1,queued:[tracks[2]]}).track.id,'a');
  assert.equal(p.nextRecording({...base,shuffle:true,random:()=>0}).track.id,'a');
  assert.equal(p.nextRecording({...base,currentKey:'c',ended:true}),null);
  assert.equal(p.nextRecording({...base,currentKey:'c',ended:true,repeat:true}).track.id,'a');
  assert.equal(p.nextRecording({...base,currentKey:'missing'}).track.id,'a');
});

async function fullMount({signedIn=false,handoff=null}={}) {
  const p=policy(),root=new Element('main');root.dataset.layout='full';
  const requests=[],timers=[],store=new Map(),documentListeners={};let owner=signedIn?'account-one':'';
  const tracks=[{...song,artist:'Golden Rama',collection:'Singles',description:['An original recording. More about the music.']},{title:'Second song',artist:'Golden Rama',collection:'Collaborations',preview:'/previews/second.mp3'}];
  const storage={getItem:k=>k==='rr_artist_token'?owner:store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  if(handoff)p.savePlayerHandoff(storage,handoff);
  const ctx=vm.createContext({...p,URL,URLSearchParams,AbortSignal,Date,console,navigator:{},sessionStorage:storage,accountIdentity:t=>t,
    document:{hidden:false,getElementById:()=>root,createElement:tag=>new Element(tag),addEventListener:(name,fn)=>documentListeners[name]=fn},window:{location:{search:''},addEventListener(){}},
    loadLiveCatalog:async()=>({tracks}),watchLiveCatalog(){},openGoldenSignIn:async()=>{},setInterval:fn=>timers.push(fn),
    siteFetch:path=>new Promise(resolve=>requests.push({path,resolve:data=>resolve({ok:true,json:async()=>data})})),
  });
  vm.runInContext(fs.readFileSync('player/full-player-view.js','utf8').replace(/^import .*\n/gm,'').replace(/export /g,''),ctx);
  vm.runInContext(fs.readFileSync('winning-player.js','utf8').replace(/^import .*\n/gm,''),ctx);await flush();
  const nodes=()=>root.all('button');
  return {root,requests,audio:root.all('audio')[0],button:label=>nodes().find(b=>b.attrs['aria-label']===label),all:tag=>root.all(tag),setOwner:v=>owner=v,timers,dispatchDocument:name=>documentListeners[name]?.()};
}
test('full player browses actual artists and collections and supports queue add, remove and playback',async()=>{
  const f=await fullMount();assert.equal(f.all('audio').length,1);
  await f.button('Artists').dispatch('click');assert.ok(f.button('Browse Golden Rama'));
  await f.button('Browse Golden Rama').dispatch('click');assert.ok(f.button('Play Integrity'));
  await f.button('Collections').dispatch('click');await f.button('Browse Collaborations').dispatch('click');
  assert.ok(f.button('Play Second song'));assert.equal(f.all('button').some(b=>b.className==='winning-track'&&b.attrs['aria-label']==='Play Integrity'),false);
  await f.button('Add to queue: Second song').dispatch('click');
  await f.button('Queue').dispatch('click');assert.ok(f.button('Remove from queue: Second song'));
  await f.button('Play Second song').dispatch('click');await flush();assert.match(f.audio.src,/second.mp3$/);
  await f.button('Remove from queue: Second song').dispatch('click');assert.equal(f.all('button').some(b=>b.className==='winning-track'&&b.attrs['aria-label']==='Play Second song'),false);
  await f.button('Shuffle').dispatch('click');assert.equal(f.button('Shuffle').attrs['aria-pressed'],'true');
  await f.button('Repeat queue').dispatch('click');assert.equal(f.button('Repeat queue').attrs['aria-pressed'],'true');
});
test('full player waits for account access before resuming a mini player handoff',async()=>{
  const f=await fullMount({signedIn:true,handoff:{id:'integrity',position:12,playing:true}});
  assert.ok(!f.audio.src);
  f.requests.splice(0).forEach(r=>r.resolve({items:r.path.includes('artist-member')?[{id:'member',title:'Integrity',can_stream:true,playback:'stream'}]:[]}));await flush();
  const request=f.requests.shift();assert.match(request.path,/artist-member-stream/);
  request.resolve({url:'https://vajjwfxbbncqzrdbbvgu.supabase.co/storage/v1/object/sign/rr-addon-private/test.mp3?token=fixture',playback:'stream'});await flush();
  await f.audio.dispatch('loadedmetadata');assert.equal(f.audio.currentTime,12);assert.equal(f.audio.paused,false);
  f.setOwner('');f.timers[0]();assert.equal(f.audio.src,'');assert.equal(f.audio.paused,true);
});
test('full player does not turn preview completion into automatic protected playback',async()=>{
  const f=await fullMount();await f.button('Play Integrity').dispatch('click');await flush();
  await f.button('Add to queue: Second song').dispatch('click');await f.audio.dispatch('ended');
  assert.match(f.audio.src,/integrity.mp3$/);assert.equal(f.requests.length,0);
});

test('full recordings advance into the explicit queue and keep the next access check',async()=>{
  const f=await fullMount({signedIn:true});
  f.requests.splice(0).forEach(r=>r.resolve({items:r.path.includes('artist-member')?[{id:'member',title:'Integrity',can_stream:true,playback:'stream'}]:[]}));await flush();
  await f.button('Add to queue: Second song').dispatch('click');
  await f.button('Play Integrity').dispatch('click');await flush();
  f.requests.shift().resolve({url:'https://vajjwfxbbncqzrdbbvgu.supabase.co/storage/v1/object/sign/rr-addon-private/test.mp3?token=fixture',playback:'stream'});await flush();
  await f.audio.dispatch('ended');await flush();
  assert.match(f.audio.src,/second.mp3$/);assert.equal(f.button('Open queue (0 added)').attrs['aria-label'],'Open queue (0 added)');
  f.audio.currentTime=31;await f.audio.dispatch('timeupdate');assert.equal(f.audio.paused,true);
});
test('refreshed membership downgrade stops a full recording already playing',async()=>{
  const f=await fullMount({signedIn:true});
  f.requests.splice(0).forEach(r=>r.resolve({items:r.path.includes('artist-member')?[{id:'member',title:'Integrity',can_stream:true,playback:'stream'}]:[]}));await flush();
  await f.button('Play Integrity').dispatch('click');await flush();
  f.requests.shift().resolve({url:'https://vajjwfxbbncqzrdbbvgu.supabase.co/storage/v1/object/sign/rr-addon-private/test.mp3?token=fixture',playback:'stream'});await flush();
  assert.equal(f.audio.paused,false);
  f.dispatchDocument('visibilitychange');
  f.requests.splice(0).forEach(r=>r.resolve({items:[]}));await flush();
  assert.equal(f.audio.src,'');assert.equal(f.audio.paused,true);
});

test('recording sharing keeps the published song preview and refuses external post URLs',()=>{
  const p=policy();
  assert.equal(p.recordingShareURL({postUrl:'/songs/integrity/'},'integrity'),'https://goldenrama440.com/songs/integrity/');
  for(const postUrl of ['https://elsewhere.test/song','//evil.example/songs/song/','javascript:alert(1)','/account.html','/songs/integrity/?redirect=outside']){
    const u=new URL(p.recordingShareURL({postUrl},'track-key'));assert.equal(u.origin,'https://goldenrama440.com');assert.equal(u.pathname,'/player/');assert.equal(u.searchParams.get('track'),'track-key');
  }
});

test('The Winning Race is a collection, separate from the Golden Rama playback queue', async()=>{
  const f=await fullMount();
  await f.button('Collections').dispatch('click');
  assert.equal(f.all('a').filter(n=>n.href==='https://richrowrecords.com/winning-race/player/').length,1);
  assert.ok(f.button('Browse Collaborations'));
  await f.button('Artists').dispatch('click');
  assert.equal(f.all('a').some(n=>n.href==='https://richrowrecords.com/winning-race/player/'),false);
  assert.equal(f.all('audio').length,1);
});

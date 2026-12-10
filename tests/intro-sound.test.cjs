'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../golden-intro-sound.js'),'utf8');
function setup({blocked=false,saved=null,reduced=false,activeMedia=false}={}){
 const events={},windowEvents={},instances=[],timers=new Map(),storage=new Map();let id=0,now=0;
 const element=()=>({isConnected:true,children:[],attrs:{},dataset:{},events:{},append(child){this.children.push(child)},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,v){this.events[k]=v}});
 const hero=element(),overlay=element();
 const document={readyState:'complete',hidden:false,querySelector:()=>hero,querySelectorAll:()=>activeMedia?[{paused:false,ended:false}]:[],createElement:element,addEventListener:(k,v)=>events[k]=v};
 class Audio{constructor(src){this.src=src;this.paused=true;this.currentTime=0;instances.push(this)}play(){if(blocked)return Promise.reject(Object.assign(Error('blocked'),{name:'NotAllowedError'}));this.paused=false;return Promise.resolve()}pause(){this.paused=true}removeAttribute(){this.src=''}load(){}}
 const window={addEventListener:(k,v)=>windowEvents[k]=v,dispatchEvent:e=>windowEvents[e.type]?.(e)};
 const context={document,window,Audio,Promise,CustomEvent:class{constructor(type){this.type=type}},console,performance:{now:()=>now},setTimeout:(fn)=>{timers.set(++id,fn);return id},clearTimeout:n=>timers.delete(n),localStorage:{getItem:()=>saved,setItem:(k,v)=>storage.set(k,v)}};
 vm.runInNewContext(code,context);
 return{sound:window.GoldenIntroSound,hero,overlay,document,events,windowEvents,instances,timers,storage,setNow:v=>now=v,unblock:()=>blocked=false};
}
const settled=()=>new Promise(resolve=>setImmediate(resolve));
test('accepted playback starts once, reports the media clock and presents a mute control',async()=>{
 const s=setup();let clock=null;s.sound.start(s.overlay,t=>clock=t);await settled();
 assert.equal(s.instances.length,1);assert.equal(s.instances[0].paused,false);assert.equal(clock,0);
 assert.equal(s.hero.children[0].attrs['aria-label'],'Mute introduction sound');assert.equal(s.overlay.children.length,1);
 s.instances[0].onended();assert.equal(s.hero.children[0].attrs['aria-label'],'Replay introduction with sound');assert.equal(s.timers.size,0);
});
test('blocked autoplay leaves replay available and a deliberate click can start sound',async()=>{
 const s=setup({blocked:true});let starts=0;s.sound.start(s.overlay,()=>starts++);await settled();
 assert.equal(starts,0);assert.equal(s.hero.children[0].attrs['aria-label'],'Replay introduction with sound');assert.equal(s.instances[0].paused,true);
 s.unblock();s.windowEvents['golden:replayintro']=()=>s.sound.start(s.overlay,()=>starts++);s.hero.children[0].events.click();await settled();
 assert.equal(starts,1);assert.equal(s.instances[1].paused,false);
});
test('mute is retained and replay explicitly enables sound again',async()=>{
 const s=setup();s.sound.start(s.overlay);await settled();s.hero.children[0].events.click();
 assert.equal(s.instances[0].paused,true);assert.equal(s.storage.get('goldenrama440-intro-muted'),'1');
 s.sound.start(s.overlay);assert.equal(s.instances.length,1);
 s.windowEvents['golden:replayintro']=()=>s.sound.start(s.overlay);s.hero.children[0].events.click();await settled();assert.equal(s.instances.length,2);
 const restored=setup({saved:'1'});restored.sound.start(restored.overlay);assert.equal(restored.instances.length,0);
});
test('music, backgrounding and leaving the page stop the effect without controlling the music',async()=>{
 for(const event of ['play','visibilitychange','pagehide','highlife-play']){
  const s=setup();s.sound.start(s.overlay);await settled();
  if(event==='visibilitychange')s.document.hidden=true;
  (s.events[event]||s.windowEvents[event])({target:{matches:()=>true}});
  assert.equal(s.instances[0].paused,true,event);assert.equal(s.timers.size,0);
 }
 const busy=setup({activeMedia:true});busy.sound.start(busy.overlay);assert.equal(busy.instances.length,0);
});
test('late and cancelled play promises cannot fire an impact after the introduction',async()=>{
 const s=setup();let called=false;s.sound.start(s.overlay,()=>called=true);s.setNow(2500);await settled();assert.equal(called,false);assert.equal(s.instances[0].paused,true);
 const cancelled=setup();cancelled.sound.start(cancelled.overlay,()=>called=true);cancelled.sound.stop();await settled();assert.equal(called,false);
});
test('reduced-motion automatic intro can be silent while explicit replay remains available',async()=>{
 const s=setup();s.sound.start(s.overlay,undefined,{allowSound:false});assert.equal(s.instances.length,0);assert.equal(s.overlay.children.length,1);
 s.sound.start(s.overlay,undefined,{allowSound:true});await settled();assert.equal(s.instances[0].paused,false);
});

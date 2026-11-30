const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
class Element{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent='';}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}setAttribute(k,v){this.attrs[k]=v;}}
test('platform feed renders linked artwork, separate provider rows and preserves last cards on errors',async()=>{
 const {normalizePlatformReleases}=await import('../account-assets/platform-releases.js');
 const host=new Element('section'),listeners={},timers=[];let fail=false;
 const apple={id:'apple:123',platform:'apple',title:'Golden Rama release',artist:'Golden Rama',releasedAt:'2026-01-01',url:'https://music.apple.com/us/album/test/123',artwork:'https://is1-ssl.mzstatic.com/a.jpg'};
 const spotify={...apple,id:'spotify:abc',platform:'spotify',url:'https://open.spotify.com/album/'+'A'.repeat(22),artwork:'https://i.scdn.co/image/test'};
 const document={hidden:false,getElementById:()=>host,createElement:tag=>new Element(tag),addEventListener:(e,f)=>listeners[e]=f};
 const source=fs.readFileSync('platform-releases.js','utf8').replace(/^import[^\n]+\n/,'');
 vm.runInNewContext(source,{document,normalizePlatformReleases,fetch:async()=>{if(fail)throw Error('offline');return {ok:true,json:async()=>({site:'goldenrama440',items:[apple,spotify]})};},setInterval:f=>timers.push(f),AbortSignal,Date,Error,console});
 await new Promise(setImmediate);
 const grid=host.children[2];assert.equal(grid.children.length,2);assert.equal(grid.children[0].children[0].textContent,'Apple Music');assert.equal(grid.children[1].children[0].textContent,'Spotify');
 const a=grid.children[0].children[1].children[0].children[0];assert.equal(a.href,apple.url);assert.equal(a.children[0].src,apple.artwork);
 const spotifyLink=grid.children[1].children[1].children[0].children[0];assert(spotifyLink.children.some(x=>x.alt==='Spotify'));
 fail=true;timers[0]();await new Promise(setImmediate);assert.equal(grid.children.length,2);
});
test('the homepage platform feed survives the published page content replacement',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert(html.indexOf('id="platform-releases"') < html.indexOf('id="content"'));
 assert.equal((html.match(/id="platform-releases"/g)||[]).length,1);
});

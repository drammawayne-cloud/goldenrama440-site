const test=require('node:test'),assert=require('node:assert/strict');
test('platform releases deduplicate only identical provider IDs, exclude unsafe links and future releases',async()=>{
 const {normalizePlatformReleases}=await import('../account-assets/platform-releases.js');
 const r={id:'apple:123',title:'Current release',platform:'apple',artist:'Golden Rama',releasedAt:'2026-11-01',url:'https://music.apple.com/us/album/test/123',artwork:'https://is1-ssl.mzstatic.com/a.jpg'};
 const out=normalizePlatformReleases({site:'goldenrama440',items:[r,r,{...r,id:'future',releasedAt:'2027-01-01'},{...r,id:'bad',url:'https://evil.test/'},{...r,id:'art',artwork:'https://evil.test/pixel'}]},Date.parse('2026-11-30'));
 assert.equal(out.length,2);assert.equal(out.find(x=>x.id==='art').artwork,'');assert(!out.some(x=>x.id==='future'));assert.deepEqual(normalizePlatformReleases({site:'other',items:[r]}),[]);
});

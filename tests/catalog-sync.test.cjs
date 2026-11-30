const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const product=(id,title,extra={})=>({id,title,site:'goldenrama440',published:true,product_type:'music',member_access:'none',delivery_mode:'download',price_cents:144,release_at:'2026-11-01T00:00:00Z',...extra});
test('live catalog retains all approved recordings and appends a published release exactly once',async()=>{
 const {mergeReleaseCatalog}=await import('../account-assets/release-catalog.js');
 const base=JSON.parse(fs.readFileSync('golden-music-catalog.json')).tracks,members=JSON.parse(fs.readFileSync('golden-stream-only.json')).titles;
 const fresh=product('00000000-0000-4000-8000-000000000001','New published single');
 const out=mergeReleaseCatalog(base,[fresh],members,Date.parse('2026-11-30'));
 assert.equal(out.length,51);assert.equal(out[0].title,fresh.title);assert.equal(out.filter(x=>x.memberOnly).length,26);
 assert.deepEqual(out.find(x=>x.title===base[0].title).description,base[0].description);
 assert.equal(mergeReleaseCatalog(base,[fresh,fresh],members,Date.parse('2026-11-30')).filter(x=>x.title===fresh.title).length,1);
});
test('drafts, future releases, other artists and unsafe media never leak into the catalog',async()=>{
 const {mergeReleaseCatalog,publicCatalogAsset}=await import('../account-assets/release-catalog.js');
 const id='00000000-0000-4000-8000-000000000001';
 const out=mergeReleaseCatalog([], [product(id,'Draft',{published:false}),product(id,'Other',{site:'yinggfu'}),product(id,'Future',{release_at:'2027-01-01'}),product(id,'Bad date',{release_at:'bad'}),product(id,'Merch',{product_type:'merch'})],[],Date.parse('2026-11-30'));
 assert.deepEqual(out,[]);for(const u of ['javascript:alert(1)','https://goldenrama440.com.evil.test/a.jpg','https://user:pass@goldenrama440.com/a.jpg','https://vajjwfxbbncqzrdbbvgu.supabase.co/storage/v1/object/sign/private/master.mp3'])assert.equal(publicCatalogAsset(u),'');
});
test('shared merch contains all original colorways and approved physical product links',()=>{
 const data=JSON.parse(fs.readFileSync('golden-merch.json'));assert.equal(data.site,'goldenrama440');assert.equal(data.products.length,26);assert.equal(new Set(data.products.map(p=>p.id)).size,26);
 for(const p of data.products){assert.match(p.url,/^https:\/\/row-rich\.printify\.me\/product\/\d+$/);assert.equal(p.price,29.99);assert.equal(p.images.length,2);}
});
test('a published title edit updates the existing release without duplicating or losing notes',async()=>{
 const {mergeReleaseCatalog}=await import('../account-assets/release-catalog.js');
 const id='00000000-0000-4000-8000-000000000001';const note=['Keep this description'];
 const rows=mergeReleaseCatalog([{title:'Old title',catalogProductId:id,description:note}],[product(id,'Updated title')]);
 assert.equal(rows.length,1);assert.equal(rows[0].title,'Updated title');assert.deepEqual(rows[0].description,note);
});

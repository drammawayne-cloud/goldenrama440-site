const SITE='https://goldenrama440.com';
const PUBLIC_MEDIA='https://vajjwfxbbncqzrdbbvgu.supabase.co/storage/v1/object/public/rr-addon-public/';
const key=value=>String(value||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
export function publicCatalogAsset(value){
 try{const u=new URL(String(value||''),SITE+'/');if(!value||u.username||u.password)return '';return u.origin===SITE||u.href.startsWith(PUBLIC_MEDIA)?u.href:'';}catch{return '';}
}
export function mergeReleaseCatalog(base,products,memberTitles=[],now=Date.now()){
 const members=new Set(memberTitles.map(key));
 const eligible=(Array.isArray(products)?products:[]).filter(p=>p.site==='goldenrama440'&&p.published===true&&p.product_type==='music'&&/^[0-9a-f-]{36}$/i.test(p.id||'')&&typeof p.title==='string'&&p.title.trim()&&(!p.release_at||Number.isFinite(Date.parse(p.release_at))&&Date.parse(p.release_at)<=now));
 const unique=[...new Map(eligible.map(p=>[p.id,p])).values()];
 const used=new Set();
 const legacy=(Array.isArray(base)?base:[]).map(track=>{
  const p=(track.catalogProductId&&unique.find(p=>track.catalogProductId===p.id))||unique.find(p=>key(p.title)===key(track.title));if(p)used.add(p.id);
  return {...track,title:p?.title||track.title,artist:p?.artist||track.artist||'Golden Rama',art:publicCatalogAsset(p?.cover?.url)||publicCatalogAsset(track.art),preview:publicCatalogAsset(p?.preview?.url)||publicCatalogAsset(track.preview),memberOnly:members.has(key(track.title))||track.memberOnly===true,productId:p?.id,priceCents:p?.price_cents};
 });
 const added=unique.filter(p=>!used.has(p.id)).map(p=>({
  title:p.title,artist:p.artist||'Golden Rama',collection:'New releases',art:publicCatalogAsset(p.cover?.url)||SITE+'/brand-icon-512.png',preview:publicCatalogAsset(p.preview?.url),productId:p.id,priceCents:p.price_cents,catalogProductId:p.id,memberOnly:members.has(key(p.title))||(p.delivery_mode==='stream'&&p.member_access!=='none'),description:typeof p.description==='string'?p.description.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean):[],postUrl:'/catalog.html?q='+encodeURIComponent(p.title),
 }));
 return [...added,...legacy];
}

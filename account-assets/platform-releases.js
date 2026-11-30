export function releaseLink(value, platform) {
 try { const u = new URL(String(value)); if(u.protocol!=='https:'||u.username||u.password)return '';
 if(platform==='apple'&&u.hostname==='music.apple.com'&&/^\/[a-z]{2}\/album\/[^/]+\/\d+$/.test(u.pathname))return u.href;
 if(platform==='spotify'&&u.hostname==='open.spotify.com'&&/^\/album\/[A-Za-z0-9]{22}$/.test(u.pathname))return u.href;
 }catch{} return '';
}
export function normalizePlatformReleases(value, now=Date.now()) {
 if(value?.site!=='goldenrama440'||!Array.isArray(value.items))return [];
 const seen=new Set();return value.items.filter(r=>{
  if(!r||!['apple','spotify'].includes(r.platform)||typeof r.id!=='string'||seen.has(r.id)||typeof r.title!=='string'||!r.title.trim()||!releaseLink(r.url,r.platform)||!Number.isFinite(Date.parse(r.releasedAt))||Date.parse(r.releasedAt)>now)return false;
  seen.add(r.id);return true;
 }).map(r=>{let artwork='';try{const u=new URL(r.artwork);if(u.protocol==='https:'&&!u.username&&!u.password&&(r.platform==='apple'?/^[a-z0-9-]+\.mzstatic\.com$/.test(u.hostname):u.hostname==='i.scdn.co'))artwork=u.href;}catch{}
 return {id:r.id,platform:r.platform,title:r.title.slice(0,300),artist:String(r.artist||'Golden Rama').slice(0,300),releasedAt:r.releasedAt,artwork,url:releaseLink(r.url,r.platform)};
 }).sort((a,b)=>Date.parse(b.releasedAt)-Date.parse(a.releasedAt)||a.id.localeCompare(b.id));
}

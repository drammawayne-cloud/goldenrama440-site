import {normalizePlatformReleases} from './account-assets/platform-releases.js?v=20261130';
const host=document.getElementById('platform-releases');
if(host){
 if(!document.getElementById('winning-player')){
 const own=document.createElement('section');own.className='golden-streaming-entry';
 const ownTitle=document.createElement('h2');ownTitle.textContent='Golden Rama Streaming';
 const ownCopy=document.createElement('p');ownCopy.textContent='Stream here with your Golden Rama account. Your membership and purchased recordings stay together on the website and app. You can also listen through your existing Spotify or Apple Music account below.';
 const ownLink=document.createElement('a');ownLink.href='/library/';ownLink.className='platform-streaming-button';ownLink.textContent='Stream with Golden Rama';
 own.append(ownTitle,ownCopy,ownLink);host.append(own);
 }
 const heading=document.createElement('h2');heading.textContent='Latest releases';
 const sub=document.createElement('p');sub.textContent='Explore Golden Rama’s releases on your favorite music platforms.';
 const grid=document.createElement('div');
 const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Loading releases…';
 grid.className='platform-provider-groups';
 host.append(heading,sub,grid,status);let signature='',busy=false;
 const providers=document.createElement('div');providers.className='platform-provider-links';
 for(const [name,url] of [['Apple Music','https://music.apple.com/us/artist/golden-rama/317374101'],['Spotify','https://open.spotify.com/artist/29IXrxregSPJeCy9fJoZRP']]){const link=document.createElement('a');link.textContent='Open '+name+' ↗';link.href=url;link.target='_blank';link.rel='noopener noreferrer';providers.append(link);}host.append(providers);
 async function refresh(){if(document.hidden||busy)return;busy=true;try{
  const response=await fetch('https://console.richrowrecords.com/api/addon/golden-releases?site=goldenrama440',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('unavailable');
  const items=normalizePlatformReleases(await response.json());const next=JSON.stringify(items);if(next===signature){status.textContent='';return;}signature=next;
  const groups=['apple','spotify'].map(platform=>{const releases=items.filter(x=>x.platform===platform).slice(0,20);if(!releases.length)return null;const group=document.createElement('section');const name=document.createElement('h3');name.textContent=platform==='apple'?'Apple Music':'Spotify';const row=document.createElement('div');row.className='platform-release-grid';const cards=releases.map(item=>{const card=document.createElement('article');card.className='platform-release-card';
   const link=document.createElement('a');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';
   if(item.artwork){const img=document.createElement('img');img.src=item.artwork;img.alt=item.title+' artwork';img.loading='lazy';link.append(img);}
   const title=document.createElement('h3');title.textContent=item.title;const artist=document.createElement('p');artist.textContent=item.artist;
   const date=document.createElement('time');date.dateTime=item.releasedAt;date.textContent=new Date(item.releasedAt).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
   const label=document.createElement('span');label.className='platform-release-link';label.textContent=item.platform==='spotify'?'Listen on Spotify ↗':'Listen on Apple Music ↗';
   if(platform==='spotify'){const logo=document.createElement('img');logo.src='/assets/spotify-logo-white.png';logo.alt='Spotify';logo.className='spotify-brand';link.append(logo);}link.append(title,artist,date,label);card.append(link);
   if(platform==='apple'){const store=document.createElement('a');const url=new URL(item.url);url.searchParams.set('app','itunes');store.href=url.href;store.target='_blank';store.rel='noopener noreferrer';store.className='platform-store-badge';store.setAttribute('aria-label','Get '+item.title+' on the iTunes Store');const badge=document.createElement('img');badge.src='/assets/itunes-store-badge.png';badge.alt='Get it on iTunes Store';store.append(badge);card.append(store);}
   return card;});row.append(...cards);const more=document.createElement('a');more.href=platform==='apple'?'https://music.apple.com/us/artist/golden-rama/317374101':'https://open.spotify.com/artist/29IXrxregSPJeCy9fJoZRP';more.textContent=platform==='apple'?'Explore Apple Music ↗':'Explore Spotify ↗';more.target='_blank';more.rel='noopener noreferrer';more.className='platform-more';group.append(name,row,more);return group;}).filter(Boolean);grid.replaceChildren(...groups);status.textContent=items.length?'':'New releases will appear here.';
 }catch{status.textContent=grid.children.length?'':'Releases are temporarily unavailable. Please try again shortly.';}finally{busy=false;}}
 void refresh();setInterval(refresh,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
}

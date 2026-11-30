import {mergeReleaseCatalog} from './release-catalog.js?v=20261130-sync';
let pending=null,last=null,lastAt=0;
const get=async url=>{const r=await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('The music catalog could not refresh.');return r.json();};
export async function loadLiveCatalog(){
 if(pending)return pending;if(last&&Date.now()-lastAt<15000)return last;
 pending=Promise.all([get('/golden-music-catalog.json'),get('https://console.richrowrecords.com/api/addon/catalog?site=goldenrama440').catch(()=>null),get('/golden-stream-only.json'),get('/golden-preview-manifest.json')]).then(([base,products,members,previews])=>{
  const tracks=mergeReleaseCatalog(base.tracks.map(t=>({...t,preview:previews.tracks?.find(p=>p.title===t.title)?.preview})),products??last?.products??[],members.titles);
  last={tracks,products:products??last?.products??[]};lastAt=Date.now();window.dispatchEvent(new CustomEvent('golden-catalog-refresh',{detail:last}));return last;
 }).finally(()=>{pending=null;});return pending;
}
export function watchLiveCatalog(onChange){
 let signature='';const refresh=()=>{if(document.hidden)return;void loadLiveCatalog().then(data=>{const next=JSON.stringify(data.tracks);if(next!==signature){signature=next;onChange(data.tracks);}}).catch(()=>{});};
 refresh();const timer=setInterval(refresh,60000);const visible=()=>{if(!document.hidden)refresh();};document.addEventListener('visibilitychange',visible);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
}

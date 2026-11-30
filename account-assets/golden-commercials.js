import {siteFetch} from './site-context.js?v=20261130-native';
import {decisionAd} from './commercial-policy.js';
const cache=new Map(),permitted=new WeakMap();let active=null;
const token=()=>sessionStorage.getItem('rr_artist_token')||'';
async function refresh(slot){const owner=token();try{const r=await siteFetch('/api/addon/golden-playback/decision?slot='+slot,{headers:owner?{Authorization:'Bearer '+owner}:{},signal:AbortSignal.timeout(3500)});if(!r.ok)return;const result=await r.json();if(owner===token())cache.set(slot,{owner,at:Date.now(),ad:decisionAd(result)});}catch{/* No advertisement may block the requested program. */}}
for(const slot of ['video','audio','radio'])void refresh(slot);
function playCommercial(media,ad){
 const expectedSource=media.currentSrc||media.src,owner=token();media.pause();
 const dialog=document.createElement('dialog');dialog.className='golden-commercial';dialog.setAttribute('aria-label','Advertisement');
 const top=document.createElement('div'),label=document.createElement('strong'),close=document.createElement('button'),advertiser=document.createElement('p'),video=document.createElement('video'),skip=document.createElement('button');label.textContent='Advertisement';close.type=skip.type='button';close.textContent='Close';advertiser.textContent=ad.advertiser;video.dataset.goldenCommercial='true';video.playsInline=true;video.preload='auto';video.src=ad.src;skip.disabled=true;skip.textContent='Continue in '+ad.skipAfter+' seconds';top.append(label,close);dialog.append(top,advertiser,video,skip);document.body.append(dialog);
 let done=false;const finish=resume=>{if(done)return;done=true;clearTimeout(startup);clearTimeout(deadline);clearInterval(clock);video.pause();video.removeAttribute('src');video.load();dialog.close();dialog.remove();active=null;if(resume&&owner===token()&&expectedSource===(media.currentSrc||media.src)){permitted.set(media,{src:expectedSource,at:Date.now()});void media.play().catch(()=>{const notice=document.createElement('p');notice.setAttribute('role','status');notice.textContent='Tap Play to continue.';media.after(notice);});}};
 const startup=setTimeout(()=>{if(video.currentTime<.2)finish(true);},8000),deadline=setTimeout(()=>finish(true),(ad.duration+10)*1000),clock=setInterval(()=>{const left=Math.max(0,ad.skipAfter-Math.floor(video.currentTime));skip.disabled=left>0;skip.textContent=left?'Continue in '+left+' seconds':'Skip advertisement';},250);
 close.onclick=()=>finish(false);skip.onclick=()=>finish(true);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});video.addEventListener('ended',()=>finish(true));video.addEventListener('error',()=>finish(true));active={cancel:()=>finish(false)};dialog.showModal();void video.play().catch(()=>finish(true));
}
function before(media){if(!(media instanceof HTMLMediaElement)||media.dataset.goldenCommercial==='true')return;if(active){media.pause();return;}
 const slot=media.tagName==='VIDEO'?'video':/golden_rama_radio/.test(media.currentSrc||media.src)?'radio':'audio',prior=permitted.get(media),src=media.currentSrc||media.src;
 if(prior?.src===src&&Date.now()-prior.at<900000)return;
 const decision=cache.get(slot);void refresh(slot);
 // Prefetch keeps mobile playback tied to the visitor's tap. No-fill or stale
 // decisions simply let the program play; they never fabricate a commercial.
 if(!decision||decision.owner!==token()||Date.now()-decision.at>60000||!decision.ad)return;
 permitted.set(media,{src,at:Date.now()});playCommercial(media,decision.ad);
}
document.addEventListener('play',e=>before(e.target),true);
document.addEventListener('highlife-play',e=>before(e.detail));
document.addEventListener('visibilitychange',()=>{if(document.hidden)active?.cancel();else for(const slot of ['video','audio','radio'])void refresh(slot);});

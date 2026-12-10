/* Original, self-hosted intro impact. Kept outside the music player's media tree. */
(()=>{'use strict';
 const source='/assets/audio/golden-rama-intro-boom.m4a';
 const key='goldenrama440-intro-muted',buttons=new Set();
 let audio=null,generation=0,expiry=0,playing=false,muted=false;
 try{muted=localStorage.getItem(key)==='1'}catch{}
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg>';
 const update=()=>{for(const button of buttons){if(!button.isConnected){buttons.delete(button);continue}const label=playing?'Mute introduction sound':'Replay introduction with sound';button.setAttribute('aria-label',label);button.title=label;button.dataset.playing=String(playing)}};
 const stop=(save=false)=>{generation++;clearTimeout(expiry);if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null}playing=false;if(save){muted=true;try{localStorage.setItem(key,'1')}catch{}}update()};
 const buttonFor=parent=>{if(!parent)return;const button=document.createElement('button');button.type='button';button.className='gr-intro-sound';button.innerHTML=icon;parent.append(button);buttons.add(button);button.addEventListener('click',()=>{if(playing){stop(true);return}muted=false;try{localStorage.setItem(key,'0')}catch{}window.dispatchEvent(new CustomEvent('golden:replayintro'))});update()};
 const otherMediaPlaying=()=>[...document.querySelectorAll('audio,video')].some(media=>!media.paused&&!media.ended);
 const start=(overlay,onPlaying,{allowSound=true}={})=>{
  stop();buttonFor(overlay);
  if(!allowSound||muted||document.hidden||otherMediaPlaying())return;
  const ticket=generation;
  const current=new Audio(source);audio=current;current.preload='auto';current.volume=.85;
  const fail=error=>{if(ticket!==generation)return;stop();if(error?.name!=='NotAllowedError'&&error?.name!=='AbortError')console.warn('Golden Rama intro sound unavailable; the homepage remains accessible.')};
  current.onended=()=>{if(ticket===generation)stop()};current.onerror=()=>fail(current.error);
  // A slow connection must never produce a surprise boom after the intro has gone.
  const deadline=performance.now()+2200;
  expiry=setTimeout(()=>{if(ticket===generation)stop()},6500);
  try{const result=current.play();Promise.resolve(result).then(()=>{
   if(ticket!==generation){current.pause();return}
   if(document.hidden||performance.now()>deadline){stop();return}
   playing=true;update();onPlaying?.(current.currentTime);
  }).catch(fail)}catch(error){fail(error)}
 };
 window.GoldenIntroSound={start,stop};
 const setup=()=>buttonFor(document.querySelector('.campaign-hero'));
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
 document.addEventListener('play',event=>{if(event.target?.matches?.('audio,video'))stop()},true);
 document.addEventListener('highlife-play',()=>stop());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',()=>stop());
})();

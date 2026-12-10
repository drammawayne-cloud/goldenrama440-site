/* Original, self-hosted intro impact. Kept outside the music player's media tree. */
(()=>{'use strict';
 const source='/assets/audio/golden-rama-intro-boom.m4a';
 let audio=null,generation=0,expiry=0;
 const state=value=>{document.documentElement.dataset.goldenIntroSound=value};
 const stop=(reason='stopped')=>{generation++;clearTimeout(expiry);if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null}state(reason)};
 const otherMediaPlaying=()=>[...document.querySelectorAll('audio,video'),...(document.querySelector('#golden-radio div')?.shadowRoot?.querySelectorAll('audio')||[])].some(media=>!media.paused&&!media.ended);
 const start=(overlay,onPlaying,{allowSound=true}={})=>{
  stop();
  if(!allowSound||document.hidden||otherMediaPlaying()){state('silent');return}
  const ticket=generation;
  const current=new Audio(source);audio=current;current.preload='auto';current.volume=.85;state('loading');
  const fail=error=>{if(ticket!==generation)return;const blocked=error?.name==='NotAllowedError';stop(blocked?'blocked':'unavailable');if(!blocked&&error?.name!=='AbortError')console.warn('Golden Rama intro sound unavailable; the homepage remains accessible.')};
  current.onended=()=>{if(ticket===generation)stop('ended')};current.onerror=()=>fail(current.error);
  // A slow connection must never produce a surprise boom after the intro has gone.
  const deadline=performance.now()+2200;
  expiry=setTimeout(()=>{if(ticket===generation)stop()},6500);
  try{Promise.resolve(current.play()).then(()=>{
   if(ticket!==generation){current.pause();return}
   if(document.hidden||performance.now()>deadline){stop();return}
   state('playing');onPlaying?.(current.currentTime);
  }).catch(fail)}catch(error){fail(error)}
 };
 window.GoldenIntroSound={start,stop};
 document.addEventListener('play',event=>{if(event.target?.matches?.('audio,video'))stop()},true);
 document.addEventListener('highlife-play',()=>stop());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',()=>stop());
})();

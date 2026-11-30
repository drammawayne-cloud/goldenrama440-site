export function playableCommercial(value){
 if(!value||typeof value!=='object')return null;
 try{const u=new URL(value.src);if(u.origin!=='https://goldenrama440.com'||u.username||u.password||!u.pathname.startsWith('/assets/commercials/')||!u.pathname.endsWith('.mp4')||u.search||u.hash)return null;}catch{return null;}
 if(typeof value.id!=='string'||typeof value.advertiser!=='string'||!value.advertiser.trim()||!Number.isFinite(value.duration)||value.duration<1||value.duration>120||!Number.isFinite(value.skipAfter)||value.skipAfter<0||value.skipAfter>30)return null;return value;
}
export function decisionAd(value){return value?.adFree===true?null:playableCommercial(value?.commercial);}

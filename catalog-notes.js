import {songNotes} from './account-assets/song-notes.js?v=20261128-reactions';
import {watchLiveCatalog} from './account-assets/live-catalog.js?v=20261130-sync';
const grid=document.getElementById('catalog-tracks');
let tracks=new Map();
function render(){if(!grid)return;for(const card of grid.querySelectorAll('article')){if(card.querySelector('.golden-song-notes'))continue;const item=tracks.get(card.querySelector('h3')?.textContent);if(item){const title=card.querySelector('h3');if(item.postUrl&&!title.querySelector('a')){const link=document.createElement('a');link.href=item.postUrl;link.textContent=item.title;title.replaceChildren(link);}const notes=songNotes(item);if(notes)card.append(notes);}}}
if(grid){watchLiveCatalog(items=>{tracks=new Map(items.map(item=>[item.title,item]));render();});new MutationObserver(render).observe(grid,{childList:true});}

import {catalogGroups, sourceLink} from '../account-assets/winning-player-model.js?v=20261210-full';
import {publicCatalogAsset} from '../account-assets/release-catalog.js?v=20261130-sync';

export function createFullPlayerView({root, parts, onView, onSelectGroup, onPlay, onSignIn, onShuffle, onRepeat, onQueue, onVolume, onShare}) {
  const el = (tag, cls='', text='') => { const n=document.createElement(tag); n.className=cls; n.textContent=text; return n; };
  const btn = (text, label, action) => { const n=el('button','',text); n.type='button'; n.setAttribute('aria-label',label); n.addEventListener('click',action); return n; };
  const anchor = (text, href, cls='') => { const n=el('a',cls,text); n.href=href; return n; };
  const {art,title,artist,label,controls,timeline,status,actions,media,toolbar,count,list,search,filter} = parts;
  const sidebar=el('aside','wp-sidebar'), brand=anchor('', '/player/','wp-brand');
  const logo=el('img'); logo.src='/assets/brands/winning-player/symbol-gold-on-black-v1.png'; logo.alt=''; logo.width=60;logo.height=60;
  const name=el('span','','The Winning'); name.append(el('strong','','Player'));brand.append(logo,name);
  const nav=el('nav','wp-navigation');nav.setAttribute('aria-label','Music navigation');
  const navItems=[['browse','◈','Discover'],['artists','♧','Artists'],['collections','▤','Collections'],['library','♫','Your music'],['queue','≡','Queue']];
  const navButtons=new Map();
  for(const [key,icon,text] of navItems){const b=btn('',text,()=>onView(key));const mark=el('span','wp-nav-symbol',icon);mark.setAttribute('aria-hidden','true');b.append(mark,el('span','',text));nav.append(b);navButtons.set(key,b);}
  const source=el('div','wp-source');source.append(el('p','wp-kicker','ARTIST WEBSITE'),anchor('Golden Rama ↗',sourceLink('website')),anchor('Membership',sourceLink('membership')),anchor('Your account',sourceLink('website')+'account.html'));
  sidebar.append(brand,nav,source,el('p','wp-label-credit','A Rich Row Records experience'));
  const main=el('div','wp-main'),topbar=el('header','wp-topbar');
  const back=anchor('←','/','wp-back');back.setAttribute('aria-label','Back to Golden Rama’s website');
  const account=btn('Sign in','Sign in to Golden Rama',onSignIn);account.className='wp-account';
  topbar.append(back,toolbar,account);
  const hero=el('section','wp-hero'), heroInfo=el('div','wp-hero-info');
  hero.setAttribute('aria-label','Now playing');
  const kicker=el('p','wp-kicker','YOUR CHOICE. YOUR SOUND.'), heroTitle=el('h1','','The Winning Player');
  title.className='wp-track-title';title.setAttribute('aria-hidden','true');title.hidden=true;
  const description=el('p','wp-description'),heroActions=el('div','wp-hero-actions');
  const heroPlay=btn('▶  Listen','Play featured recording',onPlay);heroPlay.className='wp-listen';
  const share=btn('↗','Share selected recording',onShare);share.className='wp-share';
  const visit=anchor('Artist website ↗',sourceLink('website'),'wp-artist-link');
  heroActions.append(heroPlay,share,visit,actions);
  heroInfo.append(kicker,heroTitle,artist,label,description,heroActions);
  hero.append(art,heroInfo,title);
  const discovery=el('section','wp-discovery');discovery.hidden=true;discovery.setAttribute('aria-label','Browse artists and collections');
  const recordings=el('section','wp-recordings');recordings.id='wp-recordings';recordings.tabIndex=-1;
  const sectionHead=el('div','wp-section-head'), sectionTitle=el('h2','','In rotation');
  const clear=btn('Clear selection','Show all recordings',()=>onView('browse'));clear.className='wp-clear';clear.hidden=true;
  sectionHead.append(sectionTitle,count,clear);
  const columns=el('div','wp-columns');columns.setAttribute('aria-hidden','true');columns.append(el('span','','#'),el('span','','TITLE / ARTIST'),el('span','','ACCESS'),el('span','','QUEUE'));
  recordings.append(sectionHead,columns,list);
  main.append(topbar,hero,discovery,recordings);
  const dock=el('footer','wp-dock');dock.setAttribute('aria-label','Playback controls');
  const now=el('div','wp-dock-now'),dockArt=el('img'),dockText=el('div'),dockTitle=el('strong','','Choose a recording'),dockArtist=el('span','','Golden Rama');
  dockArt.src='/brand-icon-512.png';dockArt.alt='';dockArt.width=52;dockArt.height=52;
  dockText.append(dockTitle,dockArtist);now.append(dockArt,dockText);
  const transport=el('div','wp-transport'),shuffle=btn('⤨','Shuffle',onShuffle),repeat=btn('↻','Repeat queue',onRepeat);
  shuffle.setAttribute('aria-pressed','false');repeat.setAttribute('aria-pressed','false');
  controls.prepend(shuffle);controls.append(repeat);transport.append(controls,timeline);
  const extra=el('div','wp-dock-extra'),queueButton=btn('≡','Open queue',onQueue),volume=el('input'),volumeWrap=el('label','wp-volume');
  volume.type='range';volume.min='0';volume.max='1';volume.step='.01';volume.value='1';volume.setAttribute('aria-label','Volume');volume.addEventListener('input',()=>onVolume(Number(volume.value)));
  volumeWrap.append(el('span','','◖))'),volume);extra.append(queueButton,volumeWrap);
  dock.append(now,transport,extra,status,media);
  root.replaceChildren(sidebar,main,dock);
  let groupSignature='';
  return {
    update({selected,tracks,view='browse',group='',queue=[],playing=false,loading=false,signedIn=false,shuffle:shuffled=false,repeat:repeated=false}) {
      for(const [key,b] of navButtons){b.setAttribute('aria-current',key===view?'page':'false');}
      account.textContent=signedIn?'Your account':'Sign in';account.setAttribute('aria-label',signedIn?'Open your Golden Rama account':'Sign in to Golden Rama');
      shuffle.setAttribute('aria-pressed',String(shuffled));repeat.setAttribute('aria-pressed',String(repeated));
      queueButton.setAttribute('aria-label',`Open queue (${queue.length} added)`);
      heroPlay.disabled=loading||!selected;heroPlay.textContent=loading?'Loading…':playing?'Ⅱ  Pause':'▶  Listen';
      if(selected){heroTitle.textContent=selected.title;dockTitle.textContent=selected.title;dockArtist.textContent=selected.artist||'Golden Rama';dockArt.src=publicCatalogAsset(selected.art)||'/brand-icon-512.png';description.textContent=(selected.description?.[0]||'').split(/(?<=[.!?])\s/)[0]||'Explore Golden Rama’s music and listen with your artist membership or purchases.';}
      const names={browse:'In rotation',artists:'Artists',collections:'Collections',library:'Your full recordings',queue:'Up next'};
      sectionTitle.textContent=group||names[view];clear.hidden=!group;
      filter.disabled=view==='library'||view==='queue';
      discovery.hidden=!['artists','collections'].includes(view)||Boolean(group);
      list.setAttribute('aria-label',view==='queue'?'Queued recordings':'Golden Rama recordings');
      columns.hidden=view==='artists'||view==='collections' ? !group : false;
      if(!discovery.hidden){
        const field=view==='artists'?'artist':'collection', groups=catalogGroups(tracks,field),signature=JSON.stringify([field,groups]);
        if(signature!==groupSignature){
          groupSignature=signature;
          const cards=groups.map(item=>{
            const b=btn('',`Browse ${item.name}`,()=>onSelectGroup(field,item.name));
            b.className='wp-discovery-card';
            const cover=el('img');cover.src=publicCatalogAsset(item.art)||'/brand-icon-512.png';
            cover.alt='';cover.loading='lazy';
            const info=el('span');
            info.append(el('strong','',item.name),el('small','',`${item.count} recordings`));
            b.append(cover,info,el('span','wp-card-arrow','↗'));
            return b;
          });
          // A separate collection keeps the artist's member library and queue intact.
          if(field==='collection'){
            const album=anchor('','https://richrowrecords.com/winning-race/player/','wp-discovery-card');
            const art=el('img');art.src='/assets/brands/winning-player/symbol-gold-on-black-v1.png';art.alt='';
            const info=el('span');
            info.append(el('strong','','The Winning Race Soundtrack'),el('small','','Rich Row Records · 96 songs'));
            album.append(art,info,el('span','wp-card-arrow','↗'));
            cards.unshift(album);
          }
          discovery.replaceChildren(...cards);
        }
      }
      recordings.hidden=!discovery.hidden;
    }
  };
}

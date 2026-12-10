import {loadLiveCatalog, watchLiveCatalog} from './account-assets/live-catalog.js?v=20261130-sync';
import {publicCatalogAsset} from './account-assets/release-catalog.js?v=20261130-sync';
import {openGoldenSignIn} from './account-assets/golden-sign-in.js?v=20261128';
import {accountIdentity} from './account-assets/account-view.js?v=20261125-library1';
import {siteFetch} from './account-assets/site-context.js?v=20261130-native';
import {recordingAccess, playbackSource, playbackLimit, createPlaybackGuard, trackKey} from './account-assets/winning-player-access.js?v=20261210';
import {playerSource, sourceLink, filterRecordings, savePlayerHandoff, readPlayerHandoff, nextRecording} from './account-assets/winning-player-model.js?v=20261210-full';
import {createFullPlayerView} from './player/full-player-view.js?v=20261210-full';

const root = document.getElementById('winning-player');
if (root) {
  const full = root.dataset.layout === 'full';
  const token = () => sessionStorage.getItem('rr_artist_token') || '';
  const identity = () => accountIdentity(token());
  const guard = createPlaybackGuard(identity);
  let tracks = [], selected = null, library = {}, owner = identity(), libraryEpoch = 0;
  let preview = true, loading = false, activeKey = '', accessAt = 0;
  let view = 'browse', group = '', groupField = '', queued = [], shuffled = false, repeated = false, fullView = null;
  let resumePosition = 0, completing = false;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const button = (symbol, label, action) => {
    const node = el('button', '', symbol); node.type = 'button';
    node.setAttribute('aria-label', label); node.addEventListener('click', action); return node;
  };
  const link = (label, href) => { const node = el('a', '', label); node.href = href; return node; };
  const clock = seconds => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, '0')}`;
  const header = el('div', 'winning-heading');
  const heading = el('div');
  const branding = el('div', 'winning-brand'), brandName = el('div');
  const symbol = el('img', 'winning-symbol');
  symbol.src = '/assets/brands/winning-player/symbol-gold-on-black-v1.png';
  symbol.alt = ''; symbol.width = 88; symbol.height = 88;
  brandName.append(el('p', 'winning-eyebrow', 'GOLDEN RAMA / ON DEMAND'), el('h2', '', 'The Winning Player'));
  const openPlayer = link('', '/player/'); openPlayer.setAttribute('aria-label', 'Open the full Winning Player');
  openPlayer.append(symbol); openPlayer.addEventListener('click', saveHandoff);
  branding.append(openPlayer, brandName);
  heading.append(branding, el('p', 'winning-intro', 'Your choice. Your sound. Your Golden Rama.'));
  header.append(heading, link('Your music library ↗', '/library/'));
  const layout = el('div', 'winning-layout'), card = el('article', 'winning-now');
  const art = el('img', 'winning-art'); art.src = '/brand-icon-512.png'; art.alt = 'Golden Rama artwork'; art.width = 320; art.height = 320;
  art.addEventListener('error', () => { if (!art.src.endsWith('/brand-icon-512.png')) art.src = '/brand-icon-512.png'; });
  const label = el('p', 'winning-eyebrow', 'SELECT A RECORDING'), title = el('h3', '', 'Golden Rama'), artist = el('p', 'winning-artist', 'Golden Rama');
  const media = el('audio'); media.preload = 'none'; media.setAttribute('controlslist', 'nodownload');
  const controls = el('div', 'winning-controls');
  const previous = button('↤', 'Previous recording', () => step(-1));
  const play = button('▶', 'Play selected recording', () => toggle()); play.className = 'winning-play';
  const next = button('↦', 'Next recording', () => step(1));
  controls.append(previous, play, next);
  const timeline = el('div', 'winning-timeline'), elapsed = el('span', '', '0:00'), total = el('span', '', '0:00');
  const seek = el('input'); seek.type = 'range'; seek.min = '0'; seek.max = '30'; seek.step = '.1'; seek.value = '0'; seek.disabled = true; seek.setAttribute('aria-label', 'Recording position');
  timeline.append(elapsed, seek, total);
  const status = el('p', 'winning-status', 'Loading your music…'); status.setAttribute('role', 'status');
  const actions = el('div', 'winning-actions');
  card.append(art, label, title, artist, controls, timeline, status, actions, media);
  const catalog = el('div', 'winning-catalog'), toolbar = el('div', 'winning-toolbar');
  const searchLabel = el('label', 'winning-search', 'Find your sound');
  const search = el('input'); search.type = 'search'; search.placeholder = 'Search songs or artists'; search.setAttribute('aria-label', 'Search The Winning Player');
  searchLabel.append(search);
  const filterLabel = el('label', 'winning-filter', 'Show');
  const filter = el('select'); filter.setAttribute('aria-label', 'Filter recordings');
  for (const [value, text] of [['all', 'All music'], ['owned', 'Your full recordings'], ['member', 'Member collection']]) {
    const option = el('option', '', text); option.value = value; filter.append(option);
  }
  filterLabel.append(filter); toolbar.append(searchLabel, filterLabel);
  const count = el('p', 'winning-count');
  const list = el('ol', 'winning-tracks'); list.setAttribute('aria-label', 'Golden Rama recordings');
  catalog.append(toolbar, count, list); layout.append(card, catalog); root.replaceChildren(header, layout);
  if (full) fullView = createFullPlayerView({root, parts:{art,title,artist,label,controls,timeline,status,actions,media,toolbar,count,list,search,filter},
    onView:changeView, onSelectGroup:(field,name)=>{groupField=field;group=name;renderList();},
    onPlay:()=>void toggle(), onSignIn:()=>token()?window.location.assign(sourceLink('website')+'account.html'):signIn(),
    onShuffle:()=>{shuffled=!shuffled;updateView();}, onRepeat:()=>{repeated=!repeated;updateView();},
    onQueue:()=>changeView('queue'), onVolume:value=>{media.volume=Math.max(0,Math.min(1,value));}, onShare:shareSelected});
  if (!full) for (const entry of document.querySelectorAll?.('a[href="/player/"]') || []) {
    if (entry !== openPlayer) entry.addEventListener('click', saveHandoff);
  }

  function saveHandoff() {
    if (selected) savePlayerHandoff(sessionStorage, {id:trackKey(selected), position:activeKey ? media.currentTime : 0, playing:!media.paused});
  }
  function updateView() {
    fullView?.update({selected,tracks,view,group,queue:queued,playing:!media.paused,loading,signedIn:Boolean(token()),shuffle:shuffled,repeat:repeated});
  }
  function changeView(nextView) {
    view=nextView;group='';groupField='';search.value='';filter.value=view==='library'?'owned':'all';renderList();
  }
  async function shareSelected() {
    if (!selected) return;
    const url=new URL('/player/',playerSource.website);url.searchParams.set('track',trackKey(selected));
    const data={title:selected.title+' — '+(selected.artist||playerSource.artist),text:(selected.description?.[0]||'Listen on The Winning Player.').split(/(?<=[.!?])\s/)[0],url:url.href};
    try {
      if(navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url);status.textContent='Recording link copied.'; }
    } catch(error) { if(error.name!=='AbortError'){status.replaceChildren(el('span','','Share this recording: '),link(selected.title,url.href));} }
  }

  function access(track) { return recordingAccess(track, owner === identity() ? library : {}); }
  function visibleTracks() {
    if (full && view === 'queue') return queued;
    return filterRecordings(tracks,{query:search.value,filter:filter.value,artist:groupField==='artist'?group:'',collection:groupField==='collection'?group:''},access);
  }
  function renderList() {
    const visible = visibleTracks(); count.textContent = `${visible.length} ${visible.length === 1 ? 'recording' : 'recordings'}`;
    list.replaceChildren(...visible.map((track, index) => {
      const row = el('li'), control = button('', `Play ${track.title}`, () => choose(track, true));
      control.className = 'winning-track';
      if (selected && trackKey(selected) === trackKey(track)) control.setAttribute('aria-current', 'true');
      const cover = el('img'); cover.src = publicCatalogAsset(track.art) || '/brand-icon-512.png'; cover.alt = ''; cover.loading = 'lazy'; cover.width = 46; cover.height = 46;
      const info = el('span', 'winning-track-info');
      info.append(el('strong', '', track.title), el('small', '', track.artist || 'Golden Rama'));
      const state = access(track); const badge = el('span', 'winning-track-access', state.kind === 'unavailable' ? 'Locked' : state.preview ? 'Preview' : 'Full track');
      control.append(el('span', 'winning-track-number', String(index + 1).padStart(2, '0')), cover, info, badge); row.append(control);
      if (full) {
        const queueControl=button(view==='queue'?'×':'+', (view==='queue'?'Remove from queue: ':'Add to queue: ')+track.title,()=>{
          if(view==='queue')queued.splice(index,1);else if(queued.length<200){queued.push(track);status.textContent=track.title+' added to queue.';}
          else status.textContent='Your queue is full. Remove a recording to add another.';
          renderList();
        });queueControl.className='wp-queue-add';row.append(queueControl);
      }
      return row;
    }));
    if (!visible.length) list.append(el('li', 'winning-empty', full&&view==='queue'?'Your queue is empty. Add recordings with + while browsing.':filter.value === 'owned' ? (token() ? 'No full recordings match this view. Check your library or choose All music.' : 'Sign in to see recordings included with your account.') : 'No recordings match. Try another search.'));
    updateView();
  }
  function renderActions() {
    actions.replaceChildren();
    if (!token() && !full) actions.append(button('Sign in', 'Sign in to Golden Rama', signIn));
    if (selected && access(selected).preview) actions.append(link(selected.memberOnly ? 'Explore membership ↗' : 'Get this recording ↗', sourceLink(selected.memberOnly ? 'membership' : 'catalog',selected.title)));
  }
  function renderSelected() {
    if (!selected) return;
    title.textContent = selected.title; artist.textContent = selected.artist || 'Golden Rama'; card.dataset.artist = artist.textContent;
    card.dataset.riddim = selected.riddim || ''; card.dataset.producer = selected.producer || '';
    art.src = publicCatalogAsset(selected.art) || '/brand-icon-512.png'; art.alt = selected.title + ' artwork';
    media.setAttribute('aria-label', selected.title);
    const state = access(selected); label.textContent = state.kind === 'unavailable' ? 'SELECTED RECORDING' : state.preview ? '30-SECOND PREVIEW' : 'YOUR FULL RECORDING';
    renderActions();
    media.dataset.artistSite=playerSource.site;
    media.dataset.recordingId=trackKey(selected);
    updateView();
  }
  function clearMedia() {
    guard.invalidate(); media.pause(); media.removeAttribute('src'); media.load();
    activeKey = ''; loading = false; completing=false;resumePosition=0;seek.disabled = true; seek.value = '0'; elapsed.textContent = total.textContent = '0:00'; updateControls();
  }
  function choose(track, start) {
    if (selected && trackKey(selected) === trackKey(track)) { if (start) void toggle(); return; }
    clearMedia(); selected = track; renderSelected(); renderList(); updateControls();status.textContent = access(track).preview ? 'Preview the music. Sign in for your full recordings.' : 'Ready to play.';
    if (start) void startPlayback();
  }
  function step(direction, ended=false) {
    const visible = full&&view==='queue'?tracks:visibleTracks();
    const nextItem=nextRecording({tracks:visible,currentKey:selected&&trackKey(selected),keyOf:trackKey,direction,queued:full?queued:[],shuffle:shuffled,repeat:repeated,ended});
    if(!nextItem)return false;
    if(nextItem.consume)queued.shift();
    if(selected&&trackKey(nextItem.track)===trackKey(selected)){clearMedia();void startPlayback();renderList();}
    else choose(nextItem.track,true);
    return true;
  }
  async function api(path, data) {
    const response = await siteFetch('/api/addon/' + path, {method: data ? 'POST' : 'GET', headers: {Authorization: 'Bearer ' + token(), ...(data ? {'Content-Type': 'application/json', 'X-Rich-Row-Request': '1'} : {})}, body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(30000)});
    const body = await response.json();
    if (!response.ok) throw Error(response.status === 401 ? 'Please sign in again to load your music.' : response.status === 403 ? 'Your current account does not have access to this recording.' : 'Your music could not load. Please try again.');
    return body;
  }
  async function startPlayback() {
    if (!selected || loading) return;
    checkAccount(); const chosen = selected, state = access(chosen), current = guard.begin();
    if (state.kind === 'unavailable') { status.textContent = 'Sign in or open your library to check access to this recording.'; renderActions(); return; }
    loading = true; updateControls(); status.textContent = 'Loading recording…';
    try {
      const file = state.kind === 'preview' ? {url: state.url} : state.kind === 'member' ? await api('artist-member-stream', {site: playerSource.site, product_id: state.id}) : await api('golden-purchases/file?id=' + encodeURIComponent(state.id));
      if (!current()) return;
      const source = playbackSource(file, state); preview = source.preview;
      media.src = source.url; activeKey = trackKey(chosen); label.textContent = preview ? '30-SECOND PREVIEW' : 'YOUR FULL RECORDING';
      completing=false;
      await media.play();
      if (!current()) return;
      status.textContent = preview ? 'Preview · 30 seconds' : 'Playing your recording.';
      updateView();
    } catch (error) {
      if (current()) { if(error.name!=='NotAllowedError')clearMedia(); status.textContent = error.name === 'NotAllowedError' ? 'Press play to start the recording.' : error.message; }
    } finally { if (current()) { loading = false; updateControls(); } }
  }
  async function toggle() {
    checkAccount();
    if (!media.paused) { media.pause(); return; }
    if (activeKey && selected && activeKey === trackKey(selected) && media.getAttribute('src') && !media.error) {
      if (media.ended || preview && media.currentTime >= playbackLimit(media.duration, true) - .1) media.currentTime = 0;
      try { await media.play(); } catch { status.textContent = 'Press play to try again.'; }
    } else await startPlayback();
  }
  function updateControls() {
    play.disabled = loading || !selected; previous.disabled = next.disabled = !tracks.length || loading;
    play.textContent = loading ? '…' : media.paused ? '▶' : 'Ⅱ';
    play.setAttribute('aria-label', (media.paused ? 'Play ' : 'Pause ') + (selected?.title || 'selected recording'));
    card.classList.toggle('is-playing', !media.paused);
    updateView();
  }
  function updateTime() {
    const limit = playbackLimit(media.duration, preview);
    if (preview && media.currentTime >= limit && !media.paused) { media.pause(); status.textContent = 'Preview finished. Open the recording or membership options.'; }
    seek.max = String(limit); seek.value = String(Math.min(media.currentTime || 0, limit)); seek.disabled = !activeKey || !limit;
    elapsed.textContent = clock(Math.min(media.currentTime || 0, limit)); total.textContent = clock(limit);
  }
  seek.addEventListener('input', () => { if (activeKey) media.currentTime = Math.min(Number(seek.value), playbackLimit(media.duration, preview)); });
  for (const event of ['play', 'pause', 'ended']) media.addEventListener(event, updateControls);
  for (const event of ['timeupdate', 'durationchange', 'loadedmetadata', 'seeking']) media.addEventListener(event, updateTime);
  media.addEventListener('loadedmetadata',()=>{if(resumePosition){media.currentTime=Math.min(resumePosition,Math.max(0,playbackLimit(media.duration,preview)-.2));resumePosition=0;}});
  media.addEventListener('error', () => { if (activeKey) { loading = false; status.textContent = 'Playback was interrupted. Press play to reconnect.'; updateControls(); } });
  media.addEventListener('play', () => {
    if (owner !== identity()) { clearMedia(); checkAccount(); return; }
    if (preview && media.currentTime >= playbackLimit(media.duration, true)) media.currentTime = 0;
  });
  media.addEventListener('ended', () => {
    if(completing)return;completing=true;
    // Preview playback never silently rolls into a longer, protected recording.
    if(full&&!preview&&step(1,true))return;
    status.textContent = preview ? 'Preview finished. Open the recording or membership options.' : 'Recording finished. Choose your next song.';
  });
  search.addEventListener('input',()=>{if(full){view='browse';group='';groupField='';}renderList();}); filter.addEventListener('change', renderList);
  async function signIn() {
    status.textContent = 'Opening Golden Rama sign-in…';
    try { await openGoldenSignIn({role: 'customer', onSuccess: () => { checkAccount(); void refreshAccess(); }}); }
    catch { status.textContent = 'Sign-in could not open. Please try your account page.'; actions.append(link('Open account ↗', '/account.html?site=goldenrama440')); }
  }
  function checkAccount() {
    const nextOwner = identity();
    if (nextOwner === owner) return;
    clearMedia(); owner = nextOwner; library = {}; libraryEpoch++; accessAt = 0;
    renderSelected(); renderList(); void refreshAccess();
  }
  async function refreshAccess() {
    const request = ++libraryEpoch, forOwner = identity();
    accessAt = Date.now();
    if (!forOwner) { library = {}; renderSelected(); renderList(); return; }
    try {
      const [members, purchases] = await Promise.all([api('artist-member-library?site=goldenrama440'), api('golden-purchases/library')]);
      if (request !== libraryEpoch || forOwner !== identity()) return;
      library = {members: members.items || [], purchases: purchases.items || []}; owner = forOwner; accessAt = Date.now();
      if (activeKey && !preview && selected && access(selected).preview) { clearMedia();status.textContent='Your access changed. The available preview is ready.'; }
      renderSelected(); renderList();
    } catch (error) { if (request === libraryEpoch && forOwner === identity()) status.textContent = error.message + ' You can still use available previews.'; }
  }
  function setTracks(nextTracks) {
    tracks = nextTracks;
    queued=queued.map(t=>tracks.find(n=>trackKey(n)===trackKey(t))).filter(Boolean);
    if (!selected && tracks.length) choose(tracks[0], false);
    else { const updated = tracks.find(track => trackKey(track) === trackKey(selected));
      if(updated){selected=updated;renderSelected();}else if(selected){clearMedia();selected=null;if(tracks.length)choose(tracks[0],false);}
      renderList(); }
  }
  const catalogReady=loadLiveCatalog().then(data => { setTracks(data.tracks); watchLiveCatalog(setTracks); }).catch(() => {
    status.textContent = 'The catalog is temporarily unavailable.';
    actions.append(link('Open your library ↗', '/library/'), button('Try again', 'Reload the music catalog', () => { void loadLiveCatalog().then(data => { setTracks(data.tracks); watchLiveCatalog(setTracks); }).catch(() => { status.textContent = 'The catalog is still unavailable. Please try again shortly.'; }); }));
  });
  const accessReady=refreshAccess();
  if(full)void Promise.all([catalogReady,accessReady]).then(()=>{
    const handoff=readPlayerHandoff(sessionStorage), requested=new URLSearchParams(window.location.search).get('track');
    const wanted=requested||handoff?.id,track=tracks.find(t=>trackKey(t)===wanted);
    if(!track)return;choose(track,false);
    if(!requested&&handoff){resumePosition=handoff.position;if(handoff.playing)void startPlayback();}
  });
  setInterval(() => { checkAccount(); if (!document.hidden && token() && Date.now() - accessAt > 60000) void refreshAccess(); }, 5000);
  window.addEventListener('storage', checkAccount);
  window.addEventListener('pagehide', clearMedia);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkAccount(); void refreshAccess(); } });
  updateControls();
}

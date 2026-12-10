// Catalog provenance is configured by the platform, never supplied by a URL or referrer.
// Payout percentages remain private, versioned server-side terms.
export const playerSource = Object.freeze({
  site: 'goldenrama440', artist: 'Golden Rama', website: 'https://goldenrama440.com',
  membership: '/membership.html', catalog: '/catalog.html', library: '/library/',
});
const handoffKey = 'winning-player.handoff.v1';
export function sourceLink(page, title = '') {
  const paths = {website:'/', membership:playerSource.membership, catalog:playerSource.catalog, library:playerSource.library};
  if (!Object.hasOwn(paths, page)) throw Error('Unknown artist destination');
  const url = new URL(paths[page], playerSource.website);
  if (page === 'catalog' && title) url.searchParams.set('q', title);
  return url.href;
}
export function recordingShareURL(track, id) {
  try {
    const post=new URL(track.postUrl,playerSource.website);
    if(post.origin===playerSource.website && /^\/songs\/[a-z0-9-]+\/$/.test(post.pathname) && !post.search && !post.hash) return post.href;
  } catch { /* Newly published recordings may not have an individual post yet. */ }
  const url=new URL('/player/',playerSource.website);url.searchParams.set('track',id);return url.href;
}
export function catalogGroups(tracks, field) {
  if (!['artist', 'collection'].includes(field)) return [];
  const groups = new Map();
  for (const track of tracks) {
    const name = String(track[field] || (field === 'artist' ? playerSource.artist : 'Singles'));
    if (!groups.has(name)) groups.set(name, {name, count:0, art:track.art});
    groups.get(name).count++;
  }
  return [...groups.values()].sort((a,b) => a.name.localeCompare(b.name));
}
export function filterRecordings(tracks, {query='', artist='', collection='', filter='all'} = {}, access = () => ({preview:true})) {
  const needle = query.trim().toLocaleLowerCase();
  return tracks.filter(track => (!needle || `${track.title} ${track.artist || ''} ${track.collection || ''}`.toLocaleLowerCase().includes(needle)) &&
    (!artist || (track.artist || playerSource.artist) === artist) && (!collection || (track.collection || 'Singles') === collection) &&
    (filter !== 'member' || track.memberOnly) && (filter !== 'owned' || !access(track).preview));
}
export function savePlayerHandoff(storage, {id, position, playing}, now = Date.now()) {
  if (typeof id !== 'string' || !id || id.length > 200) return false;
  try {
    storage.setItem(handoffKey, JSON.stringify({version:1, site:playerSource.site, id,
      position:Number.isFinite(position) ? Math.max(0, Math.min(86400, position)) : 0, playing:playing === true, at:now}));
    return true;
  } catch { return false; }
}
export function readPlayerHandoff(storage, now = Date.now()) {
  try {
    const raw = storage.getItem(handoffKey); storage.removeItem(handoffKey);
    const data = JSON.parse(raw);
    if (data?.version !== 1 || data.site !== playerSource.site || typeof data.id !== 'string' || !data.id || data.id.length > 200 ||
      !Number.isFinite(data.at) || now-data.at < 0 || now-data.at > 600000 || !Number.isFinite(data.position) || data.position < 0 || data.position > 86400 || typeof data.playing !== 'boolean') return null;
    return {id:data.id, position:data.position, playing:data.playing};
  } catch { return null; }
}
// Explicit queue entries take precedence; automatic navigation stays in the selected view.
export function nextRecording({tracks, currentKey, keyOf, direction=1, queued=[], shuffle=false, repeat=false, ended=false, random=Math.random}) {
  if (!tracks.length && !queued.length) return null;
  if (direction > 0 && queued.length) return {track:queued[0], consume:true};
  if (!tracks.length) return null;
  const index = tracks.findIndex(track => keyOf(track) === currentKey);
  if (shuffle && tracks.length > 1) {
    const choices = tracks.filter(track => keyOf(track) !== currentKey);
    return {track:choices[Math.min(choices.length-1, Math.floor(Math.max(0, random())*choices.length))], consume:false};
  }
  if (ended && !repeat && index === tracks.length-1) return null;
  const target = index < 0 ? (direction > 0 ? 0 : tracks.length-1) : (index+direction+tracks.length)%tracks.length;
  return {track:tracks[target], consume:false};
}

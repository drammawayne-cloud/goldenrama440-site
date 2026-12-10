import {publicCatalogAsset} from './release-catalog.js?v=20261130-sync';

const titleKey = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const trackKey = track => track.productId || track.catalogProductId || titleKey(track.title);
const findRecording = (track, items) => {
  const id = track.productId || track.catalogProductId;
  return items.find(item => id ? item.id === id : titleKey(item.title) === titleKey(track.title));
};

// Library responses select a request, never grant access: the file endpoint
// independently checks the current purchase or subscription on every request.
export function recordingAccess(track, library = {}) {
  const purchased = findRecording(track, library.purchases || []);
  if (purchased) return {kind: 'purchase', id: purchased.id, preview: false};
  const member = findRecording(track, library.members || []);
  if (member?.can_stream === true && ['stream', 'preview'].includes(member.playback)) {
    return {kind: 'member', id: member.id, preview: member.playback === 'preview'};
  }
  const url = publicCatalogAsset(track.preview);
  return url ? {kind: 'preview', url, preview: true} : {kind: 'unavailable', preview: true};
}

export function playbackSource(file, access) {
  const preview = access.preview || file.playback === 'preview';
  if (preview) {
    const url = publicCatalogAsset(file.url);
    if (url) return {url, preview: true};
  } else {
    try {
      const url = new URL(file.url);
      if (!url.username && !url.password && url.origin === 'https://vajjwfxbbncqzrdbbvgu.supabase.co' &&
          url.pathname.startsWith('/storage/v1/object/sign/rr-addon-private/') && url.searchParams.has('token')) {
        return {url: url.href, preview: false};
      }
    } catch { /* Invalid or untrusted response: fail closed. */ }
  }
  throw Error('This recording is temporarily unavailable. Please try again.');
}

export const playbackLimit = (duration, preview) => preview ? Math.min(Number.isFinite(duration) && duration > 0 ? duration : 30, 30) : (Number.isFinite(duration) ? duration : 0);

// Discards delayed file responses after a new selection, sign-out or account switch.
export function createPlaybackGuard(identity) {
  let generation = 0;
  return {
    invalidate() { generation++; },
    begin() {
      const request = ++generation, owner = identity();
      return () => request === generation && owner === identity();
    },
  };
}

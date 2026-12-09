// Playlist data comes from /playlists.json, a snapshot of Spotify's public
// embed pages made by scripts/snapshot-playlists.mjs. No credentials anywhere.

const COUNT = 3;

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function validate(p) {
  if (!p || typeof p !== 'object') throw new Error('Playlist data is missing.');
  if (!p.name) throw new Error('Playlist has no name.');
  if (!Array.isArray(p.tracks) || p.tracks.length === 0) {
    throw new Error('Playlist has no tracks.');
  }
  return p;
}

/** Loads the whole snapshot once. Resolves to an array of raw playlists. */
export async function loadAll() {
  const res = await fetch(new URL('playlists.json', document.baseURI));
  if (!res.ok) throw new Error(`Could not load playlist data (HTTP ${res.status}).`);
  const json = await res.json();
  const all = Array.isArray(json.playlists) ? json.playlists : [];
  if (all.length === 0) throw new Error('No playlists found in the data file.');
  return all;
}

/** Ids from ?ids=a,b,c, in order, without duplicates. */
export function idsFromUrl() {
  const raw = new URLSearchParams(window.location.search).get('ids') || '';
  return [...new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))].slice(0, COUNT);
}

/** Picks COUNT random ids, avoiding `avoid` when enough others exist. */
export function randomIds(all, avoid = []) {
  const ids = all.map((p) => p.id);
  const fresh = shuffled(ids.filter((id) => !avoid.includes(id)));
  const rest = shuffled(ids.filter((id) => avoid.includes(id)));
  return [...fresh, ...rest].slice(0, COUNT);
}

/** Turns ids into slots: { ok: true, playlist } or { ok: false, id, error }. */
export function resolve(all, ids) {
  return ids.map((id) => {
    const p = all.find((x) => x.id === id);
    if (!p) return { ok: false, id, error: 'This playlist is not in the saved data.' };
    try {
      return { ok: true, playlist: validate(p) };
    } catch (error) {
      return { ok: false, id, name: p.name, error: error.message };
    }
  });
}

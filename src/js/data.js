// Playlist data comes from /playlists.json, a snapshot of Spotify's public
// embed pages made by scripts/snapshot-playlists.mjs. No credentials anywhere.

function pickRandom(list, n) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function validate(p) {
  if (!p || typeof p !== 'object') throw new Error('Playlist data is missing.');
  if (!p.name) throw new Error('Playlist has no name.');
  if (!Array.isArray(p.tracks) || p.tracks.length === 0) {
    throw new Error('Playlist has no tracks.');
  }
  return p;
}

/** Resolves to n slots: { ok: true, playlist } or { ok: false, id, error }. */
export async function loadPlaylists(n) {
  const url = new URL(
    `playlists.json${window.location.search.includes('bust') ? `?t=${Date.now()}` : ''}`,
    document.baseURI,
  );
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load playlist data (HTTP ${res.status}).`);
  const json = await res.json();
  const all = Array.isArray(json.playlists) ? json.playlists : [];
  if (all.length === 0) throw new Error('No playlists found in the data file.');
  // ?ids=a,b,c shows specific playlists from the snapshot (handy for sharing).
  const wanted = (new URLSearchParams(window.location.search).get('ids') || '').split(',').filter(Boolean);
  const chosen = wanted.length ? all.filter((p) => wanted.includes(p.id)) : pickRandom(all, n);
  return chosen.map((p) => {
    try {
      return { ok: true, playlist: validate(p) };
    } catch (error) {
      return { ok: false, id: p && p.id, name: p && p.name, error: error.message };
    }
  });
}

// Builds public/playlists.json from Spotify's public pages. No credentials.
// Browsers can't read these pages directly (no CORS), so this runs in Node.
import { writeFile, readFile, mkdir } from 'node:fs/promises';

const CACHE = process.env.SNAPSHOT_CACHE || '';
if (CACHE) await mkdir(CACHE, { recursive: true });

const IDS = [
  // original set
  '1nswO3VrI4lpbViAIJWki9', '2Djd5E3rzmD4ucdleg3Kt0', '0XcqppLE0vOScqRJY5ElJw',
  '5Zq5qGBlazIpN5OdDuIjCo', '7HhPmyyrYSoeXv1FNLXW6k', '0YXSaCQf45KtpAtMIkH3us',
  '5uFzeiPsDiltRtVOmwaBWu', '23YuPS9GCH0Naekwy5p8y3', '0K73PVRpoDWaR96h7sE6Mh',
  '780BO4foiyFyU7ryViNSd6', '3NCv0NSKE7zavNbAs8fjxD', '3MZi3XjNsgL5VSvCgIgcmN',
  '60dxZ2uTqxYEGDrpOxrjsW', '5iNq6K8ZEpqYWu6tPzjBns', '3SeGBx830MuaXXtTukaT9s',
  '73NZd0wQ8fg820YetwSOYF',
  // added Dec 2026, from r/weirdspotifyplaylists
  '255Nq8ziXujQMcPPAgTWVn', // Things That Ants Probably Think About
  '3z70pzG5RM8DZmoKR6sgeQ', // The rainbow except Christ Martin keeps messing it up
  '07fv8qmmVjlotYEnR2dVcz', // talking to your boss at the troubled coffee shop
  '3RhYQX9leaHwZYmaZ9GvsZ', // Count-up
  '2nGwcQPFanmAZdNDUX3SNG', // BAD life advice
  '3lNJtmVF2nuE5TS1ffXlts', // Aa to Zz
  '0s0OJzSu9k40UMNEnJ3bEi', // House Music
  '2WplCQQ8vocOZVQnGEN1wL', // Possible Reasons Why You Can't See The Food
  '2DGab6sGP5TVdgp4tHv3Op', // The entire bee movie script
  '0NgJcTBqDUoIEyGaVRD6K4', // hEy wAiT tHaTs tHe ALbuM nAmE!!1!!
  '0KHMHACboVTnFnQbVtH2lc', // Independent Nations
  '2zsSGcNxPCrC1Xx4faUYOo', // songs with pokemon types in their titles
];
const get = async (url, json) => {
  for (let attempt = 0; ; attempt += 1) {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (r.status === 429 && attempt < 6) {
      await new Promise((ok) => setTimeout(ok, 4000 * (attempt + 1)));
      continue;
    }
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return json ? r.json() : r.text();
  }
};
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
const pool = async (items, n, fn) => {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
};
const oembed = (url) =>
  get(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, true).catch(() => null);

async function one(id) {
  const html = await get(`https://open.spotify.com/embed/playlist/${id}`);
  const m = html.match(/__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
  const e = JSON.parse(m[1]).props.pageProps.state.data.entity;
  const page = await get(`https://open.spotify.com/playlist/${id}`).catch(() => '');
  const desc = page.match(/<meta property="og:description" content="([^"]*)"/);
  const creator = page.match(/music:creator" content="https:\/\/open\.spotify\.com\/user\/([^"]+)"/);
  // When a playlist has no description, og:description is "Playlist · Owner · N items · N saves".
  const meta = desc ? decode(desc[1]) : '';
  const generic = meta.match(/^Playlist · (.+?) · [\d.,K]+ (items|songs)/);
  // The generic line only appears when the playlist has no description, so fall back to the
  // embed's owner name before showing a raw Spotify user id.
  const ownerName = generic ? generic[1] : e.subtitle || (creator ? creator[1] : null);
  const owner = ownerName
    ? { name: ownerName, url: creator ? `https://open.spotify.com/user/${creator[1]}` : null }
    : null;
  const tracks = await pool(e.trackList.slice(0, 30), 3, async (t) => {
    const tid = t.uri.split(':').pop();
    const o = await oembed(`https://open.spotify.com/track/${tid}`);
    return {
      id: tid, title: t.title, artist: t.subtitle, durationMs: t.duration,
      explicit: !!t.isExplicit, url: `https://open.spotify.com/track/${tid}`,
      image: o?.thumbnail_url || null, previewUrl: t.audioPreview?.url || null,
    };
  });
  const cover = e.coverArt?.sources?.[0]?.url || e.visualIdentity?.image?.at(-1)?.url || null;
  return {
    id, name: e.title || e.name, description: generic ? '' : meta, total: e.trackList.length,
    cover, url: `https://open.spotify.com/playlist/${id}`, owner, tracks,
  };
}

const unique = [...new Set(IDS)];
const playlists = [];
for (const id of unique) {
  try {
    let p = null;
    if (CACHE) p = await readFile(`${CACHE}/${id}.json`, 'utf8').then(JSON.parse).catch(() => null);
    if (!p) { p = await one(id); if (CACHE) await writeFile(`${CACHE}/${id}.json`, JSON.stringify(p)); }
    playlists.push(p); console.log('ok', id);
  }
  catch (err) { console.error('FAILED', id, err.message); }
}
if (!playlists.length) { console.error('nothing fetched, keeping old file'); process.exit(1); }
await writeFile('public/playlists.json', JSON.stringify({ fetchedAt: new Date().toISOString(), playlists }));

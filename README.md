# Weird Playlists

A small static page that shows three odd Spotify playlists at random from a hand-picked list. Live at
https://marwanshehata.github.io/weird-playlists/

The idea comes from [r/weirdspotifyplaylists](https://www.reddit.com/r/weirdspotifyplaylists/).

## How it works

There is no backend and no Spotify API key. `scripts/snapshot-playlists.mjs` runs in Node, reads the public
pages Spotify serves for each playlist (`/embed/playlist/<id>`, plus the oEmbed endpoint for track artwork),
and writes `public/playlists.json`. The page itself is static: `src/js/data.js` fetches that JSON at load
time and the UI is plain DOM, built with Vite.

Because the data is a snapshot, nothing on the site changes until the snapshot is re-run and the new
`playlists.json` is committed.

## Run it locally

Node 20 or newer (the deploy uses 20; the script needs a global `fetch`).

```bash
npm install        # Vite plus the lint and format tooling
npm run snapshot   # rebuild public/playlists.json from Spotify's public pages
npm run dev        # local dev server with hot reload
npm run build      # production build into dist/
npm run preview    # serve the built dist/ locally
```

`npm run snapshot` requests every playlist and a thumbnail for each of its first 30 tracks, so it takes
around a minute for the current list. Spotify rate-limits hard; the script backs off and retries on HTTP 429.
Set `SNAPSHOT_CACHE=/some/dir` to cache each playlist's record on disk and reuse it on the next run, which
makes re-runs fast while you are editing the list.

## Add or remove a playlist

The playlist IDs live in the `IDS` array at the top of `scripts/snapshot-playlists.mjs`. An ID is the part
after `/playlist/` in a Spotify URL:

```
https://open.spotify.com/playlist/1nswO3VrI4lpbViAIJWki9
                                     ^^^^^^^^^^^^^^^^^^^^^^^^
```

Add the ID to the array, run `npm run snapshot`, then commit both `scripts/snapshot-playlists.mjs` and the
regenerated `public/playlists.json`. Removing one is the same in reverse. Duplicate IDs are harmless (the
script de-duplicates them), and a playlist that has been made private or deleted is skipped with a `FAILED`
line in the console instead of breaking the build.

## Deploy

Pushing to `master` triggers `.github/workflows/github-pages.yml`, which runs `npm ci`, `npm run build`, and
publishes `dist/` to GitHub Pages. There is no manual deploy step and no build output to commit: `dist/` is
generated in CI.

## Credits

Inspired by [r/weirdspotifyplaylists](https://www.reddit.com/r/weirdspotifyplaylists/). The playlists belong
to the people who made them on Spotify; this site only links to and previews them. Names, track data, cover
art and preview clips come from Spotify's public pages and CDN.

## Known limits

- The data is a snapshot. Tracks added to or removed from a playlist on Spotify do not appear until
  `npm run snapshot` is run again and pushed.
- Only the first 30 tracks of each playlist are stored in `playlists.json`. The `total` field keeps the
  playlist's own count and the page says how many more tracks are on Spotify. Spotify's embed page lists at
  most 100 entries, so `total` stops at 100 for longer playlists.
- Cover art and track thumbnails are Spotify CDN URLs and can rotate or expire. The page shows a placeholder
  note image when one fails to load.
- Preview clips are Spotify's 30-second MP3 URLs, and not every track has one.

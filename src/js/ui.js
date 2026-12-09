const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (v === undefined || v === null || v === false) return;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  });
  kids.flat().forEach((c) => {
    if (c !== null && c !== undefined) node.append(c);
  });
  return node;
};

const fmt = (ms) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const PLAY = 'M8 5v14l11-7z';
const PAUSE = 'M6 5h4v14H6zM14 5h4v14h-4z';
const icon = (d) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
};

const GLYPH = '♪';
const RETRY_MS = 600;

// The placeholder keeps the class of the image it stands in for, so it takes the
// same box from CSS and nothing around it moves when an image gives up.
const artMissing = (cls, alt = '') =>
  el(
    'div',
    alt
      ? { class: `${cls} art-missing`, role: 'img', 'aria-label': alt }
      : { class: `${cls} art-missing`, 'aria-hidden': 'true' },
    GLYPH,
  );

// Covers and artwork come from Spotify's CDN, which drops single images now and
// then. Ask for the same URL once more, then settle on the placeholder rather
// than leaving the browser's broken-image icon in the layout.
const art = (src, cls, alt = '') => {
  if (!src) return artMissing(cls, alt);
  const img = el('img', { class: cls, src, alt, loading: 'lazy', width: 56, height: 56 });
  let retried = false;
  let armed = true;
  img.addEventListener('error', () => {
    if (!armed) return;
    if (!retried) {
      retried = true;
      // Clearing the source first makes the second request go to the network
      // again instead of replaying the failure the browser already cached.
      armed = false;
      img.removeAttribute('src');
      window.setTimeout(() => {
        armed = true;
        img.setAttribute('src', src);
      }, RETRY_MS);
      return;
    }
    armed = false;
    img.replaceWith(artMissing(cls, alt));
  });
  return img;
};

export function createApp(tabsEl, panelEl, shuffleBtn) {
  const audio = new Audio();
  audio.preload = 'none';
  let playingBtn = null;
  let slots = [];
  let current = 0;

  const resetPlaying = () => {
    if (playingBtn) {
      playingBtn.replaceChildren(icon(PLAY));
      playingBtn.setAttribute('aria-label', playingBtn.dataset.label);
      playingBtn.closest('li')?.classList.remove('is-playing');
    }
    playingBtn = null;
  };
  const syncShuffle = () => {
    if (!shuffleBtn) return;
    const busy = !audio.paused;
    shuffleBtn.disabled = busy;
    shuffleBtn.title = busy ? 'Pause the preview to shuffle' : 'Pick three new playlists';
  };
  audio.addEventListener('play', syncShuffle);
  audio.addEventListener('pause', syncShuffle);
  audio.addEventListener('ended', syncShuffle);
  audio.addEventListener('ended', resetPlaying);
  audio.addEventListener('error', () => {
    const li = playingBtn?.closest('li');
    resetPlaying();
    li?.querySelector('.track-note')?.replaceChildren('Preview failed to load');
  });

  const toggle = (btn, url) => {
    if (playingBtn === btn) {
      audio.pause();
      resetPlaying();
      return;
    }
    audio.pause();
    resetPlaying();
    audio.src = url;
    audio.play().then(() => {
      playingBtn = btn;
      btn.replaceChildren(icon(PAUSE));
      btn.setAttribute('aria-label', `Pause ${btn.dataset.label.replace('Play ', '')}`);
      btn.closest('li').classList.add('is-playing');
    }).catch(() => {
      btn.closest('li').querySelector('.track-note').replaceChildren('Preview failed to load');
    });
  };

  const trackRow = (t, i, fallbackArt) => {
    const hasPreview = Boolean(t.previewUrl);
    const label = `Play ${t.title}`;
    const btn = hasPreview
      ? el('button', { class: 'play', type: 'button', 'aria-label': label, 'data-label': label }, icon(PLAY))
      : null;
    if (btn) btn.addEventListener('click', () => toggle(btn, t.previewUrl));
    return el(
      'li',
      { class: 'track' },
      el('span', { class: 'track-num' }, String(i + 1)),
      art(t.image || fallbackArt, 'track-art'),
      el(
        'div',
        { class: 'track-info' },
        el('a', { class: 'track-title', href: t.url, target: '_blank', rel: 'noopener noreferrer' }, t.title),
        el('span', { class: 'track-artist' }, t.artist || 'Unknown artist'),
        hasPreview ? null : el('span', { class: 'track-note' }, 'No preview available. Open in Spotify to listen.'),
      ),
      t.durationMs ? el('span', { class: 'track-time' }, fmt(t.durationMs)) : null,
      btn || el('a', { class: 'open', href: t.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open ${t.title} in Spotify` }, '↗'),
    );
  };

  const renderPlaylist = (p) => {
    const shown = p.tracks;
    const more = (p.total || shown.length) - shown.length;
    return el(
      'article',
      { class: 'playlist' },
      el(
        'section',
        { class: 'hero' },
        art(p.cover, 'cover', `Cover of ${p.name}`),
        el(
          'div',
          { class: 'hero-text' },
          el('p', { class: 'eyebrow' }, 'Playlist'),
          el('h2', {}, p.name),
          p.description ? el('p', { class: 'desc' }, p.description) : null,
          el(
            'p',
            { class: 'meta' },
            p.owner ? el('span', {}, 'by ', el('a', { href: p.owner.url, target: '_blank', rel: 'noopener noreferrer' }, p.owner.name)) : null,
            p.owner ? ' · ' : null,
            `${p.total || shown.length} tracks`,
          ),
          el('a', { class: 'cta', href: p.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open in Spotify'),
        ),
      ),
      el('ol', { class: 'tracks' }, shown.map((t, i) => trackRow(t, i, p.cover))),
      more > 0
        ? el('p', { class: 'more' }, `${more} more on Spotify. `, el('a', { href: p.url, target: '_blank', rel: 'noopener noreferrer' }, 'See the full playlist'))
        : null,
    );
  };

  const renderError = (slot) =>
    el(
      'div',
      { class: 'error', role: 'alert' },
      el('h2', {}, 'This playlist could not be shown'),
      el('p', {}, slot.error),
      slot.id
        ? el('a', { class: 'cta', href: `https://open.spotify.com/playlist/${slot.id}`, target: '_blank', rel: 'noopener noreferrer' }, 'Open it on Spotify')
        : null,
    );

  const select = (i, focus = false) => {
    audio.pause();
    resetPlaying();
    current = (i + slots.length) % slots.length;
    [...tabsEl.children].forEach((b, k) => {
      b.setAttribute('aria-selected', String(k === current));
      b.tabIndex = k === current ? 0 : -1;
    });
    if (focus) tabsEl.children[current].focus();
    const s = slots[current];
    panelEl.setAttribute('role', 'tabpanel');
    panelEl.setAttribute('aria-labelledby', `tab-${current}`);
    panelEl.replaceChildren(s.ok ? renderPlaylist(s.playlist) : renderError(s));
    panelEl.scrollTop = 0;
    window.scrollTo({ top: 0 });
  };

  const show = (list, hash = '') => {
    slots = list;
    audio.pause();
    resetPlaying();
    syncShuffle();
    tabsEl.replaceChildren(
      ...slots.map((s, i) => {
        const name = s.ok ? s.playlist.name : s.name || 'Unavailable';
        return el(
          'button',
          { class: `tab${s.ok ? '' : ' tab-bad'}`, role: 'tab', id: `tab-${i}`, type: 'button', onclick: () => select(i) },
          s.ok ? art(s.playlist.cover, 'tab-art') : el('span', { class: 'tab-art art-missing' }, '!'),
          el('span', { class: 'tab-name' }, name),
        );
      }),
    );
    tabsEl.onkeydown = (e) => {
      if (e.key === 'ArrowRight') select(current + 1, true);
      if (e.key === 'ArrowLeft') select(current - 1, true);
    };
    let x0 = null;
    panelEl.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
    panelEl.ontouchend = (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 70) select(current + (dx < 0 ? 1 : -1));
    };
    select(Math.min(Math.max(parseInt(hash.slice(1), 10) || 0, 0), slots.length - 1));
  };

  const fatal = (err) => {
    tabsEl.replaceChildren();
    panelEl.replaceChildren(
      el('div', { class: 'error', role: 'alert' },
        el('h2', {}, 'Playlists could not be loaded'),
        el('p', {}, err.message || String(err)),
        el('button', { class: 'cta', type: 'button', onclick: () => window.location.reload() }, 'Try again')),
    );
  };

  const onShuffle = (fn) => { if (shuffleBtn) shuffleBtn.onclick = fn; };

  return { show, fatal, onShuffle };
}

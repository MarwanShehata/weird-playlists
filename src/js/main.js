import { loadAll, idsFromUrl, randomIds, resolve } from './data.js';
import { createApp } from './ui.js';

const app = createApp(
  document.getElementById('tabs'),
  document.getElementById('panel'),
  document.getElementById('shuffle'),
);

const setUrl = (ids, push) => {
  const url = `${window.location.pathname}?ids=${ids.join(',')}`;
  window.history[push ? 'pushState' : 'replaceState'](null, '', url);
};

loadAll()
  .then((all) => {
    let ids = idsFromUrl();
    // Use the link's ids if at least one is a real playlist, otherwise pick fresh.
    if (!ids.some((id) => all.some((p) => p.id === id))) ids = randomIds(all);
    setUrl(ids, false);
    app.show(resolve(all, ids), window.location.hash);

    app.onShuffle(() => {
      const next = randomIds(all, ids);
      ids = next;
      setUrl(ids, true);
      app.show(resolve(all, ids));
    });

    // Back/forward shows the set that URL names. Refresh keeps it too.
    window.addEventListener('popstate', () => {
      const fromUrl = idsFromUrl();
      if (!fromUrl.length) return;
      ids = fromUrl;
      app.show(resolve(all, ids));
    });
  })
  .catch((err) => app.fatal(err));

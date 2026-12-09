import { loadPlaylists } from './data.js';
import { createApp } from './ui.js';

const app = createApp(document.getElementById('tabs'), document.getElementById('panel'));

loadPlaylists(3)
  .then((slots) => app.show(slots))
  .catch((err) => app.fatal(err));

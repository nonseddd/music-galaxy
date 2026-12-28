let travelled = [];
let lastStar = null;
const currentArtist = () => selectedArtist || lastStar;

// every page has its own address, so links and the back button work
const historyDepth = () => history.state?.depth || 0;

function remember(page) {
  const address = '#' + new URLSearchParams(page);
  if (address !== location.hash) {
    history.pushState({ depth: historyDepth() + 1 }, '', address);
  }
  updateDock();
}

function goHome() {
  if (location.hash) {
    history.replaceState(null, '', location.pathname + location.search);
  }
  closePanel();
  flyTo(homeView(), 2.2);
}

const goBack = () => (historyDepth() ? history.back() : goHome());

function openLink() {
  const page = new URLSearchParams(location.hash.slice(1));
  const artist = page.has('artist') && findArtist(page.get('artist'));
  const genre = genres.findIndex(q => q.n === page.get('genre'));
  const scene = genre < 0 ? -1 : genres[genre].m.indexOf(page.get('scene'));
  if (artist) {
    showArtist(artist);
  } else if (scene >= 0) {
    showScene(genre, scene);
  } else if (genre >= 0) {
    showGenre(genre);
  } else if (page.has('from')) {
    openPathLink(page.get('from'), page.get('to'));
  } else if (page.has('star') || page.has('with')) {
    openStarLink(page.get('star') || '', page.get('with') || '');
  } else {
    const pages = {
      browse: showBrowse,
      about: showAbout,
      picture: showShareCard,
      footprint: showFootprintCard,
      compare: showCompare,
      years: () => showYears(),
      played: () => showPlayed(),
      path: () => showPathForm(),
    };
    (pages[page.get('page')] || goHome)();
  }
}

addEventListener('popstate', () => {
  if (started && !lightSpeed.on) {
    openLink();
  }
});

async function sendLink(title, url) {
  if (touch && navigator.share) {
    try {
      await navigator.share({ title: title + ' · Music galaxy', url });
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error(error);
      }
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast('Link copied');
  } catch (error) {
    console.warn(error);
    prompt('Copy this link', url);
  }
}

const shareLink = title => sendLink(title, location.href);

let toastTimer = 0;
function showToast(text) {
  byId('toast').textContent = text;
  byId('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => byId('toast').classList.remove('on'), 2200);
}

function updateDock() {
  const artist = currentArtist();
  byId('dock').classList.toggle('fresh', !artist);
  byId('bk').disabled = byId('pb').disabled = !historyDepth();
  if (artist) {
    byId('now').firstElementChild.textContent = artist.name;
  }
  updatePlayer();
}

// what people saved for later and which genres they've been to
const savedArtists = () => recall('galaxy-saved', []);
const seenGenres = () => recall('galaxy-seen', []);

function toggleSaved(artist) {
  const names = savedArtists();
  const on = !names.includes(artist.name);
  store('galaxy-saved', on ? [artist.name, ...names] : names.filter(n => n !== artist.name));
  showToast(on ? 'Saved. Find it under Browse' : 'Removed from saved');
}

function markSeen(i) {
  const names = seenGenres();
  if (!names.includes(genres[i].n)) {
    store('galaxy-seen', [...names, genres[i].n]);
  }
}

const notSeenYet = s => !travelled.includes(s) && !(homeStar && homeStar.list.includes(s));
const startStar = () => currentArtist() || (homeStar && homeStar.list[0]) || null;

function moreLike() {
  let c = startStar();
  if (!c) {
    return surprise();
  }
  const isNew = artist => notSeenYet(artist) && artist.fame >= 26;
  const next = fanPicks.get(c)?.find(isNew) || similarArtists([[c, 1]], 1, isNew)[0];
  if (next) {
    showArtist(next);
  } else {
    different();
  }
}
function different() {
  const c = startStar();
  if (!c) {
    return surprise();
  }
  const was = new Set(travelled.slice(-8).map(s => s.g));
  was.add(c.g);
  const o = genres
    .map((q, i) => [
      was.has(i) ? 0 : (genreLink(i, c.g) / Math.sqrt(genreSizes[i] * genreSizes[c.g])) * (q.a === genres[c.g].a ? 0.6 : 1),
      i,
    ])
    .filter(x => x[0] > 0)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 7);
  if (!o.length) {
    return surprise();
  }
  const i = o[Math.floor(Math.random() * o.length)][1];
  const b = artistsByGenre[i].filter(artist => notSeenYet(artist) && artist.fame >= 40 && artist.sec.includes(c.g)).slice(0, 6);
  const l = b.length ? b : artistsByGenre[i].filter(notSeenYet).slice(0, 6);
  if (l.length) {
    showArtist(l[Math.floor(Math.random() * l.length)]);
  } else {
    surprise();
  }
}
function surprise() {
  let l = artistsByGenre[Math.floor(Math.random() * genres.length)].filter(notSeenYet).slice(0, 12);
  if (l.length) {
    showArtist(l[Math.floor(Math.random() * l.length)]);
  } else {
    surprise();
  }
}

// every arm with its genres inside, and the ones you've been to marked
const armRows = (been, word) =>
  arms.map((arm, k) => {
    const list = genres.map((q, i) => i).filter(i => genres[i].a === k);
    list.sort((a, b) => genres[b].fame - genres[a].fame);
    const n = list.filter(i => been.has(genres[i].n)).length;
    const dot = element('i');
    dot.style.background = armColors[k];
    return element(
      'details',
      {},
      element(
        'summary',
        {},
        dot,
        arm,
        element('span', { textContent: n ? `${n} of ${list.length} ${word}` : list.length + ' genres' })
      ),
      element(
        'div',
        { className: 'chips' },
        ...list.map(i => button(genres[i].n, () => showGenre(i), been.has(genres[i].n) ? 'seen' : ''))
      )
    );
  });

function showBrowse() {
  selectedArtist = null;
  const [from, to] = todaysPath();
  const seen = new Set(seenGenres());
  const saved = savedArtists().map(findArtist).filter(Boolean);
  const recent = [...new Set(travelled)].slice(-8).reverse();
  showPanel(
    { title: 'Browse', sub: seen.size ? `You've been to ${seen.size} of ${genres.length} genres` : 'Pick a kind of music' },
    element(
      'p',
      { className: 'chips' },
      button('Surprise me', surprise, 'go'),
      button('Make a path', () => showPathForm())
    ),
    element(
      'button',
      { className: 'trip', onclick: () => showPath(from, to) },
      element('b', { textContent: `${from.name} to ${to.name}` }),
      element('span', { textContent: 'Today’s path, same for everyone' })
    ),
    ...(saved.length ? [section('Saved for later', expandableChips(saved))] : []),
    ...(recent.length ? [section('Where you just were', artistChips(recent))] : []),
    section('Genres', ...armRows(seen, 'seen')),
    element('section', { className: 'chips' }, button('Show me around', startTour), button('How this works', showAbout))
  );
  remember({ page: 'browse' });
}

let currentPlace = -9;
let placeTimer = 0;

function updatePlace(dt) {
  if ((placeTimer -= dt) > 0) {
    return;
  }
  placeTimer = 0.25;
  measureHud();
  let b = -1;
  if (started && camera.l < 6.7) {
    let m = 1.3;
    genres.forEach((q, i) => {
      const k = Math.hypot(camera.x - q.x, camera.y - q.y) / q.r;
      if (k < m) {
        m = k;
        b = i;
      }
    });
    if (b < 0 && camera.l < 6.3 && Math.hypot(camera.x, camera.y) < 150) {
      b = -2;
    }
  }
  byId('all').classList.toggle('far', camera.l > homeView().l - 0.25);
  if (b === currentPlace) {
    return;
  }
  currentPlace = b;
  byId('where').classList.toggle('all', b === -1);
  byId('where').textContent = b === -2 ? 'The pulsar' : b < 0 ? 'Whole galaxy' : arms[genres[b].a] + ' › ' + genres[b].n;
}

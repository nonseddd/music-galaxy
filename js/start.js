// for when someone presses a button before the stars are in
async function starsLoaded() {
  if (!artists.length) {
    byId('note').textContent = 'Loading the stars…';
    await loadStars();
  }
  return artists.length > 0;
}

function hideIntro() {
  started = true;
  byId('intro').classList.add('off');
  byId('note').textContent = '';
}

const showControls = (tour = true) => {
  byId('hud').classList.remove('off');
  updateDock();
  if (tour) {
    setTimeout(tourWhenReady, 900);
  }
};

async function flyToMyStar() {
  const genre = genres[homeStar.g];
  const x = worldX(homeStar);
  let y = worldY(homeStar);
  const there =
    (await flyTo({ ...homeView(), t: 0.85 }, 3.6, [
      [0, ''],
      [0.35, num(artists.length) + ' artists'],
    ])) &&
    (await flyTo({ x: x * 0.86, y: y * 0.86, l: Math.log(620), t: 0.98, w: camera.w + 0.28 }, 3.2, [
      [0, 'The ' + arms[genre.a] + ' arm'],
    ])) &&
    (await flyTo({ on: homeStar, l: Math.log(88), t: 0.42, w: camera.w + 0.1 }, 4, [
      [0, genre.n],
      [0.62, 'You are here'],
    ]));
  showControls();
  if (there) {
    showMyStar();
  }
}

// the jump to light speed covers the wait
async function lightSpeedWhile(work) {
  stopFlight();
  closePanel();
  byId('hud').classList.add('off');
  lightSpeed.on = true;
  document.body.classList.add('cine');
  showStatus('Engaging light speed');
  const done = await Promise.allSettled([work(), wait(reducedMotion ? 0 : 3000)]);
  lightSpeed.on = false;
  document.body.classList.remove('cine');
  if (reducedMotion) {
    lightSpeed.v = 0;
  }
  return done;
}

async function findListener(u, first) {
  u = u.trim();
  if (lightSpeed.on) {
    return '';
  }
  if (!u) {
    return 'Type a ListenBrainz username first.';
  }
  const old = listener;
  const oldI = listener.i;
  if (first) {
    hideIntro();
  }
  const [a] = await lightSpeedWhile(async () => {
    listener = savedStar(u) || (await lookup(u));
    applySkips();
    selectSet(0);
  });
  if (a.status === 'rejected') {
    listener = old;
    selectSet(oldI);
    const bad = a.reason?.message || 'Something went wrong. Try again.';
    if (first) {
      started = false;
      byId('intro').classList.remove('off');
      showStatus(bad);
    } else {
      showControls();
    }
    return bad;
  }
  // someone sent them a star, now there are two to compare
  const visiting = friend && !old.user && !sameUser(friend.user, listener.user);
  if (visiting) {
    settlePal();
  } else {
    friend = null;
  }
  store('galaxy-user', listener.user);
  keepReading();
  lightSpeed.f = reducedMotion ? 0 : 1;
  if (visiting) {
    showControls(false);
    showComparison();
  } else if (first) {
    flyToMyStar();
  } else {
    camera.x = worldX(homeStar);
    camera.y = worldY(homeStar);
    camera.l = Math.log(1500);
    camera.t = 1.05;
    await flyTo({ on: homeStar, l: Math.log(88), t: 0.42, w: camera.w + 0.35 }, 3.4, [
      [0, genres[homeStar.g].n],
      [0.5, 'You are here'],
    ]);
    showControls();
    showMyStar();
  }
  return '';
}

const lastUser = () => {
  return recall('galaxy-user', '');
};
function usernameForm(msg = '', label = 'Find my star') {
  let input = element('input', {
    id: 'who',
    placeholder: 'Your username',
    autocomplete: 'off',
    autocapitalize: 'none',
    spellcheck: false,
    enterKeyHint: 'go',
    value: listener.user || lastUser(),
  });
  let n = smallText(msg);
  input.setAttribute('aria-label', 'Your ListenBrainz username');
  n.setAttribute('role', 'status');
  let form = element('form', { className: 'who' }, input, button(label, null, 'go'));
  form.onsubmit = async event => {
    event.preventDefault();
    let v = input.value;
    const b = await findListener(v);
    if (b) {
      if (n.isConnected && !pane.classList.contains('shut')) {
        n.textContent = b;
      } else {
        showMyStar(b);
        const w = byId('who');
        if (w) {
          w.value = v;
        }
      }
    }
  };
  return [form, n];
}

async function startAtArtist(artist) {
  if (lightSpeed.on) {
    return;
  }
  useSavedPicks();
  hideIntro();
  lightSpeed.on = true;
  document.body.classList.add('cine');
  byId('cap').textContent = 'Heading for ' + artist.name;
  await wait(reducedMotion ? 0 : 1700);
  lightSpeed.on = false;
  document.body.classList.remove('cine');
  if (reducedMotion) {
    lightSpeed.v = 0;
  } else {
    lightSpeed.f = 0.8;
  }
  camera.x = worldX(artist);
  camera.y = worldY(artist);
  camera.l = Math.log(900);
  camera.t = 0.95;
  showControls();
  showArtist(artist);
  flyTo({ on: artist, l: Math.log(48) }, 3);
}

function useSavedPicks() {
  friend = null;
  updateCompareButton();
  listener = { user: '', mine: true, sets: [makeSet('My picks', recall('galaxy-picks', []))], i: 0 };
  selectSet(0);
}

// your star from last time, so coming back is instant
function saveStar() {
  const added = listener.sets.flatMap(s => s.list.map(x => x[0])).filter(artist => artist.n < 0 && !artist.sec.length);
  store('galaxy-star', {
    user: listener.user,
    at: Date.now(),
    done: !listener.more,
    sets: listener.sets.map(s => ({
      label: s.label,
      note: s.part == null ? s.note : '',
      l: s.list.filter(x => !x[3]).map(([artist, , c]) => ({ n: artist.name, c })),
    })),
    added: [...new Set(added)].map(artist => [artist.name, artist.g, artist.tags.map(t => [tagNames[t], 1])]),
  });
}

function savedStar(user) {
  const old = recall('galaxy-star', null);
  if (!old || !sameUser(old.user, user)) {
    return null;
  }
  const missing = old.added.filter(([name]) => !findArtist(name));
  missing.forEach(([name, g, tags]) => addStar(name, g, tags));
  if (missing.length) {
    refreshStars();
  }
  const sets = old.sets.map(setFrom).filter(s => s.list.length);
  return sets.length ? { user: old.user, sets, i: 0, stale: !old.done || Date.now() - old.at > 3600e3 } : null;
}

// finish reading older plays, or look for new ones if this star is from an earlier visit
async function keepReading() {
  const who = listener;
  if (!who.stale) {
    saveStar();
    return who.more?.();
  }
  try {
    const fresh = await lookup(who.user);
    if (listener !== who) {
      return;
    }
    listener = fresh;
    applySkips();
    selectSet(Math.min(who.i, fresh.sets.length - 1));
    saveStar();
    redraw(fresh);
    fresh.more?.();
  } catch (error) {
    console.warn('Could not look for new plays', error);
  }
}

function enterFromLink() {
  const mine = savedStar(lastUser());
  if (mine) {
    listener = mine;
    applySkips();
    selectSet(0);
    keepReading();
  } else {
    useSavedPicks();
  }
  hideIntro();
  showControls(false);
  openLink();
}

byId('f').onsubmit = async event => {
  event.preventDefault();
  if (!(await starsLoaded())) {
    return;
  }
  showStatus('');
  const b = await findListener(byId('user').value, true);
  if (b) {
    byId('note').textContent = b;
  }
};

byId('look').onclick = async () => {
  if (!(await starsLoaded())) {
    return;
  }
  useSavedPicks();
  hideIntro();
  await flyTo(homeView(), 3.6, [
    [0, ''],
    [0.4, num(artists.length) + ' artists'],
  ]);
  showControls();
};

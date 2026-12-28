const soundBars = (f, o) =>
  element(
    'div',
    {},
    ...soundAxes.map((a, k) => {
      const i = element('i');
      i.style.left = (f[k] + 10) * 5 + '%';
      const j = o ? [element('i')] : [];
      if (o) {
        j[0].style.left = (o[k] + 10) * 5 + '%';
        j[0].style.background = friendColor;
      }
      const hi = o ? f[k] + o[k] >= 0 : f[k] >= 0;
      let L = element(hi ? 'span' : 'b', { textContent: a[0] });
      const R = element(hi ? 'b' : 'span', { textContent: a[1] });
      return element(
        'div',
        {},
        element('div', { className: 'row' }, element('span', {}, L), element('span', {}, R)),
        element('div', { className: 'tr' }, i, ...j)
      );
    })
  );
const artistChips = l =>
  element('div', { className: 'chips' }, ...l.map(artist => button(artist.name, () => showArtist(artist))));

const expandableChips = (l, n = 8, step = 40, make = artistChips) => {
  let c = make(l.slice(0, n));
  const b = element('div', {}, c);
  if (l.length > n) {
    const more = button('Show more', () => {
      let a = c.childElementCount;
      c.append(...make(l.slice(a, a + step)).children);
      if (c.childElementCount >= l.length) {
        more.remove();
      }
    });
    more.style.marginTop = '8px';
    b.append(more);
  }
  return b;
};

const pane = byId('pane');

function showPanel({ title, sub = '', star, full }, ...content) {
  trail = null;
  if (lit) {
    lightsOff();
  }
  updateCompareButton();
  byId('title').replaceChildren(title);
  byId('sub').textContent = sub;
  byId('face').hidden = !star;
  byId('face').replaceChildren();
  byId('face').style.background = star ? `radial-gradient(#fff 8%, ${star} 24%, #0000 70%)` : '';
  byId('body').replaceChildren(...content);
  byId('body').scrollTop = 0;
  // whatever was clicked is gone now, so keyboards and screen readers carry on from the title
  if (document.activeElement === document.body) {
    byId('title').focus({ preventScroll: true });
  }
  pane.classList.remove('shut');
  pane.classList.toggle('full', !!full);
  document.body.classList.add('up');
  document.title = byId('title').textContent + ' · Music galaxy';
  byId('open').textContent = 'Reopen ' + byId('title').textContent;
  byId('open').hidden = false;
  shiftView();
}

function closePanel() {
  pane.classList.add('shut');
  pane.classList.remove('full');
  document.body.classList.remove('up');
  document.title = 'Music galaxy';
  selectedArtist = null;
  currentTrip = null;
  shiftView();
  updateDock();
}

function reopenPanel() {
  pane.classList.remove('shut');
  document.body.classList.add('up');
  shiftView();
}

let shiftGoal = [0, 0];

// keep the thing you're looking at in the part of the screen the panel leaves free
function shiftView() {
  const open = !pane.classList.contains('shut');
  if (isWideScreen()) {
    shiftGoal = [open ? -pane.offsetWidth / innerWidth : 0, 0];
  } else {
    shiftGoal = [0, open ? 0.54 - 104 / innerHeight : 0];
  }
}

// phones: drag the top of the panel up, down or away
let drag = null;
byId('head').onpointerdown = event => {
  if (isWideScreen() || event.target.closest('button')) {
    return;
  }
  drag = { from: event.clientY, top: pane.getBoundingClientRect().top, y: event.clientY, at: event.timeStamp, speed: 0 };
  byId('head').setPointerCapture(event.pointerId);
  pane.classList.add('held');
};
byId('head').onpointermove = event => {
  if (!drag) {
    return;
  }
  drag.speed = (event.clientY - drag.y) / Math.max(1, event.timeStamp - drag.at);
  drag.y = event.clientY;
  drag.at = event.timeStamp;
  pane.style.transform = `translateY(${Math.max(0, drag.top + drag.y - drag.from - pane.offsetTop)}px)`;
};
byId('head').onpointerup = byId('head').onpointercancel = event => {
  if (!drag) {
    return;
  }
  const moved = drag.y - drag.from;
  const y = (drag.top + moved) / innerHeight;
  const flick = event.timeStamp - drag.at < 90 ? drag.speed : 0;
  const full = pane.classList.contains('full');
  drag = null;
  pane.classList.remove('held');
  pane.style.transform = '';
  if (Math.abs(moved) < 6) {
    pane.classList.toggle('full');
  } else if (y > 0.7 || (flick > 0.3 && !(full && y < 0.6))) {
    closePanel();
  } else {
    pane.classList.toggle('full', flick < -0.3 || (flick < 0.3 && y < 0.25));
  }
};
byId('body').ontouchmove = byId('body').onwheel = () => {
  if (!isWideScreen() && byId('body').scrollTop > 12) {
    pane.classList.add('full');
  }
};

function showArtist(artist, move = true) {
  selectedArtist = artist;
  lastStar = artist;
  currentTrip = null;
  const path = trail;
  const stop = path ? path.stops.findIndex(x => x.star === artist) : -1;
  if (travelled[travelled.length - 1] !== artist) {
    travelled.push(artist);
    if (travelled.length > 40) {
      travelled.shift();
    }
  }
  if (move) {
    flyTo(
      { on: artist, l: Math.min(camera.l, Math.log(48)) },
      Math.hypot(worldX(artist) - camera.x, worldY(artist) - camera.y) > 200 ? 2.8 : 1.3
    );
  }
  const genre = genres[artist.g];
  const mine = homeStar && homeStar.list.includes(artist);
  const scene = artist.m >= 0 && normalize(genre.m[artist.m]) !== normalize(genre.n) ? genre.m[artist.m] : '';
  markSeen(artist.g);
  showPanel(
    { title: artist.name, sub: `${arms[genre.a]} artist`, star: genre.hex },
    element(
      'p',
      { className: 'chips' },
      button(genre.n, () => showGenre(artist.g)),
      ...(scene ? [button(capitalize(scene), () => showScene(artist.g, artist.m))] : [])
    ),
    listenBox(artist),
    ...(stop >= 0 ? [pathButtons(path, stop)] : []),
    similarSection(artist),
    element(
      'section',
      {},
      element(
        'p',
        { className: 'chips' },
        button(mine ? 'Remove from my star' : 'Add to my star', () => {
          toggleArtist(artist);
          showArtist(artist, false);
        }),
        button('Path to another artist', () => showPathForm(artist))
      ),
      ...(mine ? [smallText('In your listening.')] : [])
    ),
    aboutArtist(artist),
    element(
      'details',
      {},
      element('summary', { textContent: 'How they sound' }),
      soundBars(soundOf(artist)),
      smallText(
        artist.n > 0
          ? `Based on ${artist.n} song${artist.n > 1 ? 's' : ''}.`
          : artist.n < 0
            ? 'Newer artist, placed by genre. These scores are estimates.'
            : 'Estimated from genre tags.'
      )
    )
  );
  if (stop >= 0) {
    trail = { ...path, open: path.stops[stop] };
  }
  remember({ artist: artist.name });
  if (player.want && player.s !== artist) {
    playSong(artist);
  }
}

function showGenre(i) {
  selectedArtist = null;
  currentTrip = null;
  let genre = genres[i];
  const members = artistsByGenre[i];
  flyTo({ x: genre.x, y: genre.y, l: Math.log(genre.r * (isWideScreen() ? 3.2 : 4)) }, 2.4);
  markSeen(i);
  const nb = genres
    .map((_, c) => [c === i ? 0 : genreLink(c, i) / Math.sqrt(genreSizes[c]), c])
    .filter(x => x[0] > 0.05)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 5);
  const gems = members
    .filter(artist => artist.fame >= 20 && artist.fame <= 42)
    .sort((a, b) => ((a.i * 7919) % 997) - ((b.i * 7919) % 997))
    .slice(0, 6);
  showPanel(
    { title: genre.n, sub: `${arms[genre.a]}, ${members.length.toLocaleString()} artists` },
    element('p', { textContent: genre.d }),
    section('Where it began', element('p', { textContent: genre.o })),
    section(
      'Pioneers',
      element(
        'div',
        { className: 'chips' },
        ...genre.p.map(n => {
          const artist = findArtist(n);
          return artist
            ? button(n, () => showArtist(artist))
            : element('span', { className: 'off', title: 'Not on the map yet', textContent: n });
        })
      )
    ),
    section('Best known here', expandableChips(members)),
    section('Hidden gems', artistChips(gems)),
    ...(genre.m.length
      ? [
          section(
            'Smaller scenes',
            ...genre.m.map((m, k) =>
              element(
                'button',
                { className: 'trip', onclick: () => showScene(i, k) },
                element('b', { textContent: capitalize(m) }),
                element('span', {
                  textContent: members
                    .filter(s => s.m === k)
                    .slice(0, 3)
                    .map(s => s.name)
                    .join(', '),
                })
              )
            )
          ),
        ]
      : []),
    ...(nb.length
      ? [
          section(
            'Shares artists with',
            element('div', { className: 'chips' }, ...nb.map(x => button(genres[x[1]].n, () => showGenre(x[1]))))
          ),
        ]
      : []),
    wikiSection([genre.wt]),
    element('section', {}, shareButton(genre.n))
  );
  remember({ genre: genre.n });
}

function showScene(i, k) {
  selectedArtist = null;
  currentTrip = null;
  const genre = genres[i];
  const l = artistsByGenre[i].filter(s => s.m === k);
  const name = capitalize(genre.m[k]);
  flyTo(
    { on: { g: i, ox: genre.ml[k * 2] * 0.8, oy: genre.ml[k * 2 + 1] * 0.8 }, l: Math.log(Math.max(42, genre.r * 0.9)) },
    1.7
  );
  markSeen(i);
  showPanel(
    { title: name, sub: `${arms[genre.a]}, ${l.length.toLocaleString()} artists` },
    element(
      'p',
      { className: 'chips' },
      button('Part of ' + genre.n, () => showGenre(i))
    ),
    section('Artists', expandableChips(l, 24)),
    wikiSection([name, name + ' (music)', name + ' music', name.replace(/hip hop/i, 'hip-hop')]),
    element('section', {}, shareButton(name))
  );
  remember({ genre: genre.n, scene: genre.m[k] });
}

const shareButton = title => {
  const b = button('', () => shareLink(title), 'with');
  b.append(icon('share'), 'Share');
  return b;
};

const importHint = () =>
  smallText(
    'Use Last.fm or Spotify? ',
    link('https://listenbrainz.org/settings/import/', 'Import your history'),
    ' first, it’s free.'
  );

const starName = () => (listener.user ? listener.user + '’s star' : 'Your star');

// one bar per genre, press it to go there
const genreBars = share =>
  element(
    'div',
    { className: 'bars' },
    ...share.slice(0, 5).map(([g, w]) => {
      const bar = element('i');
      bar.style.width = (100 * w) / share[0][1] + '%';
      bar.style.background = genres[g].hex;
      const percent = element('span', { textContent: Math.round(w * 100) + '%' });
      return element('button', { onclick: () => showGenre(g) }, element('b', { textContent: genres[g].n }), percent, bar);
    })
  );

const topArtists = list =>
  element(
    'ol',
    { className: 'top' },
    ...list
      .slice(0, 5)
      .map(([artist, , plays]) =>
        element(
          'li',
          {},
          element(
            'button',
            { onclick: () => showArtist(artist) },
            element('b', { textContent: artist.name }),
            element('span', { textContent: plays ? num(Math.round(plays)) + ' plays' : '' })
          )
        )
      )
  );

const flyToMine = (sec = 2.6) => homeStar && flyTo({ on: homeStar, l: Math.log(88) }, sec);

function showMyStar(msg = '') {
  selectedArtist = null;
  const t = listener.sets[listener.i];
  if (!homeStar) {
    showPanel(
      { title: 'Find your star', sub: 'See where your music lives' },
      ...usernameForm(msg),
      importHint(),
      section(
        'Or build one by hand',
        element('p', {
          textContent: 'Search for artists you love and press “Add to my star”. Your star appears after the first one.',
        })
      )
    );
    remember({ star: '' });
    return;
  }
  const genre = genres[homeStar.g];
  const rest = t.list.slice(5).map(x => x[0]);
  showPanel(
    { title: starName(), sub: `Home is ${genre.n}, on the ${arms[genre.a]} arm`, star: '#ffc983' },
    ...(listener.sets.length > 1
      ? [
          element(
            'div',
            { className: 'seg' },
            ...listener.sets.map((s, i) => {
              const b = button(s.label, () => {
                selectSet(i);
                flyToMine(3);
                showMyStar();
              });
              if (s.part != null) {
                b.append(element('span', { id: 'part', className: 'mut', textContent: ` ${s.part}%` }));
              }
              b.setAttribute('aria-pressed', i === listener.i);
              return b;
            })
          ),
        ]
      : []),
    ...(t.note ? [element('p', { id: 'sn', className: 'sm mut', textContent: t.note })] : []),
    element(
      'p',
      { className: 'chips' },
      button('Share my star', showShareCard, 'go'),
      button('Compare with a friend', showCompare),
      ...(listener.reader
        ? [button('Through the years', () => showYears()), button('Everything you’ve played', () => showPlayed())]
        : [])
    ),
    section('Where you listen', genreBars(homeStar.share)),
    section('Your top artists', topArtists(t.list), ...(rest.length ? [expandableChips(rest, 8)] : [])),
    section(
      'Go somewhere new',
      ...suggestTrips(t).map(j =>
        element(
          'button',
          {
            className: 'trip',
            onclick: () => {
              let from = homeStar;
              showArtist(j.a);
              currentTrip = { from, to: j.a };
            },
          },
          element('b', { textContent: genres[j.c].n }),
          element('span', { textContent: 'Start with ' + j.a.name })
        )
      )
    ),
    section('More like your artists', artistChips(similarArtists(t.list, 8))),
    section('Your sound', soundBars(homeStar.f)),
    section(listener.user ? 'Look up someone else' : 'Use your listening history', ...usernameForm(msg), importHint())
  );
  remember({ star: listener.user });
}

// everywhere you've been. stars you've played light up and the rest go dim
let lit = null;
let litFade = 0;
let litYear = 0;

function addUp(rows) {
  const plays = new Map();
  for (const [name, count] of rows) {
    const artist = findArtist(name);
    if (artist) {
      plays.set(artist, (plays.get(artist) || 0) + count);
    }
  }
  return plays;
}

const playedSoFar = r => addUp([...r.names.values()].map(([name, , count]) => [name, count]));

function sendStars(data) {
  gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
}

function lightUp(plays) {
  lit = plays;
  const most = Math.log(1 + Math.max(1, ...plays.values()));
  const data = starData.slice();
  for (let i = 7; i < data.length; i += 11) {
    data[i] *= 0.02;
  }
  for (const [artist, count] of plays) {
    const k = Math.log(1 + count) / most;
    const color = genres[artist.g].rgb.map(v => v + (1 - v) * (0.25 + 0.5 * k));
    data.set([0.9 + 2.4 * k * k, 0.65 + 0.35 * k, ...color], artist.i * 11 + 6);
  }
  sendStars(data);
}

function lightsOff() {
  lit = null;
  sendStars(starData);
}

function furthestFromHome(plays) {
  const x = worldX(homeStar);
  const y = worldY(homeStar);
  let best = [0];
  for (const [artist, count] of plays) {
    const d = Math.hypot(worldX(artist) - x, worldY(artist) - y);
    if (count >= 5 && d > best[0]) {
      best = [d, artist, count];
    }
  }
  return best;
}

function neverPlayed(been) {
  const home = homeStar.share;
  const close = i => home.reduce((t, [g, w]) => t + (w * genreLink(g, i)) / Math.sqrt(genreSizes[i]), 0);
  return genres
    .map((genre, i) => i)
    .filter(i => !been.has(genres[i].n))
    .sort((a, b) => close(b) - close(a));
}

function showPlayed(move = true) {
  const who = listener;
  if (!who.reader) {
    return showMyStar();
  }
  const years = historyOf(who);
  if (!years.some(y => y.year === litYear)) {
    litYear = 0;
  }
  const picked = years.filter(y => !litYear || y.year === litYear);
  const plays = who.years ? addUp(picked.flatMap(y => y.l.map(a => [a.n, a.c]))) : playedSoFar(who.reader);
  const been = new Set([...plays.keys()].map(artist => genres[artist.g].n));
  const never = neverPlayed(been);
  const [, far, farPlays] = furthestFromHome(plays);
  showPanel(
    { title: 'Everything you’ve played', sub: `${num(plays.size)} artists in ${been.size} of ${genres.length} genres` },
    ...readingNote(who),
    ...(who.years && years.length > 1
      ? [
          element(
            'div',
            { className: 'seg' },
            ...[0, ...years.map(y => y.year)].map(year => {
              const b = button(year || 'All', () => {
                litYear = year;
                showPlayed(false);
              });
              b.setAttribute('aria-pressed', year === litYear);
              return b;
            })
          ),
        ]
      : []),
    smallText('Every star you’ve played is lit, and brighter means more plays. Zoom in to see who they are.'),
    ...(far
      ? [
          section(
            'Furthest from home',
            element(
              'button',
              { className: 'trip', onclick: () => showArtist(far) },
              element('b', { textContent: far.name }),
              element('span', { textContent: `${genres[far.g].n}, ${num(farPlays)} plays` })
            )
          ),
        ]
      : []),
    ...(never.length
      ? [
          section(
            'Never been here, closest first',
            expandableChips(never, 8, 40, l =>
              element('div', { className: 'chips' }, ...l.map(i => button(genres[i].n, () => showGenre(i))))
            )
          ),
        ]
      : []),
    section('Arm by arm', ...armRows(been, 'played'))
  );
  lightUp(plays);
  remember({ page: 'played' });
  if (move) {
    flyTo(homeView(), 2.4);
  }
}

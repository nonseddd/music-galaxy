// one star for every year of your listening, joined up into a trail
function yearsFrom(r) {
  const heard = new Set();
  const years = [];
  for (const [year, names] of [...r.years].sort((a, b) => a[0] - b[0])) {
    const plays = countPlays([...names].map(([name, count]) => [name, r.names.get(name)[1], count]));
    const known = [...new Set(plays.map(p => findArtist(p.n)).filter(Boolean))];
    years.push({
      year,
      total: plays.reduce((t, p) => t + p.c, 0),
      l: plays.slice(0, 60),
      found: known.filter(artist => !heard.has(artist)).slice(0, 8),
    });
    known.forEach(artist => heard.add(artist));
  }
  return years;
}

// plays come in newest first, so the oldest year is usually only half there
const finishedYears = r => yearsFrom(r).filter(y => r.done || new Date(y.year, 0, 1) / 1000 >= r.edge);

function placeYears(years) {
  const placed = [];
  for (const y of years) {
    const set = setFrom({ label: y.year, l: y.l });
    const star = y.total >= 50 && placeStar(set);
    if (!star) {
      continue;
    }
    // two years in the same spot sit side by side
    const { ox, oy } = star;
    for (let k = 1; k < 30; k++) {
      if (placed.every(p => p.star.g !== star.g || Math.hypot(p.star.ox - star.ox, p.star.oy - star.oy) > 13)) {
        break;
      }
      star.ox = ox + Math.cos(k * 2.4) * (8 + k);
      star.oy = oy + Math.sin(k * 2.4) * (8 + k);
    }
    placed.push({ ...y, star, artists: set.list });
  }
  return placed.map((y, i) => ({
    ...y,
    key: 'y' + y.year,
    name: String(y.year),
    words: `${y.year}, mostly ${y.artists[0][0].name}`,
    color: trailColor((i + 1) / placed.length),
  }));
}

function savedYears(user) {
  const old = recall('galaxy-years', null);
  if (!old || !sameUser(old.user, user)) {
    return null;
  }
  bringBack(old.added);
  const years = old.years.map(([year, total, l, found]) => ({
    year,
    total,
    l: l.map(([n, c]) => ({ n, c })),
    found: found.map(findArtist).filter(Boolean),
  }));
  return { years, stale: Date.now() - old.at > 7 * 864e5 };
}

function saveYears(who) {
  const placed = placeYears(who.years);
  store('galaxy-years', {
    user: who.user,
    at: Date.now(),
    added: addedArtists(placed.map(y => y.artists)),
    years: who.years.map(y => [y.year, y.total, y.l.map(a => [a.n, a.c]), y.found.map(artist => artist.name)]),
  });
}

const howFarBack = r =>
  r.edge === Infinity
    ? 'Reading your whole history…'
    : `Reading your whole history, back to ${new Date(r.edge * 1000).toLocaleDateString('en', { month: 'long', year: 'numeric' })} so far.`;

async function readYears(who) {
  const r = who.reader;
  let shown = 0;
  try {
    await read(
      r,
      () => listener !== who,
      () => {
        if (who.years) {
          return;
        }
        if (byId('reading')) {
          byId('reading').textContent = howFarBack(r);
        }
        const n = finishedYears(r).length;
        if (n > shown && !r.done) {
          shown = n;
          updateYears();
        }
      }
    );
  } catch (error) {
    console.warn(error);
    who.stuck = true;
    updateYears();
    return;
  }
  if (listener !== who) {
    return;
  }
  const years = yearsFrom(r);
  await place(unknown(years));
  who.years = yearsFrom(r);
  saveYears(who);
  updateYears();
  if (onYearsPage() && !trail.open && !pane.classList.contains('shut')) {
    seeTrail();
  }
}

const onYearsPage = () => location.hash === '#page=years' && !trail?.flying;

function updateYears() {
  if (!onYearsPage()) {
    return;
  }
  const y = byId('body').scrollTop;
  const full = pane.classList.contains('full');
  const shut = pane.classList.contains('shut');
  showYears(false);
  byId('body').scrollTop = y;
  pane.classList.toggle('full', full);
  if (shut) {
    closePanel();
  }
}

function sumUp(years) {
  const first = genres[years[0].star.g].n;
  const last = genres[years[years.length - 1].star.g].n;
  if (years.every(y => y.star.g === years[0].star.g)) {
    return `${first} the whole way.`;
  }
  return first === last
    ? `You started in ${first}, wandered off, and came back.`
    : `From ${first} in ${years[0].year} to ${last} in ${years[years.length - 1].year}.`;
}

function yearRow(y, open, found) {
  const genre = genres[y.star.g];
  const dot = element('i');
  dot.style.background = y.color;
  const row = element(
    'details',
    { name: 'year', open },
    element('summary', {}, dot, String(y.year), element('span', { textContent: `${y.artists[0][0].name}, ${genre.n}` })),
    smallText(num(y.total) + ' plays'),
    topArtists(y.artists),
    ...(found.length ? [element('h3', { textContent: 'New to you that year' }), artistChips(found)] : []),
    element('h3', { textContent: 'Where you listened' }),
    genreBars(y.star.share.slice(0, 4))
  );
  row.ontoggle = () => {
    if (row.open && trail.open !== y) {
      trail.open = y;
      row.scrollIntoView({ behavior: 'smooth' });
      flyTo({ on: y.star, l: Math.log(120) }, 2);
    } else if (!row.open && trail.open === y) {
      trail.open = null;
    }
  };
  return row;
}

function showYears(move = true) {
  const who = listener;
  if (!who.reader) {
    return showMyStar();
  }
  const was = trail?.open?.year;
  const saved = !who.years && savedYears(who.user);
  if (saved) {
    who.years = saved.years;
  }
  if (!who.years || saved.stale) {
    who.reading ??= readYears(who);
  }
  selectedArtist = null;
  const years = placeYears(who.years || finishedYears(who.reader));
  const open = years.find(y => y.year === was);
  showPanel(
    { title: 'Through the years', sub: 'Where your star was, year by year' },
    ...(who.years
      ? []
      : who.stuck
        ? [
            smallText('ListenBrainz stopped answering.'),
            button('Keep reading', () => {
              who.stuck = false;
              who.reading = null;
              showYears(false);
            }),
          ]
        : [element('p', { id: 'reading', className: 'sm mut', textContent: howFarBack(who.reader) })]),
    ...(who.years && years.length ? [element('p', { textContent: sumUp(years) })] : []),
    ...(years.length > 1 && !reducedMotion
      ? [
          element(
            'p',
            { className: 'chips' },
            button('Fly through them', async () => showYears(await flyTrail()), 'go')
          ),
        ]
      : []),
    // everything is new in the first year, so skip it there
    element('section', {}, ...years.map((y, i) => yearRow(y, y === open, i && who.years ? y.found : [])).reverse())
  );
  trail = { stops: years, open, shown: years.length };
  remember({ page: 'years' });
  if (move && years.length) {
    seeTrail();
  }
}

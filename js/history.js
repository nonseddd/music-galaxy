// reads someone's whole listening history once, for their years and for lighting up the map
function yearsFrom(r) {
  const heard = new Set();
  const years = [];
  for (const [year, names] of [...r.years].sort((a, b) => a[0] - b[0])) {
    const plays = countPlays([...names].map(([name, count]) => [name, r.names.get(name)[1], count]));
    const known = plays.filter(p => findArtist(p.n));
    const people = [...new Set(known.map(p => findArtist(p.n)))];
    years.push({
      year,
      total: plays.reduce((t, p) => t + p.c, 0),
      l: known,
      found: people.filter(artist => !heard.has(artist)).slice(0, 8),
    });
    people.forEach(artist => heard.add(artist));
  }
  return years;
}

// plays come in newest first, so the oldest year is usually only half there
const finishedYears = r => yearsFrom(r).filter(y => r.done || new Date(y.year, 0, 1) / 1000 >= r.edge);

function savedYears(user) {
  const old = recall('galaxy-plays', null);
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
  store('galaxy-plays', {
    user: who.user,
    at: Date.now(),
    added: addedArtists(who.years.map(y => y.l.map(a => [findArtist(a.n)]))),
    years: who.years.map(y => [y.year, y.total, y.l.map(a => [a.n, a.c]), y.found.map(artist => artist.name)]),
  });
}

const howFarBack = r =>
  r.edge === Infinity
    ? 'Reading your whole history…'
    : `Reading your whole history, back to ${new Date(r.edge * 1000).toLocaleDateString('en', { month: 'long', year: 'numeric' })} so far.`;

async function readHistory(who) {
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
          refreshHistory();
        } else if (location.hash === '#page=played') {
          lightUp(playedSoFar(r));
        }
      }
    );
  } catch (error) {
    console.warn(error);
    who.stuck = true;
    refreshHistory();
    return;
  }
  if (listener !== who) {
    return;
  }
  await place(unknown([{ l: countPlays(r.names.values()) }]));
  who.years = yearsFrom(r);
  saveYears(who);
  refreshHistory(true);
}

// years that are ready to show, and starts reading the rest if it has to
function historyOf(who) {
  const saved = !who.years && savedYears(who.user);
  if (saved) {
    who.years = saved.years;
  }
  if (!who.years || saved.stale) {
    who.reading ??= readHistory(who);
  }
  return who.years || finishedYears(who.reader);
}

const readingNote = who =>
  who.years
    ? []
    : who.stuck
      ? [
          smallText('ListenBrainz stopped answering.'),
          button('Keep reading', () => {
            who.stuck = false;
            who.reading = null;
            refreshHistory();
          }),
        ]
      : [element('p', { id: 'reading', className: 'sm mut', textContent: howFarBack(who.reader) })];

// redraws whichever history page is open without losing your place
function refreshHistory(finished) {
  const show = { '#page=years': showYears, '#page=played': showPlayed }[location.hash];
  if (!show || trail?.flying) {
    return;
  }
  const y = byId('body').scrollTop;
  const full = pane.classList.contains('full');
  const shut = pane.classList.contains('shut');
  show(finished && !trail?.open && !shut);
  byId('body').scrollTop = y;
  pane.classList.toggle('full', full);
  if (shut) {
    closePanel();
  }
}

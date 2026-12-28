// one star for every year of your listening, joined up into a trail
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

const lightYear = y => lightUp(addUp(y.l.map(a => [a.n, a.c])));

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
      lightYear(y);
      row.scrollIntoView({ behavior: 'smooth' });
      flyTo({ on: y.star, l: Math.log(120) }, 2);
    } else if (!row.open && trail.open === y) {
      trail.open = null;
      lightsOff();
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
  selectedArtist = null;
  const years = placeYears(historyOf(who));
  const open = years.find(y => y.year === was);
  showPanel(
    { title: 'Through the years', sub: 'Where your star was, year by year' },
    ...readingNote(who),
    ...(who.years && years.length ? [element('p', { textContent: sumUp(years) })] : []),
    ...(years.length > 1 && !reducedMotion
      ? [
          element(
            'p',
            { className: 'chips' },
            button('Fly through them', async () => showYears(await flyTrail(lightYear)), 'go')
          ),
        ]
      : []),
    // everything is new in the first year, so skip it there
    element('section', {}, ...years.map((y, i) => yearRow(y, y === open, i && who.years ? y.found : [])).reverse())
  );
  trail = { stops: years, open, shown: years.length };
  if (open) {
    lightYear(open);
  }
  remember({ page: 'years' });
  if (move && years.length) {
    seeTrail();
  }
}

// a chain of artists from one to another, where each one is a bit like the one before
const pairKey = (a, b) => Math.min(a, b) * 1000 + Math.max(a, b);

function genreRoute(from, to, avoid) {
  const cost = genres.map(() => Infinity);
  const before = [];
  const left = new Set(genres.keys());
  cost[from] = 0;
  while (left.has(to)) {
    const at = [...left].reduce((a, b) => (cost[b] < cost[a] ? b : a));
    left.delete(at);
    for (const next of left) {
      const shared = genreLink(at, next);
      const c =
        cost[at] + 1 / (shared / Math.sqrt(genreSizes[at] * genreSizes[next]) + 0.03) + (avoid.has(pairKey(at, next)) ? 40 : 0);
      if (shared && c < cost[next]) {
        cost[next] = c;
        before[next] = at;
      }
    }
  }
  const route = [to];
  while (route[0] !== from) {
    route.unshift(before[route[0]]);
  }
  return route;
}

// 0 to 1, mostly shared tags and then how the songs sound
function likeness(a, b) {
  let shared = 0;
  for (const t of a.tags) {
    if (b.tags.includes(t)) {
      shared += tagWeight[t] ** 2;
    }
  }
  const x = soundOf(a);
  const y = soundOf(b);
  const d = Math.sqrt(x.reduce((t, v, k) => t + (k === 1 ? 0.15 : 1) * (v - y[k]) ** 2, 0));
  const near = a.g === b.g ? 0.2 : a.sec.includes(b.g) || b.sec.includes(a.g) ? 0.08 : 0;
  return (0.55 * shared) / a.len / b.len + 0.25 * Math.exp(-d / 9) + near;
}

// picks one artist per genre so that the steps between them are as small as possible
function artistsAlong(route, from, to, used) {
  const [a, b, c] = route;
  const rooms =
    [
      [a, a, a],
      [a, a, b, b],
      [a, b, b, c],
    ][route.length - 1] || route;
  const choices = rooms.map((g, i) => {
    const beside = [rooms[i - 1], rooms[i + 1]].filter(x => x !== undefined && x !== g);
    const here = artistsByGenre[g];
    const between = here.filter(artist => artist.fame >= 28 && beside.some(x => artist.sec.includes(x)));
    return [...new Set([...here.slice(0, 60), ...between.slice(0, 60)])].filter(x => x !== from && x !== to && !used.has(x));
  });
  const layers = [[from], ...choices, [to]];
  let best = [{ artist: from, cost: 0 }];
  for (const layer of layers.slice(1)) {
    best = layer.map(artist => {
      let pick = { cost: Infinity };
      for (const last of best) {
        const cost = last.cost + (1 - likeness(last.artist, artist)) ** 2;
        if (last.artist !== artist && cost < pick.cost) {
          pick = { cost, last };
        }
      }
      return { artist, last: pick.last, cost: pick.cost + 0.12 * (1 - artist.fame / 100) };
    });
  }
  const chain = [];
  for (let step = best[0]; step; step = step.last) {
    chain.unshift(step.artist);
  }
  return chain;
}

function findPath(from, to, used) {
  const avoid = new Set();
  let best = null;
  for (let i = 0; i < 14; i++) {
    const chain = artistsAlong(genreRoute(from.g, to.g, avoid), from, to, used);
    const steps = chain.slice(1).map((artist, k) => likeness(chain[k], artist));
    const weakest = Math.min(...steps);
    const score = weakest - 0.025 * chain.length;
    if (!best || score > best.score) {
      best = { chain, score };
    }
    const k = steps.indexOf(weakest);
    if (weakest > 0.4 || chain[k].g === chain[k + 1].g) {
      break;
    }
    // go around the biggest jump next time
    avoid.add(pairKey(chain[k].g, chain[k + 1].g));
  }
  return best.chain;
}

let lastPath = null;

function showPath(from, to, used = new Set()) {
  if (from === to) {
    return showPathForm(from, 'Pick two different artists.');
  }
  if (lastPath?.from !== from || lastPath.to !== to || used.size) {
    lastPath = { from, to, used, chain: findPath(from, to, used) };
  }
  const { chain } = lastPath;
  selectedArtist = null;
  showPanel(
    { title: `${from.name} to ${to.name}`, sub: `${chain.length} stops, each a bit like the one before` },
    element(
      'p',
      { className: 'chips' },
      button('Start at ' + from.name, () => showArtist(from), 'go'),
      ...(reducedMotion ? [] : [button('Fly the path', flyPath)])
    ),
    element(
      'section',
      {},
      element(
        'ol',
        { className: 'top' },
        ...chain.map(artist =>
          element(
            'li',
            {},
            element(
              'button',
              { onclick: () => showArtist(artist) },
              element('b', { textContent: artist.name }),
              element('span', { textContent: genres[artist.g].n })
            )
          )
        )
      )
    ),
    element(
      'section',
      { className: 'chips' },
      button('Another way', () => showPath(from, to, new Set([...lastPath.used, ...chain]))),
      shareButton(`${from.name} to ${to.name}`)
    ),
    section('Make another path', ...pathForm())
  );
  trail = {
    stops: chain.map((artist, i) => ({
      star: artist,
      key: 's' + artist.i,
      name: artist.name,
      words: artist.name,
      color: trailColor(i / (chain.length - 1)),
    })),
    open: null,
    shown: chain.length,
  };
  remember({ from: from.name, to: to.name });
  seeTrail();
}

// on an artist's page when you came from a path
function pathButtons(path, i) {
  const next = path.stops[i + 1];
  const last = path.stops[i - 1];
  return element(
    'section',
    { className: 'walk' },
    smallText(`Stop ${i + 1} of ${path.stops.length}`),
    element(
      'p',
      { className: 'chips' },
      ...(next
        ? [button('Next: ' + next.name, () => showArtist(next.star), 'go')]
        : [button('See the whole path', () => showPath(path.stops[0].star, path.stops[i].star), 'go')]),
      ...(last ? [button('Back to ' + last.name, () => showArtist(last.star))] : [])
    )
  );
}

async function flyPath() {
  const there = await flyTrail();
  reopenPanel();
  if (there) {
    seeTrail();
  }
}

const examplePaths = [
  ['BabyTron', 'Aphex Twin'],
  ['Drake', 'Metallica'],
  ['BTS', 'Miles Davis'],
  ['Nirvana', 'Burna Boy'],
];

function artistInput(label, value = '') {
  const input = element('input', { placeholder: label, autocomplete: 'off', spellcheck: false, enterKeyHint: 'go', value });
  const list = element('div', { className: 'hits', id: 'hits-' + label.toLowerCase() });
  input.setAttribute('aria-label', label + ' artist');
  searchBox(input, list, text => matchArtists(text, 5).map(artist => artistResult(artist, () => (input.value = artist.name))));
  return { input, box: element('div', { className: 'find' }, input, list) };
}

function pathForm(start, msg = '') {
  const from = artistInput('From', start?.name);
  const to = artistInput('To');
  const note = smallText(msg);
  note.setAttribute('role', 'status');
  const form = element('form', { className: 'way-form' }, from.box, to.box, button('Make the path', null, 'go'));
  form.onsubmit = event => {
    event.preventDefault();
    const [a, b] = [from, to].map(x => matchArtists(x.input.value, 1)[0]);
    if (a && b) {
      showPath(a, b);
    } else {
      note.textContent = 'Type two artists. If one doesn’t work, check the spelling, or they may not be on this map.';
    }
  };
  return [form, note];
}

function showPathForm(start, msg) {
  selectedArtist = null;
  showPanel(
    { title: 'Make a path', sub: 'From any artist to any other', full: true },
    ...pathForm(start, msg),
    section(
      'Or try one of these',
      element(
        'div',
        { className: 'chips' },
        ...examplePaths.map(names => button(names.join(' to '), () => showPath(...names.map(findArtist))))
      )
    )
  );
  remember(start ? { from: start.name } : { page: 'path' });
}

function openPathLink(from, to) {
  const [a, b] = [from, to].map(name => name && findArtist(name));
  if (a && b) {
    showPath(a, b);
  } else {
    showPathForm(a || b);
  }
}

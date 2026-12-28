let artistsByTag = new Map();
let tagWeight = [];
const genreLink = (a, b) =>
  genreLinks.get(a < b ? a * 1000 + b : b * 1000 + a) || 0;
function indexTags() {
  artistsByTag = new Map();
  for (const s of artists) {
    for (const t of s.tags) {
      const l = artistsByTag.get(t);
      if (l) {
        l.push(s);
      } else {
        artistsByTag.set(t, [s]);
      }
    }
  }
  tagWeight = tagNames.map((_, t) =>
    Math.log(artists.length / (1 + (artistsByTag.get(t) || []).length)),
  );
  for (const s of artists) {
    s.len = Math.sqrt(s.tags.reduce((a, t) => a + tagWeight[t] ** 2, 0)) || 1;
  }
}


// the tags get these wrong
const manualTweaks = [
  ['KanKan', 'Yeat', 0.5],
  ['Ken Carson', 'Yeat', -0.35],
];
const tweaksFor = (s) =>
  manualTweaks
    .flatMap(([a, b, v]) =>
      s.name === a
        ? [[byName.get(normalize(b)), v]]
        : s.name === b
          ? [[byName.get(normalize(a)), v]]
          : [],
    )
    .filter((x) => x[0]);

// numbers are kinda random but it works
function similarArtists(list, n, ok = () => true) {
  const sc = new Map();
  const mine = new Set(list.map((x) => x[0]));
  const tot = list.reduce((a, x) => a + x[1], 0);
  for (const [artist, w] of list) {
    const m = new Map();
    const sf = soundOf(artist);
    artist.tags.forEach((t) =>
      (artistsByTag.get(t) || []).forEach((o) =>
        m.set(o, (m.get(o) || 0) + tagWeight[t] ** 2),
      ),
    );
    for (const [other, v] of m) {
      if (mine.has(other) || !ok(other)) {
        continue;
      }
      let d = 0;
      const f = soundOf(other);
      for (let k = 0; k < 6; k++) {
        d += (k === 1 ? 0.15 : 1) * (f[k] - sf[k]) ** 2;
      }
      const near =
        other.g === artist.g
          ? Math.exp(
              -Math.hypot(other.ox - artist.ox, other.oy - artist.oy) / 40,
            )
          : 0;
      sc.set(
        other,
        (sc.get(other) || 0) +
          (w / tot) *
            ((0.6 * v) / artist.len / other.len +
              0.2 * Math.exp(-Math.sqrt(d) / 9) +
              0.14 * (other.g === artist.g && other.m === artist.m) +
              0.1 * (other.g === artist.g) +
              0.08 * near +
              (0.16 * other.fame) / 100),
      );
    }
    for (const [o, v] of tweaksFor(artist)) {
      if (!mine.has(o) && ok(o)) {
        sc.set(o, (sc.get(o) || 0) + (w / tot) * v);
      }
    }
  }
  return [...sc]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map((x) => x[0]);
}
function placeStar(set) {
  const l = set.list.map(([s, w, c]) => [s, c ?? w]);
  if (!l.length) {
    return (set.home = null);
  }
  let by = new Map();
  let t = 0;
  l.forEach(([s, w]) => {
    by.set(s.g, (by.get(s.g) || 0) + w);
    t += w;
  });
  const share = [...by].map(([k, w]) => [k, w / t]).sort((a, b) => b[1] - a[1]);
  const hg = share[0][0];
  let x = 0;
  let y = 0;
  let n = 0;
  l.forEach(([artist, w]) => {
    if (artist.g === hg) {
      x += artist.ox * w;
      y += artist.oy * w;
      n += w;
    }
  });
  x /= n;
  y /= n;
  let best = [x, y];
  const nb = artistsByGenre[hg].filter(
    (artist) => Math.hypot(artist.ox - x, artist.oy - y) < 20,
  );
  for (let r = 0; r < 16; r += 0.8) {
    let hit = null;
    for (let a = 0; a < 6.28 && !hit; a += 0.5) {
      const p = [x + Math.cos(a) * r, y + Math.sin(a) * r];
      if (
        nb.every(
          (artist) => Math.hypot(artist.ox - p[0], artist.oy - p[1]) > 2.6,
        )
      ) {
        hit = p;
      }
    }
    if (hit) {
      best = hit;
      break;
    }
  }
  const mx = Math.max(...l.map((z) => z[1]));
  return (set.home = {
    ox: best[0],
    oy: best[1],
    g: hg,
    z: 0,
    share,
    list: l.map((z) => z[0]),
    k: l.map((z) => Math.sqrt(z[1] / mx) ** 1.3),
    f: soundAxes.map(
      (_, k) => l.reduce((a, [artist, w]) => a + soundOf(artist)[k] * w, 0) / t,
    ),
  });
}

function suggestTrips(set) {
  const h = set.home;
  const have = new Map(h.share);
  const us = h.share.map((x) => x[0]);
  const o = genres
    .map((_, c) => {
      if ((have.get(c) || 0) > 0.02) {
        return [0, c];
      }
      let v = 0;
      h.share.forEach(
        ([u, w]) =>
          (v +=
            (w * genreLink(c, u)) / Math.sqrt(genreSizes[c] * genreSizes[u])),
      );
      return [v * (genres[c].a === genres[h.g].a ? 0.4 : 1), c];
    })
    .filter((x) => x[0] > 0)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3);
  return o.map(([, c]) => ({
    c,
    a:
      similarArtists(
        set.list,
        1,
        (artist) =>
          artist.g === c &&
          artist.fame > 30 &&
          artist.sec.some((z) => us.includes(z)),
      )[0] ||
      similarArtists(
        set.list,
        1,
        (artist) => artist.g === c && artist.fame > 30,
      )[0] ||
      artistsByGenre[c].find((artist) =>
        artist.sec.some((z) => us.includes(z)),
      ) ||
      artistsByGenre[c][0],
  }));
}

const rankWeight = (i) => 1 / Math.pow(i + 1, 0.6);
const makeSet = (label, names) => ({
  label,
  list: names
    .map((n, i) =>
      Array.isArray(n)
        ? [findArtist(n[0]), Math.sqrt(n[1]), n[1]]
        : [findArtist(n), rankWeight(i)],
    )
    .filter((x) => x[0]),
});

function selectSet(i) {
  listener.i = i;
  homeStar = (listener.sets[i] && placeStar(listener.sets[i])) || null;
}

// remember artists people remove from their star
const recall = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch (error) {
    console.warn('Could not read ' + key, error);
    return fallback;
  }
};

const store = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn('Could not save ' + key, error);
  }
};

const removedKey = () => 'galaxy-skip-' + normalize(listener.user);

const removedArtists = () => {
  return recall(removedKey(), []);
};

function setRemoved(s, on) {
  if (!listener.user) {
    return;
  }
  const l = removedArtists().filter((n) => n !== s.name);
  if (on) {
    l.push(s.name);
  }
  store(removedKey(), l);
}

function applySkips() {
  let l = new Set(removedArtists());
  listener.sets.forEach((t) => {
    const k = t.list.filter((x) => !l.has(x[0].name));
    if (k.length) {
      t.list = k;
    }
    placeStar(t);
  });
}

function toggleArtist(s) {
  let t = listener.sets[listener.i];
  if (t && listener.user) {
    const k = t.list.some((x) => x[0] === s);
    setRemoved(s, k);
    if (k) {
      listener.sets.forEach((o) => {
        if (o !== t && o.list.length > 1) {
          o.list = o.list.filter((x) => x[0] !== s);
          placeStar(o);
        }
      });
    }
  }
  if (!t) {
    listener.sets = [
      (t = {
        label: 'My picks',
        list: [],
      }),
    ];
    listener.i = 0;
  }
  const k = t.list.findIndex((x) => x[0] === s);
  if (k >= 0) {
    t.list.splice(k, 1);
  } else {
    t.list.push([
      s,
      listener.mine
        ? rankWeight(t.list.length)
        : Math.max(...t.list.map((x) => x[1]), 1) * 0.7,
      listener.mine
        ? undefined
        : Math.max(...t.list.map((x) => x[2] || 0), 1) * 0.5,
      1,
    ]);
  }
  placeStar(t);
  homeStar = t.home;
  savePicks();
}
const savePicks = () => {
  if (listener.mine) {
    store(
      'galaxy-picks',
      listener.sets[0].list.map((x) => x[0].name),
    );
  }
};


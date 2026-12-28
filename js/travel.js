let visited = [];
let travelled = [];
let lastStar = null;
const currentArtist = () => selectedArtist || lastStar;

function remember(key, go) {
  if (visited.length && visited[visited.length - 1].key === key) {
    visited.pop();
  }
  visited.push({
    key,
    go,
  });
  if (visited.length > 80) {
    visited.shift();
  }
  updateDock();
}


function goBack() {
  visited.pop();
  const v = visited.pop();
  if (v) {
    v.go();
  } else {
    visited = [];
    closePanel();
    flyTo(homeView(), 2.2);
  }
  updateDock();
}

function updateDock() {
  byId("bk").disabled =
    visited.length < 2 && byId("pane").classList.contains("shut");
  updatePlayer();
}

const notSeenYet = (s) =>
  !travelled.includes(s) && !(homeStar && homeStar.list.includes(s));
const startStar = () =>
  currentArtist() || (homeStar && homeStar.list[0]) || null;

function moreLike() {
  const c = startStar();
  if (!c) {
    return surprise();
  }
  const l = similarArtists(
    [[c, 1]],
    60,
    (artist) => notSeenYet(artist) && artist.fame >= 26,
  );
  if (l[0]) {
    showArtist(l[0]);
  } else {
    different();
  }
}

function different() {
  let c = startStar();
  if (!c) {
    return surprise();
  }
  const was = new Set(travelled.slice(-8).map((s) => s.g));
  was.add(c.g);
  const o = genres
    .map((q, i) => [
      was.has(i)
        ? 0
        : (genreLink(i, c.g) / Math.sqrt(genreSizes[i] * genreSizes[c.g])) *
          (q.a === genres[c.g].a ? 0.6 : 1),
      i,
    ])
    .filter((x) => x[0] > 0)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 7);
  if (!o.length) {
    return surprise();
  }
  const i = o[Math.floor(Math.random() * o.length)][1];
  const b = artistsByGenre[i]
    .filter(
      (artist) =>
        notSeenYet(artist) && artist.fame >= 40 && artist.sec.includes(c.g),
    )
    .slice(0, 6);
  const l = b.length ? b : artistsByGenre[i].filter(notSeenYet).slice(0, 6);
  if (l.length) {
    showArtist(l[Math.floor(Math.random() * l.length)]);
  } else {
    surprise();
  }
}

function surprise() {
  let l = artistsByGenre[Math.floor(Math.random() * genres.length)]
    .filter(notSeenYet)
    .slice(0, 12);
  if (l.length) {
    showArtist(l[Math.floor(Math.random() * l.length)]);
  } else {
    surprise();
  }
}


function showBrowse() {
  selectedArtist = null;
  remember("browse", showBrowse);
  showPanel(
    element("h2", {
      textContent: "Browse",
    }),
    element("p", {
      style: "margin:10px 0 14px",
      textContent: "Pick a kind of music, or let the galaxy choose.",
    }),
    element("button", {
      className: "go",
      textContent: "Surprise me",
      onclick: surprise,
    }),
    element(
      "section",
      {},
      ...arms.map((a, k) => {
        const l = genres
          .map((q, i) => [q, i])
          .filter((x) => x[0].a === k)
          .sort(
            (x, y) =>
              artistsByGenre[y[1]]
                .slice(0, 40)
                .reduce((t, artist) => t + artist.fame, 0) -
              artistsByGenre[x[1]]
                .slice(0, 40)
                .reduce((t, artist) => t + artist.fame, 0),
          );
        const i = element("i");
        i.style.background = armColors[k];
        return element(
          "details",
          {},
          element(
            "summary",
            {},
            i,
            a,
            element("span", {
              textContent: l.length + " genres",
            }),
          ),
          element(
            "div",
            {
              className: "chips",
            },
            ...l.map(([q, i]) =>
              element("button", {
                textContent: q.n,
                onclick: () => showGenre(i),
              }),
            ),
          ),
        );
      }),
    ),
    element(
      "p",
      {
        style: "margin-top:18px",
      },
      element("button", {
        textContent: "Show me around",
        onclick: startTour,
      }),
      " ",
      element("button", {
        textContent: "How this works",
        onclick: showAbout,
      }),
    ),
  );
}

let currentPlace = -9;
let placeTimer = 0;

function updatePlace(dt) {
  if ((placeTimer -= dt) > 0) {
    return;
  }
  placeTimer = 0.25;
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
  if (b === currentPlace) {
    return;
  }
  currentPlace = b;
  byId("where").textContent =
    b === -2
      ? "The pulsar"
      : b < 0
        ? "Whole galaxy"
        : arms[genres[b].a] + " › " + genres[b].n;
}


const hintCount = () => {
  return recall("galaxy-hints", 0);
};
function countHint() {
  let n = hintCount() + 1;
  store("galaxy-hints", n);
  if (n > 2) {
    byId("hint").hidden = true;
  }
}

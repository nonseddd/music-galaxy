let friend = null;
const friendColor = '#ff9ae0';
const myColor = '#ffc983';
const friendSet = () => friend && (friend.sets.find(x => x.label === listener.sets[listener.i].label) || friend.sets[0]);

// 60% genres, 25% shared artists, 15% sound
function compareSets(a, b) {
  const near = (i, j) =>
    i === j
      ? 1
      : Math.min(0.6, (3 * genreLink(i, j)) / Math.sqrt(genreSizes[i] * genreSizes[j])) +
        (genres[i].a === genres[j].a ? 0.15 : 0);
  const k = (x, y) => x.reduce((t, [i, u]) => t + y.reduce((v, [j, w]) => v + u * w * near(i, j), 0), 0);
  let A = a.home;
  const B = b.home;
  const genre = Math.min(1, k(A.share, B.share) / Math.sqrt(k(A.share, A.share) * k(B.share, B.share)));
  const part = l => {
    const t = l.reduce((v, x) => v + x[1], 0);
    return new Map(l.map(x => [x[0], x[1] / t]));
  };
  const m = part(a.list);
  const n = part(b.list);
  let both = [...m.keys()].filter(x => n.has(x)).sort((x, y) => m.get(y) + n.get(y) - m.get(x) - n.get(x));
  const art = Math.sqrt(both.reduce((t, x) => t + Math.min(m.get(x), n.get(x)), 0));
  const sound = Math.exp(-Math.hypot(...A.f.map((v, i) => v - B.f[i])) / 8);
  return { genre, art, sound, score: Math.round(100 * (0.6 * genre + 0.25 * art + 0.15 * sound)), both, m, n };
}
function updateCompareButton() {
  const b = byId('vs');
  if (friend && homeStar) {
    friend.home = friendSet().home;
    friend.score = compareSets(listener.sets[listener.i], friendSet()).score;
    b.replaceChildren(
      element('span', { textContent: 'You & ' + friend.user }),
      element('b', { textContent: friend.score + '%' })
    );
    b.classList.add('on');
  } else {
    b.textContent = 'Compare';
    b.classList.remove('on');
  }
}

function showCompare() {
  if (!homeStar) {
    return showMyStar();
  }
  if (friend) {
    return showComparison();
  }
  selectedArtist = null;
  remember('cmp', showCompare);
  showPanel(
    element('h2', { textContent: 'Compare with a friend' }),
    element('p', {
      style: 'margin:10px 0 14px',
      textContent: 'See how alike your taste is, what you share, and what to send each other.',
    }),
    ...friendForm()
  );
}

function sharedPicks(a, b, n) {
  const h = x => new Set(x.list.map(y => y[0]));
  const A = h(a);
  const B = h(b);
  const x = similarArtists(a.list, 500, o => !B.has(o));
  let y = new Map(similarArtists(b.list, 500, o => !A.has(o)).map((o, i) => [o, i]));
  const l = x
    .map((o, i) => [o, y.has(o) ? Math.max(i, y.get(o)) : 1e9])
    .filter(o => o[1] < 1e9)
    .sort((p, q) => p[1] - q[1])
    .map(o => o[0])
    .slice(0, n);
  return l;
}

function showBothStars(sec = 3) {
  const artist = friend.home;
  let x = worldX(homeStar);
  const y = worldY(homeStar);
  const u = worldX(artist);
  let v = worldY(artist);
  const d = Math.hypot(u - x, v - y);
  return flyTo({ x: (x + u) / 2, y: (y + v) / 2, l: Math.log(Math.max(95, d * (isWideScreen() ? 1.5 : 2.3))), t: 0.55 }, sec);
}

function showComparison(go = true) {
  if (!homeStar || !friend) {
    return showMyStar();
  }
  selectedArtist = null;
  currentTrip = null;
  remember('vs', showComparison);
  const a = listener.sets[listener.i];
  const b = friendSet();
  const A = homeStar;
  const B = (friend.home = b.home);
  const N = friend.user;
  const { score, both, genre: mg, art: ma, sound: ms } = compareSets(a, b);
  let mineL = new Set(A.list);
  const theirL = new Set(B.list);
  const pct = x => Math.round(x * 100) + '%';
  if (go) {
    showBothStars();
  }
  const sa = new Map(A.share);
  let sb = new Map(B.share);
  const gs = [...new Set([...sa.keys(), ...sb.keys()])]
    .sort((x, y) => (sb.get(y) || 0) + (sa.get(y) || 0) - (sb.get(x) || 0) - (sa.get(x) || 0))
    .slice(0, 6);
  const sec = (t, l) => (l.length ? [element('section', {}, element('h3', { textContent: t }), artistChips(l))] : []);
  const meter = v => {
    const i = element('i');
    i.style.width = v + '%';
    return element('div', { className: 'meter' }, i);
  };
  const part = (t, v) =>
    element(
      'div',
      { className: 'row' },
      element('b', { textContent: t }),
      element('span', { textContent: Math.round(v * 100) + '%' })
    );
  const verdict =
    score >= 75
      ? 'You’re practically neighbors.'
      : score >= 50
        ? 'You’re close by.'
        : score >= 25
          ? 'It’s a trip, but there’s a path.'
          : 'You’re on opposite sides of the galaxy.';
  const who = (t, c) => element('b', { textContent: t, style: 'color:' + c });
  showPanel(
    element('h2', {}, who('You', myColor), ' and ', who(N, friendColor)),
    element('p', { className: 'score' }, score + '% ', element('span', { textContent: 'similar overall' })),
    meter(score),
    element('p', {
      textContent:
        verdict +
        (A.g === B.g ? ` You both live in ${genres[A.g].n}.` : ` You live in ${genres[A.g].n}. ${N} lives in ${genres[B.g].n}.`),
    }),
    ...(listener.sets.length > 1 && friend.sets.length > 1
      ? [
          element(
            'div',
            { className: 'seg' },
            ...listener.sets.map((x, i) => {
              let button = element('button', {
                textContent: x.label,
                onclick: () => {
                  selectSet(i);
                  showComparison();
                },
              });
              button.setAttribute('aria-pressed', i === listener.i);
              return button;
            })
          ),
        ]
      : a.label !== b.label
        ? [
            element('p', {
              className: 'sm mut',
              style: 'margin-top:6px',
              textContent: `Comparing your “${a.label}” with their “${b.label}”.`,
            }),
          ]
        : []),
    ...([a, b].some(x => x.part != null)
      ? [
          element('p', {
            className: 'sm mut',
            style: 'margin-top:6px',
            textContent: 'Still reading older plays, so this may shift a little.',
          }),
        ]
      : []),
    element(
      'section',
      {},
      element('h3', { textContent: 'What makes up that ' + score + '%' }),
      part('Genres', mg),
      part('Shared artists', ma),
      part('Sound', ms),
      element('p', {
        className: 'sm mut',
        style: 'margin-top:8px',
        textContent: 'Genres count the most, then artists, then sound.',
      })
    ),
    element(
      'section',
      {},
      element('h3', { textContent: both.length ? `You both play (${both.length})` : 'You both play' }),
      both.length ? expandableChips(both, 10) : element('p', { className: 'mut', textContent: 'No artists in common yet.' })
    ),
    ...sec('You’d both like', sharedPicks(a, b, 8)),
    ...sec(
      'For you, from ' + N,
      similarArtists(a.list, 6, o => theirL.has(o))
    ),
    ...sec(
      `For ${N}, from you`,
      similarArtists(b.list, 6, o => mineL.has(o))
    ),
    element(
      'section',
      {},
      element('h3', { textContent: 'Where you each listen' }),
      element(
        'div',
        { className: 'duo' },
        element('span'),
        who('You', myColor),
        who(N, friendColor),
        ...gs.flatMap(g => [
          element('button', { textContent: genres[g].n, onclick: () => showGenre(g) }),
          element('span', { textContent: pct(sa.get(g) || 0) }),
          element('span', { textContent: pct(sb.get(g) || 0) }),
        ])
      )
    ),
    element('section', {}, element('h3', { textContent: 'Your sounds' }), soundBars(A.f, B.f)),
    element(
      'section',
      { className: 'chips' },
      element('button', { textContent: 'See both stars', onclick: () => showBothStars(2) }),
      element('button', { textContent: 'Go to ' + N + '’s star', onclick: () => flyTo({ on: B, l: Math.log(88) }, 2.6) }),
      element('button', {
        textContent: 'Stop comparing',
        onclick: () => {
          friend = null;
          if (homeStar) {
            flyTo({ on: homeStar, l: Math.log(88) }, 2.2);
          }
          showMyStar();
        },
      })
    ),
    element('section', {}, element('h3', { textContent: 'Compare someone else' }), ...friendForm().slice(0, 2))
  );
}
function settlePal() {
  for (const x of friend.sets) {
    placeStar(x);
    const o = listener.sets.find(y => y.label === x.label) || listener.sets[listener.i];
    const artist = o.home || placeStar(o);
    if (artist && artist.g === x.home.g && Math.hypot(artist.ox - x.home.ox, artist.oy - x.home.oy) < 7) {
      const k = Math.atan2(x.home.oy - artist.oy, x.home.ox - artist.ox) || 0;
      x.home.ox = artist.ox + Math.cos(k) * 7;
      x.home.oy = artist.oy + Math.sin(k) * 7;
    }
  }
  friend.home = friendSet().home;
}

async function loadFriend(u) {
  u = u.trim();
  if (lightSpeed.on || !homeStar) {
    return '';
  }
  if (!u) {
    return 'Type a friend’s ListenBrainz username first.';
  }
  if (listener.user && normalize(u) === normalize(listener.user)) {
    return 'That’s you! Try a friend’s username.';
  }
  stopFlight();
  closePanel();
  byId('hud').classList.add('off');
  lightSpeed.on = true;
  document.body.classList.add('cine');
  showStatus('Engaging light speed');
  const work = async () => lookup(u);
  const [a] = await Promise.allSettled([work(), wait(reducedMotion ? 0 : 3000)]);
  lightSpeed.on = false;
  document.body.classList.remove('cine');
  if (reducedMotion) {
    lightSpeed.v = 0;
  }
  showControls();
  if (a.status === 'rejected') {
    return a.reason?.message || 'Something went wrong. Try again.';
  }
  friend = a.value;
  settlePal();
  friend.more?.();
  friend.home = friendSet().home;
  if (!reducedMotion) {
    lightSpeed.f = 1;
    camera.x = (worldX(homeStar) + worldX(friend.home)) / 2;
    camera.y = (worldY(homeStar) + worldY(friend.home)) / 2;
    camera.l = Math.log(1500);
    camera.t = 1.05;
  }
  showComparison();
  return '';
}
function friendForm(msg = '', v = '') {
  const input = element('input', {
    id: 'pal',
    placeholder: 'Friend’s ListenBrainz username',
    autocomplete: 'off',
    spellcheck: false,
    value: v,
  });
  let n = element('p', { id: 'paln', className: 'sm mut', style: 'margin-top:8px', textContent: msg });
  input.setAttribute('aria-label', 'Friend’s ListenBrainz username');
  n.setAttribute('role', 'status');
  const go = async () => {
    const v = input.value;
    const b = await loadFriend(v);
    if (!b) {
      return;
    }
    if (byId('pane').classList.contains('shut') || !n.isConnected) {
      showCompare();
    }
    if (byId('paln')) {
      byId('paln').textContent = b;
      byId('pal').value = v;
      byId('paln').scrollIntoView({ block: 'center' });
    }
  };
  let form = element('form', { className: 'who' }, input, element('button', { className: 'go', textContent: 'Compare' }));
  form.onsubmit = event => {
    event.preventDefault();
    go();
  };
  return [
    form,
    n,
    ...(friend
      ? [
          element('button', {
            style: 'margin-top:4px',
            className: 'go',
            textContent: 'Back to you and ' + friend.user,
            onclick: () => showComparison(),
          }),
        ]
      : []),
  ];
}

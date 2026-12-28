let friend = null;
const friendColor = '#ff9ae0';
const myColor = '#ffc983';
const friendSet = () => friend && (friend.sets.find(x => x.label === listener.sets[listener.i]?.label) || friend.sets[0]);
const sameUser = (a, b) => !!a && !!b && normalize(a) === normalize(b);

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
  return { genre, art, sound, score: Math.round(100 * (0.6 * genre + 0.25 * art + 0.15 * sound)), both };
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
  if (friend && homeStar) {
    return showComparison();
  }
  selectedArtist = null;
  showPanel(
    { title: 'Compare', sub: 'See how alike your taste is' },
    ...(homeStar
      ? friendForm()
      : [element('p', { textContent: 'First find your own star, then add a friend.' }), ...usernameForm(), importHint()])
  );
  remember({ page: 'compare' });
}

function sharedPicks(a, b, n) {
  const h = x => new Set(x.list.map(y => y[0]));
  const A = h(a);
  const B = h(b);
  const x = similarArtists(a.list, 500, o => !B.has(o));
  let y = new Map(similarArtists(b.list, 500, o => !A.has(o)).map((o, i) => [o, i]));
  return x
    .map((o, i) => [o, y.has(o) ? Math.max(i, y.get(o)) : 1e9])
    .filter(o => o[1] < 1e9)
    .sort((p, q) => p[1] - q[1])
    .map(o => o[0])
    .slice(0, n);
}

// far enough back to fit all of these on screen
function seeAll(stars, sec) {
  const xs = stars.map(worldX);
  const ys = stars.map(worldY);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const size = 2 * Math.max(...stars.map((_, i) => Math.hypot(xs[i] - x, ys[i] - y)));
  return flyTo({ x, y, l: Math.log(Math.max(95, size * (isWideScreen() ? 1.5 : 2.3))), t: 0.55 }, sec);
}

const showBothStars = (sec = 3) => seeAll([homeStar, friend.home], sec);

function showComparison(go = true) {
  selectedArtist = null;
  currentTrip = null;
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
  const together = g => (sb.get(g) || 0) + (sa.get(g) || 0);
  const gs = [...new Set([...sa.keys(), ...sb.keys()])].sort((x, y) => together(y) - together(x)).slice(0, 6);
  const picks = (t, l) => (l.length ? [section(t, artistChips(l))] : []);
  const meter = element('div', { className: 'meter' }, element('i'));
  meter.firstChild.style.width = score + '%';
  const part = (t, v) =>
    element('div', { className: 'row' }, element('b', { textContent: t }), element('span', { textContent: pct(v) }));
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
    { title: element('span', {}, who('You', myColor), ' and ', who(N, friendColor)) },
    element('p', { className: 'score' }, score + '% ', element('span', { textContent: 'similar overall' })),
    meter,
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
              const s = button(x.label, () => {
                selectSet(i);
                showComparison();
              });
              s.setAttribute('aria-pressed', i === listener.i);
              return s;
            })
          ),
        ]
      : a.label !== b.label
        ? [smallText(`Comparing your “${a.label}” with their “${b.label}”.`)]
        : []),
    ...([a, b].some(x => x.part != null) ? [smallText('Still reading older plays, so this may shift a little.')] : []),
    section(
      'What makes up that ' + score + '%',
      part('Genres', mg),
      part('Shared artists', ma),
      part('Sound', ms),
      smallText('Genres count the most, then artists, then sound.')
    ),
    section(
      both.length ? `You both play (${both.length})` : 'You both play',
      both.length ? expandableChips(both, 10) : element('p', { className: 'mut', textContent: 'No artists in common yet.' })
    ),
    ...picks('You’d both like', sharedPicks(a, b, 8)),
    ...picks(
      'For you, from ' + N,
      similarArtists(a.list, 6, o => theirL.has(o))
    ),
    ...picks(
      `For ${N}, from you`,
      similarArtists(b.list, 6, o => mineL.has(o))
    ),
    section(
      'Where you each listen',
      element(
        'div',
        { className: 'duo' },
        element('span'),
        who('You', myColor),
        who(N, friendColor),
        ...gs.flatMap(g => [
          button(genres[g].n, () => showGenre(g)),
          element('span', { textContent: pct(sa.get(g) || 0) }),
          element('span', { textContent: pct(sb.get(g) || 0) }),
        ])
      )
    ),
    section('Your sounds', soundBars(A.f, B.f)),
    element(
      'section',
      { className: 'chips' },
      button('See both stars', () => showBothStars(2)),
      button(N + '’s star', showFriendStar),
      button('Stop comparing', () => {
        friend = null;
        flyToMine(2.2);
        showMyStar();
      })
    ),
    section('Compare someone else', ...friendForm().slice(0, 2))
  );
  remember({ star: listener.user, with: N });
}

// what you see when someone sends you a link to their star
function showFriendStar() {
  selectedArtist = null;
  const set = friendSet();
  const star = (friend.home = set.home);
  const genre = genres[star.g];
  flyTo({ on: star, l: Math.log(88) }, 2.6);
  showPanel(
    { title: friend.user + '’s star', sub: `Home is ${genre.n}, on the ${arms[genre.a]} arm`, star: friendColor },
    ...(homeStar
      ? [
          element(
            'p',
            {},
            button('Compare with mine', () => showComparison(), 'go')
          ),
        ]
      : [section('How close are you?', ...usernameForm('', 'Compare'), importHint())]),
    section('Where they listen', genreBars(star.share)),
    section('Their top artists', topArtists(set.list)),
    section('More like their artists', artistChips(similarArtists(set.list, 8))),
    section('Their sound', soundBars(star.f))
  );
  remember({ star: friend.user });
}

async function openStarLink(user, other) {
  if (!user || sameUser(user, listener.user)) {
    if (other && homeStar && !sameUser(friend?.user, other)) {
      return loadFriend(other);
    }
    if (other && homeStar) {
      return showComparison();
    }
    flyToMine();
    return showMyStar();
  }
  if (sameUser(friend?.user, user)) {
    return showFriendStar();
  }
  const problem = await loadFriend(user, showFriendStar);
  if (problem) {
    showMyStar(problem);
  }
}

function settlePal() {
  for (const x of friend.sets) {
    placeStar(x);
    const o = listener.sets.find(y => y.label === x.label) || listener.sets[listener.i];
    const artist = o && (o.home || placeStar(o));
    if (artist && artist.g === x.home.g && Math.hypot(artist.ox - x.home.ox, artist.oy - x.home.oy) < 7) {
      const k = Math.atan2(x.home.oy - artist.oy, x.home.ox - artist.ox) || 0;
      x.home.ox = artist.ox + Math.cos(k) * 7;
      x.home.oy = artist.oy + Math.sin(k) * 7;
    }
  }
  friend.home = friendSet().home;
}

async function loadFriend(u, then = showComparison) {
  u = u.trim();
  if (lightSpeed.on) {
    return '';
  }
  if (!u) {
    return 'Type a friend’s ListenBrainz username first.';
  }
  if (sameUser(u, listener.user)) {
    return 'That’s you! Try a friend’s username.';
  }
  const [a] = await lightSpeedWhile(() => lookup(u));
  showControls(false);
  if (a.status === 'rejected') {
    return a.reason?.message || 'Something went wrong. Try again.';
  }
  friend = a.value;
  settlePal();
  friend.more?.();
  if (!reducedMotion) {
    lightSpeed.f = 1;
    const near = homeStar || friend.home;
    camera.x = (worldX(near) + worldX(friend.home)) / 2;
    camera.y = (worldY(near) + worldY(friend.home)) / 2;
    camera.l = Math.log(1500);
    camera.t = 1.05;
  }
  then();
  return '';
}
function friendForm() {
  const input = element('input', {
    id: 'pal',
    placeholder: 'Friend’s username',
    autocomplete: 'off',
    autocapitalize: 'none',
    spellcheck: false,
    enterKeyHint: 'go',
  });
  let n = smallText();
  n.id = 'paln';
  input.setAttribute('aria-label', 'Friend’s ListenBrainz username');
  n.setAttribute('role', 'status');
  const go = async () => {
    const v = input.value;
    const b = await loadFriend(v);
    if (!b) {
      return;
    }
    if (pane.classList.contains('shut') || !n.isConnected) {
      showCompare();
    }
    if (byId('paln')) {
      byId('paln').textContent = b;
      byId('pal').value = v;
      byId('paln').scrollIntoView({ block: 'center' });
    }
  };
  let form = element('form', { className: 'who' }, input, button('Compare', null, 'go'));
  form.onsubmit = event => {
    event.preventDefault();
    go();
  };
  return [form, n, smallText('They need a ListenBrainz account too.')];
}

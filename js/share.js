async function drawShareCard() {
  const h = homeStar;
  const set = listener.sets[listener.i];
  let top = genres[h.g];
  const X = 1080;
  let Y = 1350;
  let BY = 60;
  const BH = 1000;
  const canvas = element('canvas', { width: X, height: Y });
  const k = canvas.getContext('2d');
  try {
    await Promise.all(['400 62px Michroma', '400 32px Saira', '600 32px Saira'].map(f => document.fonts.load(f)));
  } catch (error) {
    console.warn('Fonts did not load', error);
  }
  // draw one frame at card size, then restore the view
  const keep = [viewWidth, viewHeight, pixelRatio, renderQuality, offsetX, offsetY, { ...camera }, { ...lightSpeed }, phase];
  viewWidth = X;
  viewHeight = BH;
  pixelRatio = 1;
  renderQuality = 1;
  offsetY = 0;
  offsetX = offsetY;
  lightSpeed.v = lightSpeed.f = 0;
  resizeCanvases();
  const hx = worldX(h);
  let hy = worldY(h);
  let th = Math.atan2(hy, hx);
  let p;
  search: for (let l = 2250; l < 6000; l *= 1.05) {
    for (const a of [0.95, 0.75, 0.55, 0.35, 0.15]) {
      camera.w = th + a;
      camera.l = Math.log(l);
      camera.t = 0.92;
      camera.x = 60 * Math.sin(camera.w);
      camera.y = -60 * Math.cos(camera.w);
      updateCamera();
      p = project(hx, hy);
      if (p && p[0] > 130 && p[0] < X - 130 && p[1] < 790) {
        break search;
      }
    }
  }
  drawScene(clock, 0);
  k.fillStyle = '#03040a';
  k.fillRect(0, 0, X, Y);
  k.drawImage(gl.canvas, 0, BY, X, BH);
  const line = (q, o, w, col) => {
    if (!q) {
      return;
    }
    const mx = (p[0] + q[0]) / 2 + (q[1] - p[1]) * 0.14;
    const my = (p[1] + q[1]) / 2 - (q[0] - p[0]) * 0.14;
    k.globalAlpha = o;
    k.strokeStyle = col;
    k.lineWidth = w;
    k.beginPath();
    k.moveTo(p[0], p[1] + BY);
    k.quadraticCurveTo(mx, my + BY, q[0], q[1] + BY);
    k.stroke();
  };
  h.list.forEach((artist, i) => line(projectStar(artist), 0.12 + 0.8 * h.k[i], 1 + 2.6 * h.k[i], genres[artist.g].hex));
  k.globalAlpha = 1;
  [viewWidth, viewHeight, pixelRatio, renderQuality, offsetX, offsetY] = keep;
  Object.assign(camera, keep[6]);
  Object.assign(lightSpeed, keep[7]);
  resizeCanvases();
  updateCamera();
  update(0);
  const fade = (y0, y1, a, b) => {
    let q = k.createLinearGradient(0, y0, 0, y1);
    q.addColorStop(0, `rgba(3,4,10,${a})`);
    q.addColorStop(1, `rgba(3,4,10,${b})`);
    k.fillStyle = q;
    k.fillRect(0, Math.min(y0, y1), X, Math.abs(y1 - y0) + 1);
  };
  fade(BY, 250, 1, 0);
  fade(790, 935, 0, 1);
  k.fillStyle = '#03040a';
  k.fillRect(0, 935, X, Y - 935);
  let x = p[0];
  const y = p[1] + BY;
  const name = listener.user || 'My star';
  let halo = k.createRadialGradient(x, y, 0, x, y, 120);
  k.globalCompositeOperation = 'lighter';
  for (const [a, b] of [
    [0, '#ffffff'],
    [0.05, '#ffd9a0'],
    [0.14, '#ffb95c88'],
    [0.5, '#ffa64022'],
    [1, '#ffa64000'],
  ]) {
    halo.addColorStop(a, b);
  }
  k.fillStyle = halo;
  k.fillRect(x - 120, y - 120, 240, 240);
  for (const [w, hh] of [
    [130, 2],
    [2, 50],
  ]) {
    const q = w > hh ? k.createLinearGradient(x - w, 0, x + w, 0) : k.createLinearGradient(0, y - hh, 0, y + hh);
    q.addColorStop(0, '#ffe6bd00');
    q.addColorStop(0.5, '#ffe6bd');
    q.addColorStop(1, '#ffe6bd00');
    k.fillStyle = q;
    if (w > hh) {
      k.fillRect(x - w, y - 1, w * 2, 2);
    } else {
      k.fillRect(x - 1, y - hh, 2, hh * 2);
    }
  }
  k.globalCompositeOperation = 'source-over';
  const put = (t, x, y, f, col, max, al = 'left') => {
    let [, w, z, fam] = f.match(/^(\d+) (\d+)px (.+)$/);
    z = +z;
    do {
      k.font = `${w} ${z}px ${fam}, sans-serif`;
    } while (k.measureText(t).width > max && (z -= 2) > 16);
    k.textAlign = al;
    k.fillStyle = col;
    k.fillText(t, x, y);
    return k.measureText(t).width;
  };
  let M = 'Michroma';
  const B = 'Saira';
  k.textBaseline = 'alphabetic';
  k.shadowColor = '#000';
  k.shadowBlur = 12;
  const lw = Math.min(300, name.length * 20);
  put(name, Math.max(72 + lw / 2, Math.min(X - 72 - lw / 2, x)), y + 78, '400 26px ' + M, '#ffd9a6', 420, 'center');
  put(listener.user ? listener.user + ' lives in' : 'My music lives in', 72, 132, '400 60px ' + M, '#f3efe6', 936);
  put(top.n, 72, 210, '400 60px ' + M, top.hex, 936);
  k.shadowBlur = 0;
  h.share.slice(0, 3).forEach(([g, w], i) => {
    const yy = 988 + i * 54;
    const genre = genres[g];
    put(genre.n, 72, yy, '600 32px ' + B, '#f3efe6', 330);
    k.fillStyle = k.shadowColor = genre.hex;
    k.shadowBlur = 16;
    const bw = Math.max(14, (480 * w) / h.share[0][1]);
    k.beginPath();
    k.arc(431, yy - 10, 7, Math.PI / 2, Math.PI * 1.5);
    k.arc(424 + bw - 7, yy - 10, 7, -Math.PI / 2, Math.PI / 2);
    k.fill();
    k.shadowBlur = 0;
    put(Math.round(w * 100) + '%', X - 72, yy, '600 32px ' + B, '#f3efe6', 90, 'right');
  });
  const lead =
    ({ Recent: 'Most played lately:', 'All time': 'Most played ever:', 'Last 12 months': 'Most played this past year:' }[
      set.label
    ] || 'Favorites:') + ' ';
  k.textAlign = 'left';
  k.font = `400 32px ${B}, sans-serif`;
  let cx = 72 + k.measureText(lead).width;
  let row = 0;
  k.fillStyle = '#a9adbd';
  k.fillText(lead, 72, 1166);
  k.fillStyle = '#f3efe6';
  let five = h.list.slice(0, 5);
  for (let i = 0; i < five.length; i++) {
    const t = five[i].name + (i < five.length - 1 ? ', ' : '');
    const w = k.measureText(t.trimEnd()).width;
    if (cx + w > X - 72) {
      if (row) {
        break;
      }
      row = 1;
      cx = 72;
    }
    k.fillText(t, cx, 1166 + row * 43, 936);
    cx += k.measureText(t).width;
  }
  k.fillStyle = '#ffffff2e';
  k.fillRect(72, 1236, 936, 1);
  put('Music galaxy', 72, 1290, '400 26px ' + M, '#f3efe6', 400);
  let link =
    config.link || (location.protocol === 'https:' ? (location.host + location.pathname).replace(/index\.html$|\/$/g, '') : '');
  put(link ? 'Find your star at ' + link : 'Every star is an artist', X - 72, 1290, '400 28px ' + B, '#c9ccd8', 560, 'right');
  return canvas;
}

async function showShareCard() {
  if (!homeStar) {
    return showMyStar();
  }
  selectedArtist = null;
  const box = element('div', { className: 'card' }, element('p', { className: 'mut', textContent: 'Making your picture…' }));
  showPanel({ title: 'Share ' + (listener.user ? starName() : 'your star'), full: true }, box);
  remember({ page: 'picture' });
  let c;
  try {
    c = await drawShareCard();
  } catch (error) {
    console.error(error);
    box.replaceChildren(
      element('p', { textContent: 'The picture didn’t work this time.' }),
      element('p', { className: 'chips' }, button('Try again', showShareCard))
    );
    return;
  }
  const name = 'music-galaxy-' + (normalize(listener.user).replace(/[^a-z0-9]+/g, '-') || 'star') + '.png';
  const blob = await new Promise(k => c.toBlob(k, 'image/png'));
  const file = new File([blob], name, { type: 'image/png' });
  const buttons = [];
  if (navigator.canShare?.({ files: [file] })) {
    buttons.push(
      button(
        'Share picture',
        () =>
          navigator.share({ files: [file] }).catch(error => {
            if (error.name !== 'AbortError') {
              console.error(error);
            }
          }),
        'go'
      )
    );
  }
  buttons.push(
    button(
      'Save picture',
      () => {
        const u = URL.createObjectURL(blob);
        const a = element('a', { href: u, download: name });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 9e3);
      },
      buttons.length ? '' : 'go'
    )
  );
  if (listener.user) {
    buttons.push(button(touch ? 'Send link' : 'Copy link', copyStarLink));
  }
  let img = element('img', {
    alt: `${starName()} on the music galaxy, in ${genres[homeStar.g].n}`,
    src: c.toDataURL('image/jpeg', 0.92),
  });
  box.replaceChildren(
    img,
    element('p', { className: 'chips' }, ...buttons),
    ...(listener.user ? [smallText('Friends who open your link see your star, and can compare it with theirs.')] : []),
    ...(listener.sets.length > 1
      ? [
          section(
            'Show listening from',
            element(
              'div',
              { className: 'seg' },
              ...listener.sets.map((x, i) => {
                const b = button(x.label, () => {
                  selectSet(i);
                  showShareCard();
                });
                b.setAttribute('aria-pressed', i === listener.i);
                return b;
              })
            )
          ),
        ]
      : [])
  );
}

const copyStarLink = () => sendLink(starName(), location.href.split('#')[0] + '#' + new URLSearchParams({ star: listener.user }));

function showAbout() {
  selectedArtist = null;
  const scenes = genres.reduce((a, q) => a + q.m.length, 0);
  showPanel(
    { title: 'How it works', sub: num(artists.length) + ' artists, ' + genres.length + ' genres' },
    ...[
      [
        'Arms and genres',
        `The ${arms.length} arms are the big kinds of music. Each cluster on them is a genre, and those split into ${num(scenes)} smaller scenes when you zoom in.`,
      ],
      [
        'Where things are',
        'Genres with more famous artists sit closer to the pulsar in the middle. Inside a genre, the best-known artists are near its center.',
      ],
      ['Your star', 'It sits in the genre you play the most. The lines go to your artists, and brighter means more plays.'],
      [
        'Through the years',
        'One star for every year you’ve been listening, joined up in order. It’s under My star. The first time takes a minute, because it reads every play.',
      ],
      [
        'Everything you’ve played',
        'Also under My star. It lights up every artist you’ve ever played and dims the rest, so you can see where you’ve been and where you haven’t.',
      ],
      [
        'Paths',
        'Pick two artists and it hops between genres that have artists in common. It picks ones who sound alike and share tags, so every step is small.',
      ],
      ['The pulsar', 'It beats along with whatever is playing, and takes on the color of that genre.'],
      [
        'Similar artists',
        'Who gets played together by people on ListenBrainz, mixed with shared genre tags and how the songs sound. Small artists only have tags and sound.',
      ],
      [
        'Comparing stars',
        'The match is 60% how much your genres overlap (nearby genres count a little), 25% the artists you share, and 15% how your music sounds.',
      ],
      ['Song previews', 'They come from Apple’s public search and last 30 seconds. Each one links to the full song.'],
      [
        'What’s missing',
        'Genres and popularity are mostly from about 2021. Newer artists were added after that, and their fame is an estimate.',
      ],
      [
        'Credits',
        'Artist data is from Spotify, through public research datasets. Pictures and descriptions of artists are from Wikipedia. Listening data comes from ListenBrainz.',
      ],
    ].map(([title, text]) => section(title, element('p', { textContent: text }))),
    ...(touch
      ? []
      : [section('Keys', element('p', { textContent: 'Press / to search, space to play or pause, and Esc to close this.' }))])
  );
  remember({ page: 'about' });
}

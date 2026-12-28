async function drawShareCard() {
  const h = homeStar;
  const set = listener.sets[listener.i];
  const top = genres[h.g];
  const X = 1080;
  const Y = 1350;
  let BY = 60;
  let BH = 1000;
  let canvas = element('canvas', {
    width: X,
    height: Y,
  });
  const k = canvas.getContext('2d');
  try {
    await Promise.all(['400 62px Michroma', '400 32px Saira', '600 32px Saira'].map(f => document.fonts.load(f)));
  } catch (error) {
    console.warn('Fonts did not load', error);
  }
  // draw one frame at card size, then restore the view
  const keep = [
    viewWidth,
    viewHeight,
    pixelRatio,
    renderQuality,
    offsetX,
    offsetY,
    {
      ...camera,
    },
    {
      ...lightSpeed,
    },
    phase,
  ];
  viewWidth = X;
  viewHeight = BH;
  pixelRatio = 1;
  renderQuality = 1;
  offsetY = 0;
  offsetX = offsetY;
  lightSpeed.v = lightSpeed.f = 0;
  resizeCanvases();
  let hx = worldX(h);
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
    let my = (p[1] + q[1]) / 2 - (q[0] - p[0]) * 0.14;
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
    const q = k.createLinearGradient(0, y0, 0, y1);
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
  const halo = k.createRadialGradient(x, y, 0, x, y, 120);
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
    let yy = 988 + i * 54;
    let genre = genres[g];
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
    ({
      Recent: 'Most played lately:',
      'All time': 'Most played ever:',
      'Last 12 months': 'Most played this past year:',
    }[set.label] || 'Favorites:') + ' ';
  k.textAlign = 'left';
  k.font = `400 32px ${B}, sans-serif`;
  let cx = 72 + k.measureText(lead).width;
  let row = 0;
  k.fillStyle = '#a9adbd';
  k.fillText(lead, 72, 1166);
  k.fillStyle = '#f3efe6';
  const five = h.list.slice(0, 5);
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
  const link = config.link || (location.protocol === 'https:' ? (location.host + location.pathname).replace(/index\.html$|\/$/g, '') : '');
  put(link ? 'Find your star at ' + link : 'Every star is an artist', X - 72, 1290, '400 28px ' + B, '#c9ccd8', 560, 'right');
  return canvas;
}

async function showShareCard() {
  if (!homeStar) {
    return showMyStar();
  }
  selectedArtist = null;
  remember('card', showShareCard);
  const who = listener.user ? listener.user + '’s star' : 'Your star';
  const box = element(
    'div',
    {
      className: 'card',
    },
    element('p', {
      className: 'mut',
      textContent: 'Making your picture…',
    }),
  );
  showPanel(
    element('h2', {
      textContent: 'Share ' + (listener.user ? who : 'your star'),
    }),
    box,
  );
  let c;
  try {
    c = await drawShareCard();
  } catch (error) {
    console.error(error);
    box.replaceChildren(
      element('p', {
        textContent: 'The picture didn’t work this time. Try again.',
      }),
      element('button', {
        textContent: 'Try again',
        onclick: showShareCard,
      }),
    );
    return;
  }
  let file = 'music-galaxy-' + (normalize(listener.user).replace(/[^a-z0-9]+/g, '-') || 'star') + '.png';
  const blob = await new Promise(k => c.toBlob(k, 'image/png'));
  const f = new File([blob], file, {
    type: 'image/png',
  });
  const b = [];
  if (
    navigator.canShare?.({
      files: [f],
    })
  ) {
    b.push(
      element('button', {
        className: 'go',
        textContent: 'Share',
        onclick: () =>
          navigator
            .share({
              files: [f],
            })
            .catch(e => {
              if (e.name !== 'AbortError') {
                console.error(e);
              }
            }),
      }),
    );
  }
  b.push(
    element('button', {
      className: b.length ? '' : 'go',
      textContent: 'Save picture',
      onclick: () => {
        const u = URL.createObjectURL(blob);
        const a = element('a', {
          href: u,
          download: file,
        });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 9e3);
      },
    }),
  );
  const img = element('img', {
    alt: `${who} on the music galaxy, in ${genres[homeStar.g].n}`,
    src: c.toDataURL('image/jpeg', 0.92),
  });
  box.replaceChildren(
    img,
    element(
      'div',
      {
        className: 'chips',
        style: 'margin-top:12px',
      },
      ...b,
    ),
    ...(listener.sets.length > 1
      ? [
          element('p', {
            className: 'sm mut',
            style: 'margin:14px 0 6px',
            textContent: 'Show listening from',
          }),
          element(
            'div',
            {
              className: 'seg',
            },
            ...listener.sets.map((x, i) => {
              const button = element('button', {
                textContent: x.label,
                onclick: () => {
                  selectSet(i);
                  showShareCard();
                },
              });
              button.setAttribute('aria-pressed', i === listener.i);
              return button;
            }),
          ),
        ]
      : []),
  );
}


function showAbout() {
  selectedArtist = null;
  remember('about', showAbout);
  showPanel(
    element('h2', {
      textContent: 'How the galaxy works',
    }),
    ...[
      [
        'Arms and genres',
        `${genres.length} genres sit on ${arms.length} arms, and split into ${genres.reduce((a, q) => a + q.m.length, 0).toLocaleString()} smaller scenes when you zoom in. Click any name for its story.`,
      ],
      [
        'Distance from the core',
        'Genres with more famous artists sit closer to the pulsar. Inside a genre, the best-known artists are near its middle.',
      ],
      ['Your lines', 'The brighter the line, the more you play that artist.'],
      ['The pulsar', 'The star in the middle beats along with whatever is playing, and takes on the color of its genre.'],
      ['Song previews', 'They come from Apple’s public search and last 30 seconds. Each one links to the full song on Apple Music.'],
      ['Similar artists', 'Matched by shared genre tags first, then by how the songs sound.'],
      [
        'Comparing stars',
        'The match is 60% how much your genres overlap (nearby genres count a little), 25% the artists you share, and 15% how your music sounds.',
      ],
      [
        'What’s missing',
        `${artists.length.toLocaleString()} artists so far. Genres and popularity are mostly from about 2021. Some newer artists were added by hand, and their fame is an estimate.`,
      ],
      [
        'Credits',
        'Artist data is from Spotify, through public research datasets. Genre stories were written for this site, and the live extracts come from Wikipedia. Listening data comes from ListenBrainz, which can import Last.fm and Spotify history for free.',
      ],
    ].map(([h, p]) =>
      element(
        'section',
        {},
        element('h3', {
          textContent: h,
        }),
        element('p', {
          textContent: p,
        }),
      ),
    ),
    element(
      'p',
      {
        style: 'margin-top:14px',
      },
      element('a', {
        href: 'https://www.last.fm',
        target: '_blank',
        rel: 'noopener',
        textContent: 'Last.fm',
      }),
      ' and ',
      element('a', {
        href: 'https://listenbrainz.org',
        target: '_blank',
        rel: 'noopener',
        textContent: 'ListenBrainz',
      }),
    ),
  );
}


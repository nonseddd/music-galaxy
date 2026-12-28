// pictures of your star and your footprint, for saving and posting
const cardFonts = () => Promise.all(['400 62px Michroma', '400 32px Saira', '600 32px Saira'].map(f => document.fonts.load(f)));

// draws one frame of the galaxy 1080 wide, then puts your view back. zoom makes the stars bigger
function drawGalaxy(height, zoom, aim) {
  const keep = [viewWidth, viewHeight, pixelRatio, renderQuality, offsetX, offsetY];
  const view = { ...camera };
  const speed = { ...lightSpeed };
  viewWidth = 1080 / zoom;
  viewHeight = height / zoom;
  pixelRatio = zoom;
  renderQuality = 1;
  offsetX = 0;
  offsetY = 0;
  lightSpeed.v = lightSpeed.f = 0;
  resizeCanvases();
  const spots = aim().map(p => p && [p[0] * zoom, p[1] * zoom]);
  drawScene(clock, 0);
  const picture = element('canvas', { width: 1080, height });
  picture.getContext('2d').drawImage(gl.canvas, 0, 0, 1080, height);
  [viewWidth, viewHeight, pixelRatio, renderQuality, offsetX, offsetY] = keep;
  Object.assign(camera, view);
  Object.assign(lightSpeed, speed);
  resizeCanvases();
  updateCamera();
  update(0);
  return { picture, spots };
}

// shrinks the text until it fits
function putText(k, text, x, y, { size, font = 'Michroma', weight = 400, color = '#f3efe6', max = 936, align = 'left' }) {
  do {
    k.font = `${weight} ${size}px ${font}, sans-serif`;
  } while (k.measureText(text).width > max && (size -= 2) > 16);
  k.textAlign = align;
  k.fillStyle = color;
  k.fillText(text, x, y);
}

function fadeOut(k, y0, y1, a, b) {
  const q = k.createLinearGradient(0, y0, 0, y1);
  q.addColorStop(0, `rgba(3,4,10,${a})`);
  q.addColorStop(1, `rgba(3,4,10,${b})`);
  k.fillStyle = q;
  k.fillRect(0, y0, 1080, y1 - y0 + 1);
}

function signCard(k, y, words) {
  const link =
    config.link || (location.protocol === 'https:' ? (location.host + location.pathname).replace(/index\.html$|\/$/g, '') : '');
  k.fillStyle = '#ffffff2e';
  k.fillRect(72, y - 54, 936, 1);
  putText(k, 'Music galaxy', 72, y, { size: 26, max: 400 });
  putText(k, link ? words + link : 'Every star is an artist', 1008, y, {
    size: 28,
    font: 'Saira',
    color: '#c9ccd8',
    max: 560,
    align: 'right',
  });
}

function drawHalo(k, x, y) {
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
  for (const [w, h] of [
    [130, 2],
    [2, 50],
  ]) {
    const q = w > h ? k.createLinearGradient(x - w, 0, x + w, 0) : k.createLinearGradient(0, y - h, 0, y + h);
    q.addColorStop(0, '#ffe6bd00');
    q.addColorStop(0.5, '#ffe6bd');
    q.addColorStop(1, '#ffe6bd00');
    k.fillStyle = q;
    if (w > h) {
      k.fillRect(x - w, y - 1, w * 2, 2);
    } else {
      k.fillRect(x - 1, y - h, 2, h * 2);
    }
  }
  k.globalCompositeOperation = 'source-over';
}

// turns the galaxy until your star is somewhere good
function aimAtHome(closest, bottom) {
  const x = worldX(homeStar);
  const y = worldY(homeStar);
  const turn = Math.atan2(y, x);
  for (let l = closest; l < 6000; l *= 1.05) {
    for (const a of [0.95, 0.75, 0.55, 0.35, 0.15]) {
      camera.w = turn + a;
      camera.l = Math.log(l);
      camera.t = 0.92;
      camera.x = 60 * Math.sin(camera.w);
      camera.y = -60 * Math.cos(camera.w);
      updateCamera();
      const p = project(x, y);
      if (p && p[0] > viewWidth * 0.12 && p[0] < viewWidth * 0.88 && p[1] < viewHeight * bottom) {
        return;
      }
    }
  }
}

function drawStarCard() {
  const star = homeStar;
  const set = listener.sets[listener.i];
  const top = genres[star.g];
  const canvas = element('canvas', { width: 1080, height: 1350 });
  const k = canvas.getContext('2d');
  const down = 60;
  const { picture, spots } = drawGalaxy(1000, 1, () => {
    aimAtHome(2250, 0.79);
    return [star, ...star.list].map(projectStar);
  });
  const [me, ...theirs] = spots;
  k.fillStyle = '#03040a';
  k.fillRect(0, 0, 1080, 1350);
  k.drawImage(picture, 0, down);
  theirs.forEach((p, i) => {
    if (!p) {
      return;
    }
    const mx = (me[0] + p[0]) / 2 + (p[1] - me[1]) * 0.14;
    const my = (me[1] + p[1]) / 2 - (p[0] - me[0]) * 0.14;
    k.globalAlpha = 0.12 + 0.8 * star.k[i];
    k.strokeStyle = genres[star.list[i].g].hex;
    k.lineWidth = 1 + 2.6 * star.k[i];
    k.beginPath();
    k.moveTo(me[0], me[1] + down);
    k.quadraticCurveTo(mx, my + down, p[0], p[1] + down);
    k.stroke();
  });
  k.globalAlpha = 1;
  fadeOut(k, down, 250, 1, 0);
  fadeOut(k, 790, 935, 0, 1);
  k.fillStyle = '#03040a';
  k.fillRect(0, 935, 1080, 415);
  const [x] = me;
  const y = me[1] + down;
  drawHalo(k, x, y);
  k.textBaseline = 'alphabetic';
  k.shadowColor = '#000';
  k.shadowBlur = 12;
  const name = listener.user || 'My star';
  const half = Math.min(300, name.length * 20) / 2;
  putText(k, name, Math.max(72 + half, Math.min(1008 - half, x)), y + 78, {
    size: 26,
    color: '#ffd9a6',
    max: 420,
    align: 'center',
  });
  putText(k, listener.user ? listener.user + ' lives in' : 'My music lives in', 72, 132, { size: 60 });
  putText(k, top.n, 72, 210, { size: 60, color: top.hex });
  k.shadowBlur = 0;
  star.share.slice(0, 3).forEach(([g, w], i) => {
    const row = 988 + i * 54;
    const genre = genres[g];
    putText(k, genre.n, 72, row, { size: 32, font: 'Saira', weight: 600, max: 330 });
    k.fillStyle = k.shadowColor = genre.hex;
    k.shadowBlur = 16;
    const bar = Math.max(14, (480 * w) / star.share[0][1]);
    k.beginPath();
    k.arc(431, row - 10, 7, Math.PI / 2, Math.PI * 1.5);
    k.arc(424 + bar - 7, row - 10, 7, -Math.PI / 2, Math.PI / 2);
    k.fill();
    k.shadowBlur = 0;
    putText(k, Math.round(w * 100) + '%', 1008, row, { size: 32, font: 'Saira', weight: 600, max: 90, align: 'right' });
  });
  const lead =
    { Recent: 'Most played lately:', 'All time': 'Most played ever:', 'Last 12 months': 'Most played this past year:' }[
      set.label
    ] || 'Favorites:';
  listNames(k, lead, star.list.slice(0, 5), 1166);
  signCard(k, 1290, 'Find your star at ');
  return canvas;
}

// a label and then names, on two lines at most
function listNames(k, lead, people, y) {
  k.textAlign = 'left';
  k.font = '400 32px Saira, sans-serif';
  k.fillStyle = '#a9adbd';
  k.fillText(lead, 72, y);
  k.fillStyle = '#f3efe6';
  let x = 72 + k.measureText(lead + ' ').width;
  let row = 0;
  for (const [i, artist] of people.entries()) {
    const text = artist.name + (i < people.length - 1 ? ', ' : '');
    if (x + k.measureText(text.trimEnd()).width > 1008) {
      if (row) {
        break;
      }
      row = 1;
      x = 72;
    }
    k.fillText(text, x, y + row * 43, 936);
    x += k.measureText(text).width;
  }
}

// tall, so it fills the screen on a phone
function drawFootprintCard(plays) {
  const canvas = element('canvas', { width: 1080, height: 1920 });
  const k = canvas.getContext('2d');
  lightUp(plays);
  litFade = 1;
  const { picture, spots } = drawGalaxy(1180, 2, () => {
    aimAtHome(1900, 0.74);
    return [projectStar(homeStar)];
  });
  lightsOff();
  litFade = 0;
  k.fillStyle = '#03040a';
  k.fillRect(0, 0, 1080, 1920);
  k.drawImage(picture, 0, 270);
  fadeOut(k, 270, 440, 1, 0);
  fadeOut(k, 1290, 1450, 0, 1);
  drawHalo(k, spots[0][0], spots[0][1] + 270);
  const been = genresIn(plays);
  putText(k, listener.user + ' has played', 72, 150, { size: 46 });
  putText(k, num(plays.size) + ' artists', 72, 256, { size: 88, color: '#ffc983' });
  putText(k, `in ${been.size} of ${genres.length} genres`, 72, 334, { size: 46 });
  arms.forEach((arm, a) => {
    const mine = genres.filter(genre => genre.a === a);
    const done = mine.filter(genre => been.has(genre.n)).length / mine.length;
    const x = a % 2 ? 560 : 72;
    const y = 1410 + Math.floor(a / 2) * 52;
    putText(k, arm, x, y, { size: 28, font: 'Saira', weight: 600, max: 250 });
    k.fillStyle = '#ffffff1f';
    k.fillRect(x + 262, y - 14, 186, 8);
    k.fillStyle = armColors[a];
    k.fillRect(x + 262, y - 14, 186 * done, 8);
  });
  const top = [...plays].sort((a, b) => b[1] - a[1]).slice(0, 5);
  listNames(
    k,
    litYear ? `Most played in ${litYear}:` : 'Most played:',
    top.map(x => x[0]),
    1740
  );
  signCard(k, 1862, 'See yours at ');
  return canvas;
}

async function showPicture({ title, page, draw, name, alt }, ...more) {
  selectedArtist = null;
  const box = element('div', { className: 'card' }, element('p', { className: 'mut', textContent: 'Making your picture…' }));
  showPanel({ title, full: true }, box);
  remember({ page });
  let canvas;
  try {
    await cardFonts().catch(error => console.warn('Fonts did not load', error));
    canvas = draw();
  } catch (error) {
    console.error(error);
    box.replaceChildren(
      element('p', { textContent: 'The picture didn’t work this time.' }),
      element('p', { className: 'chips' }, button('Try again', openLink))
    );
    return;
  }
  const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
  const file = new File([blob], `music-galaxy-${name}.png`, { type: 'image/png' });
  const buttons = [];
  if (navigator.canShare?.({ files: [file] })) {
    buttons.push(button('Share picture', () => sharePicture(file), 'go'));
  }
  buttons.push(button('Save picture', () => savePicture(file), buttons.length ? '' : 'go'));
  if (listener.user) {
    buttons.push(button(touch ? 'Send link' : 'Copy link', copyStarLink));
  }
  box.replaceChildren(
    element('img', { alt, src: canvas.toDataURL('image/jpeg', 0.92) }),
    element('p', { className: 'chips' }, ...buttons),
    ...(listener.user ? [smallText('Friends who open your link see your star, and can compare it with theirs.')] : []),
    ...more
  );
}

async function sharePicture(file) {
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (error.name !== 'AbortError') {
      console.error(error);
    }
  }
}

function savePicture(file) {
  const href = URL.createObjectURL(file);
  const a = element('a', { href, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 9e3);
}

const fileName = () => normalize(listener.user).replace(/[^a-z0-9]+/g, '-') || 'star';

function showShareCard() {
  if (!homeStar) {
    return showMyStar();
  }
  showPicture(
    {
      title: 'Share ' + (listener.user ? starName() : 'your star'),
      page: 'picture',
      draw: drawStarCard,
      name: fileName(),
      alt: `${starName()} on the music galaxy, in ${genres[homeStar.g].n}`,
    },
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

function showFootprintCard() {
  if (listener.reader) {
    historyOf(listener);
  }
  if (!listener.years) {
    return showPlayed();
  }
  const plays = playsIn(listener.years);
  showPicture({
    title: 'Share your footprint',
    page: 'footprint',
    draw: () => drawFootprintCard(plays),
    name: fileName() + '-footprint',
    alt: `Everything ${listener.user} has played, lit up on the music galaxy. ${footprint(plays)}`,
  });
}

const copyStarLink = () => sendLink(starName(), location.href.split('#')[0] + '#' + new URLSearchParams({ star: listener.user }));

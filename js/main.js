function resizeCanvases() {
  for (const [c, k] of [
    [byId('gl'), pixelRatio * renderQuality],
    [byId('ui'), pixelRatio],
  ]) {
    c.width = Math.round(viewWidth * k);
    c.height = Math.round(viewHeight * k);
  }
}
function onResize() {
  pixelRatio = Math.min(devicePixelRatio || 1, 2);
  viewWidth = innerWidth;
  viewHeight = innerHeight;
  resizeCanvases();
  shiftView();
  byId('ml').textContent = innerWidth > 1000 ? 'More like this' : 'Similar';
  byId('sd').textContent = innerWidth > 1000 ? 'Something different' : 'Different';
  byId('hint').textContent = `${touch ? 'Tap' : 'Click'} a star to meet an artist, or`;
}

let lastFrameTime = 0;
let lastTouch = 0;
let clock = 0;
for (const type of ['pointerdown', 'pointermove', 'keydown']) {
  addEventListener(type, () => (lastTouch = performance.now()));
}

function onFrame(t) {
  requestAnimationFrame(onFrame);
  // half speed when a phone is just sitting there, saves battery
  const resting = touch && t - lastTouch > 15000 && !currentFlight && !player.on;
  if (resting && t - lastFrameTime < 30) {
    return;
  }
  let raw = (t - lastFrameTime) / 1000 || 0;
  let dt = Math.min(0.05, raw);
  lastFrameTime = t;
  // drop the resolution if frames are slow
  if (artists.length && raw < 0.5 && !resting) {
    slowness += ((raw > 0.03 ? 1 : raw < 0.02 ? -0.35 : 0) - slowness) * 0.04;
    if (slowness > 0.55 && renderQuality > 0.5) {
      renderQuality = Math.max(0.5, renderQuality * 0.84);
      slowness = 0;
      resizeCanvases();
    }
  }
  update(dt);
}

// everything happens in here
function update(dt, draw = true) {
  clock += dt;
  stepFlight(dt);
  updateLightSpeed(dt);
  if (genres.length) {
    stepBeat(dt);
  }
  if (genres.length) {
    driftGenres(dt);
  }
  if (!started && !currentFlight && !reducedMotion) {
    camera.w += dt * 0.03;
  }
  const e = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
  offsetX += (shiftGoal[0] - offsetX) * e;
  offsetY += (shiftGoal[1] - offsetY) * e;
  updateCamera();
  if (pointerAt && camera.l < 5.6 && !currentFlight) {
    hoveredArtist = starNear(...pointerAt, 12);
    overlay.style.cursor = hoveredArtist || labelAt(...pointerAt) ? 'pointer' : 'grab';
  } else if (hoveredArtist) {
    hoveredArtist = null;
  }
  updatePlace(dt);
  if (draw) {
    drawScene(clock, dt);
    drawOverlay(clock, dt);
  }
}

const loadData = name =>
  new Promise((resolve, reject) => {
    document.head.append(
      element('script', { src: `data/${name}.js?v=91dbba`, onload: () => resolve(window.DATA[name + '.json']), onerror: reject })
    );
  });

// lets the screen redraw between the heavy parts
const breathe = async () => {
  if (!document.hidden) {
    await wait(0);
  }
};

async function loadGalaxy() {
  const [stars, atlas] = await Promise.all([loadData('stars'), loadData('genres')]);
  arms = atlas.arms;
  tagNames = atlas.tags;
  galaxyRadius = atlas.radius;
  farShift = Math.log(galaxyRadius / 1170);
  maxZoom = Math.log(galaxyRadius * 2.3);
  atlas.links.forEach(([x, y, n]) => genreLinks.set(x * 1000 + y, n));
  genres = atlas.genres;
  genres.forEach((genre, i) => {
    genre.wt = genre.w;
    genre.w = spinSpeed(genre);
    const c = hexToRgb(armColors[genre.a]);
    const k = (((i * 0.618) % 1) - 0.5) * 0.36;
    let m = (c[0] + c[1] + c[2]) / 3;
    genre.rgb = [c[0] + k * (1 - m), c[1] - k * 0.25, c[2] - k * (1 - m)].map(v => Math.max(0.12, Math.min(1, v)));
    genre.hex = rgbToHex(genre.rgb);
  });
  rotateGenres();
  buildArmPaths();
  await breathe();
  await paintNebula();
  soundData = stars.f;
  artistsByGenre = genres.map(() => []);
  const list = [];
  const names = stars.name.split('\n');
  for (const [i, name] of names.entries()) {
    const artist = {
      i,
      name,
      fame: stars.fame[i],
      n: stars.songs[i],
      g: stars.g[i],
      m: stars.m[i],
      ox: stars.x[i] / 10,
      oy: stars.y[i] / 10,
      z: randomSpread() * 3,
      f: null,
      tags: stars.t[i],
      sec: stars.s[i],
      s: normalize(name),
      key: searchKey(name) || normalize(name),
    };
    list.push(artist);
    artistsByGenre[artist.g].push(artist);
    if (!byName.has(artist.s)) {
      byName.set(artist.s, artist);
    }
    let k = lettersOnly(name);
    if (!byLetters.has(k)) {
      byLetters.set(k, artist);
    }
    if (i % 12000 === 11999) {
      await breathe();
    }
  }
  artists = list;
  genreSizes = artistsByGenre.map(l => l.length || 1);
  genres.forEach((genre, i) => {
    genre.fame = artistsByGenre[i].slice(0, 40).reduce((t, artist) => t + artist.fame, 0);
  });
  buildStarBuffer();
  await breathe();
  indexTags();
  byId('note').textContent = '';
  updateDock();
}

let loading = null;
const loadStars = () =>
  (loading ??= loadGalaxy().catch(error => {
    console.error(error);
    loading = null;
    byId('intro').classList.remove('linked');
    byId('note').textContent = 'The stars didn’t load. Check your connection, then try again.';
  }));

async function start() {
  if (!gl) {
    byId('note').textContent = 'This map needs WebGL, which your browser has turned off.';
    return;
  }
  setupWebGL();
  onResize();
  addEventListener('resize', onResize);
  byId('user').value = lastUser();
  if (location.hash) {
    byId('intro').classList.add('linked');
    byId('note').textContent = 'Loading the stars…';
  }
  byId('mine').disabled = byId('fly').disabled = byId('look').disabled = false;
  requestAnimationFrame(onFrame);
  await loadStars();
  if (artists.length && location.hash) {
    enterFromLink();
  } else if (document.activeElement === byId('first')) {
    byId('first').oninput();
  }
  document.fonts?.load('16px Michroma');
  document.fonts?.load('16px Saira');
}
start();

if (navigator.serviceWorker && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(error => console.warn('No offline copy', error));
}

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
}

let lastFrameTime = 0;
let clock = 0;
function onFrame(t) {
  requestAnimationFrame(onFrame);
  const raw = (t - lastFrameTime) / 1000 || 0;
  let dt = Math.min(0.05, raw);
  lastFrameTime = t;
  // drop the resolution if frames are slow
  if (artists.length && raw < 0.5) {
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
  const atCore = Math.hypot(camera.x, camera.y) < 300 && camera.l < 6.9;
  if (atCore) {
    leaning = true;
  }
  if (leaning && !currentFlight) {
    let t = tiltForZoom(camera.l) - camera.t;
    camera.t += t * (1 - Math.exp(-dt * 3.2));
    if (!atCore && Math.abs(t) < 0.01) {
      leaning = false;
    }
  }
  const e = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
  offsetX += (shiftGoal[0] - offsetX) * e;
  offsetY += (shiftGoal[1] - offsetY) * e;
  updateCamera();
  if (pointerAt && camera.l < 5.6 && !currentFlight) {
    hoveredArtist = starNear(...pointerAt, 12);
    overlay.style.cursor =
      hoveredArtist || labelAt(...pointerAt) ? 'pointer' : 'grab';
  } else if (hoveredArtist) {
    hoveredArtist = null;
  }
  updatePlace(dt);
  if (draw) {
    drawScene(clock, dt);
    drawOverlay(clock, dt);
  }
}

const loadData = (name) =>
  new Promise((resolve, reject) => {
    document.head.append(
      element('script', {
        src: `data/${name}.js?v=f38bba`,
        onload: () => resolve(window.DATA[name + '.json']),
        onerror: reject,
      }),
    );
  });

async function start() {
  if (!gl) {
    byId('note').textContent =
      'This map needs WebGL, which your browser has turned off.';
    return;
  }
  setupWebGL();
  onResize();
  addEventListener('resize', onResize);
  byId('user').value = lastUser();
  requestAnimationFrame(onFrame);
  try {
    const [stars, atlas] = await Promise.all([
      loadData('stars'),
      loadData('genres'),
    ]);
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
      let c = hexToRgb(armColors[genre.a]);
      const k = (((i * 0.618) % 1) - 0.5) * 0.36;
      let m = (c[0] + c[1] + c[2]) / 3;
      genre.rgb = [c[0] + k * (1 - m), c[1] - k * 0.25, c[2] - k * (1 - m)].map(
        (v) => Math.max(0.12, Math.min(1, v)),
      );
      genre.hex = rgbToHex(genre.rgb);
    });
    rotateGenres();
    artistsByGenre = genres.map(() => []);
    soundData = stars.f;
    const names = stars.name.split('\n');
    artists = names.map((name, i) => ({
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
    }));
    for (const artist of artists) {
      artistsByGenre[artist.g].push(artist);
      if (!byName.has(artist.s)) {
        byName.set(artist.s, artist);
      }
      let k = lettersOnly(artist.name);
      if (!byLetters.has(k)) {
        byLetters.set(k, artist);
      }
    }
    genreSizes = artistsByGenre.map((l) => l.length || 1);
    buildArmPaths();
    paintNebula();
    buildStarBuffer();
    indexTags();
    byId('fly').textContent = 'Take me there';
    byId('fly').disabled = false;
    if (hintCount() > 2) {
      byId('hint').hidden = true;
    }
    byId('mine').disabled = false;
    updateDock();
    document.fonts?.load('16px Michroma');
    document.fonts?.load('16px Saira');
  } catch (error) {
    console.error(error);
    byId('fly').textContent = 'Couldn’t load';
    byId('note').textContent =
      'The stars didn’t load. Reload the page to try again.';
  }
}

start();

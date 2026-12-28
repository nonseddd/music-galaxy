byId('me').onclick = () => {
  flyToMine();
  showMyStar();
};
byId('all').onclick = () => {
  closePanel();
  flyTo(homeView(), 2.4);
};
byId('br').onclick = showBrowse;
byId('vs').onclick = showCompare;
byId('where').onclick = () => (currentPlace < 0 ? showBrowse() : showGenre(currentPlace));
byId('bk').onclick = byId('pb').onclick = goBack;
byId('pl').onclick = () => togglePlay(currentArtist());
byId('now').onclick = () => showArtist(currentArtist());
byId('ml').onclick = moreLike;
byId('sd').onclick = different;
byId('lucky').onclick = surprise;
byId('x').onclick = closePanel;
byId('open').onclick = reopenPanel;

let maxZoom = Math.log(2700);
const minZoom = () => Math.log(Math.max(11, 110 - Math.hypot(camera.x, camera.y) * 0.6));
let zoomLock = null;

const aimedAtPulsar = (x, y) => {
  const p = project(0, 0);
  const w = unproject(x, y);
  return (
    (!!p && Math.hypot(p[0] - x, p[1] - y) < 56) ||
    (!!w && Math.hypot(...w) < 120) ||
    (!!zoomLock && performance.now() - zoomLock[2] < 900 && Math.hypot(zoomLock[0] - x, zoomLock[1] - y) < 60)
  );
};
const middleX = () => ((1 + offsetX) * viewWidth) / 2;
const middleY = () => ((1 - offsetY) * viewHeight) / 2;

// TODO clean this up
function zoomBy(k, px = middleX(), py = middleY()) {
  stopFlight();
  if (aimedAtPulsar(px, py) && (k < 0 || Math.hypot(camera.x, camera.y) < 40)) {
    zoomLock = [px, py, performance.now()];
    let m = Math.exp(Math.min(0, k) * 2.4);
    camera.x *= m;
    camera.y *= m;
    camera.l = Math.max(minZoom(), Math.min(maxZoom, camera.l + k));
    camera.t += (tiltForZoom(camera.l) - camera.t) * Math.min(1, Math.abs(k) * 1.6);
    return;
  }
  const a = unproject(px, py);
  camera.l = Math.max(minZoom(), Math.min(maxZoom, camera.l + k));
  camera.t += (tiltForZoom(camera.l) - camera.t) * Math.min(1, Math.abs(k) * 1.6);
  updateCamera();
  const b = unproject(px, py);
  if (a && b) {
    camera.x += a[0] - b[0];
    camera.y += a[1] - b[1];
  }
  keepInBounds();
}

const keepInBounds = () => {
  const r = Math.hypot(camera.x, camera.y);
  if (r > galaxyRadius * 1.05) {
    camera.x *= (galaxyRadius * 1.05) / r;
    camera.y *= (galaxyRadius * 1.05) / r;
  }
};

byId('zi').onclick = () => {
  const c = aimedAtPulsar(middleX(), middleY()) && { x: 0, y: 0 };
  flyTo({ l: Math.max(c ? Math.log(110) : minZoom(), camera.l - 0.7), ...c }, 0.5);
};

byId('zo').onclick = () => flyTo({ l: Math.min(maxZoom, camera.l + 0.7) }, 0.5);

const overlay = byId('ui');
const pointers = new Map();
let dragDistance = 0;
let pinchDistance = 0;

const starNear = (x, y, R) => {
  let b = null;
  let m = R * R;
  for (const [i] of visibleGenres) {
    for (const artist of artistsByGenre[i]) {
      const p = projectStar(artist);
      if (!p) {
        continue;
      }
      const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 - (p[2] * 1.1) ** 2 * 0.5;
      if (d < m) {
        m = d;
        b = artist;
      }
    }
  }
  return b;
};

const labelAt = (x, y) => {
  for (const [k, v] of shownLabels) {
    if (k[0] !== 'g' && k[0] !== 's' && k[0] !== 'm') {
      continue;
    }
    let w = v[0].length * v[3] * 0.33 + 6;
    if (Math.abs(x - v[1]) < w && Math.abs(y - v[2]) < v[3]) {
      return k;
    }
  }
  return null;
};

overlay.onpointerdown = event => {
  if (lightSpeed.on) {
    return;
  }
  overlay.setPointerCapture(event.pointerId);
  isDragging = true;
  pointers.set(event.pointerId, [event.clientX, event.clientY]);
  if (pointers.size === 1) {
    dragDistance = 0;
  }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchDistance = Math.hypot(a[0] - b[0], a[1] - b[1]);
    dragDistance = 99;
  }
  if (started && currentFlight && byId('hud').classList.contains('off')) {
    stopFlight();
  }
};

let pointerAt = null;

overlay.onpointermove = event => {
  if (!started) {
    return;
  }
  const p = pointers.get(event.pointerId);
  if (!p) {
    if (event.pointerType === 'mouse') {
      pointerAt = [event.clientX, event.clientY];
    }
    return;
  }
  const n = [event.clientX, event.clientY];
  dragDistance += Math.hypot(n[0] - p[0], n[1] - p[1]);
  pointers.set(event.pointerId, n);
  if (dragDistance < 5) {
    return;
  }
  stopFlight();
  pointerAt = null;
  hoveredArtist = null;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    let d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinchDistance) {
      zoomBy(Math.log(pinchDistance / d), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    pinchDistance = d;
  } else {
    let a = unproject(...p);
    let b = unproject(...n);
    if (a && b) {
      let dx = a[0] - b[0];
      const dy = a[1] - b[1];
      const c = Math.min(1, (cameraDistance * 0.3) / (Math.hypot(dx, dy) || 1));
      camera.x += dx * c;
      camera.y += dy * c;
      keepInBounds();
    } else {
      const z = cameraDistance / ((focalLength * viewHeight) / 2);
      const dx = (p[0] - n[0]) * z;
      const dy = (n[1] - p[1]) * z;
      camera.x += dx * cosTurn - dy * sinTurn;
      camera.y += dx * sinTurn + dy * cosTurn;
      keepInBounds();
    }
  }
};
overlay.onpointerup = event => {
  pointers.delete(event.pointerId);
  isDragging = pointers.size > 0;
  if (!started || dragDistance >= 6) {
    return;
  }
  let x = event.clientX;
  const y = event.clientY;
  const k = labelAt(x, y);
  if (k && k[0] === 'g') {
    return showGenre(genres.findIndex(q => 'g' + q.n === k));
  }
  if (k && k[0] === 'm') {
    const [a, b] = k.slice(1).split('_');
    return showScene(+a, +b);
  }
  if (k && k[0] === 's') {
    const artist = artists[+k.slice(1)];
    if (artist) {
      return showArtist(artist);
    }
  }
  if (camera.l < 6) {
    const artist = starNear(x, y, event.pointerType === 'mouse' ? 14 : 24);
    if (artist) {
      return showArtist(artist);
    }
  }
  let c = project(0, 0);
  if (c && camera.l > 5.5 && Math.hypot(c[0] - x, c[1] - y) < Math.max(24, c[2] * 24)) {
    return flyTo({ x: 0, y: 0, l: 5.3 }, 1.8);
  }
  const w = unproject(x, y);
  if (!w) {
    return;
  }
  let b = -1;
  let m = 1e9;
  genres.forEach((q, i) => {
    let d = Math.hypot(q.x - w[0], q.y - w[1]) / q.r;
    if (d < m) {
      m = d;
      b = i;
    }
  });
  if (camera.l >= 6 && m < 1.4) {
    showGenre(b);
  }
};

overlay.onpointercancel = event => {
  pointers.delete(event.pointerId);
  isDragging = pointers.size > 0;
};

overlay.onpointerleave = () => {
  pointerAt = null;
  hoveredArtist = null;
};
overlay.addEventListener(
  'wheel',
  event => {
    event.preventDefault();
    if (started && !lightSpeed.on) {
      zoomBy(Math.max(-0.5, Math.min(0.5, event.deltaY * (event.ctrlKey ? 0.01 : 0.0016))), event.clientX, event.clientY);
    }
  },
  { passive: false }
);

overlay.onkeydown = event => {
  if (lightSpeed.on) {
    return;
  }
  let s = cameraDistance * 0.12;
  const k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[event.key];
  if (k) {
    stopFlight();
    camera.x += k[0] * cosTurn - k[1] * sinTurn;
    camera.y += k[0] * sinTurn + k[1] * cosTurn;
    keepInBounds();
    event.preventDefault();
  } else if (event.key === '+' || event.key === '=') {
    zoomBy(-0.3);
  } else if (event.key === '-') {
    zoomBy(0.3);
  }
};

addEventListener('keydown', event => {
  if (event.key === 'Escape' && step >= 0) {
    endTour();
  } else if (event.key === 'Escape' && started) {
    closePanel();
  }
  if (
    !started ||
    step >= 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    /INPUT|BUTTON|SUMMARY/.test(event.target.tagName)
  ) {
    return;
  }
  if (event.key === '/') {
    event.preventDefault();
    byId('q').focus();
  } else if (event.key === ' ') {
    event.preventDefault();
    togglePlay(currentArtist());
  }
});

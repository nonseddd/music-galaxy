const ctx = byId('ui').getContext('2d');
let labelFade = new Map();
let labelBoxes = [];

function drawLabel(key, t, x, y, f, o) {
  ctx.font = `${f}px ${o.m || 'Saira, sans-serif'}`;
  let w = ctx.measureText(t).width / 2 + 4;
  const h = f * 0.62;
  let b = [x - w, y - h, x + w, y + h];
  let ok = b[2] > 0 && b[0] < viewWidth && b[3] > 0 && b[1] < viewHeight && o.a > 0.02;
  if (ok && !o.force) {
    ok = !labelBoxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  }
  if (ok) {
    labelBoxes.push(b);
    shownLabels.set(key, [t, x, y, f, o]);
  }
  return ok;
}
let shownLabels = new Map();
let lastLabels = new Map();
function paintLabel(t, x, y, f, o, a) {
  ctx.globalAlpha = a;
  ctx.font = `${f}px ${o.m || 'Saira, sans-serif'}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#04050acc';
  ctx.strokeText(t, x, y);
  ctx.fillStyle = o.c || '#f3efe6';
  ctx.fillText(t, x, y);
}

function armNames(a) {
  if (a < 0.02) {
    return;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let f = Math.max(13, Math.min(21, viewWidth / 62));
  ctx.font = `${f}px Michroma, sans-serif`;
  armPaths.forEach((p, i) => {
    let q = p
      .filter((_, j) => j > 60)
      .map(v => {
        const r = Math.hypot(...v);
        return project(v[0] * (1 + 62 / r), v[1] * (1 + 62 / r));
      })
      .filter(Boolean);
    const n = arms[i];
    const mid = q[Math.floor(q.length * 0.62)];
    const ahead = q[Math.floor(q.length * 0.62) + 3];
    if (!ahead) {
      return;
    }
    if (ahead[0] < mid[0]) {
      q = q.reverse();
    }
    let len = [0];
    for (let j = 1; j < q.length; j++) {
      len.push(len[j - 1] + Math.hypot(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]));
    }
    const tot = len[q.length - 1];
    // shrink the long names a bit if their arm is short
    ctx.font = `${f}px Michroma, sans-serif`;
    if (ctx.measureText(n).width > tot - 4) {
      ctx.font = `${f * 0.8}px Michroma, sans-serif`;
    }
    const tw = ctx.measureText(n).width;
    let s = (ahead[0] < mid[0] ? 0.38 : 0.62) * tot - tw / 2;
    if (tot < tw) {
      return;
    }
    s = Math.max(2, Math.min(s, tot - tw - 2));
    let j = 1;
    ctx.globalAlpha = a;
    for (const ch of n) {
      const cw = ctx.measureText(ch).width;
      const d = s + cw / 2;
      while (j < q.length - 1 && len[j] < d) {
        j++;
      }
      const k = (d - len[j - 1]) / (len[j] - len[j - 1] || 1);
      const A = q[j - 1];
      const B = q[j];
      const after = q[Math.min(q.length - 1, j + 3)];
      const before = q[Math.max(0, j - 4)];
      ctx.save();
      ctx.translate(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k);
      ctx.rotate(Math.atan2(after[1] - before[1], after[0] - before[0]));
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#04050ab0';
      ctx.strokeText(ch, 0, 0);
      ctx.fillStyle = '#fff4e2';
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      s += cw;
    }
  });
}

function drawGlow(x, y, r, c, a = 1) {
  const q = ctx.createRadialGradient(x, y, 0, x, y, r);
  q.addColorStop(0, '#fff');
  q.addColorStop(0.14, c);
  q.addColorStop(1, '#0000');
  ctx.globalAlpha = a;
  ctx.fillStyle = q;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function drawCurve(p, q, o) {
  if (!p || !q) {
    return;
  }
  const mx = (p[0] + q[0]) / 2;
  const my = (p[1] + q[1]) / 2;
  ctx.globalAlpha = o.a;
  ctx.strokeStyle = o.c;
  ctx.lineWidth = o.w || 1.2;
  ctx.setLineDash(o.d || []);
  ctx.lineDashOffset = o.s || 0;
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  ctx.quadraticCurveTo(mx + (q[1] - p[1]) * 0.14, my - (q[0] - p[0]) * 0.14, q[0], q[1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

let visibleGenres = [];

const findVisibleGenres = () => {
  visibleGenres = [];
  for (let i = 0; i < genres.length; i++) {
    const genre = genres[i];
    const p = project(genre.x, genre.y);
    if (!p) {
      continue;
    }
    const r = genre.r * 1.25 * p[2] * 1.4;
    if (p[0] > -r && p[0] < viewWidth + r && p[1] > -r && p[1] < viewHeight + r) {
      visibleGenres.push([i, p]);
    }
  }
};

let streaks = [];
let speed = 0;
let previousCamera = null;
let shootingStar = null;
let nextShoot = 4;

function drawSpaceEffects(T, dt) {
  if (reducedMotion) {
    return;
  }
  if (previousCamera && dt) {
    const v =
      (Math.abs(camera.l - previousCamera[2]) * 1.1 +
        Math.hypot(camera.x - previousCamera[0], camera.y - previousCamera[1]) / cameraDistance) /
      dt;
    speed += ((currentFlight ? v : 0) - speed) * Math.min(1, dt * 6);
  }
  previousCamera = [camera.x, camera.y, camera.l];
  const a = ramp(speed, 0.35, 2.2);
  if (a > 0.01) {
    if (!streaks.length) {
      streaks = Array.from({ length: isWideScreen() ? 130 : 60 }, () => [Math.random() * 6.28, Math.random()]);
    }
    const R = Math.hypot(viewWidth, viewHeight) * 0.62;
    const cx = (viewWidth / 2) * (1 + offsetX);
    const cy = viewHeight / 2;
    ctx.lineCap = 'round';
    for (const w of streaks) {
      w[1] += dt * (0.25 + speed * 0.35) * (0.3 + w[1]);
      if (w[1] > 1) {
        w[1] = 0.08 + Math.random() * 0.15;
        w[0] = Math.random() * 6.28;
      }
      const r = w[1] * w[1] * R + 30;
      let l = r * (0.05 + speed * 0.07);
      const c = Math.cos(w[0]);
      const s = Math.sin(w[0]);
      ctx.globalAlpha = a * 0.55 * w[1];
      ctx.strokeStyle = '#cfe4ff';
      ctx.lineWidth = 0.6 + w[1] * 1.3;
      ctx.beginPath();
      ctx.moveTo(cx + c * r, cy + s * r);
      ctx.lineTo(cx + c * (r + l), cy + s * (r + l));
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  if (!shootingStar && (nextShoot -= dt) < 0) {
    shootingStar = { x: Math.random() * viewWidth, y: Math.random() * viewHeight * 0.45, a: 0.35 + Math.random() * 0.5, n: 0 };
    if (Math.random() < 0.5) {
      shootingStar.a = Math.PI - shootingStar.a;
    }
  }
  if (shootingStar) {
    shootingStar.n += dt / 0.9;
    const k = shootingStar.n;
    if (k >= 1) {
      shootingStar = null;
      nextShoot = 6 + Math.random() * 12;
    } else {
      const d = k * viewWidth * 0.4;
      const x = shootingStar.x + Math.cos(shootingStar.a) * d;
      const y = shootingStar.y + Math.sin(shootingStar.a) * d;
      let l = 120 * Math.sin(Math.PI * k);
      let q = ctx.createLinearGradient(x, y, x - Math.cos(shootingStar.a) * l, y - Math.sin(shootingStar.a) * l);
      q.addColorStop(0, '#fff');
      q.addColorStop(1, '#9fc4ff00');
      ctx.globalAlpha = Math.sin(Math.PI * k);
      ctx.strokeStyle = q;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - Math.cos(shootingStar.a) * l, y - Math.sin(shootingStar.a) * l);
      ctx.stroke();
    }
  }
}

// names shouldn't hide behind the buttons or the captions
let hudBoxes = [];
function measureHud() {
  const flying = document.body.classList.contains('cine');
  const parts = (flying ? ['cap'] : ['top', 'where', 'ctl', 'open', 'dock', 'pane']).map(id => byId(id).getBoundingClientRect());
  hudBoxes = started ? parts.filter(r => r.width).map(r => [r.left, r.top, r.right, r.bottom]) : [];
}

function drawRing(p, r, color, width, a) {
  ctx.globalAlpha = a;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(p[0], p[1], r, 0, 7);
  ctx.stroke();
}

function drawLines(star, color) {
  const h = projectStar(star);
  star.list.forEach((artist, i) => {
    const k = star.k[i];
    drawCurve(h, projectStar(artist), { a: 0.07 + 0.8 * k, c: color || genres[artist.g].hex, w: 0.7 + 2.1 * k });
  });
}

function drawPerson(star, name, color, textColor, dy, T) {
  const p = projectStar(star);
  if (!p) {
    return;
  }
  const size = Math.max(20, Math.min(60, p[2] * 4));
  drawGlow(p[0], p[1], size * (1 + (reducedMotion ? 0 : 0.07 * Math.sin(T * 2))), color);
  drawRing(p, 11, color, 1.5, 0.9);
  if (!reducedMotion) {
    const k = (T * 0.45) % 1;
    drawRing(p, 11 + k * 38, color, 1.5, 0.6 * (1 - k));
  }
  drawLabel(name, name, p[0], p[1] + dy, 17, { a: 1, c: textColor, m: 'Michroma, sans-serif', force: 1 });
}

function nameTheirArtists(star, color, l) {
  star.list.forEach((artist, i) => {
    if ((l > 5.8 && star.k[i] < 0.4) || artist === selectedArtist || artist === hoveredArtist) {
      return;
    }
    const p = projectStar(artist);
    if (p) {
      drawLabel('s' + artist.i, artist.name, p[0], p[1] - Math.max(13, p[2] + 10), 15, { a: 1, c: color });
    }
  });
}

// picking who gets a name is slow, so only do it a few times a second
let famousHere = [];
let pickTimer = 0;
function pickFamous(dt) {
  if ((pickTimer -= dt) > 0) {
    return;
  }
  pickTimer = 0.15;
  famousHere = [];
  for (const [i] of visibleGenres) {
    for (const artist of artistsByGenre[i]) {
      if (lit && !lit.has(artist)) {
        continue;
      }
      const p = projectStar(artist);
      if (p && p[0] > 0 && p[0] < viewWidth && p[1] > 0 && p[1] < viewHeight) {
        famousHere.push(artist);
      }
    }
  }
  famousHere.sort((a, b) => (lit ? lit.get(b) - lit.get(a) : b.fame - a.fame));
  famousHere.length = Math.min(famousHere.length, 400);
}

// this got way too long
function drawOverlay(T, dt) {
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, viewWidth, viewHeight);
  drawSpaceEffects(T, dt);
  if (!started || !artists.length || lightSpeed.v > 0.6) {
    return;
  }
  labelBoxes = hudBoxes.slice();
  shownLabels = new Map();
  const l = camera.l;
  let small = viewWidth < 600;
  findVisibleGenres();
  const core = Math.max(ramp(Math.hypot(camera.x, camera.y), 150, 280), ramp(l, 5.9, 6.4));
  for (let i = trail ? travelled.length : Math.max(1, travelled.length - 6); i < travelled.length; i++) {
    drawCurve(projectStar(travelled[i - 1]), projectStar(travelled[i]), {
      a: 0.12 + (0.4 * (i - travelled.length + 7)) / 7,
      c: '#8ff0ff',
      w: 1.4,
    });
  }
  if (player.on && player.s && !reducedMotion) {
    const p = projectStar(player.s);
    for (const [age, power] of beat.rings) {
      if (p && age < 1.1) {
        drawRing(p, 10 + age * 42, '#8ff0ff', 2, 0.6 * power * (1 - age / 1.1));
      }
    }
  }
  const them = !trail && friend && friend.home;
  const me = !trail && homeStar;
  if (trail) {
    drawTrail(T);
  }
  if (me && !lit) {
    drawLines(me, them && myColor);
  }
  if (them) {
    drawLines(them, friendColor);
  }
  if (me && them) {
    const h = projectStar(me);
    const p = projectStar(them);
    drawCurve(h, p, { a: 0.95, c: '#ffffff', w: 2, d: [3, 8], s: -T * (reducedMotion ? 0 : 18) });
    if (h && p && Math.hypot(h[0] - p[0], h[1] - p[1]) > 110) {
      drawLabel(
        'score',
        friend.score + '% similar',
        (h[0] + p[0]) / 2 + (p[1] - h[1]) * 0.07,
        (h[1] + p[1]) / 2 - (p[0] - h[0]) * 0.07 - 14,
        15,
        { a: 1, c: '#ffffff', force: 1 }
      );
    }
  }
  if (me && !them && !lit) {
    const other = listener.sets[1 - listener.i];
    const was = other && other.home;
    const p = was && projectStar(was);
    if (p && (was.g !== me.g || Math.hypot(was.ox - me.ox, was.oy - me.oy) > 9)) {
      drawCurve(p, projectStar(me), { a: 0.4, c: '#9fc4ff', d: [2, 7], w: 1.6 });
      drawGlow(p[0], p[1], 12, '#9fc4ff', 0.7);
      if (l < 6.8 + farShift) {
        drawLabel('prev', 'You, ' + other.label.toLowerCase(), p[0], p[1] - 16, 14, { a: 1, c: '#b9d4ff', force: 1 });
      }
    }
  }
  if (currentTrip) {
    drawCurve(projectStar(currentTrip.from), projectStar(currentTrip.to), {
      a: 0.95,
      c: '#8ff0ff',
      w: 2,
      d: [10, 8],
      s: -T * (reducedMotion ? 0 : 26),
    });
  }
  if (them) {
    drawPerson(them, friend.user, friendColor, '#ffc4ee', -25, T);
  }
  if (me) {
    drawPerson(me, 'You', myColor, '#ffd9a6', 25, T);
  }
  for (const [artist, c] of [
    [selectedArtist, '#8ff0ff'],
    [hoveredArtist, '#ffffff'],
  ]) {
    const p = artist && projectStar(artist);
    if (p) {
      drawRing(p, Math.max(9, p[2] * 1.1), c, 2, 1);
      drawLabel('s' + artist.i, artist.name, p[0], p[1] - Math.max(20, p[2] * 1.1 + 13), 16, { a: 1, c, force: 1 });
    }
  }
  if (l < 6.9 && core > 0.5) {
    if (me) {
      nameTheirArtists(me, '#ffd9a6', l);
    }
    if (trail?.open?.star.list) {
      nameTheirArtists(trail.open.star, '#ffd9a6', l);
    }
    if (them) {
      nameTheirArtists(them, '#ffc4ee', l);
    }
  }
  let aG = ramp(l, 7.25 + farShift, 6.95 + farShift) * ramp(l, 3.4, 4.3) * core * (trail && l > 6 ? 0.35 : 1);
  const aM = ramp(l, 5.7, 5.15) * core;
  const aA = ramp(l, 5.3, 4.7) * core;
  if (aG > 0.02) {
    for (const [i, p] of visibleGenres.slice().sort((a, b) => genres[b[0]].fame - genres[a[0]].fame)) {
      const genre = genres[i];
      drawLabel(
        'g' + genre.n,
        genre.n,
        p[0],
        p[1] - (l < 5.6 ? genre.r * p[2] * cosTilt * 1.12 + 12 : 0),
        l < 5.6 ? 17 : small ? 12.5 : 14,
        { a: aG, m: 'Michroma, sans-serif', c: '#fff4e2' }
      );
    }
  }
  if (aM > 0.02) {
    for (const [i] of visibleGenres) {
      const genre = genres[i];
      genre.m.forEach((m, k) => {
        const z = project(...rotatePoint(genre, genre.ml[k * 2], genre.ml[k * 2 + 1]));
        if (z) {
          drawLabel('m' + i + '_' + k, capitalize(m), z[0], z[1], 14, { a: aM * 0.95, c: genre.hex, m: 'Michroma, sans-serif' });
        }
      });
    }
  }
  if (aA > 0.02) {
    pickFamous(dt);
    let n = 0;
    for (const artist of famousHere) {
      if (n > (small ? 40 : 95)) {
        break;
      }
      const p = projectStar(artist);
      const size = Math.min(16, 12.5 + artist.fame / 45);
      if (p && drawLabel('s' + artist.i, artist.name, p[0], p[1] - Math.max(11, p[2] * 0.9 + 9), size, { a: aA })) {
        n++;
      }
    }
  }
  for (const [k, v] of shownLabels) {
    lastLabels.set(k, v);
  }
  for (const [k, v] of lastLabels) {
    const on = shownLabels.has(k);
    let a0 = labelFade.get(k) || 0;
    let a = on ? Math.min(v[4].a, a0 + dt * 4) : a0 - dt * 5;
    if (a <= 0) {
      labelFade.delete(k);
      lastLabels.delete(k);
      continue;
    }
    labelFade.set(k, a);
    if (!on && k[0] === 's') {
      const artist = artists[+k.slice(1)];
      let p = artist && projectStar(artist);
      if (!p) {
        lastLabels.delete(k);
        continue;
      }
      v[1] = p[0];
      v[2] = p[1] - Math.max(11, p[2] * 0.9 + 9);
    }
    if (on || k[0] === 's') {
      paintLabel(v[0], v[1], v[2], v[3], v[4], a);
    }
  }
  armNames(
    ramp(l, 7.0 + farShift, 7.4 + farShift) * (them || trail || lit ? 0.3 : document.body.classList.contains('cine') ? 0.5 : 1)
  );
  ctx.globalAlpha = 1;
}

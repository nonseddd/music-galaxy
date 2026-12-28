// a glowing line between stars, for your years and for paths between artists
let trail = null;

// starts blue, ends gold
const trailColors = ['#6fb7ff', '#a99bff', '#f08fd0', '#ffa27a', '#ffd166'].map(hexToRgb);
function trailColor(k) {
  const i = Math.min(3, Math.floor(k * 4));
  const mix = k * 4 - i;
  return rgbToHex(trailColors[i].map((v, c) => v + (trailColors[i + 1][c] - v) * mix));
}

const seeTrail = () =>
  seeAll(
    trail.stops.map(stop => stop.star),
    2.6
  );

// visits every stop in order, then says whether it got to the end
async function flyTrail(onStop) {
  const mine = trail;
  let there = true;
  closePanel();
  byId('hud').classList.add('off');
  mine.flying = true;
  for (const [i, stop] of mine.stops.entries()) {
    mine.shown = i + 1;
    mine.open = stop;
    onStop?.(stop);
    there =
      (await flyTo({ on: stop.star, l: Math.log(170), t: 0.5 }, i ? 2.6 : 2.2, [
        [0, ''],
        [0.45, stop.words],
      ])) && (await flyTo({ on: stop.star, l: Math.log(130), t: 0.45 }, 1.5, [[0, stop.words]]));
    if (!there) {
      break;
    }
  }
  mine.flying = false;
  mine.shown = mine.stops.length;
  mine.open = null;
  showControls(false);
  return there;
}

function drawTrail(T) {
  const stops = trail.stops.slice(0, trail.shown);
  if (trail.open?.star.list) {
    drawLines(trail.open.star, trail.open.color);
  }
  stops.slice(1).forEach((stop, i) => {
    const from = projectStar(stops[i].star);
    const to = projectStar(stop.star);
    drawCurve(from, to, { a: 0.3, c: stop.color, w: 10 });
    drawCurve(from, to, { a: 1, c: stop.color, w: 2.5 });
    drawCurve(from, to, { a: 1, c: '#ffffff', w: 4, d: [4, 30], s: -T * (reducedMotion ? 0 : 24) });
  });
  for (const stop of stops) {
    const p = projectStar(stop.star);
    if (p) {
      const on = stop === trail.open;
      const f = on ? 19 : 15;
      const wide = stop.name.length * f * 0.4 + 24;
      drawGlow(p[0], p[1], on ? 38 : 25, stop.color);
      // above if there's room, then below, then the sides
      [
        [0, -f - 9],
        [0, f + 9],
        [wide, 0],
        [-wide, 0],
      ].some(([x, h]) =>
        drawLabel(stop.key, stop.name, p[0] + x, p[1] + h, f, { a: 1, c: '#fff4e2', m: 'Michroma, sans-serif' })
      );
    }
  }
}

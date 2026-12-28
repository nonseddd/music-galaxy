const touch = matchMedia('(pointer:coarse)').matches;
let step = -1;

const tourSteps = () => [
  [
    null,
    'Moving around',
    `Drag to move and ${touch ? 'pinch' : 'scroll'} to zoom. The closer you get, the more artists you see.`,
  ],
  currentArtist()
    ? [
        'dock',
        'Keep going',
        'Play a song, jump to someone similar, or try something different. The pulsar in the middle beats along.',
      ]
    : [
        'dock',
        'Meet an artist',
        `${touch ? 'Tap' : 'Click'} any star to see who it is and hear a song, or let the galaxy pick one for you.`,
      ],
  ['q', 'Looking for someone?', 'Search for any artist or genre here, or press Browse for the full list.'],
  ['me', 'Your star', 'This is where your listening puts you. Share it, or press Compare to see how close you are to a friend.'],
];

const seenTour = () => {
  return recall('galaxy-tour', false);
};

function placeTour() {
  if (step < 0) {
    return;
  }
  const a = tourSteps()[step][0];
  let c = byId('tc');
  const w = c.offsetWidth;
  let h = c.offsetHeight;
  let k = { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  if (a) {
    k = byId(a).getBoundingClientRect();
  }
  let p = a ? 6 : 0;
  let x = Math.max(2, k.left - p);
  const y = k.top - p;
  const kw = Math.min(innerWidth - x - 2, k.width + p * 2);
  const kh = Math.min(innerHeight - y - 2, k.height + p * 2);
  byId('spot').style.cssText =
    `left:${x}px;top:${y}px;width:${kw}px;height:${kh}px;` + (a ? '' : 'opacity:.999;box-shadow:0 0 0 200vmax #02030a80;');
  c.style.left = Math.max(16, Math.min(innerWidth - w - 16, x + kw / 2 - w / 2)) + 'px';
  c.style.top = (a ? (y > innerHeight / 2 ? y - h - 14 : y + kh + 14) : innerHeight / 2 - h / 2) + 'px';
}

function showStep(n) {
  step = n;
  const steps = tourSteps();
  const last = n === steps.length - 1;
  byId('tt').textContent = steps[n][1];
  byId('tb').textContent = steps[n][2];
  byId('tn').textContent = `${n + 1} of ${steps.length}`;
  byId('tg').textContent = last ? 'Start exploring' : 'Next';
  byId('ts').style.visibility = last ? 'hidden' : '';
  byId('tour').hidden = false;
  placeTour();
  byId('tg').focus();
}

function startTour() {
  if (step >= 0 || !started) {
    return;
  }
  closePanel();
  showStep(0);
}
function endTour() {
  step = -1;
  byId('tour').hidden = true;
  store('galaxy-tour', true);
  if (historyDepth()) {
    openLink();
  }
}

byId('tg').onclick = () => (step < tourSteps().length - 1 ? showStep(step + 1) : endTour());
byId('ts').onclick = endTour;
addEventListener('resize', placeTour);

const tourWhenReady = () => {
  if (!started || seenTour() || step >= 0) {
    return;
  }
  if (currentFlight || lightSpeed.on) {
    return setTimeout(tourWhenReady, 300);
  }
  startTour();
};

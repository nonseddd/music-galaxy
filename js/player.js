// Apple wants a link to the song next to every preview
let player = { a: null, s: null, t: null, on: false, want: false, note: '' };
const songCache = new Map();
const loadJsonp = u =>
  new Promise((ok, no) => {
    let n = 'it' + Math.random().toString(36).slice(2);
    const c = element('script', { src: u + '&callback=' + n });
    const end = () => {
      clearTimeout(t);
      c.remove();
      window[n] = () => {};
    };
    const t = setTimeout(() => {
      end();
      no();
    }, 9000);
    window[n] = d => {
      end();
      ok(d);
    };
    c.onerror = () => {
      end();
      no();
    };
    document.head.append(c);
  });
async function findSongs(s) {
  if (songCache.has(s)) {
    return songCache.get(s);
  }
  // no media=music in here, Apple sends iphones to the Music app if you ask for that
  const d = await loadJsonp(
    'https://itunes.apple.com/search?' + new URLSearchParams({ term: s.name, entity: 'song', attribute: 'artistTerm', limit: 30 })
  );
  const k = lettersOnly(s.name);
  const l = d.results.filter(x => x.previewUrl);
  const own = l.filter(x => lettersOnly(x.artistName) === k);
  const w = own.length ? own : l.filter(x => x.artistName.split(/ & |, | x | feat\.? /i).some(n => lettersOnly(n) === k));
  songCache.set(s, w);
  return w;
}

function showOnLockScreen(song) {
  if (navigator.mediaSession) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.trackName,
      artist: song.artistName,
      artwork: song.artworkUrl100 ? [{ src: song.artworkUrl100, sizes: '100x100' }] : [],
    });
  }
}

function pauseSong() {
  player.want = false;
  player.a.pause();
}

async function playSong(artist, step = 0) {
  startListening();
  player.want = true;
  player.s = artist;
  player.on = false;
  player.a.pause();
  // iphones only allow sound that starts from a tap, and by the time the song is found the tap is over
  player.a.removeAttribute('src');
  player.a.load();
  player.note = 'Finding a song…';
  player.t = null;
  updatePlayer();
  let l;
  try {
    l = await findSongs(artist);
  } catch (error) {
    console.warn(error);
    if (player.s === artist) {
      player.note = 'Apple Music isn’t answering right now. Try again in a minute.';
      updatePlayer();
    }
    return;
  }
  if (player.s !== artist) {
    return;
  }
  if (!l.length) {
    player.note = 'No preview for this artist. Try the links.';
    updatePlayer();
    return;
  }
  l.position = ((l.position ?? -step) + step + l.length) % l.length;
  player.t = l[l.position];
  player.note = '';
  player.a.src = player.t.previewUrl;
  showOnLockScreen(player.t);
  if (player.want) {
    try {
      await player.a.play();
    } catch (error) {
      console.warn(error);
      if (player.s === artist) {
        player.note = 'Press play to listen.';
      }
    }
  }
  updatePlayer();
}

function speaker(open) {
  let a = new Audio();
  if (open) {
    a.crossOrigin = 'anonymous';
  }
  for (const e of ['play', 'pause', 'ended']) {
    a.addEventListener(e, () => {
      if (player.a !== a) {
        return;
      }
      player.on = !a.paused && !a.ended;
      updatePlayer();
    });
  }
  a.addEventListener('timeupdate', () => {
    if (player.a === a) {
      showProgress();
    }
  });
  a.addEventListener('playing', () => {
    if (player.a === a) {
      connectBeat();
    }
  });
  if (open) {
    a.addEventListener('error', () => {
      if (player.a !== a || !a.src) {
        return;
      }
      player.a = speaker(false);
      setVolume(volume);
      player.a.src = a.src;
      if (player.want) {
        player.a.play().catch(() => {
          player.note = 'Press play to listen.';
          updatePlayer();
        });
      }
    });
  }
  return a;
}

player.a = speaker(true);

// chrome can listen without touching the sound, everyone else goes through the meter
const beat = {
  raw: 0,
  hit: 0,
  level: 0,
  age: 9,
  idle: 1,
  spin: 0,
  next: 0,
  top: 0.03,
  peak: 0.02,
  slow: 0,
  avg: 0,
  wait: 0,
  rings: [
    [9, 0],
    [9, 0],
    [9, 0],
    [9, 0],
  ],
  tint: [0.5, 0.72, 1],
};
const ears = { ctx: null, bus: null, low: null, all: null, out: null, src: null, through: null, silent: 0, off: false };
const wave = new Float32Array(2048);
function startListening() {
  if (reducedMotion || ears.off) {
    return;
  }
  try {
    // iphones mute this with the ringer switch unless you set the type, older ones just play it normally
    if (navigator.audioSession) {
      navigator.audioSession.type = 'playback';
    } else if (touch && window.webkitAudioContext && !player.a.captureStream) {
      ears.off = true;
      return;
    }
    if (!ears.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) {
        return;
      }
      const x = (ears.ctx = new C());
      let f = x.createBiquadFilter();
      ears.bus = x.createGain();
      ears.low = x.createAnalyser();
      ears.all = x.createAnalyser();
      ears.low.fftSize = ears.all.fftSize = 2048;
      f.type = 'lowpass';
      f.frequency.value = 150;
      ears.bus.connect(ears.all);
      ears.bus.connect(f);
      f.connect(ears.low);
    }
    if (ears.ctx.state !== 'running') {
      ears.ctx.resume().then(() => {
        if (player.on) {
          connectBeat();
        }
      });
    }
  } catch (error) {
    ears.off = true;
    console.warn('No beat in this browser', error);
  }
}

function connectBeat() {
  const a = player.a;
  const x = ears.ctx;
  beat.top = 0.03;
  beat.peak = 0.02;
  beat.slow = beat.avg = 0;
  beat.wait = 0.2;
  if (!x || ears.off || x.state !== 'running' || !a.crossOrigin) {
    return;
  }
  try {
    if (a.captureStream) {
      ears.src?.disconnect();
      ears.src = x.createMediaStreamSource(a.captureStream());
      ears.src.connect(ears.bus);
    } else if (ears.through !== a) {
      ears.src = x.createMediaElementSource(a);
      ears.through = a;
      ears.out = x.createGain();
      ears.src.connect(ears.bus);
      ears.src.connect(ears.out);
      ears.out.connect(x.destination);
      setVolume(volume);
    }
  } catch (error) {
    ears.off = true;
    console.warn('No beat for this song', error);
  }
}

// no signal, so just play it normally
function newPlayer(open) {
  const old = player.a;
  const at = old.currentTime;
  ears.through = null;
  old.pause();
  player.a = speaker(open);
  setVolume(volume);
  player.a.src = old.src;
  player.a.currentTime = at;
}

function usePlainPlayer() {
  ears.off = true;
  newPlayer(false);
  if (player.want) {
    player.a.play().catch(() => {
      player.note = 'Press play to listen.';
      updatePlayer();
    });
  }
}

// iphones kill the audio when you leave the page and sometimes it never comes back
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || ears.through !== player.a || !touch) {
    return;
  }
  player.want = player.on = false;
  newPlayer(true);
  ears.ctx.close();
  ears.ctx = ears.src = null;
  updatePlayer();
});

const loudness = n => {
  n.getFloatTimeDomainData(wave);
  let t = 0;
  for (const v of wave) {
    t += v * v;
  }
  return Math.sqrt(t / wave.length);
};

const startThump = p => {
  beat.raw = p;
  beat.age = 0;
  beat.next = (beat.next + 1) % 4;
  beat.rings[beat.next] = [0, p];
};

// max 3 beats a second so it never strobes
function stepBeat(dt) {
  if (reducedMotion) {
    return;
  }
  let level = 0.12;
  const on = player.on && ears.src && !ears.off && ears.ctx.state === 'running';
  const now = on ? loudness(ears.all) : 0;
  if (player.on && ears.through === player.a) {
    ears.silent = now ? 0 : ears.silent + dt;
    if (ears.silent > 1.2) {
      usePlainPlayer();
    }
  }
  if (now > 1e-5 && (beat.wait -= dt) < 0) {
    const l = loudness(ears.low);
    beat.top = Math.max(beat.top * Math.exp(-dt * 0.12), now);
    beat.peak = Math.max(beat.peak * Math.exp(-dt * 0.12), l);
    level = (0.95 * now) / beat.top;
    const k = l / beat.peak;
    const rise = k - beat.slow;
    beat.slow += (k - beat.slow) * (1 - Math.exp(-dt * 12));
    beat.avg += (Math.max(0, rise) - beat.avg) * (1 - Math.exp(-dt * 1.5));
    if (rise > 0.1 && rise > beat.avg * 1.8 && beat.age > 0.4) {
      startThump(Math.min(1, 0.5 + rise * 0.8));
      beat.idle = 2.2;
    }
  }
  if ((beat.idle -= dt) < 0) {
    beat.idle = 4;
    startThump(0.36);
  }
  beat.raw *= Math.exp(-dt * 4);
  beat.hit += (beat.raw - beat.hit) * (1 - Math.exp(-dt * 18));
  beat.level += (level - beat.level) * (1 - Math.exp(-dt * 2.5));
  beat.age += dt;
  beat.spin = (beat.spin + dt * 0.15) % 6.2832;
  for (const q of beat.rings) {
    q[0] += dt;
  }
  const c = player.on && player.s ? genres[player.s.g].rgb : [0.5, 0.72, 1];
  let e = 1 - Math.exp(-dt);
  beat.tint = beat.tint.map((v, i) => v + (c[i] - v) * e);
}

const savedVolume = () => {
  return recall('galaxy-volume', 85);
};

let volume = savedVolume();
let loudest = volume || 85;
function setVolume(v) {
  volume = v;
  if (v) {
    loudest = v;
  }
  if (ears.through === player.a) {
    player.a.volume = 1;
    ears.out.gain.value = byId('vol').hidden ? 1 : (v / 100) ** 2;
  } else {
    player.a.volume = (v / 100) ** 2;
  }
  byId('vr').value = v;
  byId('vr').style.setProperty('--v', v + '%');
  byId('vm').replaceChildren(icon(v ? 'sound' : 'muted'));
  byId('vm').setAttribute('aria-label', v ? 'Mute' : 'Unmute');
  byId('vm').setAttribute('aria-pressed', !v);
}
const saveVolume = () => {
  store('galaxy-volume', volume);
};

byId('vr').oninput = () => setVolume(+byId('vr').value);
byId('vr').onchange = saveVolume;
byId('vm').onclick = () => {
  setVolume(volume ? 0 : loudest);
  saveVolume();
};

setVolume(volume);
if (Math.abs(player.a.volume - (volume / 100) ** 2) > 0.01) {
  byId('vol').hidden = true;
}

const togglePlay = artist => {
  if (!artist) {
    return;
  }
  if (player.on && player.s === artist) {
    pauseSong();
  } else if (player.s === artist && player.t) {
    startListening();
    player.want = true;
    player.a.play().catch(e => console.warn('Playback stopped', e));
  } else {
    playSong(artist);
  }
};

function updatePlayer() {
  const artist = currentArtist();
  if (artist) {
    const mine = player.s === artist;
    const on = mine && player.on;
    byId('pl').replaceChildren(icon(on ? 'pause' : 'play'));
    byId('pl').setAttribute('aria-label', on ? 'Pause' : 'Play a song');
    byId('now').children[1].textContent = mine && player.t ? player.t.trackName : genres[artist.g].n;
    showProgress();
  }
  byId('lb')?.update();
}

function showProgress() {
  const a = player.a;
  const part = player.s === currentArtist() && a.duration ? a.currentTime / a.duration : 0;
  byId('now').lastElementChild.style.width = part * 100 + '%';
}

function listenBox(artist) {
  const play = button('', () => togglePlay(artist), 'go with');
  const save = button(
    '',
    () => {
      toggleSaved(artist);
      box.update();
    },
    'with'
  );
  const song = element('div', { className: 'song' });
  const name = encodeURIComponent(artist.name);
  const box = element(
    'section',
    { id: 'lb' },
    element('p', { className: 'chips' }, play, save, shareButton(artist.name)),
    song,
    element(
      'p',
      { className: 'sm' },
      'Full songs: ',
      link('https://open.spotify.com/search/' + name, 'Spotify'),
      ' · ',
      link('https://music.youtube.com/search?q=' + name, 'YouTube Music'),
      ' · ',
      link('https://www.last.fm/music/' + name.replace(/%20/g, '+'), 'Last.fm')
    )
  );
  box.update = () => {
    const mine = player.s === artist;
    const on = mine && player.on;
    const saved = savedArtists().includes(artist.name);
    play.replaceChildren(icon(on ? 'pause' : 'play'), on ? 'Pause' : 'Play a song');
    save.replaceChildren(icon(saved ? 'saved' : 'save'), saved ? 'Saved' : 'Save');
    if (!mine || !player.t) {
      song.track = null;
      song.replaceChildren(...(mine && player.note ? [smallText(player.note)] : []));
    } else if (song.track !== player.t) {
      song.track = player.t;
      const t = player.t;
      song.replaceChildren(
        element('img', { src: t.artworkUrl100, alt: '', width: 56, height: 56 }),
        element(
          'div',
          {},
          element('b', { textContent: t.trackName }),
          smallText(link(t.trackViewUrl, 'Listen on Apple Music'), '. Preview courtesy of iTunes.')
        ),
        ...(songCache.get(artist).length > 1 ? [button('Next song', () => playSong(artist, 1))] : [])
      );
    }
  };
  box.update();
  return box;
}

// media keys and the buttons on a lock screen
if (navigator.mediaSession) {
  navigator.mediaSession.setActionHandler('play', () => togglePlay(player.s));
  navigator.mediaSession.setActionHandler('pause', pauseSong);
  navigator.mediaSession.setActionHandler('nexttrack', () => moreLike());
}

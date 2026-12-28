// Apple wants a link to the song next to every preview
const player = {
    a: null,
    s: null,
    t: null,
    on: false,
    want: false,
    note: '',
};
const songCache = new Map();

const loadJsonp = u =>
    new Promise((ok, no) => {
        const n = 'it' + Math.random().toString(36).slice(2);
        const c = element('script', {
            src: u + '&callback=' + n,
        });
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
    const d = await loadJsonp(
        'https://itunes.apple.com/search?' +
            new URLSearchParams({
                term: s.name,
                media: 'music',
                entity: 'song',
                attribute: 'artistTerm',
                limit: 30,
            }),
    );
    let k = lettersOnly(s.name);
    const l = d.results.filter(x => x.previewUrl);
    const own = l.filter(x => lettersOnly(x.artistName) === k);
    const w = own.length
        ? own
        : l.filter(x =>
              x.artistName
                  .split(/ & |, | x | feat\.? /i)
                  .some(n => lettersOnly(n) === k),
          );
    songCache.set(s, w);
    return w;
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
    player.note = 'Finding a song…';
    player.t = null;
    updatePlayer();
    let l;
    try {
        l = await findSongs(artist);
    } catch (error) {
        console.warn(error);
        if (player.s === artist) {
            player.note =
                'Apple Music isn’t answering right now. Try again in a minute.';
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
    const a = new Audio();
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
    power: 0,
    idle: 1,
    spin: 0,
    run: 0,
    next: 0,
    top: 0.03,
    peak: 0.02,
    slow: 0,
    avg: 0,
    rings: [
        [-9e3, 0],
        [-9e3, 0],
        [-9e3, 0],
        [-9e3, 0],
    ],
    tint: [0.5, 0.72, 1],
};
let ears = {
    ctx: null,
    bus: null,
    low: null,
    all: null,
    out: null,
    src: null,
    through: null,
    silent: 0,
    off: false,
};
const wave = new Float32Array(2048);

function startListening() {
    if (reducedMotion || ears.off) {
        return;
    }
    try {
        // iphones mute this with the ringer switch unless you set the type, older ones just play it normally
        if (navigator.audioSession) {
            navigator.audioSession.type = 'playback';
        } else if (
            touch &&
            window.webkitAudioContext &&
            !player.a.captureStream
        ) {
            ears.off = true;
            return;
        }
        if (!ears.ctx) {
            const C = window.AudioContext || window.webkitAudioContext;
            if (!C) {
                return;
            }
            const x = (ears.ctx = new C());
            const f = x.createBiquadFilter();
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
    let x = ears.ctx;
    beat.top = 0.03;
    beat.peak = 0.02;
    beat.slow = beat.avg = 0;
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
    beat.raw = beat.power = p;
    beat.age = 0;
    beat.next = (beat.next + 1) % 4;
    beat.rings[beat.next] = [30, p * 0.95];
};

// max 3 beats a second so it never strobes
function stepBeat(dt) {
    if (reducedMotion) {
        return;
    }
    let level = 0.12;
    const on =
        player.on && ears.src && !ears.off && ears.ctx.state === 'running';
    const now = on ? loudness(ears.all) : 0;
    if (player.on && ears.through === player.a) {
        ears.silent = now ? 0 : ears.silent + dt;
        if (ears.silent > 1.2) {
            usePlainPlayer();
        }
    }
    if (now > 1e-5) {
        const l = loudness(ears.low);
        beat.top = Math.max(beat.top * Math.exp(-dt * 0.12), now);
        beat.peak = Math.max(beat.peak * Math.exp(-dt * 0.12), l);
        level = (0.95 * now) / beat.top;
        const k = l / beat.peak;
        const rise = k - beat.slow;
        beat.slow += (k - beat.slow) * (1 - Math.exp(-dt * 12));
        beat.avg += (Math.max(0, rise) - beat.avg) * (1 - Math.exp(-dt * 1.5));
        if (rise > 0.1 && rise > beat.avg * 1.8 && beat.age > 0.34) {
            startThump(Math.min(1, 0.5 + rise * 0.8));
            beat.idle = 2.2;
        }
    }
    if ((beat.idle -= dt) < 0) {
        beat.idle = 2.8;
        startThump(0.36);
    }
    beat.raw *= Math.exp(-dt * 5);
    beat.hit += (beat.raw - beat.hit) * (1 - Math.exp(-dt * 26));
    beat.level +=
        (level - beat.level) *
        (1 - Math.exp(-dt * (level > beat.level ? 11 : 4)));
    beat.age += dt;
    beat.spin = (beat.spin + dt * (0.55 + 1.1 * beat.level)) % 6.2832;
    beat.run += dt * (1 + 2.4 * beat.level);
    for (const q of beat.rings) {
        q[0] += dt * 760;
    }
    const c = player.on && player.s ? genres[player.s.g].rgb : [0.5, 0.72, 1];
    const e = 1 - Math.exp(-dt * 1.5);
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
    byId('vol').classList.toggle('quiet', !v);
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
    let c = currentArtist();
    const b = byId('pl');
    const mineNow = c && player.s === c;
    if (b) {
        b.disabled = !c;
        b.textContent = mineNow && player.on ? 'Pause' : 'Play a song';
    }
    let x = byId('lb');
    if (!x) {
        return;
    }
    const artist = x.star;
    const isPlaying = player.s === artist;
    x.replaceChildren(
        element(
            'div',
            {
                className: 'chips',
            },
            element('button', {
                className: 'go',
                textContent: isPlaying && player.on ? 'Pause' : 'Play a song',
                onclick: () => togglePlay(artist),
            }),
            ...(isPlaying && player.t && songCache.get(artist).length > 1
                ? [
                      element('button', {
                          textContent: 'Another song',
                          onclick: () => playSong(artist, 1),
                      }),
                  ]
                : []),
        ),
        ...(isPlaying && player.t
            ? [
                  element(
                      'p',
                      {
                          style: 'margin-top:8px',
                      },
                      element('b', {
                          textContent: player.t.trackName,
                      }),
                  ),
                  element(
                      'p',
                      {
                          className: 'sm mut',
                      },
                      element('a', {
                          href: player.t.trackViewUrl,
                          target: '_blank',
                          rel: 'noopener',
                          textContent: 'Listen on Apple Music',
                      }),
                      '. Preview courtesy of iTunes.',
                  ),
              ]
            : isPlaying && player.note
              ? [
                    element('p', {
                        className: 'sm mut',
                        style: 'margin-top:8px',
                        textContent: player.note,
                    }),
                ]
              : []),
        element(
            'p',
            {
                className: 'sm',
                style: 'margin-top:8px',
            },
            'Full songs: ',
            element('a', {
                href:
                    'https://open.spotify.com/search/' +
                    encodeURIComponent(artist.name),
                target: '_blank',
                rel: 'noopener',
                textContent: 'Spotify',
            }),
            ' · ',
            element('a', {
                href:
                    'https://music.youtube.com/search?q=' +
                    encodeURIComponent(artist.name),
                target: '_blank',
                rel: 'noopener',
                textContent: 'YouTube Music',
            }),
            ' · ',
            element('a', {
                href:
                    'https://www.last.fm/music/' +
                    encodeURIComponent(artist.name).replace(/%20/g, '+'),
                target: '_blank',
                rel: 'noopener',
                textContent: 'Last.fm',
            }),
        ),
    );
}
const listenBox = s => {
    let section = element('section', {
        id: 'lb',
    });
    section.star = s;
    return section;
};

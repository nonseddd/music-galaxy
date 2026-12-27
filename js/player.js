// Apple wants a link to the song next to every preview
const player = {
    a: new Audio(),
    s: null,
    t: null,
    on: false,
    want: false,
    note: '',
};
let songCache = new Map();
const loadJsonp = u =>
    new Promise((ok, no) => {
        let n = 'it' + Math.random().toString(36).slice(2);
        let c = element('script', {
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
    const k = lettersOnly(s.name);
    const l = d.results.filter(x => x.previewUrl);
    const own = l.filter(x => lettersOnly(x.artistName) === k);
    let w = own.length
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

for (const e of ['play', 'pause', 'ended']) {
    player.a.addEventListener(e, () => {
        player.on = !player.a.paused && !player.a.ended;
        updatePlayer();
    });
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
    player.a.volume = (v / 100) ** 2;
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
        player.want = true;
        player.a.play().catch(e => console.warn('Playback stopped', e));
    } else {
        playSong(artist);
    }
};

function updatePlayer() {
    const c = currentArtist();
    const b = byId('pl');
    const mineNow = c && player.s === c;
    if (b) {
        b.disabled = !c;
        b.textContent = mineNow && player.on ? 'Pause' : 'Play a song';
    }
    const x = byId('lb');
    if (!x) {
        return;
    }
    const artist = x.star;
    let isPlaying = player.s === artist;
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
    const section = element('section', {
        id: 'lb',
    });
    section.star = s;
    return section;
};


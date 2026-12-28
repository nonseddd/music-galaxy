const soundBars = (f, o) =>
  element(
    'div',
    {},
    ...soundAxes.map((a, k) => {
      const i = element('i');
      i.style.left = (f[k] + 10) * 5 + '%';
      const j = o ? [element('i')] : [];
      if (o) {
        j[0].style.left = (o[k] + 10) * 5 + '%';
        j[0].style.background = friendColor;
      }
      const hi = o ? f[k] + o[k] >= 0 : f[k] >= 0;
      let L = element(hi ? 'span' : 'b', {
        textContent: a[0],
      });
      const R = element(hi ? 'b' : 'span', {
        textContent: a[1],
      });
      return element(
        'div',
        {},
        element(
          'div',
          {
            className: 'row',
          },
          element('span', {}, L),
          element('span', {}, R),
        ),
        element(
          'div',
          {
            className: 'tr',
          },
          i,
          ...j,
        ),
      );
    }),
  );
const artistChips = l =>
  element(
    'div',
    {
      className: 'chips',
    },
    ...l.map(artist =>
      element('button', {
        textContent: artist.name,
        onclick: () => showArtist(artist),
      }),
    ),
  );

function showPanel(...k) {
  updateCompareButton();
  byId('body').replaceChildren(...k);
  byId('pane').classList.remove('shut');
  byId('pane').scrollTop = 0;
  document.body.classList.add('up');
  shiftView();
}

function closePanel() {
  byId('pane').classList.add('shut');
  document.body.classList.remove('up');
  selectedArtist = null;
  currentTrip = null;
  shiftView();
  updateDock();
}

function shiftView() {
  let o = !byId('pane').classList.contains('shut');
  shiftGoal = [o && isWideScreen() ? -360 / innerWidth : 0, o && !isWideScreen() ? 0.44 : 0];
}

let shiftGoal = [0, 0];

function showArtist(artist, t = true) {
  selectedArtist = artist;
  lastStar = artist;
  currentTrip = null;
  if (travelled[travelled.length - 1] !== artist) {
    travelled.push(artist);
    if (travelled.length > 40) {
      travelled.shift();
    }
  }
  if (t) {
    flyTo(
      {
        on: artist,
        l: Math.min(camera.l, Math.log(48)),
      },
      Math.hypot(worldX(artist) - camera.x, worldY(artist) - camera.y) > 200 ? 2.8 : 1.3,
    );
  }
  const genre = genres[artist.g];
  const mine = homeStar && homeStar.list.includes(artist);
  const L = listenBox(artist);
  showPanel(
    element('h2', {
      textContent: artist.name,
    }),
    element(
      'p',
      {
        className: 'chips',
        style: 'margin-top:8px',
      },
      element('button', {
        textContent: genre.n,
        onclick: () => showGenre(artist.g),
      }),
      ...(artist.m >= 0 && normalize(genre.m[artist.m]) !== normalize(genre.n)
        ? [
            element('button', {
              textContent: capitalize(genre.m[artist.m]),
              onclick: () => showScene(artist.g, artist.m),
            }),
          ]
        : []),
    ),
    L,
    element(
      'section',
      {},
      element('button', {
        textContent: mine ? 'Remove from my star' : 'Add to my star',
        onclick: () => {
          toggleArtist(artist);
          showArtist(artist, false);
        },
      }),
      ...(mine
        ? [
            element('p', {
              className: 'sm mut',
              style: 'margin-top:6px',
              textContent: 'In your listening.',
            }),
          ]
        : []),
    ),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Similar artists',
      }),
      artistChips(similarArtists([[artist, 1]], 8)),
    ),
    element(
      'details',
      {},
      element('summary', {
        textContent: 'How they sound',
      }),
      soundBars(soundOf(artist)),
      element('p', {
        className: 'sm mut',
        style: 'margin-top:10px',
        textContent:
          artist.n > 0
            ? `Based on ${artist.n} song${artist.n > 1 ? 's' : ''}.`
            : artist.n < 0
              ? 'Newer artist, placed by genre. These scores are estimates.'
              : 'Estimated from genre tags.',
      }),
    ),
  );
  remember('s' + artist.i, () => showArtist(artist));
  if (player.want && player.s !== artist && true) {
    playSong(artist);
  }
}

const expandableChips = (l, n = 8, step = 40) => {
  let c = artistChips(l.slice(0, n));
  const b = element('div', {}, c);
  if (l.length > n) {
    const button = element('button', {
      textContent: 'Show more',
      style: 'margin-top:8px',
      onclick: () => {
        let a = c.childElementCount;
        c.append(...artistChips(l.slice(a, a + step)).children);
        if (c.childElementCount >= l.length) {
          button.remove();
        }
      },
    });
    b.append(button);
  }
  return b;
};
const breadcrumb = (...k) =>
  element(
    'p',
    {
      className: 'mut',
      style: 'margin-top:6px',
    },
    ...k,
  );
function showGenre(i, t = true) {
  selectedArtist = null;
  currentTrip = null;
  remember('g' + i, () => showGenre(i));
  let genre = genres[i];
  const members = artistsByGenre[i];
  if (t) {
    flyTo(
      {
        x: genre.x,
        y: genre.y,
        l: Math.log(genre.r * 3.2),
      },
      2.4,
    );
  }
  const nb = genres
    .map((_, c) => [c === i ? 0 : genreLink(c, i) / Math.sqrt(genreSizes[c]), c])
    .filter(x => x[0] > 0.05)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 5);
  const pi = genre.p.map(n => [n, byName.get(normalize(n))]);
  showPanel(
    element('h2', {
      textContent: genre.n,
    }),
    breadcrumb(arms[genre.a] + ' arm, ' + members.length.toLocaleString() + ' artists'),
    element('p', {
      style: 'margin-top:12px',
      textContent: genre.d,
    }),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Where it began',
      }),
      element('p', {
        textContent: genre.o,
      }),
    ),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Pioneers',
      }),
      element(
        'div',
        {
          className: 'chips',
        },
        ...pi.map(([n, artist]) =>
          artist
            ? element('button', {
                textContent: n,
                onclick: () => showArtist(artist),
              })
            : element('span', {
                className: 'off',
                title: 'Not on the map yet',
                textContent: n,
              }),
        ),
      ),
    ),
    wikiSection([genre.wt]),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Best known here',
      }),
      expandableChips(members),
    ),
    ...(genre.m.length
      ? [
          element(
            'section',
            {},
            element('h3', {
              textContent: 'Smaller scenes',
            }),
            ...genre.m.map((m, k) =>
              element(
                'button',
                {
                  className: 'trip',
                  onclick: () => showScene(i, k),
                },
                element('b', {
                  textContent: capitalize(m),
                }),
                element('span', {
                  textContent: members
                    .filter(s => s.m === k)
                    .slice(0, 3)
                    .map(s => s.name)
                    .join(', '),
                }),
              ),
            ),
          ),
        ]
      : []),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Hidden gems',
      }),
      artistChips(
        members
          .filter(artist => artist.fame >= 20 && artist.fame <= 42)
          .sort((a, b) => ((a.i * 7919) % 997) - ((b.i * 7919) % 997))
          .slice(0, 6),
      ),
    ),
    ...(nb.length
      ? [
          element(
            'section',
            {},
            element('h3', {
              textContent: 'Shares artists with',
            }),
            element(
              'div',
              {
                className: 'chips',
              },
              ...nb.map(x =>
                element('button', {
                  textContent: genres[x[1]].n,
                  onclick: () => showGenre(x[1]),
                }),
              ),
            ),
          ),
        ]
      : []),
  );
}

function showScene(i, k, t = true) {
  selectedArtist = null;
  currentTrip = null;
  remember('m' + i + '_' + k, () => showScene(i, k));
  const genre = genres[i];
  const l = artistsByGenre[i].filter(s => s.m === k);
  const m = genre.m[k];
  if (t) {
    flyTo(
      {
        on: {
          g: i,
          ox: genre.ml[k * 2] * 0.8,
          oy: genre.ml[k * 2 + 1] * 0.8,
        },
        l: Math.log(Math.max(42, genre.r * 0.9)),
      },
      1.7,
    );
  }
  showPanel(
    element('h2', {
      textContent: capitalize(m),
    }),
    element(
      'p',
      {
        className: 'chips',
        style: 'margin-top:8px',
      },
      element('button', {
        textContent: 'Part of ' + genre.n,
        onclick: () => showGenre(i),
      }),
    ),
    wikiSection([capitalize(m), capitalize(m) + ' (music)', capitalize(m) + ' music', capitalize(m.replace(/hip hop/, 'hip-hop'))]),
    element(
      'section',
      {},
      element('h3', {
        textContent: l.length.toLocaleString() + ' artists',
      }),
      expandableChips(l, 24),
    ),
  );
}

const importHint = () =>
  element(
    'p',
    {
      className: 'sm mut',
      style: 'margin-top:8px',
    },
    'Use Last.fm or Spotify? ',
    element('a', {
      href: 'https://listenbrainz.org/settings/import/',
      target: '_blank',
      rel: 'noopener',
      textContent: 'Import your history to ListenBrainz',
    }),
    ', free.',
  );

function showMyStar(msg = '') {
  selectedArtist = null;
  remember('me', () => {
    if (homeStar) {
      flyTo(
        {
          on: homeStar,
          l: Math.log(88),
        },
        2.2,
      );
    }
    showMyStar();
  });
  const t = listener.sets[listener.i];
  if (!homeStar) {
    showPanel(
      element('h2', {
        textContent: 'Find your star',
      }),
      element('p', {
        style: 'margin:10px 0 14px',
        textContent: 'Type your username and jump to where your music lives.',
      }),
      ...usernameForm(msg),
      importHint(),
      element(
        'section',
        {},
        element('h3', {
          textContent: 'Or build one by hand',
        }),
        element('p', {
          textContent: 'Search for artists you love and press “Add to my star”. Your star appears after the first one.',
        }),
      ),
    );
    return;
  }
  const genre = genres[homeStar.g];
  let J = suggestTrips(t);
  showPanel(
    element('h2', {
      textContent: listener.user ? listener.user + '’s star' : 'Your star',
    }),
    element('p', {
      style: 'margin-top:8px',
      textContent: `Home is ${genre.n}, on the ${arms[genre.a]} arm.`,
    }),
    ...(listener.sets.length > 1
      ? [
          element(
            'div',
            {
              className: 'seg',
            },
            ...listener.sets.map((s, i) => {
              let button = element('button', {
                textContent: s.label,
                onclick: () => {
                  selectSet(i);
                  currentTrip = null;
                  flyTo(
                    {
                      on: homeStar,
                      l: Math.log(88),
                    },
                    3,
                  );
                  showMyStar();
                },
              });
              if (s.part != null) {
                button.append(
                  element('span', {
                    id: 'part',
                    className: 'mut',
                    textContent: ` ${s.part}%`,
                  }),
                );
              }
              button.setAttribute('aria-pressed', i === listener.i);
              return button;
            }),
          ),
        ]
      : []),
    ...(t.note
      ? [
          element('p', {
            id: 'sn',
            className: 'sm mut',
            style: 'margin-top:8px',
            textContent: t.note,
          }),
        ]
      : []),
    element('button', {
      className: 'go',
      style: 'margin-top:14px',
      textContent: listener.user ? 'Share this star' : 'Share my star',
      onclick: showShareCard,
    }),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Go somewhere new',
      }),
      ...J.map(j =>
        element(
          'button',
          {
            className: 'trip',
            onclick: () => {
              let from = homeStar;
              showArtist(j.a);
              currentTrip = {
                from,
                to: j.a,
              };
            },
          },
          element('b', {
            textContent: genres[j.c].n,
          }),
          element('span', {
            textContent: 'Start with ' + j.a.name,
          }),
        ),
      ),
    ),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Compare with a friend',
      }),
      element('p', {
        style: 'margin-bottom:10px',
        textContent: 'See both stars, what you share, and what to send each other.',
      }),
      ...friendForm(),
    ),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'More like your artists',
      }),
      artistChips(similarArtists(t.list, 8)),
    ),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Your sound',
      }),
      soundBars(homeStar.f),
    ),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Where you listen',
      }),
      ...homeStar.share.slice(0, 5).map(([c, w]) =>
        element(
          'div',
          {
            className: 'row',
          },
          element('b', {
            textContent: genres[c].n,
          }),
          element('span', {
            textContent: Math.round(w * 100) + '%',
          }),
        ),
      ),
    ),
    element(
      'section',
      {},
      element('h3', {
        textContent: 'Your artists',
      }),
      artistChips(homeStar.list.slice(0, 24)),
    ),
    element(
      'section',
      {},
      element('h3', {
        textContent: listener.user ? 'Look up someone else' : 'Use your listening history',
      }),
      ...usernameForm(msg),
      importHint(),
    ),
  );
}

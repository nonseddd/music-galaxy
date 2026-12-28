// how many letters are wrong, gives up once it's past the limit
function typos(a, b, limit) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    if (Math.min(...next) > limit) {
      return limit + 1;
    }
    row = next;
  }
  return row[b.length];
}

function matchArtists(text, n) {
  const q = searchKey(text) || normalize(text);
  if (!q) {
    return [];
  }
  const word = ' ' + normalize(text);
  const best = [];
  const add = (score, artist) => {
    if (best.length < n || score > best[best.length - 1][0]) {
      best.push([score, artist]);
      best.sort((x, y) => y[0] - x[0]);
      best.length = Math.min(best.length, n);
    }
  };
  for (const artist of artists) {
    const k = artist.key;
    if (k.includes(q)) {
      const start = k.startsWith(q) || k.startsWith('the' + q);
      add(artist.fame + (k === q ? 300 : start ? 30 : artist.s.includes(word) ? 20 : 0), artist);
    }
  }
  const renamed = byName.get(renamedArtists[normalize(text)]);
  if (renamed) {
    add(500, renamed);
  }
  // nobody well known, so maybe it's spelled wrong
  if (q.length > 3 && (!best.length || best[0][0] < 80)) {
    const limit = q.length > 6 ? 2 : 1;
    for (const artist of artists) {
      const k = artist.key;
      if (Math.abs(k.length - q.length) <= limit) {
        const wrong = typos(q, k, limit);
        if (wrong && wrong <= limit) {
          add(artist.fame - wrong * 25, artist);
        }
      }
    }
  }
  return best.map(x => x[1]);
}

const artistResult = (artist, open) => ({ name: artist.name, note: genres[artist.g].n, open: () => open(artist) });

function searchAll(text) {
  const q = searchKey(text);
  if (!q) {
    return [...new Set(travelled)]
      .slice(-5)
      .reverse()
      .map(artist => artistResult(artist, showArtist));
  }
  const found = genres
    .map((genre, i) => ({ name: genre.n, note: arms[genre.a] + ' genre', open: () => showGenre(i) }))
    .filter(x => searchKey(x.name).includes(q))
    .slice(0, 3);
  const scenes = genres.flatMap((genre, i) =>
    genre.m
      .map((m, k) => ({ name: capitalize(m), note: 'in ' + genre.n, open: () => showScene(i, k), key: searchKey(m) }))
      .filter(x => x.key.includes(q) && !found.some(y => searchKey(y.name) === x.key))
  );
  const people = matchArtists(text, 8);
  const exact = people[0]?.key === q ? 1 : 0;
  const show = l => l.map(artist => artistResult(artist, showArtist));
  return [
    ...show(people.slice(0, exact)),
    ...found,
    ...scenes.filter(x => x.key === q),
    ...show(people.slice(exact)),
    ...scenes.filter(x => x.key !== q).slice(0, 3),
  ];
}

function searchBox(input, box, find) {
  let picked = -1;
  const close = () => {
    box.replaceChildren();
    input.setAttribute('aria-expanded', false);
  };
  box.close = close;
  const show = () => {
    picked = -1;
    const found = find(input.value);
    input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-expanded', found.length > 0);
    box.replaceChildren(
      ...found.map((x, i) => {
        const row = element(
          'button',
          {
            type: 'button',
            id: box.id + i,
            tabIndex: -1,
            onclick: () => {
              input.value = '';
              input.blur();
              close();
              x.open();
            },
          },
          element('b', { textContent: x.name }),
          element('span', { textContent: x.note })
        );
        row.setAttribute('role', 'option');
        return row;
      })
    );
    if (!found.length && input.value.trim() && artists.length) {
      box.append(smallText('Nobody by that name. Check the spelling, or they may be too new or too small for this map.'));
    }
  };
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-controls', box.id);
  input.setAttribute('aria-expanded', false);
  box.setAttribute('role', 'listbox');
  input.oninput = input.onfocus = show;
  input.onkeydown = event => {
    const rows = [...box.querySelectorAll('button')];
    if (event.key === 'Enter' && rows.length) {
      event.preventDefault();
      rows[Math.max(0, picked)].click();
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      close();
      input.blur();
    } else if (rows.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      rows[picked]?.classList.remove('picked');
      picked =
        (picked + (event.key === 'ArrowDown' ? 1 : -1) + rows.length + (picked < 0 && event.key === 'ArrowUp' ? 1 : 0)) %
        rows.length;
      rows[picked].classList.add('picked');
      rows[picked].scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', rows[picked].id);
    }
  };
}

addEventListener('pointerdown', event => {
  for (const box of document.querySelectorAll('.hits')) {
    if (!box.parentElement.contains(event.target)) {
      box.close();
    }
  }
});

searchBox(byId('q'), byId('hits'), searchAll);
searchBox(byId('first'), byId('fh'), text => matchArtists(text, 5).map(artist => artistResult(artist, startAtArtist)));

byId('s').onsubmit = async event => {
  event.preventDefault();
  if (!(await starsLoaded())) {
    return;
  }
  const [artist] = matchArtists(byId('first').value, 1);
  if (artist) {
    startAtArtist(artist);
  } else {
    showStatus(
      byId('first').value.trim()
        ? 'That artist isn’t in the galaxy yet. Try another.'
        : 'Type an artist first, or just look around.'
    );
  }
};

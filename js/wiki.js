// who people are, from Wikipedia
const musicWords =
  /\b(music|musical|musician|genre|rap|rapper|hip[- ]hop|rock|metal|jazz|punk|pop|song|songwriter|singer|vocalist|band|group|duo|trio|dance|techno|house|folk|blues|electronic|dj|producer|composer|orchestra|choir|pianist|guitarist|drummer|violinist)\b/i;
const wikiPages = new Map();

function askWikipedia(titles) {
  const key = titles.join('|');
  if (!wikiPages.has(key)) {
    const question = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: 2,
      origin: '*',
      redirects: 1,
      prop: 'extracts|description|pageimages|info|pageprops',
      ppprop: 'wikibase_item',
      exintro: 1,
      explaintext: 1,
      exlimit: 'max',
      piprop: 'thumbnail',
      pilimit: 'max',
      pithumbsize: 240,
      inprop: 'url',
      titles: key,
    });
    const answer = fetch('https://en.wikipedia.org/w/api.php?' + question)
      .then(r => r.json())
      .then(j => j.query)
      .catch(error => {
        console.warn('Wikipedia did not answer', error);
        wikiPages.delete(key);
      });
    wikiPages.set(key, answer);
  }
  return wikiPages.get(key);
}

// the first title that is really about music
async function findWikiPage(titles) {
  const answer = await askWikipedia(titles);
  if (!answer?.pages) {
    return null;
  }
  const moved = new Map([...(answer.normalized || []), ...(answer.redirects || [])].map(x => [x.from, x.to]));
  for (let title of titles) {
    while (moved.has(title)) {
      title = moved.get(title);
    }
    const page = answer.pages.find(x => x.title === title && !x.missing);
    if (page && musicWords.test(page.description || page.extract?.slice(0, 200)) && !/same term/.test(page.description)) {
      return page;
    }
  }
  return null;
}

const firstSentences = (text, n) => {
  const cut = text.replace(/\s+/g, ' ').match(/.*?[a-z0-9)”"’]{2}[.!?](?= [A-Z“"]|$)/g) || [text];
  return cut.slice(0, n).join('').trim();
};

const wikiText = page => [
  element('p', { textContent: firstSentences(page.extract || '', 3) }),
  smallText(
    link(page.fullurl, 'Read more on Wikipedia'),
    ' · ',
    link('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA')
  ),
];

function wikiSection(titles) {
  const box = element('section', { hidden: true });
  findWikiPage(titles).then(page => {
    if (page) {
      box.hidden = false;
      box.append(element('h3', { textContent: 'From Wikipedia' }), ...wikiText(page));
    }
  });
  return box;
}

const artistTitles = artist => {
  let kinds = ['singer', 'musician', 'band', 'group', 'rapper', 'DJ', 'duo', 'composer'];
  const arm = arms[genres[artist.g].a];
  if (arm === 'Hip-hop') {
    kinds = ['rapper', ...kinds];
  } else if (arm === 'Rock' || arm === 'Heavy') {
    kinds = ['band', ...kinds];
  }
  return [artist.name, ...new Set(kinds.map(k => `${artist.name} (${k})`))];
};

// fills in the picture and one-line description at the top too
function aboutArtist(artist) {
  const box = element('section', { hidden: true });
  findWikiPage(artistTitles(artist)).then(page => {
    if (!page || selectedArtist !== artist) {
      return;
    }
    if (page.description) {
      byId('sub').textContent = capitalize(page.description);
    }
    if (page.thumbnail) {
      byId('face').replaceChildren(element('img', { src: page.thumbnail.source, alt: '' }));
    }
    box.hidden = false;
    box.append(element('h3', { textContent: 'About' }), ...wikiText(page));
  });
  return box;
}

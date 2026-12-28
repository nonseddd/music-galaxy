// who gets played in the same sitting, from real ListenBrainz listeners
const musicbrainzIds = new Map();
const fanRequests = new Map();
const fanPicks = new Map();

// Wikidata knows the id of anyone with a Wikipedia page
async function musicbrainzId(artist) {
  if (musicbrainzIds.has(artist)) {
    return musicbrainzIds.get(artist);
  }
  const page = await findWikiPage(artistTitles(artist));
  if (!page?.pageprops) {
    return null;
  }
  const question = new URLSearchParams({
    action: 'wbgetclaims',
    format: 'json',
    origin: '*',
    property: 'P434',
    entity: page.pageprops.wikibase_item,
  });
  const { claims } = await (await fetch('https://www.wikidata.org/w/api.php?' + question)).json();
  return claims?.P434?.[0].mainsnak.datavalue?.value;
}

async function askListeners(artist) {
  const id = await musicbrainzId(artist);
  if (!id) {
    return;
  }
  const question = new URLSearchParams({
    artist_mbids: id,
    algorithm: 'session_based_days_7500_session_300_contribution_5_threshold_10_limit_100_filter_True_skip_30',
  });
  const r = await fetch('https://labs.api.listenbrainz.org/similar-artists/json?' + question);
  if (!r.ok) {
    return;
  }
  // listeners play the big names next to everything, so tags and fame have a say too
  const nudges = new Map(tweaksFor(artist));
  const scores = new Map();
  for (const { name, score } of await r.json()) {
    const other = findArtist(name);
    if (other && other !== artist) {
      const nudge = Math.max(0, 1 + 4 * (nudges.get(other) || 0));
      scores.set(other, score * (0.1 + likeness(artist, other)) * Math.exp(-other.fame / 40) * nudge);
    }
  }
  if (scores.size) {
    fanPicks.set(
      artist,
      [...scores]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 24)
        .map(x => x[0])
    );
  }
}

function loadFans(artist) {
  if (!fanRequests.has(artist)) {
    fanRequests.set(
      artist,
      askListeners(artist).catch(error => {
        console.warn('No listeners for ' + artist.name, error);
        fanRequests.delete(artist);
      })
    );
  }
  return fanRequests.get(artist);
}

const bestMatches = artist => [...new Set([...(fanPicks.get(artist) || []), ...similarArtists([[artist, 1]], 24)])];

// shows the tag matches right away, then swaps in the better list unless you're already in it
function similarSection(artist) {
  let list = expandableChips(bestMatches(artist));
  let touched = false;
  const box = section('Similar artists', list);
  box.onpointerdown = box.onfocusin = () => (touched = true);
  if (!fanPicks.has(artist)) {
    loadFans(artist).then(() => {
      if (fanPicks.has(artist) && !touched) {
        const better = expandableChips(bestMatches(artist));
        better.className = 'fade';
        list.replaceWith(better);
        list = better;
      }
    });
  }
  return box;
}

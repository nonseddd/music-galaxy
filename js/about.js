// the How it works page
function showAbout() {
  selectedArtist = null;
  const scenes = genres.reduce((a, q) => a + q.m.length, 0);
  showPanel(
    { title: 'How it works', sub: num(artists.length) + ' artists, ' + genres.length + ' genres' },
    ...[
      [
        'Arms and genres',
        `The ${arms.length} arms are the big kinds of music. Each cluster on them is a genre, and those split into ${num(scenes)} smaller scenes when you zoom in.`,
      ],
      [
        'Where things are',
        'Genres with more famous artists sit closer to the pulsar in the middle. Inside a genre, the best-known artists are near its center.',
      ],
      ['Your star', 'It sits in the genre you play the most. The lines go to your artists, and brighter means more plays.'],
      [
        'Through the years',
        'One star for every year you’ve been listening, joined up in order. It’s under My star. The first time takes a minute, because it reads every play.',
      ],
      [
        'Everything you’ve played',
        'Also under My star. It lights up every artist you’ve ever played and dims the rest, so you can see where you’ve been and where you haven’t.',
      ],
      [
        'Paths',
        'Pick two artists and it hops between genres that have artists in common. It picks ones who sound alike and share tags, so every step is small.',
      ],
      ['The pulsar', 'It beats along with whatever is playing, and takes on the color of that genre.'],
      [
        'Similar artists',
        'Who gets played together by people on ListenBrainz, mixed with shared genre tags and how the songs sound. Small artists only have tags and sound.',
      ],
      [
        'Comparing stars',
        'The match is 60% how much your genres overlap (nearby genres count a little), 25% the artists you share, and 15% how your music sounds.',
      ],
      ['Song previews', 'They come from Apple’s public search and last 30 seconds. Each one links to the full song.'],
      [
        'What’s missing',
        'Genres and popularity are mostly from about 2021. Newer artists were added after that, and their fame is an estimate.',
      ],
      [
        'Credits',
        'Artist data is from Spotify, through public research datasets. Pictures and descriptions of artists are from Wikipedia. Listening data comes from ListenBrainz.',
      ],
    ].map(([title, text]) => section(title, element('p', { textContent: text }))),
    ...(touch
      ? []
      : [section('Keys', element('p', { textContent: 'Press / to search, space to play or pause, and Esc to close this.' }))])
  );
  remember({ page: 'about' });
}

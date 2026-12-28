# Music galaxy

![The galaxy, with a genre on every arm](img/preview.jpg)

https://nonseddd.github.io/music-galaxy/

A map of about 100,000 artists. Every artist is a star, every genre is a cluster, and the big genres are the arms.
Type an artist you like and you land on their star, with similar music around it.
There's a pulsar in the middle that beats along with whatever song is playing.

You can also make a path from any artist to any other. It goes one similar artist at a time,
like Drake, JAY-Z, Beastie Boys, Fort Minor, CKY, Pantera, Metallica.

I had AI compile all the artists and genres and organize them.

If you have a [ListenBrainz](https://listenbrainz.org) account, type your username to see where your listening puts you.
You can compare your star with a friend's, save a picture of it, and see how it moved through the years.
There's also a page that lights up every artist you've ever played.
Last.fm and Spotify users can [import their history](https://listenbrainz.org/settings/import/) first.

## Running it

Open `index.html`. There is nothing to install or build.

## Data

- Artists, genres and sound scores come from public Spotify datasets from 2021, so newer artists were added separately.
- Listening history comes from ListenBrainz.
- Song previews come from the iTunes Search API, courtesy of iTunes.
- Genre summaries come from Wikipedia.

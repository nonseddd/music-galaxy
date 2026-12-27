const byId = (i) => document.getElementById(i)

const element = (t, p = {}, ...k) => {
  let e = Object.assign(document.createElement(t), p)
  e.append(...k)
  return e
}


let config = window.GALAXY || {}
const lastfmKey = (config.lastfmKey || '').trim()
const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches
const armColors = [
  '#ff9ec4',
  '#ffb27a',
  '#ffd76b',
  '#6fd3ff',
  '#cfe3ff',
  '#a9dba0',
  '#ff8f7d',
  '#e2607a',
  '#ff9b4d',
  '#7fe0c8',
  '#8fb4ff',
  '#c9a6ff',
]
const soundAxes = [
  ['Chill', 'Intense'],
  ['Underground', 'Mainstream'],
  ['Sad', 'Happy'],
  ['Acoustic', 'Electric'],
  ['For listening', 'For dancing'],
  ['Vocal', 'Instrumental'],
]
const hexToRgb = (h) =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
const rgbToHex = (c) =>
  '#' +
  c
    .map((v) =>
      Math.round(Math.max(0, Math.min(1, v)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
let artists = []
let genres = []
let artistsByGenre = []
let arms = []
let tagNames = []
let byName = new Map()
let genreSizes = []
let genreLinks = new Map()
let galaxyRadius = 1780
let soundData = ''
let listener = {
  user: '',
  sets: [],
  i: 0,
}
let homeStar = null
let selectedArtist = null
let hoveredArtist = null
let currentTrip = null
const plainText = /^[\x20-\x7e]*$/
const normalize = (s) =>
  (plainText.test(s)
    ? s
    : s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u2010-\u2015]/g, '-')
        .replace(/[\u2018\u2019]/g, "'")
  )
    .toLowerCase()
    .trim()

const lettersOnly = (s) => {
  s = normalize(s)
  return plainText.test(s)
    ? s.replace(/[^a-z0-9$]/g, '')
    : s.replace(/[^\p{L}\p{N}$]/gu, '')
}

let byLetters = new Map()
const renamedArtists = {
  ye: 'kanye west',
}
const findArtist = (n) =>
  byName.get(renamedArtists[normalize(n)] || normalize(n)) ||
  (lettersOnly(n).length > 1 ? byLetters.get(lettersOnly(n)) : null) ||
  null
let seed = 5
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const randomSpread = () => (random() + random() + random() + random() - 2) * 0.9
const soundOf = (s) =>
  s.f ||
  (s.f = [0, 1, 2, 3, 4, 5].map((k) => soundData.charCodeAt(s.i * 6 + k) - 107))
const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)))
const capitalize = (s) => s[0].toUpperCase() + s.slice(1)

// AI acts, as of December 2026
const aiActs = new Set(
  "The Second Voice|M.Sasuke|IngaRose|Breaking Rust|BLOW RECORDS|Cain Walker|Dust & Harmony|Ruby Darkrose|Owen James|Eddie Dalton|Xania Monet|Broken Trails|King Willonius|Sienna Rose|Enlly Blue|Enlly|Millionaire Muses|River Cain|Red Village|Sheena Taylor|Doc Raven|Lone Star Lyric House|Nick Hustles|Delana Hope|China Styles|Solomon Ray|Thompsxn Therapy|CR33PIA|Cole Mercer|Olivia B. Moore|Georgia Phantom|Unbound Music|BURNIN' BRIDGES Ai Music|Yunna Serene|Aria Blu|Drew Meadows|The Velvet Sundown|Juno Skye|Nova Solé|JD Steel|Aventhis|Vowless|The Professor Nick Harrison|Wyatt Creed|Howlin Jackson|CoCo Expressions|Colter Rayne|Slime Dot|Rebel Redeemed 316|World Hive|BackRoads Trash Music|TaTa Taktumi|BOI WHAT|Bleeding Verse|MEOMURU|Saint Vice|Vinih Pray|Beats By AI|AI Cover Songs|Artificial Anthems|AIMadeThisMusic|FN Meka|AIVA|Endel"
    .split("|")
    .map(lettersOnly),
)
const aiTagPattern = /^(ai|ai[- ](generated|music|artist|slop)|suno|udio|generative ai)$/i

const lastfm = async (m, p) => {
  const r = await fetch(
    "https://ws.audioscrobbler.com/2.0/?" +
      new URLSearchParams({
        method: m,
        api_key: lastfmKey,
        format: "json",
        ...p,
      }),
  )
  const j = await r.json()
  if (j.error) {
    throw Error(j.error === 6 ? "No Last.fm account with that name." : j.message)
  }
  return j
}


let genreByTag = null

function guessGenre(tags) {
  if (!genreByTag) {
    genreByTag = new Map()
    const c = new Map()
    artists.forEach((s) =>
      s.tags.forEach((t) => {
        const k = tagNames[t]
        let m = c.get(k) || c.set(k, new Map()).get(k)
        m.set(s.g, (m.get(s.g) || 0) + 1)
      }),
    )
    for (const [k, m] of c) {
      const b = [...m].sort((a, b) => b[1] - a[1])[0]
      genreByTag.set(k.replace(/-/g, " "), [b[0], b[1] / [...m.values()].reduce((a, b) => a + b)])
    }
    const at = (n) => genres.findIndex((x) => x.n === n)
    ;[
      ["rage", "Rage & plugg"],
      ["plugg", "Rage & plugg"],
      ["jerk", "Rage & plugg"],
      ["pluggnb", "Rage & plugg"],
      ["dark plugg", "Rage & plugg"],
      ["sigilkore", "Rage & plugg"],
      ["digicore", "Hyperpop"],
      ["breakcore", "Jungle & breakcore"],
      ["atmospheric drum and bass", "Jungle & breakcore"],
      ["jungle", "Jungle & breakcore"],
      ["hexd", "Jungle & breakcore"],
      ["drum and bass", "Drum & bass"],
      ["dnb", "Drum & bass"],
      ["witch house", "Chillwave & vaporwave"],
      ["electroclash", "Electropop"],
      ["scam rap", "Detroit & scam rap"],
      ["detroit trap", "Detroit & scam rap"],
      ["idm", "IDM"],
      ["rnb", "R&B"],
      ["hip hop", "Rap"],
      ["cloud rap", "Cloud rap"],
      ["emo", "Emo"],
      ["shoegaze", "Shoegaze & dream pop"],
      ["electronic", "Trip-hop & downtempo"],
      ["folk", "Folk & singer-songwriter"],
      ["synthwave", "Synthwave"],
      ["metal", "Heavy metal"],
      ["black metal", "Black metal"],
      ["death metal", "Death metal"],
      ["jazz", "Modern & free jazz"],
      ["soundtrack", "Film & TV scores"],
      ["ambient", "Ambient"],
      ["techno", "Techno"],
      ["house", "House"],
      ["trance", "Trance"],
      ["punk", "Punk"],
      ["grindcore", "Death metal"],
      ["reggae", "Reggae"],
      ["country", "Country"],
      ["indie", "Indie rock"],
      ["experimental hip hop", "Abstract & underground hip-hop"],
    ].forEach(([t, n]) => genreByTag.set(t, [at(n), 0.9]))
  }
  const v = new Map()
  tags.forEach(([t, c], i) => {
    const h = genreByTag.get(normalize(t).replace(/-/g, " "))
    if (h) {
      v.set(h[0], (v.get(h[0]) || 0) + h[1] * (+c || 1))
    }
  })
  const b = [...v].sort((a, b) => b[1] - a[1])[0]
  return b ? b[0] : -1
}
function addStar(name, gi, tags, fame = 45) {
  if (!artists.spare) {
    artists.spare = 0
  }
  if (artists.spare >= spareStars) {
    return null
  }
  artists.spare++
  const genre = genres[gi]
  const a = random() * 6.28
  let r = genre.r * (0.35 + random() * 0.6)
  let tg = tags
    .map((t) => tagNames.findIndex((x) => x.replace(/-/g, " ") === normalize(t[0]).replace(/-/g, " ")))
    .filter((i) => i >= 0)
    .slice(0, 5)
  let near = artistsByGenre[gi].slice(0, 60).map(soundOf)
  const s = {
    i: artists.length,
    name,
    fame,
    n: -1,
    g: gi,
    m: genre.m.findIndex((x) => tg.includes(tagNames.indexOf(x))),
    ox: Math.cos(a) * r,
    oy: Math.sin(a) * r,
    z: 0,
    f: soundAxes.map((_, k) => (k === 1 ? Math.round((fame - 62) / 3.5) : near.reduce((t, f) => t + f[k], 0) / near.length)),
    tags: tg,
    sec: [],
    s: normalize(name),
  }
  artists.push(s)
  artistsByGenre[gi].push(s)
  byName.set(s.s, s)
  byLetters.set(lettersOnly(name), s)
  writeStar(s.i)
  return s
}

const refreshStars = () => {
  gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer)
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, starData)
  indexTags()
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const showStatus = (t) => {
  byId(lightSpeed.on ? "cap" : "note").textContent = t
}

// 30 requests per 10 seconds, and it sometimes sends a browser check instead of JSON
let listenBrainzUrl = "https://api.listenbrainz.org/1/"
let nextCall = 0

async function listenBrainz(path) {
  for (let i = 0; i < 4; i++) {
    let at = Math.max(Date.now(), nextCall)
    nextCall = at + 340
    await wait(at - Date.now())
    try {
      let r = await fetch(listenBrainzUrl + path)
      const left = r.headers.get("x-ratelimit-remaining")
      if (r.status === 429 || (left !== null && left < 4)) {
        nextCall = Math.max(nextCall, Date.now() + 1000 * (r.headers.get("x-ratelimit-reset-in") || 2))
      }
      if (r.status === 204 || r.status === 404) {
        return null
      }
      if (r.ok) {
        return await r.json()
      }
      console.warn("ListenBrainz answered " + r.status)
    } catch (error) {
      console.warn("ListenBrainz request failed", error)
    }
    await wait(1500 * (i + 1))
  }
  throw Error("ListenBrainz isn’t answering right now. Wait a minute, then try again.")
}
const countPlays = (l) => {
  let m = new Map()
  for (const [n, id, c] of l) {
    const k = lettersOnly(n) || normalize(n)
    const o =
      m.get(k) ||
      m
        .set(k, {
          n,
          id,
          c: 0,
        })
        .get(k)
    o.c += c
    o.id = o.id || id
  }
  return [...m.values()].sort((a, b) => b.c - a.c)
}

const readListen = (l) => {
  const t = l.track_metadata
  const m = t.mbid_mapping?.artists?.[0]
  return [m ? m.artist_credit_name : t.additional_info?.artist_names?.[0] || t.artist_name.split(/ feat\.? | ft\.? /i)[0], m?.artist_mbid, 1, l.listened_at]
}

const RECENT = 10000
let PAGE = 1000
const num = (n) => n.toLocaleString()

// pages come back out of order, edge = how far back there are no gaps
const newReader = (user) => ({
  user,
  edge: Infinity,
  step: 0,
  oldest: 0,
  newest: 0,
  n: 0,
  plays: [],
  names: new Map(),
  pages: [],
  busy: new Set(),
  done: false,
})

// a page can cut a second in half, next page picks up the rest
function pageOf(hi, plays) {
  if (plays.length < PAGE) {
    return {
      hi,
      lo: -1,
      plays,
      full: false,
    }
  }
  const last = plays[plays.length - 1][3]
  return plays[0][3] === last
    ? {
        hi,
        lo: last,
        plays,
        full: true,
      }
    : {
        hi,
        lo: last + 1,
        plays: plays.filter((x) => x[3] > last),
        full: true,
      }
}

function joinPages(r) {
  for (;;) {
    const k = r.pages.findIndex((p) => p.hi >= r.edge && p.lo < r.edge)
    if (k < 0) {
      break
    }
    const [p] = r.pages.splice(k, 1)
    const l = p.plays.filter((x) => x[3] < r.edge)
    for (const x of l) {
      let o = r.names.get(x[0]) || r.names.set(x[0], [x[0], x[1], 0]).get(x[0])
      o[2]++
      o[1] = o[1] || x[1]
      if (r.plays.length < RECENT) {
        r.plays.push(x)
      }
    }
    r.n += l.length
    if (p.full) {
      r.step = Math.max(60, (p.plays[0][3] - p.lo) * 0.97)
    } else {
      r.done = true
    }
    r.edge = p.lo
    if (r.edge <= r.oldest) {
      r.done = true
    }
  }
  r.pages = r.pages.filter((p) => p.lo < r.edge)
}

function nextPage(r) {
  if (r.edge === Infinity) {
    return r.busy.size ? null : Infinity
  }
  const busy = [...r.busy]
  if (!busy.some((h) => h >= r.edge && h - r.edge < r.step / 2) && !r.pages.some((p) => p.hi >= r.edge)) {
    return r.edge
  }
  const low = Math.ceil(Math.min(r.edge, ...busy.map((h) => h - r.step), ...r.pages.map((p) => p.lo)))
  return low > r.oldest && r.pages.length < 12 ? low : null
}


async function read(r, enough, tell) {
  let bad = null
  const work = async () => {
    while (!r.done && !bad && !enough()) {
      const hi = nextPage(r)
      if (hi === null) {
        await wait(60)
        continue
      }
      r.busy.add(hi)
      try {
        const p = (await listenBrainz(`user/${encodeURIComponent(r.user)}/listens?count=${PAGE}${hi === Infinity ? "" : "&max_ts=" + hi}`))?.payload
        const plays = (p?.listens || []).map(readListen)
        if (p) {
          r.oldest = p.oldest_listen_ts || 0
          r.newest = p.latest_listen_ts || r.newest
        }
        r.pages.push(pageOf(hi, plays))
      } catch (error) {
        bad = error
      }
      r.busy.delete(hi)
      joinPages(r)
      tell?.()
    }
  }
  await Promise.all([work(), work(), work()])
  if (bad) {
    throw bad
  }
}

// stats can be up to two weeks behind after an import
async function chart(user, total) {
  const u = "stats/user/" + encodeURIComponent(user)
  let j = await listenBrainz(u + "/artists?range=all_time&count=100")
  if (!j) {
    return null
  }
  let a = await listenBrainz(u + "/listening-activity?range=all_time")
  const seen = (a?.payload.listening_activity || []).reduce((t, x) => t + x.listen_count, 0)
  return seen >= total * 0.9 ? countPlays(j.payload.artists.map((x) => [x.artist_name, x.artist_mbid, x.listen_count])) : null
}

function remembered(r, total) {
  const h = recall("galaxy-history", null)
  if (!h || h.user !== normalize(r.user)) {
    return null
  }
  const fresh = r.plays.filter((x) => x[3] > h.newest)
  return Math.abs(h.total + fresh.length - total) <= 20 ? countPlays([...h.list, ...fresh]) : null
}
async function fromListenBrainz(user) {
  showStatus("Finding you on ListenBrainz…")
  const c = await listenBrainz("user/" + encodeURIComponent(user) + "/listen-count")
  if (!c) {
    return null
  }
  const total = c.payload.count
  if (!total) {
    throw Error("That ListenBrainz account has no listens yet. Import your Last.fm history there first.")
  }
  const r = newReader(user)
  const goal = Math.min(total, RECENT)
  const [top] = await Promise.all([
    total > RECENT
      ? chart(user, total).catch((e) => {
          console.warn("No charts", e)
          return null
        })
      : null,
    read(
      r,
      () => r.n >= RECENT,
      () => showStatus(`Reading the last ${num(goal)} plays, ${num(Math.min(goal, r.n))} so far…`),
    ),
  ])
  let recent = r.plays
  if (r.done && r.n <= RECENT) {
    recent = r.plays.filter((x) => x[3] > r.newest - 31536e3)
    if (recent.length < 30) {
      recent = r.plays.slice(0, 1000)
    }
  }
  const old = top || remembered(r, total)
  const whole = old || r.done
  return {
    user,
    parts: [
      {
        label: "Recent",
        l: countPlays(recent),
        note: `Based on the last ${num(recent.length)} plays.`,
      },
      {
        label: "All time",
        l: old || countPlays(r.names.values()),
        note: whole ? `Based on all ${num(total)} plays.` : "",
      },
    ],
    rest: whole
      ? null
      : {
          r,
          total,
        },
  }
}
async function fromLastfm(user) {
  const P = [
    ["12month", "Last 12 months"],
    ["overall", "All time"],
  ]
  let raw = []
  showStatus("Reading your Last.fm listening…")
  for (const p of P) {
    raw.push(
      await lastfm("user.gettopartists", {
        user,
        period: p[0],
        limit: 100,
      }),
    )
  }
  return {
    user: raw[0].topartists["@attr"]?.user || user,
    parts: raw.map((r, i) => ({
      label: P[i][1],
      l: countPlays((r.topartists.artist || []).map((a) => [a.name, a.mbid, +a.playcount])),
      note: "",
    })),
  }
}
const unknown = (parts) =>
  [
    ...new Map(
      parts
        .flatMap((p) => p.l.slice(0, 80))
        .filter((a) => !findArtist(a.n) && !aiActs.has(lettersOnly(a.n)))
        .map((a) => [lettersOnly(a.n), a]),
    ).values(),
  ].sort((a, b) => b.c - a.c)
async function place(miss) {
  const ids = miss.filter((a) => a.id).slice(0, 40)
  if (!ids.length) {
    return
  }
  try {
    const j = await listenBrainz("metadata/artist/?artist_mbids=" + ids.map((a) => a.id).join(",") + "&inc=tag")
    for (const m of j || []) {
      const a = ids.find((x) => x.id === m.artist_mbid)
      const t = (m.tag?.artist || [])
        .filter((t) => t.count > 0)
        .sort((x, y) => y.count - x.count)
        .slice(0, 8)
        .map((t) => [t.tag, t.count])
      const g = t.length && !t.some((x) => aiTagPattern.test(x[0])) ? guessGenre(t) : -1
      if (a && g >= 0 && !findArtist(a.n)) {
        addStar(a.n, g, t)
      }
    }
  } catch (error) {
    console.warn("Could not place some artists", error)
  }
  refreshStars()
}
const setFrom = (p) => ({
  label: p.label,
  note: p.note,
  list: p.l
    .map((a) => [findArtist(a.n), Math.sqrt(a.c), a.c])
    .filter((x) => x[0])
    .slice(0, 60),
})

async function lookup(user) {
  let d = await fromListenBrainz(user)
  if (!d && lastfmKey) {
    d = await fromLastfm(user)
  }
  if (!d) {
    throw Error("No ListenBrainz account with that name.")
  }
  const miss = unknown(d.parts)
  if (miss.length) {
    showStatus("Placing lesser-known artists…")
    await place(miss)
  }
  const sets = d.parts.map(setFrom).filter((x) => x.list.length)
  if (!sets.length) {
    throw Error("None of those artists are on this map yet.")
  }
  const who = {
    user: d.user,
    sets,
    i: 0,
  }
  if (d.rest) {
    who.more = () => readRest(who, d.rest)
  }
  return who
}

async function readRest(who, { r, total }) {
  const live = () => listener === who || friend === who
  const mineNow = () => listener === who && listener.sets[listener.i]?.label === "All time"
  const tell = () => {
    const s = who.sets.find((x) => x.label === "All time")
    if (!s) {
      return
    }
    s.part = Math.min(99, Math.floor((100 * r.n) / total))
    s.note = `Still reading older plays, ${num(r.n)} of ${num(total)} so far.`
    if (listener === who) {
      if (byId("part")) {
        byId("part").textContent = ` ${s.part}%`
      }
      if (byId("sn") && mineNow()) {
        byId("sn").textContent = s.note
      }
    }
  }
  const swap = (l, note) => {
    const i = who.sets.findIndex((x) => x.label === "All time")
    if (i < 0) {
      return
    }
    const was = who.sets[i]
    const s = setFrom({
      label: "All time",
      l,
      note,
    })
    if (!s.list.length) {
      return
    }
    s.part = was.part
    if (listener === who) {
      const gone = new Set(removedArtists())
      s.list = s.list.filter((x) => !gone.has(x[0].name))
      s.list.push(...was.list.filter((x) => x[3] && !s.list.some((y) => y[0] === x[0])))
    }
    who.sets[i] = s
    placeStar(s)
    if (listener === who && listener.i === i) {
      homeStar = s.home
    }
    if (friend) {
      settlePal()
    }
    updateCompareButton()
  }
  let shown = r.n
  tell()
  try {
    await read(
      r,
      () => !live(),
      () => {
        tell()
        if (r.n > shown * 1.5) {
          shown = r.n
          swap(countPlays(r.names.values()), "")
          tell()
        }
      },
    )
  } catch (error) {
    console.warn(error)
    if (live()) {
      swap(countPlays(r.names.values()), `Based on ${num(r.n)} of ${num(total)} plays. ListenBrainz stopped answering.`)
      who.sets.forEach((s) => delete s.part)
      redraw(who)
    }
    return
  }
  if (!live()) {
    return
  }
  const l = countPlays(r.names.values())
  let miss = unknown([
    {
      l,
    },
  ])
  if (miss.length) {
    await place(miss)
  }
  if (!live()) {
    return
  }
  swap(l, `Based on all ${num(r.n)} plays.`)
  who.sets.forEach((s) => delete s.part)
  if (listener === who) {
    store("galaxy-history", {
      user: normalize(who.user),
      total,
      newest: r.newest,
      list: l.slice(0, 400).map((a) => [a.n, a.id, a.c]),
    })
  }
  redraw(who)
}

function redraw(who) {
  const p = byId("pane")
  if (p.classList.contains("shut") || (p.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName))) {
    return
  }
  const y = p.scrollTop
  const k = visited[visited.length - 1]?.key
  if (k === "me" && listener === who) {
    showMyStar()
  } else if (k === "vs") {
    showComparison(false)
  } else {
    return
  }
  p.scrollTop = y
}
const musicWords = /\b(music|genre|rap|hip[- ]hop|rock|metal|jazz|punk|song|singer|band|dance|techno|house|folk|blues|electronic|dj)\b/i
const wikiMemo = new Map()

async function fetchWiki(titles) {
  for (const t of titles) {
    if (!t) {
      continue
    }
    if (!wikiMemo.has(t)) {
      wikiMemo.set(
        t,
        fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(t.replace(/ /g, "_")))
          .then((r) => (r.ok ? r.json() : null))
          .catch((e) => {
            console.warn("Wikipedia request failed", e)
            return null
          }),
      )
    }
    const j = await wikiMemo.get(t)
    if (j && j.type === "standard" && musicWords.test((j.description || "") + " " + j.extract.slice(0, 400))) {
      return j
    }
  }
  return null
}

function wikiSection(titles) {
  const section = element("section", {
    hidden: true,
  })
  fetchWiki(titles).then((j) => {
    if (!j) {
      return
    }
    section.hidden = false
    section.append(
      element("h3", {
        textContent: "From Wikipedia",
      }),
      element("p", {
        className: "wk",
        textContent: j.extract,
      }),
      element(
        "p",
        {
          className: "sm mut",
          style: "margin-top:8px",
        },
        element("a", {
          href: j.content_urls.desktop.page,
          target: "_blank",
          rel: "noopener",
          textContent: "Read “" + j.title + "”",
        }),
        " · ",
        element("a", {
          href: "https://creativecommons.org/licenses/by-sa/4.0/",
          target: "_blank",
          rel: "noopener",
          textContent: "CC BY-SA",
        }),
      ),
    )
  })
  return section
}

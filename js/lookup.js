// AI acts, as of December 2026
let aiActs = new Set(
  "The Second Voice|M.Sasuke|IngaRose|Breaking Rust|BLOW RECORDS|Cain Walker|Dust & Harmony|Ruby Darkrose|Owen James|Eddie Dalton|Xania Monet|Broken Trails|King Willonius|Sienna Rose|Enlly Blue|Enlly|Millionaire Muses|River Cain|Red Village|Sheena Taylor|Doc Raven|Lone Star Lyric House|Nick Hustles|Delana Hope|China Styles|Solomon Ray|Thompsxn Therapy|CR33PIA|Cole Mercer|Olivia B. Moore|Georgia Phantom|Unbound Music|BURNIN' BRIDGES Ai Music|Yunna Serene|Aria Blu|Drew Meadows|The Velvet Sundown|Juno Skye|Nova Solé|JD Steel|Aventhis|Vowless|The Professor Nick Harrison|Wyatt Creed|Howlin Jackson|CoCo Expressions|Colter Rayne|Slime Dot|Rebel Redeemed 316|World Hive|BackRoads Trash Music|TaTa Taktumi|BOI WHAT|Bleeding Verse|MEOMURU|Saint Vice|Vinih Pray|Beats By AI|AI Cover Songs|Artificial Anthems|AIMadeThisMusic|FN Meka|AIVA|Endel"
    .split("|")
    .map(lettersOnly),
)
const aiTagPattern = /^(ai|ai[- ](generated|music|artist|slop)|suno|udio|generative ai)$/i
const lastfm = async (m, p) => {
  let r = await fetch(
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
        let k = tagNames[t]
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
  const r = genre.r * (0.35 + random() * 0.6)
  const tg = tags
    .map((t) => tagNames.findIndex((x) => x.replace(/-/g, " ") === normalize(t[0]).replace(/-/g, " ")))
    .filter((i) => i >= 0)
    .slice(0, 5)
  const near = artistsByGenre[gi].slice(0, 60).map(soundOf)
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

// 1 request per second, and it sometimes sends a browser check instead of JSON
const listenBrainzUrl = "https://api.listenbrainz.org/1/"
let lastCall = 0

async function listenBrainz(path) {
  for (let i = 0; i < 4; i++) {
    await wait(Math.max(0, lastCall + 1050 - Date.now()))
    lastCall = Date.now()
    try {
      const r = await fetch(listenBrainzUrl + path)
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
  let st = {}
  for (const k of ["this_year", "all_time", "year"]) {
    if (k === "year" && st.this_year.reduce((a, x) => a + x[2], 0) >= 300) {
      continue
    }
    let j = await listenBrainz(`stats/user/${encodeURIComponent(user)}/artists?range=${k}&count=100`)
    st[k] = (j?.payload.artists || []).map((a) => [a.artist_name, a.artist_mbid, a.listen_count])
  }
  // stats can be up to two weeks behind after an import
  let now = st.year?.length ? ["Last year", st.year] : ["This year", st.this_year]
  if (now[1].length && st.all_time.reduce((a, x) => a + x[2], 0) > total * 0.3) {
    return {
      user,
      parts: [
        [now[0], countPlays(now[1])],
        ["All time", countPlays(st.all_time)],
      ],
    }
  }
  let all = []
  let ts = 0
  let old = 0
  let neu = 0
  const page = async (q) => {
    const j = await listenBrainz(`user/${encodeURIComponent(user)}/listens?count=1000${q}`)
    let p = j?.payload
    if (p) {
      old = p.oldest_listen_ts
      neu = neu || p.latest_listen_ts
    }
    return (p?.listens || []).map(readListen)
  }
  for (let i = 0; i < 3; i++) {
    showStatus(`Reading your listens, ${i + 1} of 7…`)
    const l = await page(ts ? "&max_ts=" + ts : "")
    all.push(...l)
    if (l.length < 1000) {
      break
    }
    ts = l[l.length - 1][3]
  }
  let recent = all.filter((x) => x[3] > neu - 31536e3)
  if (recent.length < 30) {
    recent = all.slice(0, 1000)
  }
  let span = [...all]
  if (all.length >= 3000) {
    for (let i = 1; i <= 4; i++) {
      showStatus(`Reading your listens, ${i + 3} of 7…`)
      span.push(...(await page("&max_ts=" + Math.round(old + ((ts - old) * i) / 4))))
    }
  }
  return {
    user,
    parts: [
      ["Recent", countPlays(recent)],
      ["All time", countPlays(span)],
    ],
    partial: true,
  }
}
async function fromLastfm(user) {
  let P = [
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
    parts: raw.map((r, i) => [P[i][1], countPlays((r.topartists.artist || []).map((a) => [a.name, a.mbid, +a.playcount]))]),
  }
}

async function lookup(user) {
  let d = await fromListenBrainz(user)
  if (!d && lastfmKey) {
    d = await fromLastfm(user)
  }
  if (!d) {
    throw Error("No ListenBrainz account with that name.")
  }
  const top = d.parts.map((p) => p[1].slice(0, 80))
  let miss = [
    ...new Map(
      top
        .flat()
        .filter((a) => !findArtist(a.n) && !aiActs.has(lettersOnly(a.n)))
        .map((a) => [lettersOnly(a.n), a]),
    ).values(),
  ].sort((a, b) => b.c - a.c)
  if (miss.length) {
    showStatus("Placing lesser-known artists…")
    const ids = miss.filter((a) => a.id).slice(0, 40)
    if (ids.length) {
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
    }
    refreshStars()
  }
  const sets = d.parts
    .map(([label, l]) => {
      const x = l.map((a) => [findArtist(a.n), Math.sqrt(a.c), a.c])
      const t = l.reduce((s, a) => s + a.c, 0)
      return {
        label,
        list: x.filter((y) => y[0]).slice(0, 60),
        hit: Math.round((100 * x.filter((y) => y[0]).reduce((s, y) => s + y[2], 0)) / t),
        n: t,
      }
    })
    .filter((x) => x.list.length)
  if (!sets.length) {
    throw Error("None of those artists are on this map yet.")
  }
  return {
    user: d.user,
    sets,
    i: 0,
    partial: d.partial,
  }
}
const musicWords = /\b(music|genre|rap|hip[- ]hop|rock|metal|jazz|punk|song|singer|band|dance|techno|house|folk|blues|electronic|dj)\b/i
let wikiMemo = new Map()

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

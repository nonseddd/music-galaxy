function hideIntro() {
    started = true;
    byId("intro").classList.add("off");
    byId("note").textContent = "";
}


async function flyToMyStar() {
    hideIntro();
    const genre = genres[homeStar.g];
    if (
        !(await flyTo(
            {
                ...homeView(),
                t: 0.85,
            },
            3.6,
            [
                [0, ""],
                [0.35, artists.length.toLocaleString() + " artists"],
            ],
        ))
    ) {
        return showControls();
    }
    const x = worldX(homeStar);
    let y = worldY(homeStar);
    if (
        !(await flyTo(
            {
                x: x * 0.86,
                y: y * 0.86,
                l: Math.log(620),
                t: 0.98,
                w: camera.w + 0.28,
            },
            3.2,
            [[0, "The " + arms[genre.a] + " arm"]],
        ))
    ) {
        return showControls();
    }
    if (
        !(await flyTo(
            {
                on: homeStar,
                l: Math.log(88),
                t: 0.42,
                w: camera.w + 0.1,
            },
            4,
            [
                [0, genre.n],
                [0.62, "You are here"],
            ],
        ))
    ) {
        return showControls();
    }
    showControls();
    showMyStar();
}
const touch = matchMedia("(pointer:coarse)").matches;
let STEPS = [
    [
        null,
        "Moving around",
        touch ? "Drag to move and pinch to zoom. Zoom in to see more artists." : "Drag to move and scroll to zoom. Zoom in to see more artists.",
    ],
    [
        null,
        "Meet an artist",
        (touch ? "Tap" : "Click") +
            " any star to see who it is, who sounds like them, and hear a song. The pulsar in the middle beats along with it.",
    ],
    ["dock", "Keep going", "More like this takes you to a similar artist. Something different takes you to a new genre. Back takes you back."],
    ["q", "Looking for someone?", "Search for any artist or genre here, or press Browse for the full list of genres."],
    ["me", "Your star", "My star is where your listening puts you. You can share it, or press Compare to see how close you are to a friend."],
];
let step = -1;

const seenTour = () => {
    return recall("galaxy-tour", false);
};

function placeTour() {
    if (step < 0) {
        return;
    }
    const a = STEPS[step][0];
    const b = byId("spot");
    let c = byId("tc");
    const w = c.offsetWidth;
    let h = c.offsetHeight;
    let k = {
        left: innerWidth / 2,
        top: innerHeight / 2,
        width: 0,
        height: 0,
    };
    if (a) {
        const e = a === "dock" ? byId("dock").lastElementChild : byId(a);
        k = e.getBoundingClientRect();
    }
    let p = a ? 6 : 0;
    let x = k.left - p;
    const y = k.top - p;
    const kw = k.width + p * 2;
    const kh = k.height + p * 2;
    b.style.cssText = `left:${x}px;top:${y}px;width:${kw}px;height:${kh}px;${a ? "" : "opacity:.999;box-shadow:0 0 0 200vmax #02030a80;"}`;
    c.style.left = Math.max(16, Math.min(innerWidth - w - 16, x + kw / 2 - w / 2)) + "px";
    c.style.top = (a ? (y > innerHeight / 2 ? y - h - 14 : y + kh + 14) : innerHeight / 2 - h / 2) + "px";
}

function showStep(n) {
    step = n;
    const [, t, b] = STEPS[n];
    byId("tt").textContent = t;
    byId("tb").textContent = b;
    byId("tn").textContent = `${n + 1} of ${STEPS.length}`;
    byId("tg").textContent = n === STEPS.length - 1 ? "Start exploring" : "Next";
    byId("ts").style.visibility = n === STEPS.length - 1 ? "hidden" : "";
    byId("hint").hidden = true;
    byId("tour").hidden = false;
    placeTour();
    byId("tg").focus();
}

function startTour() {
    if (step >= 0 || !started) {
        return;
    }
    closePanel();
    showStep(0);
}
function endTour() {
    step = -1;
    byId("tour").hidden = true;
    store("galaxy-tour", true);
    byId("hint").hidden = true;
    if (homeStar && !listener.mine) {
        showMyStar();
    } else if (lastStar) {
        showArtist(lastStar, false);
    }
}

byId("tg").onclick = () => (step < STEPS.length - 1 ? showStep(step + 1) : endTour());
byId("ts").onclick = endTour;
addEventListener("resize", placeTour);

const tourWhenReady = () => {
    if (!started || seenTour() || step >= 0) {
        return;
    }
    if (currentFlight || lightSpeed.on) {
        return setTimeout(tourWhenReady, 300);
    }
    startTour();
};


const showControls = () => {
    byId("hud").classList.remove("off");
    setTimeout(tourWhenReady, 900);
};


async function findListener(u, first) {
    u = u.trim();
    if (lightSpeed.on) {
        return "";
    }
    if (!u) {
        return "Type a ListenBrainz username first.";
    }
    if (!artists.length) {
        return "The stars are still loading.";
    }
    const old = listener;
    const oldI = listener.i;
    stopFlight();
    closePanel();
    byId("hud").classList.add("off");
    if (first) {
        hideIntro();
    }
    lightSpeed.on = true;
    document.body.classList.add("cine");
    showStatus("Engaging light speed");
    let bad = "";
    const work = async () => {
        const m = await lookup(u);
        listener = m;
        applySkips();
        selectSet(0);
        listener.more?.();
    };
    const [a] = await Promise.allSettled([work(), wait(reducedMotion ? 0 : 3000)]);
    if (a.status === "rejected") {
        listener = old;
        selectSet(oldI);
        bad = a.reason?.message || "Something went wrong. Try again.";
    }
    lightSpeed.on = false;
    document.body.classList.remove("cine");
    if (reducedMotion) {
        lightSpeed.v = 0;
    }
    if (bad) {
        if (first) {
            started = false;
            byId("intro").classList.remove("off");
            showStatus(bad);
        } else {
            showControls();
        }
        return bad;
    }
    friend = null;
    store("galaxy-user", listener.user);
    lightSpeed.f = reducedMotion ? 0 : 1;
    if (first) {
        flyToMyStar();
    } else {
        const genre = genres[homeStar.g];
        camera.x = worldX(homeStar);
        camera.y = worldY(homeStar);
        camera.l = Math.log(1500);
        camera.t = 1.05;
        await flyTo(
            {
                on: homeStar,
                l: Math.log(88),
                t: 0.42,
                w: camera.w + 0.35,
            },
            3.4,
            [
                [0, genre.n],
                [0.5, "You are here"],
            ],
        );
        showControls();
        showMyStar();
    }
    return "";
}

const lastUser = () => {
    return recall("galaxy-user", "");
};
function usernameForm(msg = "") {
    let input = element("input", {
        id: "who",
        placeholder: "ListenBrainz username",
        autocomplete: "off",
        spellcheck: false,
        value: listener.user || lastUser(),
    });
    let n = element("p", {
        className: "sm mut",
        style: "margin-top:8px",
        textContent: msg,
    });
    input.setAttribute("aria-label", "ListenBrainz username");
    n.setAttribute("role", "status");
    let form = element(
        "form",
        {
            className: "who",
        },
        input,
        element("button", {
            className: "go",
            textContent: "Find my star",
        }),
    );
    form.onsubmit = async (event) => {
        event.preventDefault();
        let v = input.value;
        const b = await findListener(v);
        if (b) {
            if (n.isConnected && !byId("pane").classList.contains("shut")) {
                n.textContent = b;
            } else {
                showMyStar(b);
                const w = byId("who");
                if (w) {
                    w.value = v;
                }
            }
        }
    };
    return [form, n];
}

async function startAtArtist(artist) {
    if (lightSpeed.on) {
        return;
    }
    useSavedPicks();
    hideIntro();
    lightSpeed.on = true;
    document.body.classList.add("cine");
    byId("cap").textContent = "Heading for " + artist.name;
    await wait(reducedMotion ? 0 : 1700);
    lightSpeed.on = false;
    document.body.classList.remove("cine");
    if (reducedMotion) {
        lightSpeed.v = 0;
    } else {
        lightSpeed.f = 0.8;
    }
    camera.x = worldX(artist);
    camera.y = worldY(artist);
    camera.l = Math.log(900);
    camera.t = 0.95;
    showControls();
    showArtist(artist);
    flyTo(
        {
            on: artist,
            l: Math.log(48),
        },
        3,
    );
}


const firstHits = () => {
    let q = normalize(byId("first").value);
    return q
        ? artists
              .filter((s) => s.s.includes(q))
              .sort(
                  (artist, other) => (other.s === q) - (artist.s === q) || other.s.startsWith(q) - artist.s.startsWith(q) || other.fame - artist.fame,
              )
              .slice(0, 5)
        : [];
};

byId("first").oninput = () => {
    showStatus("");
    byId("fh").replaceChildren(
        ...firstHits().map((artist) =>
            element(
                "button",
                {
                    type: "button",
                    onclick: () => startAtArtist(artist),
                },
                artist.name,
                element("span", {
                    textContent: genres[artist.g].n,
                }),
            ),
        ),
    );
};
byId("s").onsubmit = (event) => {
    event.preventDefault();
    if (!artists.length) {
        return;
    }
    if (!byId("first").value.trim()) {
        return showStatus("Type an artist first, or just look around.");
    }
    let h = firstHits();
    if (h[0]) {
        startAtArtist(h[0]);
    } else {
        showStatus("That artist isn’t in the galaxy yet. Try another.");
    }
};

byId("f").onsubmit = async (event) => {
    event.preventDefault();
    showStatus("");
    const b = await findListener(byId("user").value, true);
    if (b) {
        byId("note").textContent = b;
    }
};


function useSavedPicks() {
    friend = null;
    updateCompareButton();
    const p = recall("galaxy-picks", []);
    listener = {
        user: "",
        mine: true,
        sets: [makeSet("My picks", p)],
        i: 0,
    };
    selectSet(0);
}

byId("look").onclick = async () => {
    if (!artists.length) {
        return;
    }
    useSavedPicks();
    hideIntro();
    await flyTo(homeView(), 3.6, [
        [0, ""],
        [0.4, artists.length.toLocaleString() + " artists"],
    ]);
    showControls();
};

byId("me").onclick = () => {
    if (homeStar) {
        flyTo(
            {
                on: homeStar,
                l: Math.log(88),
            },
            2.6,
        );
    }
    currentTrip = null;
    showMyStar();
};

byId("all").onclick = () => {
    closePanel();
    flyTo(homeView(), 2.4);
};
byId("br").onclick = showBrowse;
byId("vs").onclick = showCompare;
byId("where").onclick = () => (currentPlace < 0 ? showBrowse() : showGenre(currentPlace));
byId("bk").onclick = goBack;
byId("pl").onclick = () => togglePlay(currentArtist());
byId("ml").onclick = () => {
    countHint();
    moreLike();
};
byId("sd").onclick = () => {
    countHint();
    different();
};
byId("x").onclick = closePanel;
byId("open").onclick = () => {
    if (byId("body").childElementCount) {
        byId("pane").classList.remove("shut");
        document.body.classList.add("up");
        shiftView();
    } else {
        showBrowse();
    }
};

let maxZoom = Math.log(2700);
const minZoom = () => Math.log(Math.max(11, 110 - Math.hypot(camera.x, camera.y) * 0.6));
let zoomLock = null;

const aimedAtPulsar = (x, y) => {
    const p = project(0, 0);
    const w = unproject(x, y);
    return (
        (!!p && Math.hypot(p[0] - x, p[1] - y) < 56) ||
        (!!w && Math.hypot(...w) < 120) ||
        (!!zoomLock && performance.now() - zoomLock[2] < 900 && Math.hypot(zoomLock[0] - x, zoomLock[1] - y) < 60)
    );
};
const middleX = () => ((1 + offsetX) * viewWidth) / 2;
const middleY = () => ((1 - offsetY) * viewHeight) / 2;

// TODO clean this up
function zoomBy(k, px = middleX(), py = middleY()) {
    stopFlight();
    if (aimedAtPulsar(px, py) && (k < 0 || Math.hypot(camera.x, camera.y) < 40)) {
        zoomLock = [px, py, performance.now()];
        let m = Math.exp(Math.min(0, k) * 2.4);
        camera.x *= m;
        camera.y *= m;
        camera.l = Math.max(minZoom(), Math.min(maxZoom, camera.l + k));
        camera.t += (tiltForZoom(camera.l) - camera.t) * Math.min(1, Math.abs(k) * 1.6);
        return;
    }
    const a = unproject(px, py);
    camera.l = Math.max(minZoom(), Math.min(maxZoom, camera.l + k));
    camera.t += (tiltForZoom(camera.l) - camera.t) * Math.min(1, Math.abs(k) * 1.6);
    updateCamera();
    const b = unproject(px, py);
    if (a && b) {
        camera.x += a[0] - b[0];
        camera.y += a[1] - b[1];
    }
    keepInBounds();
}


const keepInBounds = () => {
    const r = Math.hypot(camera.x, camera.y);
    if (r > galaxyRadius * 1.05) {
        camera.x *= (galaxyRadius * 1.05) / r;
        camera.y *= (galaxyRadius * 1.05) / r;
    }
};

byId("zi").onclick = () => {
    const c = aimedAtPulsar(middleX(), middleY()) && {
        x: 0,
        y: 0,
    };
    flyTo(
        {
            l: Math.max(c ? Math.log(110) : minZoom(), camera.l - 0.7),
            ...c,
        },
        0.5,
    );
};

byId("zo").onclick = () =>
    flyTo(
        {
            l: Math.min(maxZoom, camera.l + 0.7),
        },
        0.5,
    );

const overlay = byId("ui");
const pointers = new Map();
let dragDistance = 0;
let pinchDistance = 0;

const starNear = (x, y, R) => {
    let b = null;
    let m = R * R;
    for (const [i] of visibleGenres) {
        for (const artist of artistsByGenre[i]) {
            const p = projectStar(artist);
            if (!p) {
                continue;
            }
            const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 - (p[2] * 1.1) ** 2 * 0.5;
            if (d < m) {
                m = d;
                b = artist;
            }
        }
    }
    return b;
};

const labelAt = (x, y) => {
    for (const [k, v] of shownLabels) {
        if (k[0] !== "g" && k[0] !== "s" && k[0] !== "m") {
            continue;
        }
        let w = v[0].length * v[3] * 0.33 + 6;
        if (Math.abs(x - v[1]) < w && Math.abs(y - v[2]) < v[3]) {
            return k;
        }
    }
    return null;
};

overlay.onpointerdown = (event) => {
    if (lightSpeed.on) {
        return;
    }
    overlay.setPointerCapture(event.pointerId);
    isDragging = true;
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size === 1) {
        dragDistance = 0;
    }
    if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDistance = Math.hypot(a[0] - b[0], a[1] - b[1]);
        dragDistance = 99;
    }
    byId("hits").replaceChildren();
    if (started && currentFlight && byId("hud").classList.contains("off")) {
        stopFlight();
    }
};

let pointerAt = null;

overlay.onpointermove = (event) => {
    if (!started) {
        return;
    }
    const p = pointers.get(event.pointerId);
    if (!p) {
        if (event.pointerType === "mouse") {
            pointerAt = [event.clientX, event.clientY];
        }
        return;
    }
    const n = [event.clientX, event.clientY];
    dragDistance += Math.hypot(n[0] - p[0], n[1] - p[1]);
    pointers.set(event.pointerId, n);
    if (dragDistance < 5) {
        return;
    }
    stopFlight();
    pointerAt = null;
    hoveredArtist = null;
    if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        let d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinchDistance) {
            zoomBy(Math.log(pinchDistance / d), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        }
        pinchDistance = d;
    } else {
        let a = unproject(...p);
        let b = unproject(...n);
        if (a && b) {
            let dx = a[0] - b[0];
            const dy = a[1] - b[1];
            const c = Math.min(1, (cameraDistance * 0.3) / (Math.hypot(dx, dy) || 1));
            camera.x += dx * c;
            camera.y += dy * c;
            keepInBounds();
        } else {
            const z = cameraDistance / ((focalLength * viewHeight) / 2);
            const dx = (p[0] - n[0]) * z;
            const dy = (n[1] - p[1]) * z;
            camera.x += dx * cosTurn - dy * sinTurn;
            camera.y += dx * sinTurn + dy * cosTurn;
            keepInBounds();
        }
    }
};
overlay.onpointerup = (event) => {
    pointers.delete(event.pointerId);
    isDragging = pointers.size > 0;
    if (!started || dragDistance >= 6) {
        return;
    }
    let x = event.clientX;
    const y = event.clientY;
    const k = labelAt(x, y);
    if (k && k[0] === "g") {
        return showGenre(genres.findIndex((q) => "g" + q.n === k));
    }
    if (k && k[0] === "m") {
        const [a, b] = k.slice(1).split("_");
        return showScene(+a, +b);
    }
    if (k && k[0] === "s") {
        const artist = artists[+k.slice(1)];
        if (artist) {
            return showArtist(artist);
        }
    }
    if (camera.l < 6) {
        const artist = starNear(x, y, event.pointerType === "mouse" ? 14 : 24);
        if (artist) {
            return showArtist(artist);
        }
    }
    let c = project(0, 0);
    if (c && camera.l > 5.5 && Math.hypot(c[0] - x, c[1] - y) < Math.max(24, c[2] * 24)) {
        return flyTo(
            {
                x: 0,
                y: 0,
                l: 5.3,
            },
            1.8,
        );
    }
    const w = unproject(x, y);
    if (!w) {
        return;
    }
    let b = -1;
    let m = 1e9;
    genres.forEach((q, i) => {
        let d = Math.hypot(q.x - w[0], q.y - w[1]) / q.r;
        if (d < m) {
            m = d;
            b = i;
        }
    });
    if (camera.l >= 6 && m < 1.4) {
        showGenre(b);
    }
};

overlay.onpointercancel = (event) => {
    pointers.delete(event.pointerId);
    isDragging = pointers.size > 0;
};

overlay.onpointerleave = () => {
    pointerAt = null;
    hoveredArtist = null;
};
overlay.addEventListener(
    "wheel",
    (event) => {
        event.preventDefault();
        if (started && !lightSpeed.on) {
            zoomBy(Math.max(-0.5, Math.min(0.5, event.deltaY * (event.ctrlKey ? 0.01 : 0.0016))), event.clientX, event.clientY);
        }
    },
    {
        passive: false,
    },
);

overlay.onkeydown = (event) => {
    if (lightSpeed.on) {
        return;
    }
    let s = cameraDistance * 0.12;
    const k = {
        ArrowLeft: [-s, 0],
        ArrowRight: [s, 0],
        ArrowUp: [0, s],
        ArrowDown: [0, -s],
    }[event.key];
    if (k) {
        stopFlight();
        camera.x += k[0] * cosTurn - k[1] * sinTurn;
        camera.y += k[0] * sinTurn + k[1] * cosTurn;
        keepInBounds();
        event.preventDefault();
    } else if (event.key === "+" || event.key === "=") {
        zoomBy(-0.3);
    } else if (event.key === "-") {
        zoomBy(0.3);
    }
};


addEventListener("keydown", (event) => {
    if (event.key === "Escape" && step >= 0) {
        return endTour();
    }
    if (event.key === "Escape") {
        byId("hits").replaceChildren();
        if (started) {
            closePanel();
        }
    }
});

const searchAll = () => {
    const q = normalize(byId("q").value);
    if (!q) {
        return [];
    }
    const gs = genres
        .map((x, i) => [x.n, arms[x.a] + " genre", () => showGenre(i), normalize(x.n)])
        .filter((x) => x[3].includes(q))
        .slice(0, 3);
    let sc = [];
    for (let i = 0; i < genres.length && sc.length < 3; i++) {
        genres[i].m.forEach((m, k) => {
            if (sc.length < 3 && m.includes(q) && !gs.some((x) => normalize(x[0]) === m)) {
                sc.push([capitalize(m), "in " + genres[i].n, () => showScene(i, k)]);
            }
        });
    }
    return [
        ...gs,
        ...sc,
        ...artists
            .filter((s) => s.s.includes(q))
            .sort((artist, other) => (other.s === q) - (artist.s === q) || other.s.startsWith(q) - artist.s.startsWith(q) || other.fame - artist.fame)
            .slice(0, 7)
            .map((artist) => [artist.name, genres[artist.g].n, () => showArtist(artist)]),
    ];
};
const openResult = (r) => {
    byId("q").value = "";
    byId("hits").replaceChildren();
    r[2]();
};

byId("q").oninput = () => {
    let r = searchAll();
    byId("hits").replaceChildren(
        ...r.map((x) =>
            element(
                "button",
                {
                    onclick: () => openResult(x),
                },
                x[0],
                element("span", {
                    textContent: x[1],
                }),
            ),
        ),
        ...(!r.length && byId("q").value.trim()
            ? [
                  element("p", {
                      className: "sm",
                      style: "padding:12px",
                      textContent: "Not in the galaxy yet.",
                  }),
              ]
            : []),
    );
};


byId("q").onkeydown = (event) => {
    if (event.key === "Enter") {
        const r = searchAll();
        if (r[0]) {
            openResult(r[0]);
        }
    }
};
let phase = 0;
const spinSpeed = (q) => -1.1 / (q.r + 12);

function rotateGenres() {
    for (const q of genres) {
        const a = q.w * phase;
        q.c = Math.cos(a);
        q.s = Math.sin(a);
    }
}

const worldX = (artist) => {
    const genre = genres[artist.g];
    return genre.x + artist.ox * genre.c - artist.oy * genre.s;
};


const worldY = (artist) => {
    let genre = genres[artist.g];
    return genre.y + artist.ox * genre.s + artist.oy * genre.c;
};


const rotatePoint = (q, x, y) => [
    q.x + x * q.c - y * q.s,
    q.y + x * q.s + y * q.c,
];
let camera = {
    x: 0,
    y: 0,
    l: Math.log(330),
    t: 1.42,
    w: 0.35,
};

let viewWidth = 1;
let viewHeight = 1;
let pixelRatio = 1;
let offsetX = 0;
let offsetY = 0;
let currentFlight = null;
let started = false;
let farShift = 0;
const leanAmount = (l, r) => ramp(r, 230, 60) * ramp(l, 6.9, 5.7);
const tiltForZoom = (l, r = Math.hypot(camera.x, camera.y)) => {
    const k = ramp(l, Math.log(90), Math.log(1900) + farShift);
    const t = 0.3 + 0.62 * k * k;
    return t + (1.08 - t) * leanAmount(l, r);
};
let leaning = false;
let cosTurn = 1;
let sinTurn = 0;
let cosTilt = 1;
let sinTilt = 0;
let cameraDistance = 1;
let focalLength = 1.6;
let aspect = 1;

function updateCamera() {
    cosTurn = Math.cos(camera.w);
    sinTurn = Math.sin(camera.w);
    cosTilt = Math.cos(camera.t);
    sinTilt = Math.sin(camera.t);
    cameraDistance = Math.exp(camera.l);
    aspect = viewWidth / viewHeight;
    focalLength = 1.6 * Math.min(1, aspect * 1.05);
}


// math. dont touch
function project(x, y, z = 0) {
    let a = x - camera.x;
    let b = y - camera.y;
    const X = a * cosTurn + b * sinTurn;
    const Y = b * cosTurn - a * sinTurn;
    const w = cameraDistance + Y * sinTilt - z * cosTilt;
    if (w < 1) {
        return null;
    }
    return [
        (((X * focalLength) / aspect / w + offsetX + 1) * viewWidth) / 2,
        ((1 - ((Y * cosTilt + z * sinTilt) * focalLength) / w - offsetY) *
            viewHeight) /
            2,
        (focalLength * viewHeight) / 2 / w,
    ];
}
const projectStar = (artist) =>
    project(worldX(artist), worldY(artist), artist.z || 0);

function unproject(x, y) {
    const u = (((x / viewWidth) * 2 - 1 - offsetX) * aspect) / focalLength;
    let v = (1 - (y / viewHeight) * 2 - offsetY) / focalLength;
    const q = cosTilt - v * sinTilt;
    if (q < 0.05) {
        return null;
    }
    const Y = (v * cameraDistance) / q;
    const X = u * (cameraDistance + Y * sinTilt);
    return [
        camera.x + X * cosTurn - Y * sinTurn,
        camera.y + X * sinTurn + Y * cosTurn,
    ];
}

const isWideScreen = () => innerWidth > 760;
const homeDistance = () => (isWideScreen() ? 1.34 : 1.84) * galaxyRadius;

const homeView = () => {
    const d = (isWideScreen() ? -0.107 : -0.05) * galaxyRadius;
    let w = camera.w;
    return {
        x: -d * Math.sin(w),
        y: d * Math.cos(w),
        l: Math.log(homeDistance()),
    };
};

function flyTo(to, sec = 2.6, caps) {
    sec = reducedMotion ? 0 : sec;
    const a = {
        ...camera,
    };
    const b = {
        ...camera,
        ...to,
    };
    if (to.on) {
        b.x = worldX(to.on);
        b.y = worldY(to.on);
    }
    if (to.t === undefined) {
        b.t = tiltForZoom(b.l, Math.hypot(b.x, b.y));
    }
    const far = Math.hypot(b.x - a.x, b.y - a.y);
    const up = Math.max(0, Math.log(far * 1.15 + 1) - Math.max(a.l, b.l));
    return new Promise((ok) => {
        if (currentFlight) {
            currentFlight.ok(false);
        }
        currentFlight = {
            a,
            b,
            on: to.on,
            up,
            n: 0,
            sec,
            ok,
            caps: caps || [],
        };
        if (caps) {
            document.body.classList.add('cine');
        }
    });
}
function stepFlight(dt) {
    const artist = currentFlight;
    if (!artist) {
        return;
    }
    artist.n += dt / (artist.sec || 1e-6);
    let k = Math.min(1, artist.n);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    if (artist.on) {
        artist.b.x = worldX(artist.on);
        artist.b.y = worldY(artist.on);
    }
    const m =
        artist.b.l < artist.a.l ? 1 - Math.pow(1 - e, 1.7) : Math.pow(e, 1.7);
    camera.x = artist.a.x + (artist.b.x - artist.a.x) * m;
    camera.y = artist.a.y + (artist.b.y - artist.a.y) * m;
    camera.l =
        artist.a.l +
        (artist.b.l - artist.a.l) * e +
        artist.up * Math.sin(Math.PI * e);
    camera.t = artist.a.t + (artist.b.t - artist.a.t) * e;
    camera.w = artist.a.w + (artist.b.w - artist.a.w) * e;
    const c = [...artist.caps].reverse().find((c) => k >= c[0]);
    if (c && byId('cap').textContent !== c[1]) {
        byId('cap').textContent = c[1];
    }
    if (k >= 1) {
        currentFlight = null;
        document.body.classList.remove('cine');
        artist.ok(true);
    }
}

const stopFlight = () => {
    if (currentFlight) {
        const f = currentFlight;
        currentFlight = null;
        document.body.classList.remove('cine');
        f.ok(false);
    }
};


let isDragging = false;
function driftGenres(dt) {
    if (reducedMotion) {
        return;
    }
    const d = dt * (1 + 5 * ramp(camera.l, 5.6, 7.4));
    // keep the selected star still while its genre turns
    let ride = null;
    if (!currentFlight && camera.l < 5.7) {
        let m = 1.25;
        for (const q of genres) {
            const k = Math.hypot(camera.x - q.x, camera.y - q.y) / q.r;
            if (k < m) {
                m = k;
                ride = q;
            }
        }
    }
    if (ride) {
        const a = ride.w * d;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const x = camera.x - ride.x;
        const y = camera.y - ride.y;
        camera.x = ride.x + x * c - y * s;
        camera.y = ride.y + x * s + y * c;
    }
    phase += d;
    rotateGenres();
    if (!currentFlight && !isDragging && started) {
        let a = dt * 0.016 * ramp(camera.l, 6, 7.4);
        const c = Math.cos(a);
        const s = Math.sin(a);
        const x = camera.x;
        camera.w += a;
        camera.x = x * c - camera.y * s;
        camera.y = x * s + camera.y * c;
    }
}

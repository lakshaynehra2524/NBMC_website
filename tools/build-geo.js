/* =========================================================
   NBMC — GEO DATA BUILDER (one-off, no dependencies)
   ---------------------------------------------------------
   Turns a Natural Earth "Admin 0 – Countries" GeoJSON file
   (public domain, https://www.naturalearthdata.com/) into the
   compact assets/geo/countries.json used by globe.js.

   usage:
     node tools/build-geo.js <ne_50m_admin_0_countries.geojson> [out.json]

   Output (all coordinates quantised to 0.01°, delta-encoded):
     countries[i] = { n: name, r: UN region, s: subregion,
                      b: [minLon, minLat, maxLon, maxLat] (×100),
                      p: [ polygon: [ ring: [dLon, dLat, dLon, dLat, …] ] ] }
     land.p  = node positions [lon, lat, …] (×100, absolute)
     land.c  = owning country index per node
     land.l  = link index pairs [a, b, …]

   The geography is never altered here beyond quantisation;
   the land network is generated from it, deterministically.
========================================================= */

"use strict";

const fs = require("fs");
const path = require("path");

const src = process.argv[2];
const out = process.argv[3] || path.join(__dirname, "..", "assets", "geo", "countries.json");
if (!src) {
    console.error("usage: node tools/build-geo.js <countries.geojson> [out.json]");
    process.exit(1);
}

const Q = 100; // 0.01°
const geo = JSON.parse(fs.readFileSync(src, "utf8"));

/* ---------- countries ---------- */

const countries = [];
let vertexCount = 0;

for (const f of geo.features) {
    const pr = f.properties;
    const g = f.geometry;
    if (!g) continue;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const encoded = [];
    const raw = []; // kept in memory for point-in-polygon, not written

    for (const poly of polys) {
        const encPoly = [];
        const rawPoly = [];
        for (const ring of poly) {
            const enc = [];
            const rr = [];
            let px = 0, py = 0;
            let lastX = null, lastY = null;
            for (const [lon, lat] of ring) {
                const x = Math.round(lon * Q);
                const y = Math.round(lat * Q);
                if (x === lastX && y === lastY) continue; // drop duplicates created by quantising
                lastX = x; lastY = y;
                enc.push(x - px, y - py);
                px = x; py = y;
                rr.push([x / Q, y / Q]);
                if (x < minX) minX = x; if (x > maxX) maxX = x;
                if (y < minY) minY = y; if (y > maxY) maxY = y;
            }
            if (rr.length >= 4) {
                encPoly.push(enc);
                rawPoly.push(rr);
                vertexCount += rr.length;
            }
        }
        if (encPoly.length) {
            encoded.push(encPoly);
            raw.push(rawPoly);
        }
    }
    if (!encoded.length) continue;

    countries.push({
        n: pr.NAME_LONG || pr.NAME || pr.ADMIN,
        r: pr.REGION_UN || pr.CONTINENT || "",
        s: pr.SUBREGION || "",
        b: [minX, minY, maxX, maxY],
        p: encoded,
        _raw: raw
    });
}

/* ---------- point in polygon (even-odd over all rings) ---------- */

function inRing(lon, lat, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

function countryAt(lon, lat) {
    for (let i = 0; i < countries.length; i++) {
        const c = countries[i];
        const [a, b, cc, d] = c.b;
        if (lon * Q < a || lon * Q > cc || lat * Q < b || lat * Q > d) continue;
        for (const poly of c._raw) {
            let inside = false;
            for (const ring of poly) if (inRing(lon, lat, ring)) inside = !inside;
            if (inside) return i;
        }
    }
    return -1;
}

/* ---------- land network (img1 look) ---------- */

// deterministic PRNG so every build is identical
let seed = 20261127;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const CANDIDATES = 12000;
const golden = Math.PI * (3 - Math.sqrt(5));
const nodes = [];

for (let i = 0; i < CANDIDATES; i++) {
    const y = 1 - ((i + 0.5) / CANDIDATES) * 2;
    const th = golden * i;
    let lat = Math.asin(y) * 180 / Math.PI;
    let lon = (((th * 180 / Math.PI) % 360) + 540) % 360 - 180;
    // organic jitter (≈ a third of the spacing)
    lat += (rand() - 0.5) * 0.9;
    lon += (rand() - 0.5) * 0.9 / Math.max(0.2, Math.cos(lat * Math.PI / 180));
    if (lat < -60) continue; // leave Antarctica to its border only
    const c = countryAt(lon, lat);
    if (c >= 0) nodes.push({ lon, lat, c });
}

// unit vectors for distance checks
const toV = (n) => {
    const la = n.lat * Math.PI / 180, lo = n.lon * Math.PI / 180;
    return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
};
nodes.forEach((n) => { n.v = toV(n); });

// grid buckets of 4°
const bucket = new Map();
const key = (lat, lon) => `${Math.floor(lat / 4)}|${Math.floor(lon / 4)}`;
nodes.forEach((n, i) => {
    const k = key(n.lat, n.lon);
    if (!bucket.has(k)) bucket.set(k, []);
    bucket.get(k).push(i);
});

const MAX_ANGLE = 4.2 * Math.PI / 180; // never bridge oceans
const K = 3;
const links = new Set();

nodes.forEach((n, i) => {
    const bl = Math.floor(n.lat / 4), bo = Math.floor(n.lon / 4);
    const near = [];
    for (let dl = -1; dl <= 1; dl++) {
        for (let dob = -2; dob <= 2; dob++) {
            let lo = bo + dob;
            if (lo < -45) lo += 90; if (lo >= 45) lo -= 90;
            const list = bucket.get(`${bl + dl}|${lo}`);
            if (!list) continue;
            for (const j of list) {
                if (j === i) continue;
                const m = nodes[j];
                const dot = n.v[0] * m.v[0] + n.v[1] * m.v[1] + n.v[2] * m.v[2];
                const ang = Math.acos(Math.min(1, dot));
                if (ang <= MAX_ANGLE) near.push([ang, j]);
            }
        }
    }
    near.sort((a, b) => a[0] - b[0]);
    near.slice(0, K).forEach(([, j]) => links.add(i < j ? `${i},${j}` : `${j},${i}`));
});

const land = {
    p: nodes.flatMap((n) => [Math.round(n.lon * Q), Math.round(n.lat * Q)]),
    c: nodes.map((n) => n.c),
    l: [...links].flatMap((s) => s.split(",").map(Number))
};

/* ---------- write ---------- */

const payload = {
    v: 1,
    source: "Natural Earth 1:50m Admin 0 – Countries (public domain). Quantised to 0.01°.",
    q: Q,
    countries: countries.map(({ _raw, ...c }) => c),
    land
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(payload));

const kb = (fs.statSync(out).size / 1024).toFixed(0);
console.log(`countries: ${countries.length}, border vertices: ${vertexCount}, land nodes: ${nodes.length}, links: ${links.size}`);
console.log(`wrote ${out} (${kb} KB)`);

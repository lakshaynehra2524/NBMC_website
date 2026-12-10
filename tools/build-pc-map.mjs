/* =========================================================
   NBMC — PARLIAMENTARY CONSTITUENCY MAP BUILDER
   ---------------------------------------------------------
   Turns an India Parliamentary Constituencies GeoJSON
   (2008 delimitation, 543 seats) into the compact
   assets/pc-data.json used by the constituency view in
   home.js, and enriches it with victory margins from a
   candidate-level results CSV when one is supplied.

   Sources used for the shipped file:
     boundaries: datameet/maps (CC0)
       parliamentary-constituencies/india_pc_2019_simplified.geojson
     margins: sameerumralkar/india-lok-sabha-results
       data/candidates.csv (ECI-derived)

   usage:
     node tools/build-pc-map.mjs <pc.geojson> [candidates.csv]

   Output:
     { meta: { source, note, generated, matched, total },
       pcs: [ { n: <atlas seat name>, st: <state slug>,
                d: "M… Z", lx, ly,
                m: { "2024": margin, … } } ] }

   Coordinates are projected into the shared 1000 x 1115
   equirectangular SVG space used by assets/nbmc-atlas-data.json
   (an affine lon/lat fit per axis, derived from the state
   outlines already in that file), then simplified.
========================================================= */

"use strict";

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

const srcGeo = process.argv[2];
const srcCsv = process.argv[3] || null;
const atlasPath = path.join(ROOT, "assets", "nbmc-atlas-data.json");
const outPath = path.join(ROOT, "assets", "pc-data.json");

if (!srcGeo) {
    console.error("usage: node tools/build-pc-map.mjs <pc.geojson> [candidates.csv]");
    process.exit(1);
}

const geojson = JSON.parse(fs.readFileSync(srcGeo, "utf8"));
const atlas = JSON.parse(fs.readFileSync(atlasPath, "utf8"));

/* ---------- state name -> repo slug ---------- */

const STATE_ALIASES = {
    "andaman & nicobar": "andaman-and-nicobar-islands",
    "andaman and nicobar": "andaman-and-nicobar-islands",
    "dadra & nagar haveli": "dadra-and-nagar-haveli-and-daman-and-diu",
    "daman & diu": "dadra-and-nagar-haveli-and-daman-and-diu",
    "dadra and nagar haveli and daman and diu": "dadra-and-nagar-haveli-and-daman-and-diu",
    "orissa": "odisha",
    "uttaranchal": "uttarakhand",
    "jammu & kashmir": "jammu-and-kashmir",
    "jammu and kashmir": "jammu-and-kashmir",
};

const slugify = (s) => String(s || "").toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function stateSlug(name) {
    const k = String(name || "").toLowerCase().trim();
    if (STATE_ALIASES[k]) return STATE_ALIASES[k];
    const s = slugify(name);
    return s === "nct-of-delhi" ? "delhi" : s;
}

/* ---------- name normalisation for matching ---------- */

const norm = (s) => String(s || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\((sc|st)\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
        const cur = [i];
        for (let j = 1; j <= n; j++) {
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = cur;
    }
    return prev[n];
}

/* manual name fixes for seats whose official names differ between
   the boundary file and the results file (state slug + normalised
   boundary name -> official seat name in nbmc-atlas-data.json) */
const OVERRIDES = {
    // Assam was re-delimited in 2023; the boundary file keeps the 2008 names
    "assam|mangaldoi": "Darrang-Udalguri",
    "assam|kaliabor": "Kaziranga",
    "assam|tezpur": "Sonitpur",
    "assam|autonomous district": "Diphu",
    // renames / spelling variants
    "telangana|bhuvanagiri": "Bhongir",
    "jammu-and-kashmir|anantnag": "Anantnag-Rajouri",
    "andhra-pradesh|anantapuramu": "Ananthapur",
};

/* fixes keyed by state slug + boundary PC number (source labels collide) */
const NO_OVERRIDES = {
    "maharashtra|30": "Mumbai South Central",
    "maharashtra|31": "Mumbai South",
};

/* ---------- per-state bbox in lon/lat from the PC file ---------- */

const features = geojson.features || [];
const stateLL = new Map(); // slug -> [minLon, minLat, maxLon, maxLat]

function grow(box, lon, lat) {
    if (lon < box[0]) box[0] = lon;
    if (lat < box[1]) box[1] = lat;
    if (lon > box[2]) box[2] = lon;
    if (lat > box[3]) box[3] = lat;
}

for (const f of features) {
    const slug = stateSlug(f.properties.st_name);
    const box = stateLL.get(slug) || [Infinity, Infinity, -Infinity, -Infinity];
    const g = f.geometry;
    if (!g) continue;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) for (const ring of poly) for (const [lon, lat] of ring) grow(box, lon, lat);
    stateLL.set(slug, box);
}

/* ---------- per-state bbox in atlas space from the shipped outlines ---------- */

function bboxOfPath(d) {
    const nums = (d || "").match(/-?\d+(?:\.\d+)?/g) || [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i + 1 < nums.length; i += 2) {
        const x = +nums[i], y = +nums[i + 1];
        if (!isFinite(x) || !isFinite(y)) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
    }
    return isFinite(minX) ? [minX, minY, maxX, maxY] : null;
}

/* ---------- least-squares affine per axis ---------- */

function fit(pairs) {
    // pairs: [[u, v], ...] solve v = a*u + b
    const n = pairs.length;
    let su = 0, sv = 0, suu = 0, suv = 0;
    for (const [u, v] of pairs) { su += u; sv += v; suu += u * u; suv += u * v; }
    const denom = n * suu - su * su;
    const a = denom === 0 ? 0 : (n * suv - su * sv) / denom;
    const b = (sv - a * su) / n;
    return [a, b];
}

const xPairs = [], yPairs = [];
const usable = [];
for (const [slug, ll] of stateLL) {
    const d = atlas.geo && atlas.geo[slug];
    if (!d) continue;
    const bb = bboxOfPath(d);
    if (!bb) continue;
    usable.push([slug, ll, bb]);
    xPairs.push([ll[0], bb[0]], [ll[2], bb[2]]);
    yPairs.push([ll[1], bb[3]], [ll[3], bb[1]]); // lat grows up, SVG y grows down
}
if (xPairs.length < 8) {
    console.error("not enough state bboxes to fit the projection");
    process.exit(1);
}

/* two-pass fit: states whose outline disagrees structurally with the
   boundary file (merged UTs, multi-enclave territories, UT splits)
   are trimmed instead of skewing the affine */
function residualOf(slug, ll, bb, ax, bx, ay, by) {
    const px1 = ax * ll[0] + bx, px2 = ax * ll[2] + bx;
    const py1 = ay * ll[1] + by, py2 = ay * ll[3] + by;
    return Math.max(Math.abs(px1 - bb[0]), Math.abs(px2 - bb[2]), Math.abs(py1 - bb[3]), Math.abs(py2 - bb[1]));
}

let [ax, bx] = fit(xPairs);
let [ay, by] = fit(yPairs);
const residuals = usable.map(([slug, ll, bb]) => [slug, residualOf(slug, ll, bb, ax, bx, ay, by)]);
const sorted = residuals.map((r) => r[1]).sort((a, b) => a - b);
const median = sorted[Math.floor(sorted.length / 2)];
const cutoff = Math.max(20, median * 4);
const kept = usable.filter((u) => residualOf(u[0], u[1], u[2], ax, bx, ay, by) <= cutoff);
const dropped = residuals.filter((r) => r[1] > cutoff).map((r) => r[0] + " (" + r[1].toFixed(0) + "px)");
if (kept.length >= 8 && kept.length < usable.length) {
    const xp2 = [], yp2 = [];
    for (const [, ll, bb] of kept) {
        xp2.push([ll[0], bb[0]], [ll[2], bb[2]]);
        yp2.push([ll[1], bb[3]], [ll[3], bb[1]]);
    }
    [ax, bx] = fit(xp2);
    [ay, by] = fit(yp2);
}
const project = (lon, lat) => [ax * lon + bx, ay * lat + by];

/* report the fit */
let maxRes = 0;
for (const [slug, ll, bb] of kept) maxRes = Math.max(maxRes, residualOf(slug, ll, bb, ax, bx, ay, by));
console.log(`projection fit: x = ${ax.toFixed(4)}*lon + ${bx.toFixed(2)}  |  y = ${ay.toFixed(4)}*lat + ${by.toFixed(2)}  |  max state bbox residual ${maxRes.toFixed(1)} px`);
if (dropped.length) console.log(`trimmed from fit: ${dropped.join(", ")}`);

/* ---------- Douglas-Peucker in projected space ---------- */

function simplify(points, tol) {
    if (points.length <= 4) return points;
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]];
    const tol2 = tol * tol;
    while (stack.length) {
        const [first, last] = stack.pop();
        let maxD = 0, idx = -1;
        const [x1, y1] = points[first];
        const [x2, y2] = points[last];
        const dx = x2 - x1, dy = y2 - y1;
        const len2 = dx * dx + dy * dy;
        for (let i = first + 1; i < last; i++) {
            const [px, py] = points[i];
            let d2;
            if (len2 === 0) {
                d2 = (px - x1) ** 2 + (py - y1) ** 2;
            } else {
                let t = ((px - x1) * dx + (py - y1) * dy) / len2;
                t = Math.max(0, Math.min(1, t));
                d2 = (px - (x1 + t * dx)) ** 2 + (py - (y1 + t * dy)) ** 2;
            }
            if (d2 > maxD) { maxD = d2; idx = i; }
        }
        if (maxD > tol2 && idx > 0) {
            keep[idx] = 1;
            stack.push([first, idx], [idx, last]);
        }
    }
    const out = [];
    for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i]);
    return out;
}

/* ---------- ring helpers ---------- */

function ringArea(ring) {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    }
    return Math.abs(a / 2);
}

function ringCentroid(ring) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
        a += cross;
        cx += (ring[j][0] + ring[i][0]) * cross;
        cy += (ring[j][1] + ring[i][1]) * cross;
    }
    if (Math.abs(a) < 1e-9) {
        const bb = ring.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
        return [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
    }
    a /= 2;
    return [cx / (6 * a), cy / (6 * a)];
}

const fmt = (v) => {
    const r = Math.round(v * 10) / 10;
    return String(r);
};

/* ---------- results CSV: margins by year ---------- */

const results = new Map(); // `${year}|${slug}|${normName}` -> margin
const resultsByNo = new Map(); // `${year}|${slug}|${pcNo}` -> margin
const winnerByKey = new Map(); // `${year}|${slug}|${normName}` -> party

if (srcCsv && fs.existsSync(srcCsv)) {
    const text = fs.readFileSync(srcCsv, "utf8");
    const lines = text.split(/\r?\n/);
    const head = lines[0].split(",");
    const col = (name) => head.indexOf(name);
    const iYear = col("year"), iState = col("state"), iNo = col("pc_no"), iName = col("pc_name"),
        iVotes = col("votes"), iRank = col("rank"), iUncontested = col("uncontested"), iParty = col("party");
    const best = new Map(); // key -> { votes, rank }
    for (let li = 1; li < lines.length; li++) {
        const line = lines[li];
        if (!line) continue;
        // candidate names may contain commas inside quotes
        const cells = [];
        let cur = "", q = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (q) {
                if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
                else if (ch === '"') q = false;
                else cur += ch;
            } else if (ch === '"') q = true;
            else if (ch === ",") { cells.push(cur); cur = ""; }
            else cur += ch;
        }
        cells.push(cur);
        const year = +cells[iYear];
        if (!(year >= 2009)) continue; // 2008 delimitation only
        if (+cells[iUncontested] === 1) continue;
        const slug = stateSlug(cells[iState]);
        const votes = +cells[iVotes];
        if (!isFinite(votes)) continue;
        const rank = +cells[iRank];
        if (rank !== 1 && rank !== 2) continue;
        const key = `${year}|${slug}|${norm(cells[iName])}`;
        const rec = best.get(key) || {};
        if (rank === 1) { rec.first = Math.max(rec.first || 0, votes); rec.party = cells[iParty]; }
        else rec.second = Math.max(rec.second || 0, votes);
        best.set(key, rec);
        const recNo = best.get(`${year}|${slug}|#${+cells[iNo]}`) || {};
        if (rank === 1) recNo.first = Math.max(recNo.first || 0, votes);
        else recNo.second = Math.max(recNo.second || 0, votes);
        best.set(`${year}|${slug}|#${+cells[iNo]}`, recNo);
    }
    for (const [key, rec] of best) {
        if (rec.first != null && rec.second != null) {
            const margin = rec.first - rec.second;
            if (key.includes("|#")) resultsByNo.set(key, margin);
            else results.set(key, margin);
        }
        if (rec.party && !key.includes("|#")) winnerByKey.set(key, rec.party);
    }
    console.log(`margins parsed: ${results.size} seats by name, ${resultsByNo.size} by number`);
}

/* ---------- atlas seat index ---------- */

const seatIndex = new Map(); // `${slug}|${norm(name)}` -> atlas pc
for (const pc of atlas.pcs || []) seatIndex.set(`${pc.st}|${norm(pc.s)}`, pc);

const byState = new Map();
for (const pc of atlas.pcs || []) {
    const arr = byState.get(pc.st) || [];
    arr.push(pc);
    byState.set(pc.st, arr);
}

function matchSeat(slug, name, pcNo) {
    const n = norm(name);
    const key = `${slug}|${n}`;
    if (NO_OVERRIDES[`${slug}|${pcNo}`]) {
        const target = norm(NO_OVERRIDES[`${slug}|${pcNo}`]);
        const hit = (byState.get(slug) || []).find((p) => norm(p.s) === target);
        if (hit) return { pc: hit, how: "override" };
    }
    if (seatIndex.has(key)) return { pc: seatIndex.get(key), how: "exact" };
    // a seat whose name extends the source name ("Janjgir" -> "Janjgir-Champa")
    let bestPrefix = null, bestExtra = Infinity;
    for (const pc of byState.get(slug) || []) {
        const pn = norm(pc.s);
        if (pn.startsWith(n + " ") || n.startsWith(pn + " ")) {
            const extra = Math.abs(pn.length - n.length);
            if (extra < bestExtra) { bestExtra = extra; bestPrefix = pc; }
        }
    }
    if (bestPrefix) return { pc: bestPrefix, how: "prefix" };
    if (OVERRIDES[key]) {
        const target = norm(OVERRIDES[key]);
        const hit = (byState.get(slug) || []).find((p) => norm(p.s) === target);
        if (hit) return { pc: hit, how: "override" };
    }
    // fuzzy within the state
    let best = null, bestD = Infinity;
    for (const pc of byState.get(slug) || []) {
        const d = levenshtein(n, norm(pc.s));
        if (d < bestD) { bestD = d; best = pc; }
    }
    if (best && bestD <= 4) return { pc: best, how: "fuzzy(" + bestD + ")" };
    // unique name anywhere (e.g. Leh lives under Jammu & Kashmir in the boundary file)
    const global = [];
    for (const pc of atlas.pcs || []) if (norm(pc.s) === n) global.push(pc);
    if (global.length === 1) return { pc: global[0], how: "global" };
    return { pc: null, how: "unmatched", best, bestD };
}

/* ---------- build paths ---------- */

const TOL = 0.45;
const out = [];
const report = { exact: 0, pcno: 0, fuzzy: 0, global: 0, override: 0, unmatched: [] };
const fuzzyLog = [];
const seatOwner = new Map();
const usedSeats = new Set();

for (const f of features) {
    const slug = stateSlug(f.properties.st_name);
    const name = f.properties.pc_name;
    const match = matchSeat(slug, name, f.properties.pc_no);
    if (!match.pc) {
        report.unmatched.push(`${f.properties.st_name} / ${name}`);
        continue;
    }
    const seatKey = match.pc.st + "|" + match.pc.s;
    if (usedSeats.has(seatKey)) {
        report.unmatched.push(`DUPLICATE GEOMETRY for ${seatKey} (${name}) - first claimed by ${seatOwner.get(seatKey)} [${match.how}]`);
        continue;
    }
    usedSeats.add(seatKey);
    seatOwner.set(seatKey, name);
    if (match.how === "exact") report.exact++;
    else if (match.how === "pcno") report.pcno++;
    else if (match.how === "global") report.global++;
    else if (match.how === "override") report.override++;
    else if (match.how.startsWith("fuzzy")) { report.fuzzy++; fuzzyLog.push(`${name} -> ${match.pc.s} [${match.how}]`); }

    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    const rings = [];
    let labelPt = null, labelArea = -1;
    for (const poly of polys) {
        for (let ri = 0; ri < poly.length; ri++) {
            const ring = poly[ri].map(([lon, lat]) => project(lon, lat));
            const simp = simplify(ring, TOL);
            if (simp.length < 4) continue;
            const area = ringArea(simp);
            if (area < 0.02) continue;
            rings.push(simp);
            if (ri === 0 && area > labelArea) {
                labelArea = area;
                labelPt = ringCentroid(simp);
            }
        }
    }
    if (!rings.length) {
        report.unmatched.push(`EMPTY after simplify: ${f.properties.st_name} / ${name}`);
        continue;
    }
    const d = rings.map((r) => "M" + r.map(([x, y]) => fmt(x) + " " + fmt(y)).join(" L") + " Z").join(" ");
    const margins = {};
    for (const year of atlas.years) {
        const m = results.get(`${year}|${match.pc.st}|${norm(match.pc.s)}`)
            ?? resultsByNo.get(`${year}|${match.pc.st}|#${f.properties.pc_no}`)
            ?? results.get(`${year}|${slug}|${norm(name)}`);
        if (m != null) margins[year] = m;
    }
    out.push({ n: match.pc.s, st: match.pc.st, d, lx: Math.round(labelPt[0] * 10) / 10, ly: Math.round(labelPt[1] * 10) / 10, m: margins });
}

out.sort((a, b) => (a.st + a.n).localeCompare(b.st + b.n));

/* seats that have no geometry (should be none) */
const missing = (atlas.pcs || []).filter((p) => !usedSeats.has(p.st + "|" + p.s));

fs.writeFileSync(outPath, JSON.stringify({
    meta: {
        source: "Boundaries: datameet/maps parliamentary-constituencies (india_pc_2019_simplified.geojson, CC0). Margins: sameerumralkar/india-lok-sabha-results (ECI-derived candidate results).",
        note: "Projected to the shared equirectangular SVG space of assets/nbmc-atlas-data.json and simplified. Seat names follow nbmc-atlas-data.json.",
        generated: new Date().toISOString().slice(0, 10),
        matched: out.length,
        total: (atlas.pcs || []).length,
    },
    pcs: out,
}, null, 0));

console.log(`matched ${out.length} / ${(atlas.pcs || []).length} seats (exact ${report.exact}, pcno ${report.pcno}, fuzzy ${report.fuzzy}, global ${report.global}, override ${report.override})`);
if (fuzzyLog.length) console.log("fuzzy matches:\n  " + fuzzyLog.join("\n  "));
if (report.unmatched.length) console.log("unmatched/duplicates:\n  " + report.unmatched.join("\n  "));
if (missing.length) console.log("seats without geometry:\n  " + missing.map((p) => p.st + " / " + p.s).join("\n  "));
const withMargin = out.filter((p) => Object.keys(p.m).length).length;
console.log(`margin coverage: ${withMargin} seats`);

/* sanity check: does the results file agree with the shipped seat winners? */
const atlasSeat = new Map((atlas.pcs || []).map((p) => [p.st + "|" + norm(p.s), p]));
let agree = 0;
const pairs = new Map();
for (const p of out) {
    const a = atlasSeat.get(p.st + "|" + norm(p.n));
    if (!a || !a.y) continue;
    for (const year of atlas.years) {
        const csv = winnerByKey.get(`${year}|${p.st}|${norm(p.n)}`);
        const aw = a.y[year];
        if (!csv || !aw) continue;
        if (csv === aw) agree++;
        else pairs.set(aw + " -> " + csv, (pairs.get(aw + " -> " + csv) || 0) + 1);
    }
}
const topPairs = [...pairs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + " (" + v + ")").join(", ");
console.log(`winner cross-check: ${agree} agree, ${[...pairs.values()].reduce((x, y) => x + y, 0)} differ${topPairs ? " - " + topPairs : ""}`);
console.log(`wrote ${path.relative(ROOT, outPath)} (${(fs.statSync(outPath).size / 1024).toFixed(0)} KB)`);

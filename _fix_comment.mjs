import { readFileSync, writeFileSync } from 'node:fs';
const p = 'E:/NBMC/Coding_one/Nbmc website 01/index.html';
let s = readFileSync(p, 'utf8');
const old = `    <!-- ==========================================================
       HERO + INDIA MAP EXPERIENCE (replaces globe journey)
       Geographic data note (documented): India visualization uses a simplified stylized SVG outline
       for storytelling only (no external geoJSON loaded). This does not assert political/territorial claims.
       For production boundaries, use a reputable source such as DataMeet India Maps (India state boundaries)
       or Natural Earth Admin-1 filtered to India, with proper license/attribution and verified alignment.
  =========================================================== -->`;
const n = `    <!-- ==========================================================
       HERO + INDIA ATLAS (interactive, data-driven map)
       Geographic shapes: rendered from compiled atlas dataset (assets/nbmc-atlas-data.json) shipped in this repo
       (visual reference). This does not assert political/territorial claims. For production boundaries use
       licensed sources (e.g. DataMeet India Maps or Natural Earth Admin-1 filtered to India) with attribution.
  =========================================================== -->`;
if (!s.includes(old)) { console.log('no'); process.exit(1); }
s = s.replace(old, n, 1);
writeFileSync(p, s, 'utf8');
console.log('ok');

import { readFileSync, writeFileSync } from 'node:fs';

const p = 'E:/NBMC/Coding_one/Nbmc website 01/home.css';
let s = readFileSync(p, 'utf8');

// Replace the big globe/story section (from "03. GLOBE STORY" comment through before "04. STORY COPY HIERARCHY"? Or easier: replace from "/* ---------------------------------------------------------\n   03." up to the start of "/* ---------------------------------------------------------\n   04. STORY COPY" — but in our file the structure changed? Let us inspect: in original, after hero section comes "03. GLOBE STORY..." then later "04. STORY COPY..." then "05..." etc., and at the end we have reduced-motion rules for globe-journey. I need to remove globe styles and add new styles.)

// Simpler approach: cut from "/* ---------------------------------------------------------\n   03. GLOBE STORY" to "/* ---------------------------------------------------------\n   04. STORY COPY HIERARCHY" (if exists) OR to before "05. GENERIC WORD REVEAL"? Let us look up actual markers.
const startMarker = '/* ---------------------------------------------------------\n   03. GLOBE STORY';
const altStart = '/* ---------------------------------------------------------\r\n   03. GLOBE STORY';
let si = s.indexOf(startMarker);
if (si < 0) si = s.indexOf(altStart);
if (si < 0) { console.error('no start'); process.exit(1); }

// find end: look for "04. STORY COPY HIERARCHY" or "05. GENERIC WORD REVEAL"
let ei = s.indexOf('/* ---------------------------------------------------------\n   04. STORY COPY', si);
if (ei < 0) ei = s.indexOf('/* ---------------------------------------------------------\r\n   04. STORY COPY', si);
if (ei < 0) ei = s.indexOf('/* ---------------------------------------------------------\n   05. GENERIC WORD REVEAL', si);
if (ei < 0) ei = s.indexOf('/* ---------------------------------------------------------\r\n   05. GENERIC WORD REVEAL', si);
if (ei < 0) { console.error('no end'); process.exit(1); }

console.log('replacing', si, ei);
const before = s.slice(0, si);
const after = s.slice(ei);

const newBlock = `/* ---------------------------------------------------------
   03. INDIA MAP EXPERIENCE (replaces globe story)
--------------------------------------------------------- */
.page-home .india-journey { position: relative; }
.page-home .india-map-section { background: var(--white); }
.page-home .india-map-wrap {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
  gap: clamp(32px, 5vw, 80px);
  align-items: center;
  max-width: 1400px;
  margin: 0 auto;
}
.page-home .india-map-copy .section-kicker { margin-bottom: 18px; }
.page-home .india-map-copy h2 {
  margin: 0 0 20px;
  font-family: "Instrument Serif", serif;
  font-weight: 400;
  font-size: clamp(2.4rem, 5vw, 4.6rem);
  line-height: 0.95;
  letter-spacing: -0.03em;
  color: var(--black);
}
.page-home .india-map-lead {
  font-family: "DM Sans", sans-serif;
  font-size: clamp(1rem, 1.4vw, 1.25rem);
  line-height: 1.6;
  color: var(--muted);
  max-width: 46ch;
  margin: 0 0 18px;
}
.page-home .india-map-note {
  font-family: "DM Mono", monospace;
  font-size: 11px;
  line-height: 1.7;
  letter-spacing: 0.04em;
  color: rgba(9,9,9,0.55);
  max-width: 52ch;
  margin: 0 0 24px;
}
.page-home .india-map-legend {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: "DM Mono", monospace;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--black);
}
.page-home .india-legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--red);
  box-shadow: 0 0 0 4px rgba(228,54,54,0.18);
}
.page-home .india-map-stage {
  position: relative;
  width: 100%;
  max-width: 560px;
  justify-self: center;
}
.page-home .india-svg {
  width: 100%;
  height: auto;
  display: block;
  overflow: visible;
}
.page-home .india-outline {
  fill: url(#indiaFillGrad);
  stroke: #E43636;
  stroke-width: 2.2;
  stroke-linejoin: round;
  stroke-linecap: round;
  filter: drop-shadow(0 18px 40px rgba(228,54,54,0.08));
}
.page-home .india-grid path {
  fill: none;
  stroke: rgba(228,54,54,0.22);
  stroke-width: 1;
  stroke-dasharray: 4 6;
}
.page-home .india-point { cursor: pointer; outline: none; }
.page-home .india-point:focus-visible .india-dot { stroke: var(--black); stroke-width: 3; }
.page-home .india-dot {
  fill: #E43636;
  stroke: #fffdf7;
  stroke-width: 2;
  transition: transform 0.25s var(--home-ease);
}
.page-home .india-point:hover .india-dot,
.page-home .india-point:focus .india-dot { transform: scale(1.35); transform-origin: center; }
.page-home .india-ping {
  fill: none;
  stroke: rgba(228,54,54,0.55);
  stroke-width: 1.5;
  animation: indiaPing 2.8s ease-out infinite;
}
.page-home .india-point:nth-child(2) .india-ping { animation-delay: 0.6s; }
.page-home .india-point:nth-child(3) .india-ping { animation-delay: 1.2s; }
@keyframes indiaPing {
  0% { transform: scale(0.7); opacity: 0.8; transform-origin: center; }
  100% { transform: scale(1.8); opacity: 0; transform-origin: center; }
}
.page-home .india-point-tooltip {
  position: absolute;
  left: 50%;
  top: 12%;
  transform: translate(-50%, 0);
  width: min(280px, 85vw);
  padding: 14px 16px;
  background: rgba(255,253,247,0.96);
  border: 1px solid rgba(9,9,9,0.12);
  border-radius: 12px;
  box-shadow: 0 20px 50px rgba(0,0,0,0.08);
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s ease, transform 0.2s ease;
  z-index: 5;
}
.page-home .india-point-tooltip.is-visible {
  opacity: 1;
  transform: translate(-50%, -4px);
}
.page-home .india-tt-title {
  display: block;
  font-family: "Manrope", sans-serif;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--black);
  margin-bottom: 6px;
}
.page-home .india-tt-desc {
  display: block;
  font-family: "DM Sans", sans-serif;
  font-size: 12px;
  line-height: 1.55;
  color: var(--muted);
}

/* Analytics preview */
.page-home .analytics-preview { background: var(--cream, #F6EFD2); }
.page-home .analytics-preview-inner { max-width: 1400px; margin: 0 auto; }
.page-home .analytics-preview-head { max-width: 720px; margin-bottom: clamp(32px, 4vw, 56px); }
.page-home .analytics-preview-head h2 {
  margin: 16px 0 20px;
  font-family: "Instrument Serif", serif;
  font-weight: 400;
  font-size: clamp(2.2rem, 4.5vw, 4.2rem);
  line-height: 0.98;
  letter-spacing: -0.03em;
}
.page-home .analytics-preview-intro {
  font-family: "DM Sans", sans-serif;
  font-size: 1.05rem;
  line-height: 1.65;
  color: var(--muted);
  margin: 0;
}
.page-home .analytics-preview-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: clamp(16px, 2.5vw, 28px);
  margin-bottom: clamp(40px, 5vw, 64px);
}
.page-home .analytics-stat-card {
  position: relative;
  padding: clamp(20px, 2.5vw, 32px);
  background: rgba(255,253,247,0.7);
  border: 1px solid rgba(9,9,9,0.1);
  border-radius: 16px;
  overflow: hidden;
}
.page-home .analytics-stat-label {
  display: block;
  font-family: "DM Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--muted);
  margin-bottom: 14px;
}
.page-home .analytics-stat-value {
  display: block;
  font-family: "Manrope", sans-serif;
  font-size: clamp(2.4rem, 4vw, 3.8rem);
  font-weight: 800;
  letter-spacing: -0.04em;
  color: var(--black);
  line-height: 1;
  margin-bottom: 12px;
}
.page-home .analytics-stat-note {
  font-family: "DM Sans", sans-serif;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(9,9,9,0.65);
}
.page-home .analytics-preview-chart {
  padding: clamp(24px, 3vw, 40px);
  background: var(--white);
  border: 1px solid rgba(9,9,9,0.1);
  border-radius: 20px;
  margin-bottom: clamp(28px, 4vw, 48px);
}
.page-home .analytics-chart-title {
  font-family: "Manrope", sans-serif;
  font-size: clamp(1.1rem, 2vw, 1.5rem);
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0 0 24px;
  color: var(--black);
}
.page-home .analytics-bars { display: flex; flex-direction: column; gap: 14px; }
.page-home .analytics-bar-row {
  display: grid;
  grid-template-columns: 72px 1fr 48px;
  align-items: center;
  gap: 16px;
  font-family: "DM Sans", sans-serif;
  font-size: 13px;
}
.page-home .analytics-bar-name { font-weight: 600; color: var(--black); }
.page-home .analytics-bar-track {
  height: 10px;
  background: rgba(9,9,9,0.08);
  border-radius: 999px;
  overflow: hidden;
}
.page-home .analytics-bar-fill {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #E43636, #b52d2d);
  border-radius: 999px;
}
.page-home .analytics-bar-val { text-align: right; font-variant-numeric: tabular-nums; color: var(--muted); }
.page-home .analytics-chart-note {
  margin: 20px 0 0;
  font-family: "DM Mono", monospace;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: rgba(9,9,9,0.55);
}
.page-home .analytics-preview-foot { max-width: 900px; }
.page-home .analytics-source {
  font-family: "DM Mono", monospace;
  font-size: 10px;
  line-height: 1.8;
  letter-spacing: 0.03em;
  color: rgba(9,9,9,0.6);
  margin: 0 0 20px;
}
.page-home .analytics-cta-link { font-family: "DM Mono", monospace; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; }

@media (max-width: 900px) {
  .page-home .india-map-wrap { grid-template-columns: 1fr; }
  .page-home .india-map-stage { max-width: 480px; }
  .page-home .analytics-preview-grid { grid-template-columns: 1fr; }
}
@media (max-width: 600px) {
  .page-home .analytics-bar-row { grid-template-columns: 56px 1fr 40px; gap: 10px; }
}

`;

const out = before + newBlock + after;
writeFileSync(p, out, 'utf8');
console.log('done', out.length);

import { readFileSync, writeFileSync } from 'node:fs';

const p = 'E:/NBMC/Coding_one/Nbmc website 01/home.css';
let s = readFileSync(p, 'utf8');

const start = s.indexOf('/* ---------------------------------------------------------\n   03. INDIA MAP EXPERIENCE');
if (start < 0) { console.error('no start'); process.exit(1); }
// replace until "/* Analytics preview */" text we had? Or find the Analytics preview block header in current file
const analyticsMarker = '/* Analytics preview */';
const ai = s.indexOf(analyticsMarker, start);
if (ai < 0) { console.error('no analytics'); process.exit(1); }

const before = s.slice(0, start);
const after = s.slice(ai); // keep from "/* Analytics preview */" onward

const css = `/* ---------------------------------------------------------
   03. INDIA MAP EXPERIENCE (interactive atlas)
--------------------------------------------------------- */
.page-home .india-journey { position: relative; }
.page-home .india-map-section { background: var(--white); }
.page-home .nbmc-atlas-wrap { max-width: 1400px; margin: 0 auto; }
.page-home .nbmc-atlas-head {
  display: flex; flex-wrap: wrap; gap: 20px 32px; align-items: flex-start; justify-content: space-between;
  margin-bottom: clamp(24px, 3vw, 40px);
}
.page-home .nbmc-atlas-title {
  margin: 16px 0 16px;
  font-family: "Instrument Serif", serif;
  font-weight: 400;
  font-size: clamp(2.2rem, 4.5vw, 4.2rem);
  line-height: 0.98;
  letter-spacing: -0.03em;
  color: var(--black);
  max-width: 18ch;
}
.page-home .nbmc-atlas-intro {
  font-family: "DM Sans", sans-serif;
  font-size: clamp(1rem, 1.3vw, 1.15rem);
  line-height: 1.65;
  color: var(--muted);
  max-width: 62ch;
  margin: 0 0 12px;
}
.page-home .nbmc-atlas-geo-note {
  font-family: "DM Mono", monospace;
  font-size: 10px;
  line-height: 1.75;
  letter-spacing: 0.03em;
  color: rgba(9,9,9,0.55);
  max-width: 72ch;
  margin: 0;
}
.page-home .nbmc-atlas-years {
  display: flex; gap: 4px; flex-wrap: wrap;
  background: rgba(9,9,9,0.06);
  padding: 4px;
  border-radius: 999px;
  align-self: flex-start;
}
.page-home .nbmc-atlas-year-btn {
  border: 0; background: transparent;
  padding: 8px 14px;
  border-radius: 999px;
  font-family: "DM Mono", monospace;
  font-size: 12px;
  letter-spacing: 0.06em;
  color: var(--muted);
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}
.page-home .nbmc-atlas-year-btn:hover { color: var(--black); }
.page-home .nbmc-atlas-year-btn.is-active,
.page-home .nbmc-atlas-year-btn[aria-pressed="true"] {
  background: var(--black);
  color: var(--cream, #F6EFD2);
}
.page-home .nbmc-atlas-kpis {
  display: flex; flex-wrap: wrap; gap: clamp(16px, 3vw, 40px);
  margin-bottom: clamp(20px, 2.5vw, 32px);
}
.page-home .nbmc-atlas-kpi b {
  font-family: "Manrope", sans-serif;
  font-size: clamp(1.5rem, 2.8vw, 2.4rem);
  font-weight: 800;
  letter-spacing: -0.04em;
  color: var(--black);
  display: block;
  line-height: 1.1;
}
.page-home .nbmc-atlas-kpi span {
  font-family: "DM Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
}
.page-home .nbmc-atlas-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: clamp(20px, 3vw, 40px);
  align-items: start;
}
@media (max-width: 960px) {
  .page-home .nbmc-atlas-layout { grid-template-columns: 1fr; }
}
.page-home .nbmc-atlas-mapcard {
  position: relative;
  background: var(--white);
  border: 1px solid rgba(9,9,9,0.1);
  border-radius: 16px;
  padding: 12px;
}
.page-home .nbmc-atlas-svg { width: 100%; height: auto; display: block; }
.page-home .nbmc-atlas-svg path.nbmc-atlas-st {
  cursor: pointer;
  stroke: #fff;
  stroke-width: 1.2;
  transition: opacity 0.15s ease, filter 0.15s ease;
  outline: none;
}
.page-home .nbmc-atlas-svg path.nbmc-atlas-st:hover,
.page-home .nbmc-atlas-svg path.nbmc-atlas-st:focus-visible {
  filter: brightness(1.06);
  stroke: var(--black);
  stroke-width: 2;
}
.page-home .nbmc-atlas-svg path.nbmc-atlas-st.is-dim { opacity: 0.22; }
.page-home .nbmc-atlas-tip {
  position: absolute;
  pointer-events: none;
  background: var(--black);
  color: var(--cream, #F6EFD2);
  font-family: "DM Sans", sans-serif;
  font-size: 12px;
  line-height: 1.45;
  padding: 10px 12px;
  border-radius: 10px;
  box-shadow: 0 12px 40px rgba(0,0,0,0.18);
  max-width: min(260px, 80vw);
  z-index: 10;
}
.page-home .nbmc-atlas-tip b { font-family: "Manrope", sans-serif; font-size: 13px; }
.page-home .nbmc-atlas-tip .nbmc-tip-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; vertical-align: middle; }
.page-home .nbmc-atlas-natbar {
  display: flex; height: 10px; border-radius: 999px; overflow: hidden;
  margin-top: 14px; background: rgba(9,9,9,0.08);
}
.page-home .nbmc-atlas-natbar i { height: 100%; display: block; }
.page-home .nbmc-atlas-legend {
  display: flex; flex-wrap: wrap; gap: 6px 8px; margin-top: 12px;
}
.page-home .nbmc-atlas-chip {
  display: inline-flex; align-items: center; gap: 6px;
  border: 1px solid rgba(9,9,9,0.12);
  border-radius: 999px;
  padding: 4px 10px;
  font-family: "DM Sans", sans-serif;
  font-size: 11px;
  background: var(--white);
  cursor: pointer;
  color: var(--black);
}
.page-home .nbmc-atlas-chip i { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.page-home .nbmc-atlas-chip.is-on { border-color: var(--black); box-shadow: inset 0 0 0 1px var(--black); }
.page-home .nbmc-atlas-panel {
  background: var(--white);
  border: 1px solid rgba(9,9,9,0.1);
  border-radius: 16px;
  padding: clamp(16px, 2.5vw, 24px);
  min-height: 320px;
}
.page-home .nbmc-atlas-panel-title {
  font-family: "Instrument Serif", serif;
  font-weight: 400;
  font-size: clamp(1.6rem, 2.5vw, 2.2rem);
  margin: 0 0 6px;
  color: var(--black);
}
.page-home .nbmc-atlas-panel-sub {
  font-family: "DM Sans", sans-serif;
  font-size: 13px;
  line-height: 1.5;
  color: var(--muted);
  margin: 0 0 14px;
}
.page-home .nbmc-atlas-search input {
  width: 100%;
  border: 1px solid rgba(9,9,9,0.15);
  border-radius: 10px;
  padding: 10px 12px;
  font-family: "DM Sans", sans-serif;
  font-size: 13px;
  background: #fffdf7;
}
.page-home .nbmc-atlas-search input:focus { outline: 2px solid var(--black); outline-offset: 1px; }
.page-home .nbmc-atlas-rows {
  list-style: none; margin: 14px 0 0; padding: 0;
  max-height: min(50vh, 420px); overflow: auto;
}
.page-home .nbmc-atlas-rows li {
  display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;
  padding: 8px 0; border-bottom: 1px solid rgba(9,9,9,0.08);
  font-family: "DM Sans", sans-serif;
  font-size: 13px;
}
.page-home .nbmc-atlas-rows li:last-child { border-bottom: 0; }
.page-home .nbmc-atlas-rows .nm { font-weight: 600; color: var(--black); }
.page-home .nbmc-atlas-rows .cd { color: var(--muted); font-size: 11px; display: block; margin-top: 2px; }
.page-home .nbmc-atlas-rows .pt { white-space: nowrap; display: inline-flex; align-items: center; gap: 5px; font-size: 12px; flex-shrink: 0; }
.page-home .nbmc-atlas-rows .pt i { width: 8px; height: 8px; border-radius: 50%; }
.page-home .nbmc-atlas-rows button { all: unset; cursor: pointer; display: block; width: 100%; }
.page-home .nbmc-atlas-rows button:focus-visible { outline: 2px solid var(--black); outline-offset: 2px; border-radius: 4px; }
.page-home .nbmc-atlas-empty { font-size: 13px; color: var(--muted); padding: 16px 0; }

`;
writeFileSync(p, before + css + after, 'utf8');
console.log('done');

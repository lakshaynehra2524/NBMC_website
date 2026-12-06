import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const p = join('E:/NBMC/Coding_one/Nbmc website 01', 'index.html');
let s = readFileSync(p, 'utf8');

const old = `      <section class="india-map-section section-pad" id="india-experience" data-locator="01 — India insights" aria-labelledby="india-map-heading">
        <div class="india-map-wrap">
          <div class="india-map-copy motion-reveal-left">
            <div class="section-kicker"><span>01</span> / INDIA INSIGHTS</div>
            <h2 id="india-map-heading">An India view for <span class="word-highlight">clearer decisions.</span></h2>
            <p class="india-map-lead">NBMC connects research, data and technology to make complex realities easier to understand. This interactive map highlights focus areas where evidence can guide informed action.</p>
            <p class="india-map-note">Interactive, animated map experience. Hover or tap a highlighted point to view a verified capability focus. The outline is simplified for storytelling and carries no political or territorial claim.</p>
            <div class="india-map-legend" aria-label="Map legend">
              <span class="india-legend-dot" aria-hidden="true"></span> Highlighted focus areas (verified NBMC capabilities)
            </div>
          </div>
          <div class="india-map-stage motion-reveal-right" aria-label="Animated India map with focus points">
            <svg class="india-svg" viewBox="0 0 600 700" role="img" aria-labelledby="indiaSvgTitle indiaSvgDesc">
              <title id="indiaSvgTitle">Stylized map of India with NBMC focus points</title>
              <desc id="indiaSvgDesc">A simplified animated outline of India with interactive points for research, analytics, and governance focus areas.</desc>
              <defs>
                <linearGradient id="indiaFillGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#fffdf7"/>
                  <stop offset="100%" stop-color="#f6efd2"/>
                </linearGradient>
                <filter id="indiaGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="2.5" result="blur"/>
                  <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                </filter>
              </defs>
              <path class="india-outline" d="M300,40 L340,70 L360,120 L390,140 L420,190 L410,240 L430,280 L420,330 L400,370 L410,420 L390,470 L360,510 L340,560 L320,610 L300,650 L280,610 L260,560 L240,510 L210,470 L190,420 L200,370 L180,330 L170,280 L190,240 L180,190 L210,140 L240,120 L260,70 Z"/>
              <g class="india-grid" aria-hidden="true">
                <path d="M220,120 L380,120 M200,200 L400,200 M190,280 L410,280 M200,360 L400,360 M210,440 L390,440 M240,520 L360,520"/>
              </g>
              <g class="india-points" filter="url(#indiaGlow)">
                <g class="india-point" tabindex="0" role="button" aria-label="Focus: Research and intelligence across regions" data-title="Research &amp; intelligence" data-desc="Structured research that connects fragmented information into clear, decision-ready views.">
                  <circle class="india-ping" cx="300" cy="180" r="18"></circle>
                  <circle class="india-dot" cx="300" cy="180" r="6"></circle>
                </g>
                <g class="india-point" tabindex="0" role="button" aria-label="Focus: Data operations and analytics" data-title="Data operations &amp; analytics" data-desc="Collect, clean, organize, and visualize data so teams can act with confidence.">
                  <circle class="india-ping" cx="360" cy="300" r="18"></circle>
                  <circle class="india-dot" cx="360" cy="300" r="6"></circle>
                </g>
                <g class="india-point" tabindex="0" role="button" aria-label="Focus: Governance and public systems insights" data-title="Governance insights" data-desc="Evidence-led perspectives that help institutions understand systems and outcomes.">
                  <circle class="india-ping" cx="260" cy="420" r="18"></circle>
                  <circle class="india-dot" cx="260" cy="420" r="6"></circle>
                </g>
              </g>
            </svg>
            <div class="india-point-tooltip" id="indiaTooltip" aria-live="polite" aria-hidden="true">
              <strong class="india-tt-title"></strong>
              <span class="india-tt-desc"></span>
            </div>
          </div>
        </div>
      </section>`;

const newBlock = `      <section class="india-map-section section-pad" id="india-experience" data-locator="01 — India insights" aria-labelledby="india-map-heading">
        <div class="nbmc-atlas-wrap motion-reveal">
          <div class="nbmc-atlas-head">
            <div>
              <div class="section-kicker"><span>01</span> / INDIA INSIGHTS</div>
              <h2 id="india-map-heading" class="nbmc-atlas-title">Explore India by <span class="word-highlight">state &amp; seat.</span></h2>
              <p class="nbmc-atlas-intro">Click a state on the map to view verified Lok Sabha seat outcomes by year (from the compiled NBMC TopAnalytica layer). Colours show the party with the most seats in that state for the selected year (not vote share).</p>
              <p class="nbmc-atlas-geo-note">Geographic shapes are provided by the compiled atlas dataset (visual reference). This interactive explorer is for storytelling and analysis context; it does not assert political/territorial claims. For production boundaries use licensed sources (e.g. DataMeet India Maps or Natural Earth Admin-1 filtered to India) with attribution.</p>
            </div>
            <div class="nbmc-atlas-years" role="group" aria-label="Election year">
              <button type="button" class="nbmc-atlas-year-btn is-active" data-atlas-year="2024" aria-pressed="true">2024</button>
              <button type="button" class="nbmc-atlas-year-btn" data-atlas-year="2019" aria-pressed="false">2019</button>
              <button type="button" class="nbmc-atlas-year-btn" data-atlas-year="2014" aria-pressed="false">2014</button>
              <button type="button" class="nbmc-atlas-year-btn" data-atlas-year="2009" aria-pressed="false">2009</button>
            </div>
          </div>
          <div class="nbmc-atlas-kpis" aria-live="polite">
            <div class="nbmc-atlas-kpi"><b id="nbmc-atlas-k-seats">—</b><span>Seats (mapped)</span></div>
            <div class="nbmc-atlas-kpi"><b id="nbmc-atlas-k-lead">—</b><span>Leading party</span></div>
            <div class="nbmc-atlas-kpi"><b id="nbmc-atlas-k-won">—</b><span>Seats</span></div>
            <div class="nbmc-atlas-kpi"><b>272</b><span>Majority mark</span></div>
          </div>
          <div class="nbmc-atlas-layout">
            <div class="nbmc-atlas-mapcol">
              <div class="nbmc-atlas-mapcard" id="nbmcAtlasMapCard">
                <svg class="nbmc-atlas-svg" id="nbmcAtlasSvg" viewBox="0 0 1000 1115" role="img" aria-label="Map of India coloured by leading party per state for selected year"></svg>
                <div class="nbmc-atlas-tip" id="nbmcAtlasTip" hidden></div>
              </div>
              <div class="nbmc-atlas-natbar" id="nbmcAtlasNatbar" aria-hidden="true"></div>
              <div class="nbmc-atlas-legend" id="nbmcAtlasLegend" aria-label="Party legend"></div>
            </div>
            <div class="nbmc-atlas-panel">
              <h3 class="nbmc-atlas-panel-title" id="nbmcAtlasPTitle">India</h3>
              <p class="nbmc-atlas-panel-sub" id="nbmcAtlasPSub">Hover a state for a quick summary. Click a state to list its seats for the selected year.</p>
              <div class="nbmc-atlas-search">
                <label class="sr-only" for="nbmcAtlasSearch">Search constituencies</label>
                <input id="nbmcAtlasSearch" type="search" placeholder="Search a seat or state…" autocomplete="off">
              </div>
              <ul class="nbmc-atlas-rows" id="nbmcAtlasRows"></ul>
            </div>
          </div>
        </div>
      </section>`;

if (!s.includes(old)) {
  console.error('NOT FOUND');
  process.exit(1);
}
s = s.replace(old, newBlock, 1);
writeFileSync(p, s, 'utf8');
console.log('OK');

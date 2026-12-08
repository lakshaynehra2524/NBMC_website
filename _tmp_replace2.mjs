import { readFileSync, writeFileSync } from 'node:fs';

const p = 'E:/NBMC/Coding_one/Nbmc website 01/index.html';
let s = readFileSync(p, 'utf8');
// Find start: the HERO comment block
const startMarker = '    <!-- ==========================================================\r\n       HERO\r\n  =========================================================== -->';
let start = s.indexOf(startMarker);
if (start < 0) {
  // try LF only
  const startMarker2 = '    <!-- ==========================================================\n       HERO\n  =========================================================== -->';
  start = s.indexOf(startMarker2);
}
if (start < 0) {
  console.error('start not found');
  process.exit(2);
}
const endMarker = '    <!-- /globe-journey -->';
const end = s.indexOf(endMarker, start);
if (end < 0) {
  console.error('end not found');
  process.exit(3);
}
const endFull = end + endMarker.length;

const replacement = `    <!-- ==========================================================
       HERO + INDIA MAP EXPERIENCE (replaces globe journey)
       Geographic data note (documented): India visualization uses a simplified stylized SVG outline
       for storytelling only (no external geoJSON loaded). This does not assert political/territorial claims.
       For production boundaries, use a reputable source such as DataMeet India Maps (India state boundaries)
       or Natural Earth Admin-1 filtered to India, with proper license/attribution and verified alignment.
  =========================================================== -->
    <div class="india-journey" id="globe-journey">

      <section class="hero page-hero" id="analytics">
        <div class="hero-grid" aria-hidden="true"></div>
        <div class="hero-inner">
          <div class="eyebrow">
            <span class="eyebrow-dot"></span>
            RESEARCH · DATA · TECHNOLOGY
          </div>
          <h1>
            <span class="hero-line"><span class="hero-word">Data.</span></span>
            <span class="hero-line"><span class="hero-word">Technology.</span></span>
            <span class="hero-line"><span class="hero-word">Impact.</span></span>
          </h1>
          <div class="hero-bottom">
            <p class="hero-copy">
              We bring research, data and technology together to make
              complex realities easier to understand — and meaningful
              action easier to take.
            </p>
            <a class="round-link" href="#india-experience" aria-label="Explore India insights" data-magnetic="0.4">↓</a>
          </div>
          <div class="hero-meta">
            <span>INDEPENDENT THINKING. INFORMED ACTION.</span>
            <span>01 / 03</span>
          </div>
        </div>
        <div class="hero-side-label">
          NBMC ANALYTICS <span>—</span> BUILT ON EVIDENCE
        </div>
      </section>

      <section class="india-map-section section-pad" id="india-experience" data-locator="01 — India insights" aria-labelledby="india-map-heading">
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
      </section>

      <section class="analytics-preview section-pad" id="analytics-preview" data-locator="02 — Analytics preview" aria-labelledby="analytics-preview-heading">
        <div class="analytics-preview-inner">
          <div class="analytics-preview-head motion-reveal">
            <div class="section-kicker"><span>02</span> / ANALYTICS PREVIEW</div>
            <h2 id="analytics-preview-heading">Evidence, presented with <span class="word-highlight">care.</span></h2>
            <p class="analytics-preview-intro">A concise, verified snapshot from NBMC’s compiled election data layer. Full dashboards and deeper analysis will live on a dedicated Analytics page.</p>
          </div>
          <div class="analytics-preview-grid motion-stagger">
            <article class="analytics-stat-card reveal">
              <span class="analytics-stat-label">Lok Sabha seats (compiled layer)</span>
              <strong class="analytics-stat-value">543</strong>
              <span class="analytics-stat-note">Across 36 states/UTs (atlas context). Coverage notes apply.</span>
            </article>
            <article class="analytics-stat-card reveal">
              <span class="analytics-stat-label">Parties in compiled layer</span>
              <strong class="analytics-stat-value">66</strong>
              <span class="analytics-stat-note">As published in the NBMC TopAnalytica data pack context.</span>
            </article>
            <article class="analytics-stat-card reveal">
              <span class="analytics-stat-label">Seat changes 2019 → 2024</span>
              <strong class="analytics-stat-value">212</strong>
              <span class="analytics-stat-note">Of 533 seats with results in both years changed winning party (40%).</span>
            </article>
          </div>
          <div class="analytics-preview-chart motion-reveal" aria-labelledby="analytics-chart-title">
            <h3 class="analytics-chart-title" id="analytics-chart-title">2024 national (seats) — verified top parties</h3>
            <div class="analytics-bars" role="img" aria-label="Bar chart of verified 2024 Lok Sabha seat totals for top parties: BJP 240, INC 99, SP 37, AITC 29, DMK 22, TDP 16, JD(U) 12">
              <div class="analytics-bar-row"><span class="analytics-bar-name">BJP</span><span class="analytics-bar-track"><span class="analytics-bar-fill" style="width:100%"></span></span><span class="analytics-bar-val">240</span></div>
              <div class="analytics-bar-row"><span class="analytics-bar-name">INC</span><span class="analytics-bar-track"><span class="analytics-bar-fill" style="width:41.25%"></span></span><span class="analytics-bar-val">99</span></div>
              <div class="analytics-bar-row"><span class="analytics-bar-name">SP</span><span class="analytics-bar-track"><span class="analytics-bar-fill" style="width:15.42%"></span></span><span class="analytics-bar-val">37</span></div>
              <div class="analytics-bar-row"><span class="analytics-bar-name">AITC</span><span class="analytics-bar-track"><span class="analytics-bar-fill" style="width:12.08%"></span></span><span class="analytics-bar-val">29</span></div>
              <div class="analytics-bar-row"><span class="analytics-bar-name">DMK</span><span class="analytics-bar-track"><span class="analytics-bar-fill" style="width:9.17%"></span></span><span class="analytics-bar-val">22</span></div>
              <div class="analytics-bar-row"><span class="analytics-bar-name">TDP</span><span class="analytics-bar-track"><span class="analytics-bar-fill" style="width:6.67%"></span></span><span class="analytics-bar-val">16</span></div>
              <div class="analytics-bar-row"><span class="analytics-bar-name">JD(U)</span><span class="analytics-bar-track"><span class="analytics-bar-fill" style="width:5%"></span></span><span class="analytics-bar-val">12</span></div>
            </div>
            <p class="analytics-chart-note">Majority mark (context): 272. Years covered in compiled layer: 2009, 2014, 2019, 2024.</p>
          </div>
          <div class="analytics-preview-foot motion-reveal">
            <p class="analytics-source">Source: Election Commission of India; compiled from public results (NBMC TopAnalytica data pack, prepared 4 Dec 2026). Values as published in the compiled layer; coverage varies by year in the source layer (e.g. declared seats differ across 2009/2014/2019 vs 2024). No vote share, turnout, or margins inferred. For production maps/boundaries use licensed sources (e.g. DataMeet India Maps or Natural Earth Admin-1 filtered to India) with attribution.</p>
            <a class="text-link analytics-cta-link" href="analytics.html">Explore the full Analytics page <span>→</span></a>
          </div>
        </div>
      </section>

      <section class="story-coda section-pad">
        <div class="intro-statement motion-reveal">
          <span class="statement-mark">“</span>
          <p>
            Multiple verticals.<br>
            <span class="word-highlight">One engine for change.</span>
          </p>
          <span class="statement-note">
            A connected approach to research, intelligence and impact.
          </span>
        </div>
      </section>

    </div>
    <!-- /india-journey -->`;

const out = s.slice(0, start) + replacement + s.slice(endFull);
writeFileSync(p, out, 'utf8');
console.log('done', out.length);

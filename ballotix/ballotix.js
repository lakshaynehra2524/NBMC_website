/* =========================================================
   BALLOTIX — CINEMATIC SCROLL STAGE (homepage only)
   ---------------------------------------------------------
   One sticky 3D stage. Every visual is a pure function of a
   single timeline value `t` (0 → TOTAL) derived from scroll,
   so scrolling up replays the sequence exactly in reverse.

   Timeline (units):
     0.00  intro: logo centred, four chips on the orbit
     0.45  01 Elections   — logo travels centre → right
     2.25  02 Sentiment   — right → left
     4.00  03 Governance  — left → upper-right
     5.75  04 Outreach    — upper-right → lower area
     7.50  gather         — logo returns to centre, deconstructs
     8.30  four red streams converge → yellow pulse →
           symbol → wordmark → rings contract
    10.60  final presentation: glass surface + headline (hold)
    12.30  exit downwards → next section

   No dependencies. One rAF loop, only while the section is
   on screen. Reduced motion → static presentation (CSS).
========================================================= */

(() => {
    "use strict";

    const section = document.getElementById("ballotix");
    if (!section || !section.classList.contains("bx")) return;

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceQuery.matches) return;

    const q = (s) => section.querySelector(s);
    const qa = (s) => [...section.querySelectorAll(s)];

    const els = {
        track: q(".bx-track"),
        stage: q(".bx-stage"),
        world: q(".bx-world"),
        orbit: q(".bx-orbit"),
        rings: q(".bx-rings"),
        runner: q(".bx-ring-runner"),
        ticksG: q(".bx-ring-ticks"),
        chips: qa(".bx-chip"),
        vizzes: qa(".bx-viz"),
        copies: qa(".bx-copy"),
        streams: q(".bx-streams"),
        intro: q(".bx-intro"),
        logo: q(".bx-logo"),
        plate: q(".bx-logo-plate"),
        sym: q(".bx-logo-sym"),
        word: q(".bx-logo-word"),
        label: q(".bx-logo-label"),
        core: q(".bx-logo-core"),
        final: q(".bx-final"),
        glass: q(".bx-final-glass"),
        edge: q(".bx-final-edge"),
        edgeRect: q(".bx-final-edge-rect"),
        fCopy: q(".bx-final-copy"),
        fTitle: q(".bx-final-title"),
        fLine: q(".bx-final-line"),
        lightR: q(".bx-light--red"),
        lightY: q(".bx-light--yellow"),
        lightB: q(".bx-light--blue"),
        grid: q(".bx-grid"),
        glow: q(".bx-cursor-glow"),
        hudNum: q(".bx-hud-num"),
        hudName: q(".bx-hud-name"),
        hudTicks: qa(".bx-hud-tick"),
        hint: q(".bx-hud-hint")
    };

    if (!els.track || !els.stage || !els.logo || els.chips.length !== 4 ||
        els.vizzes.length !== 4 || els.copies.length !== 4) return;

    /* ---------------------------------------------------------
       Timeline
    --------------------------------------------------------- */

    const ST = [
        { go: 0.45, at: 1.35, out: 2.25 },   // Elections
        { go: 2.25, at: 3.10, out: 4.00 },   // Sentiment
        { go: 4.00, at: 4.85, out: 5.75 },   // Governance
        { go: 5.75, at: 6.60, out: 7.50 }    // Outreach
    ];
    const G0 = 7.50, G1 = 8.30;              // gather + deconstruct
    const S0 = 8.30, S1 = 9.45;              // streams travel
    const P0 = 9.20, P1 = 9.75;              // yellow convergence pulse
    const SY0 = 9.50, SY1 = 9.95;            // yellow symbol returns
    const W0 = 9.80, W1 = 10.50;             // blue wordmark reveals
    const R0 = 10.00, R1 = 10.60;            // rings contract
    const F0 = 10.60, F1 = 11.50;            // final presentation forms
    const X0 = 12.30, X1 = 13.30;            // exit
    const TOTAL = 13.30;
    /* The last TAIL units play while the stage is already scrolling away,
       so the glass slides out as the next section arrives (no empty frame). */
    const TAIL = 0.6;

    const NAMES = ["ELECTIONS", "SENTIMENT", "GOVERNANCE", "OUTREACH"];

    /* Chip DOM order: Elections(top) Governance(right) Outreach(bottom) Sentiment(left) */
    const CHIP_STAGE = els.chips.map((c) => Number(c.dataset.bxGoto));
    const CHIP_ANGLE = [-90, 0, 90, 180];
    /* Mobile: diagonal reading grid — 01 TL, 02 TR, 03 BL, 04 BR */
    const CHIP_ANGLE_MOBILE = [-135, 135, 45, -45];

    /* ---------------------------------------------------------
       Math helpers
    --------------------------------------------------------- */

    const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
    const range = (t, a, b) => clamp((t - a) / (b - a));
    const lerp = (a, b, u) => a + (b - a) * u;
    const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
    const easeOut = (u) => 1 - Math.pow(1 - u, 3);
    const easeIn = (u) => u * u * u;
    const frac = (v) => v - Math.floor(v);
    const f2 = (v) => Math.round(v * 100) / 100;
    const f3 = (v) => Math.round(v * 1000) / 1000;

    function rng(seed) {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    /* Cached style writes: only touch the DOM when a value changes */
    function css(el, prop, val) {
        const c = el.__bx || (el.__bx = {});
        if (c[prop] === val) return;
        c[prop] = val;
        if (prop.charCodeAt(0) === 45) el.style.setProperty(prop, val);
        else el.style[prop] = val;
    }

    function attr(el, name, val) {
        const c = el.__bxa || (el.__bxa = {});
        if (c[name] === val) return;
        c[name] = val;
        el.setAttribute(name, val);
    }

    function show(el, opacity) {
        const o = f3(opacity);
        css(el, "opacity", String(o));
        css(el, "visibility", o <= 0.003 ? "hidden" : "visible");
    }

    function toggle(el, cls, on) {
        const c = el.__bxc || (el.__bxc = {});
        if (c[cls] === on) return;
        c[cls] = on;
        el.classList.toggle(cls, on);
    }

    const SVGNS = "http://www.w3.org/2000/svg";

    function svgEl(tag, attrs, parent) {
        const n = document.createElementNS(SVGNS, tag);
        for (const k in attrs) n.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(n);
        return n;
    }

    /* ---------------------------------------------------------
       Layout (recomputed on resize)
    --------------------------------------------------------- */

    let L = null;

    function computeLayout() {
        const W = els.stage.clientWidth;
        const H = els.stage.clientHeight;
        /* "mobile" = stacked composition: phones and portrait tablets */
        const mobile = W <= 760 || (W <= 1100 && H > W * 1.15);
        const tablet = !mobile && W <= 1100;
        section.classList.toggle("is-stacked", mobile);

        const cx = W / 2;
        const cy = mobile ? H * 0.42 : H / 2 + 28;

        /* Logo is rendered at its largest (final) size and scaled down
           everywhere else, so it never upsamples. */
        const LW = mobile ? Math.min(W * 0.8, 330) : Math.min(W * 0.42, 560);
        css(els.logo, "width", `${f2(LW)}px`);
        css(els.label, "fontSize", `${f2(LW * 0.027)}px`);
        css(els.logo, "padding", `${f2(LW * 0.1)}px ${f2(LW * 0.11)}px ${f2(LW * 0.085)}px`);

        const fw = mobile ? Math.min(W * 0.9, 420) : Math.min(LW * 1.3, W * 0.6);
        const fh = mobile ? Math.min(H * 0.5, 400) : Math.min(H * 0.56, 470);

        const lh = els.logo.offsetHeight;

        const sC = (mobile ? Math.min(W * 0.56, 230) : clamp(W * 0.24, 220, 380)) / LW;
        const sF2 = (mobile ? Math.min(W * 0.48, 190) : clamp(W * 0.15, 170, 230)) / LW;
        const sF = 1;

        const finalLogoY = cy - fh / 2 + fh * 0.15 + lh / 2;

        let P;
        if (mobile) {
            P = {
                C: { x: cx, y: H * 0.42, s: sC },
                E: { x: W * 0.68, y: H * 0.24, s: sF2 },
                S: { x: W * 0.32, y: H * 0.27, s: sF2 },
                G: { x: W * 0.68, y: H * 0.2, s: sF2 * 0.94 },
                O: { x: W * 0.5, y: H * 0.47, s: sF2 * 0.94 },
                I: { x: cx, y: cy, s: sF * 0.8 * (fw * 0.78 / LW) },
                F: { x: cx, y: finalLogoY, s: sF * (fw * 0.78 / LW) }
            };
        } else {
            const k = tablet ? 0.88 : 1;
            P = {
                C: { x: cx, y: cy, s: sC },
                E: { x: cx + W * 0.29 * k, y: cy, s: sF2 },
                S: { x: cx - W * 0.29 * k, y: cy + H * 0.03, s: sF2 },
                G: { x: cx + W * 0.27 * k, y: H * 0.3, s: sF2 * 0.94 },
                O: { x: cx + W * 0.08, y: H * 0.78, s: sF2 * 0.94 },
                I: { x: cx, y: cy, s: 0.8 },
                F: { x: cx, y: finalLogoY, s: 1 }
            };
        }
        /* Final logo must fit inside the glass surface */
        const maxF = (fw * 0.8) / LW;
        if (P.F.s > maxF) { P.F.s = maxF; P.I.s = maxF * 0.8; }

        const chipW = Math.max(...els.chips.map((c) => c.offsetWidth)) || 160;
        const chipH = Math.max(...els.chips.map((c) => c.offsetHeight)) || 64;

        const orbitR = mobile
            ? Math.min((W / 2 - chipW / 2 - 10) / 0.7071, H * 0.26)
            : Math.min(W * 0.29, H * 0.33);

        /* While rebuilding at the centre the logo must clear the side chips */
        if (!mobile) P.I.s = Math.min(P.I.s, (2 * (orbitR - chipW / 2 - 24)) / LW);

        /* Visual regions [x0, y0, x1, y1] */
        let R;
        if (mobile) {
            const band = [W * 0.05, H * 0.13, W * 0.95, H * 0.55];
            R = [band, band, band, [W * 0.04, H * 0.12, W * 0.96, H * 0.56]];
        } else {
            const halfLogo = (LW * P.E.s) / 2;
            R = [
                [W * 0.47, H * 0.26, P.E.x - halfLogo - 10, H * 0.76],
                [P.S.x + halfLogo + 10, H * 0.2, W * 0.53, H * 0.8],
                [W * 0.33, H * 0.17, W * 0.71, H * 0.58],
                [W * 0.12, H * 0.3, W * 0.95, H * 0.95]
            ];
        }

        return {
            W, H, mobile, tablet, cx, cy, LW, lh, fw, fh, P, R,
            orbitR, chipW, chipH,
            angles: mobile ? CHIP_ANGLE_MOBILE : CHIP_ANGLE,
            lift: mobile ? 70 : 150,
            unit: mobile ? 0.46 : 0.58
        };
    }

    /* ---------------------------------------------------------
       Logo path: curved, eased segments between waypoints
    --------------------------------------------------------- */

    const SEGMENTS = [
        { t0: ST[0].go, t1: ST[0].at, a: "C", b: "E", bend: 0.12 },
        { t0: ST[0].out, t1: ST[1].at, a: "E", b: "S", bend: 0.2 },
        { t0: ST[1].out, t1: ST[2].at, a: "S", b: "G", bend: -0.18 },
        { t0: ST[2].out, t1: ST[3].at, a: "G", b: "O", bend: -0.2 },
        { t0: ST[3].out, t1: G1 - 0.25, a: "O", b: "I", bend: 0.14 },
        { t0: F0, t1: F1, a: "I", b: "F", bend: 0 }
    ];

    function bezier(p0, p1, p2, p3, u) {
        const v = 1 - u;
        return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
    }

    function segPoint(seg, u) {
        const A = L.P[seg.a], B = L.P[seg.b];
        const dx = B.x - A.x, dy = B.y - A.y;
        const nx = -dy * seg.bend * 1.5, ny = dx * seg.bend * 1.5;
        const x = bezier(A.x, A.x + dx * 0.25 + nx, A.x + dx * 0.75 + nx, B.x, u);
        const y = bezier(A.y, A.y + dy * 0.25 + ny, A.y + dy * 0.75 + ny, B.y, u);
        return { x, y };
    }

    function logoPose(t) {
        let seg = null;
        let held = "C";
        for (const s of SEGMENTS) {
            if (t < s.t0) break;
            if (t <= s.t1) { seg = s; break; }
            held = s.b;
        }
        if (!seg) {
            const P = L.P[held];
            return { x: P.x, y: P.y, s: P.s, z: 0, rx: 0, ry: 0, moving: false };
        }
        const raw = range(t, seg.t0, seg.t1);
        const u = ease(raw);
        const p = segPoint(seg, u);
        const p2 = segPoint(seg, clamp(u + 0.02));
        const A = L.P[seg.a], B = L.P[seg.b];
        const arc = Math.sin(Math.PI * u);
        const vx = (p2.x - p.x) / L.W * 50 * 40;
        const vy = (p2.y - p.y) / L.H * 50 * 40;
        return {
            x: p.x,
            y: p.y,
            s: lerp(A.s, B.s, u),
            z: seg.bend === 0 ? 0 : arc * L.lift,
            ry: clamp(vx, -24, 24) * arc,
            rx: clamp(-vy, -16, 16) * arc,
            moving: true
        };
    }

    /* ---------------------------------------------------------
       Scene builders (stage-pixel SVGs, rebuilt on resize)
    --------------------------------------------------------- */

    /* Each animated SVG node registers {el, k (kind), d (delay)} */
    let vizItems = [[], [], [], []];
    let vizIdle = [{}, {}, {}, {}];
    let streamItems = null;

    function reg(stage, el, kind, d) {
        vizItems[stage].push({ el, k: kind, d: clamp(d, 0, 0.95) });
        if (kind === "line") el.setAttribute("pathLength", "1");
        return el;
    }

    function smoothPath(pts) {
        let d = `M${f2(pts[0][0])} ${f2(pts[0][1])}`;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
            const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
            const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
            d += ` C${f2(c1x)} ${f2(c1y)} ${f2(c2x)} ${f2(c2y)} ${f2(p2[0])} ${f2(p2[1])}`;
        }
        return d;
    }

    function setPane(viz, r, pad) {
        const pane = viz.querySelector(".bx-pane");
        if (!pane) return;
        pane.style.left = `${f2(r[0] - pad)}px`;
        pane.style.top = `${f2(r[1] - pad)}px`;
        pane.style.width = `${f2(r[2] - r[0] + pad * 2)}px`;
        pane.style.height = `${f2(r[3] - r[1] + pad * 2)}px`;
    }

    function prepViz(i) {
        const viz = els.vizzes[i];
        const svg = viz.querySelector("svg");
        svg.textContent = "";
        svg.setAttribute("viewBox", `0 0 ${L.W} ${L.H}`);
        const r = L.R[i];
        viz.style.transformOrigin = `${f2((r[0] + r[2]) / 2)}px ${f2((r[1] + r[3]) / 2)}px`;
        return svg;
    }

    /* 01 — Elections: analytical columns, a trend line, highlighted points */
    function buildElections() {
        const svg = prepViz(0);
        const [x0, y0, x1, y1] = L.R[0];
        const w = x1 - x0, h = y1 - y0;
        const rand = rng(11);
        setPane(els.vizzes[0], L.R[0], L.mobile ? 10 : 26);

        const base = y0 + h * 0.84;
        for (let g = 0; g < 4; g++) {
            const gy = y0 + h * (0.12 + g * 0.24);
            reg(0, svgEl("path", { class: "r-grid", d: `M${f2(x0)} ${f2(gy)} H${f2(x1)}` }, svg), "line", g * 0.04);
        }
        reg(0, svgEl("path", { class: "r-thin", d: `M${f2(x0)} ${f2(base)} H${f2(x1)}` }, svg), "line", 0);

        const n = L.mobile ? 11 : 13;
        const step = w / n;
        const bw = step * 0.44;
        const tops = [];
        for (let i = 0; i < n; i++) {
            const bh = h * (0.18 + 0.5 * (0.5 + 0.5 * Math.sin(i * 0.9 + 0.6)) * (0.7 + rand() * 0.3));
            const bx = x0 + step * i + (step - bw) / 2;
            reg(0, svgEl("rect", { class: "bar r-soft", x: f2(bx), y: f2(base - bh), width: f2(bw), height: f2(bh), rx: 1.5 }, svg), "bar", 0.08 + (i / n) * 0.45);
            tops.push([bx + bw / 2, base - bh - h * 0.08]);
        }

        reg(0, svgEl("path", { class: "r-line", d: smoothPath(tops), "stroke-width": 2 }, svg), "line", 0.3);

        const keys = L.mobile ? [3, 8] : [4, 9];
        tops.forEach((p, i) => {
            if (keys.includes(i)) return;
            reg(0, svgEl("circle", { class: "pop r-fill", cx: f2(p[0]), cy: f2(p[1]), r: 3 }, svg), "pop", 0.35 + (i / n) * 0.45);
        });

        /* Blue: connected-intelligence links from key points toward the logo */
        const lx = L.mobile ? L.P.E.x : L.P.E.x - (L.LW * L.P.E.s) / 2 + 4;
        const ly = L.mobile ? L.P.E.y + (L.lh * L.P.E.s) / 2 : L.P.E.y;
        keys.forEach((i, k) => {
            const p = tops[i];
            const midX = (p[0] + lx) / 2;
            reg(0, svgEl("path", {
                class: "b-line",
                d: `M${f2(p[0])} ${f2(p[1])} C${f2(midX)} ${f2(p[1] - h * 0.12)} ${f2(midX)} ${f2(ly)} ${f2(lx)} ${f2(ly + (k ? 8 : -8))}`
            }, svg), "line", 0.62 + k * 0.08);
            reg(0, svgEl("rect", { class: "pop b-fill", x: f2(lx - 3), y: f2(ly + (k ? 8 : -8) - 3), width: 6, height: 6 }, svg), "pop", 0.78 + k * 0.06);
        });
        keys.forEach((i, k) => {
            const p = tops[i];
            reg(0, svgEl("circle", { class: "pop y-halo", cx: f2(p[0]), cy: f2(p[1]), r: 11 }, svg), "pop", 0.6 + k * 0.06);
            reg(0, svgEl("circle", { class: "pop y-fill", cx: f2(p[0]), cy: f2(p[1]), r: 5 }, svg), "pop", 0.55 + k * 0.06);
        });

        if (!L.mobile) {
            ["DATA", "ANALYSIS", "INTELLIGENCE"].forEach((word, k) => {
                const tx = svgEl("text", { x: f2(x0 + w * (0.02 + k * 0.36)), y: f2(base + 22) }, svg);
                tx.textContent = word;
                reg(0, tx, "fade", 0.5 + k * 0.1);
            });
        }

        /* Idle: a scanning hairline */
        const scan = svgEl("path", { class: "r-thin", d: `M0 ${f2(y0 + h * 0.06)} V${f2(base)}`, "stroke-dasharray": "none", opacity: 0 }, svg);
        vizIdle[0] = { scan, x0, w };
    }

    /* 02 — Sentiment: a breathing network of public perspectives */
    function buildSentiment() {
        const svg = prepViz(1);
        const [x0, y0, x1, y1] = L.R[1];
        const w = x1 - x0, h = y1 - y0;
        const rand = rng(23);
        setPane(els.vizzes[1], L.R[1], L.mobile ? 10 : 26);

        const g = svgEl("g", { class: "bx-net" }, svg);
        const ox = L.P.S.x, oy = L.P.S.y;
        const count = L.mobile ? 15 : 22;
        const nodes = [];
        let guard = 0;
        while (nodes.length < count && guard++ < 600) {
            const x = x0 + w * (0.06 + rand() * 0.88);
            const y = y0 + h * (0.06 + rand() * 0.88);
            if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < Math.min(w, h) * 0.13)) continue;
            if (L.mobile && Math.hypot(x - ox, y - oy) < 90) continue;
            nodes.push({ x, y });
        }
        const maxD = Math.max(...nodes.map((n) => Math.hypot(n.x - ox, n.y - oy))) || 1;
        nodes.forEach((n) => { n.d = Math.hypot(n.x - ox, n.y - oy) / maxD; });

        const seen = new Set();
        nodes.forEach((n, i) => {
            const near = nodes
                .map((m, j) => ({ j, dd: Math.hypot(m.x - n.x, m.y - n.y) }))
                .filter((o) => o.j !== i)
                .sort((a, b) => a.dd - b.dd)
                .slice(0, 2);
            near.forEach(({ j }) => {
                const key = i < j ? `${i}-${j}` : `${j}-${i}`;
                if (seen.has(key)) return;
                seen.add(key);
                const m = nodes[j];
                reg(1, svgEl("path", { class: "r-thin", d: `M${f2(n.x)} ${f2(n.y)} L${f2(m.x)} ${f2(m.y)}` }, g), "line", 0.1 + Math.min(n.d, m.d) * 0.5);
            });
        });

        /* Logo reaches into the network */
        const byDist = [...nodes].sort((a, b) => a.d - b.d).slice(0, 3);
        byDist.forEach((n, k) => {
            const mx = (ox + n.x) / 2;
            reg(1, svgEl("path", { class: "r-line", d: `M${f2(ox)} ${f2(oy)} Q${f2(mx)} ${f2(oy + (k - 1) * 40)} ${f2(n.x)} ${f2(n.y)}` }, g), "line", 0.02 + k * 0.05);
        });

        const keyIdx = [2, 7, 12].filter((i) => i < nodes.length);
        nodes.forEach((n, i) => {
            if (keyIdx.includes(i)) return;
            reg(1, svgEl("circle", { class: "pop r-fill", cx: f2(n.x), cy: f2(n.y), r: f2(2.4 + rand() * 1.8) }, g), "pop", 0.08 + n.d * 0.55);
        });
        keyIdx.forEach((i) => {
            const n = nodes[i];
            reg(1, svgEl("circle", { class: "pop y-halo", cx: f2(n.x), cy: f2(n.y), r: 11 }, g), "pop", 0.3 + n.d * 0.5);
            reg(1, svgEl("circle", { class: "pop y-fill", cx: f2(n.x), cy: f2(n.y), r: 5 }, g), "pop", 0.25 + n.d * 0.5);
        });

        /* Keywords appear sequentially */
        const words = ["Perspectives", "Opinion", "Concerns", "Trust", "Priorities", "Voices"];
        const keyWords = new Set(["Perspectives", "Priorities"]);
        const spots = nodes.filter((_, i) => !keyIdx.includes(i)).sort((a, b) => a.d - b.d);
        const pick = [1, 3, 5, 7, 9, 11].map((k) => spots[Math.min(k, spots.length - 1)]).filter(Boolean);
        const used = [];
        const boxes = [];
        words.slice(0, L.mobile ? 4 : 6).forEach((word, k) => {
            const n = pick[k];
            if (!n || used.includes(n)) return;
            used.push(n);
            const tw = word.length * 7.4 + 22;
            let tx = n.x + 10;
            if (tx + tw > x1 + 20) tx = n.x - tw - 10;
            const box = [tx - 6, n.y - 19, tx + tw + 6, n.y + 19];
            if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return;
            boxes.push(box);
            const tg = svgEl("g", { class: `pop tag${keyWords.has(word) ? " is-key" : ""}` }, g);
            svgEl("rect", { x: f2(tx), y: f2(n.y - 13), width: f2(tw), height: 26, rx: 13 }, tg);
            const t = svgEl("text", { x: f2(tx + 11), y: f2(n.y + 4.5) }, tg);
            t.textContent = word;
            reg(1, tg, "pop", 0.42 + k * 0.09);
        });

        vizIdle[1] = { g };
    }

    /* 03 — Governance: a structured institutional network */
    function buildGovernance() {
        const svg = prepViz(2);
        const [x0, y0, x1, y1] = L.R[2];
        const w = x1 - x0, h = y1 - y0;
        setPane(els.vizzes[2], L.R[2], L.mobile ? 10 : 26);

        const lv0 = [[x0 + w * 0.5, y0 + h * 0.12]];
        const lv1 = [0.18, 0.5, 0.82].map((f) => [x0 + w * f, y0 + h * 0.46]);
        const n2 = L.mobile ? 5 : 7;
        const lv2 = Array.from({ length: n2 }, (_, i) => [x0 + w * (0.06 + (0.88 * i) / (n2 - 1)), y0 + h * 0.8]);

        const elbow = (a, b) => {
            const my = (a[1] + b[1]) / 2;
            return `M${f2(a[0])} ${f2(a[1])} V${f2(my)} H${f2(b[0])} V${f2(b[1])}`;
        };

        /* Pillars + base */
        lv2.forEach((p, i) => {
            reg(2, svgEl("path", { class: "r-grid", d: `M${f2(p[0])} ${f2(p[1])} V${f2(y1 + 6)}` }, svg), "line", 0.55 + i * 0.03);
        });
        reg(2, svgEl("path", { class: "r-thin", d: `M${f2(x0)} ${f2(y1 + 6)} H${f2(x1)}` }, svg), "line", 0.6);

        /* Apex connects up to the logo (upper-right) */
        const lp = L.P.G;
        const apex = lv0[0];
        const lxe = L.mobile ? lp.x : lp.x - (L.LW * lp.s) / 2 + 6;
        const lye = L.mobile ? lp.y + (L.lh * lp.s) / 2 : lp.y;
        reg(2, svgEl("path", { class: "r-line", d: `M${f2(lxe)} ${f2(lye)} H${f2(apex[0] + (lxe > apex[0] ? 30 : -30))} Q${f2(apex[0])} ${f2(lye)} ${f2(apex[0])} ${f2(Math.max(lye, apex[1]) + 0)} V${f2(apex[1])}` }, svg), "line", 0);

        lv1.forEach((p, i) => reg(2, svgEl("path", { class: "r-line", d: elbow(apex, p) }, svg), "line", 0.18 + i * 0.05));
        lv2.forEach((p, i) => {
            const parent = lv1[Math.min(2, Math.floor((i / n2) * 3))];
            reg(2, svgEl("path", { class: "r-thin", d: elbow(parent, p) }, svg), "line", 0.42 + i * 0.03);
        });
        /* Cross-links between institutions */
        reg(2, svgEl("path", { class: "b-line", d: `M${f2(lv1[0][0])} ${f2(lv1[0][1])} H${f2(lv1[2][0])}`, "stroke-dasharray": "1 1" }, svg), "line", 0.5);

        const diamond = (p, r) => `M${f2(p[0])} ${f2(p[1] - r)} L${f2(p[0] + r)} ${f2(p[1])} L${f2(p[0])} ${f2(p[1] + r)} L${f2(p[0] - r)} ${f2(p[1])}Z`;
        reg(2, svgEl("circle", { class: "pop y-halo", cx: f2(apex[0]), cy: f2(apex[1]), r: 15 }, svg), "pop", 0.12);
        reg(2, svgEl("path", { class: "pop y-fill", d: diamond(apex, 8) }, svg), "pop", 0.1);
        lv1.forEach((p, i) => reg(2, svgEl("path", { class: "pop r-fill", d: diamond(p, 6.5) }, svg), "pop", 0.3 + i * 0.05));
        lv2.forEach((p, i) => reg(2, svgEl("rect", { class: "pop r-fill", x: f2(p[0] - 3.5), y: f2(p[1] - 3.5), width: 7, height: 7 }, svg), "pop", 0.55 + i * 0.04));

        if (!L.mobile) {
            const a = svgEl("text", { x: f2(lv1[0][0] - 8), y: f2(lv1[0][1] - 16) }, svg);
            a.textContent = "INSTITUTIONS";
            reg(2, a, "fade", 0.45);
            const b = svgEl("text", { x: f2(x0), y: f2(y1 + 26) }, svg);
            b.textContent = "PUBLIC SYSTEMS";
            reg(2, b, "fade", 0.7);
        }

        /* Idle: a signal travelling through the structure */
        const route = [apex, lv1[1], lv2[Math.floor(n2 / 2)]];
        const sig = svgEl("path", {
            class: "r-line",
            d: `${elbow(route[0], route[1])} ${elbow(route[1], route[2]).replace(/^M[^V]+/, "")}`,
            pathLength: 1,
            "stroke-width": 3,
            "stroke-dasharray": "0.06 0.94",
            opacity: 0
        }, svg);
        vizIdle[2] = { sig };
    }

    /* 04 — Outreach: communication waves from the logo, connected nodes */
    function buildOutreach() {
        const svg = prepViz(3);
        const [x0, y0, x1, y1] = L.R[3];
        const rand = rng(41);
        const ox = L.P.O.x, oy = L.P.O.y;
        const pane = els.vizzes[3].querySelector(".bx-pane");
        if (pane) pane.style.display = "none";

        const rMax = L.mobile ? L.W * 0.62 : Math.min(L.W * 0.42, L.H * 0.62);

        /* Static wave fields */
        [0.34, 0.62, 0.9].forEach((f, k) => {
            const r = rMax * f;
            reg(3, svgEl("path", {
                class: "r-thin",
                d: `M${f2(ox - r)} ${f2(oy)} A${f2(r)} ${f2(r)} 0 0 1 ${f2(ox + r)} ${f2(oy)}`
            }, svg), "line", k * 0.08);
        });

        /* Animated waves (idle) */
        const waves = [0, 1, 2, 3].map(() => svgEl("circle", { class: "r-wave", cx: f2(ox), cy: f2(oy), r: 10, opacity: 0 }, svg));

        /* Nodes on the upper half-plane, kept clear of the heading */
        const nodes = [];
        const want = L.mobile ? 9 : 13;
        let guard = 0;
        while (nodes.length < want && guard++ < 800) {
            const ang = Math.PI * (1.08 + rand() * 0.84);
            const rr = rMax * (0.38 + rand() * 0.58);
            const x = ox + Math.cos(ang) * rr;
            const y = oy + Math.sin(ang) * rr * (L.mobile ? 0.9 : 0.85);
            if (x < x0 || x > x1 || y < y0 || y > oy - 30) continue;
            if (!L.mobile && x < L.W * 0.56 && y < L.H * 0.5) continue;
            if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < rMax * 0.17)) continue;
            nodes.push({ x, y, rr });
        }
        nodes.sort((a, b) => a.rr - b.rr);

        const flows = [];
        nodes.forEach((n, i) => {
            const mx = (n.x + ox) / 2 + (n.y - oy) * 0.18;
            const my = (n.y + oy) / 2 - (n.x - ox) * 0.08;
            const d = `M${f2(ox)} ${f2(oy)} Q${f2(mx)} ${f2(my)} ${f2(n.x)} ${f2(n.y)}`;
            reg(3, svgEl("path", { class: "r-thin", d }, svg), "line", 0.15 + (i / nodes.length) * 0.45);
            if (i % 2 === 0) {
                flows.push(svgEl("path", { class: "r-line", d, pathLength: 1, "stroke-width": 2.4, "stroke-dasharray": "0.05 0.95", opacity: 0 }, svg));
            }
        });
        /* Node-to-node links */
        for (let i = 0; i < nodes.length - 1; i += 2) {
            const a = nodes[i], b = nodes[i + 1];
            reg(3, svgEl("path", { class: "r-thin", d: `M${f2(a.x)} ${f2(a.y)} L${f2(b.x)} ${f2(b.y)}` }, svg), "line", 0.5 + i * 0.02);
        }

        const yellow = [1, 5, 9], blue = [3, 7];
        nodes.forEach((n, i) => {
            const d = 0.3 + (i / nodes.length) * 0.5;
            if (yellow.includes(i)) {
                reg(3, svgEl("circle", { class: "pop y-halo", cx: f2(n.x), cy: f2(n.y), r: 11 }, svg), "pop", d + 0.05);
                reg(3, svgEl("circle", { class: "pop y-fill", cx: f2(n.x), cy: f2(n.y), r: 5 }, svg), "pop", d);
            } else if (blue.includes(i)) {
                reg(3, svgEl("rect", { class: "pop b-fill", x: f2(n.x - 3.5), y: f2(n.y - 3.5), width: 7, height: 7 }, svg), "pop", d);
            } else {
                reg(3, svgEl("circle", { class: "pop r-fill", cx: f2(n.x), cy: f2(n.y), r: 3.6 }, svg), "pop", d);
            }
        });

        if (!L.mobile && nodes.length > 6) {
            ["INSIGHTS", "COMMUNICATION", "ENGAGEMENT"].forEach((word, k) => {
                const n = nodes[[2, 6, nodes.length - 1][k]];
                const tx = svgEl("text", { x: f2(n.x + 12), y: f2(n.y - 10) }, svg);
                tx.textContent = word;
                reg(3, tx, "fade", 0.6 + k * 0.1);
            });
        }

        vizIdle[3] = { waves, flows, rMax };
    }

    /* Integration: four streams from the capabilities into one point */
    function buildStreams() {
        const svg = els.streams;
        svg.textContent = "";
        svg.setAttribute("viewBox", `0 0 ${L.W} ${L.H}`);
        const { cx, cy, orbitR } = L;

        const base = [], flow = [];
        L.angles.forEach((deg) => {
            const a = (deg * Math.PI) / 180;
            const c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
            const toEdge = Math.min(c > 0.01 ? L.chipW / 2 / c : 1e9, sn > 0.01 ? L.chipH / 2 / sn : 1e9);
            const r0 = orbitR - toEdge - 6;
            const sx = cx + Math.cos(a) * r0, sy = cy + Math.sin(a) * r0;
            const ex = cx + Math.cos(a) * 14, ey = cy + Math.sin(a) * 14;
            const ca = a + 0.75;
            const qx = cx + Math.cos(ca) * r0 * 0.55, qy = cy + Math.sin(ca) * r0 * 0.55;
            const d = `M${f2(sx)} ${f2(sy)} Q${f2(qx)} ${f2(qy)} ${f2(ex)} ${f2(ey)}`;
            base.push(svgEl("path", { class: "s-base", d, pathLength: 1 }, svg));
            flow.push(svgEl("path", { class: "s-flow", d, pathLength: 1, "stroke-dasharray": "0.16 0.34", opacity: 0 }, svg));
        });

        const pulses = [0, 1].map(() => svgEl("circle", { class: "s-pulse", cx: f2(cx), cy: f2(cy), r: 0, opacity: 0 }, svg));
        const glow = svgEl("circle", { class: "s-glow", cx: f2(cx), cy: f2(cy), r: 0, opacity: 0 }, svg);
        streamItems = { base, flow, pulses, glow };
    }

    function buildRingTicks() {
        els.ticksG.textContent = "";
        for (let i = 0; i < 48; i++) {
            const a = (i / 48) * Math.PI * 2;
            const r1 = 96, r2 = i % 4 === 0 ? 92 : 94.2;
            svgEl("line", {
                x1: f2(Math.cos(a) * r1), y1: f2(Math.sin(a) * r1),
                x2: f2(Math.cos(a) * r2), y2: f2(Math.sin(a) * r2)
            }, els.ticksG);
        }
    }

    /* ---------------------------------------------------------
       Measure + build
    --------------------------------------------------------- */

    let trackDist = 1;
    let unitPx = 1;
    let lastW = 0, lastH = 0;

    function build() {
        section.classList.add("is-cinematic");
        L = computeLayout();
        lastW = L.W;
        lastH = L.H;

        const stageH = els.stage.offsetHeight;
        unitPx = L.unit * window.innerHeight;
        const len = Math.round((TOTAL - TAIL) * unitPx);
        els.track.style.height = `${stageH + len}px`;
        trackDist = Math.max(1, len);

        els.orbit.style.setProperty("--R", `${f2(L.orbitR)}px`);

        els.final.style.setProperty("--fw", `${f2(L.fw)}px`);
        els.final.style.setProperty("--fh", `${f2(L.fh)}px`);
        const copyTop = L.P.F.y + (L.lh * L.P.F.s) / 2 + L.fh * 0.06 - L.cy;
        els.final.style.setProperty("--fcopy", `${f2(copyTop)}px`);
        els.edge.setAttribute("viewBox", `0 0 ${f2(L.fw + 2)} ${f2(L.fh + 2)}`);
        els.edgeRect.setAttribute("x", 1);
        els.edgeRect.setAttribute("y", 1);
        els.edgeRect.setAttribute("width", f2(L.fw));
        els.edgeRect.setAttribute("height", f2(L.fh));
        els.edgeRect.setAttribute("rx", L.mobile ? 22 : 30);

        vizItems = [[], [], [], []];
        vizIdle = [{}, {}, {}, {}];
        buildElections();
        buildSentiment();
        buildGovernance();
        buildOutreach();
        buildStreams();
        if (!els.ticksG.childNodes.length) buildRingTicks();

        /* Invalidate caches for rebuilt nodes / changed geometry */
        [els.logo, els.orbit, els.final, ...els.chips, ...els.vizzes, ...els.copies].forEach((el) => { el.__bx = null; });

        readScroll();
        tCur = tTarget;
        tVel = 0;
        render(performance.now());
    }

    /* ---------------------------------------------------------
       Scroll → timeline
    --------------------------------------------------------- */

    let tTarget = 0;
    let tCur = 0;
    let tVel = 0;

    function readScroll() {
        const top = els.track.getBoundingClientRect().top;
        tTarget = clamp(-top / unitPx, 0, TOTAL);
    }

    /* Pointer parallax (fine pointers only) */
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let px = 0, py = 0, pxT = 0, pyT = 0;
    let pointerSeen = false;

    function onPointer(e) {
        pointerSeen = true;
        pxT = (e.clientX / window.innerWidth) * 2 - 1;
        pyT = (e.clientY / window.innerHeight) * 2 - 1;
    }

    /* ---------------------------------------------------------
       Render one frame for timeline value t
    --------------------------------------------------------- */

    function render(now) {
        const t = tCur;
        const time = now / 1000;
        const { W, H, cx, cy, orbitR } = L;

        /* --- Stage phases --- */
        const act = ease(range(t, ST[0].go - 0.1, ST[0].at)) * (1 - ease(range(t, G0, G1)));
        const gather = ease(range(t, G0, G1));
        const ringsOut = ease(range(t, R0, R1));
        const fin = range(t, F0, F1);
        const exit = range(t, X0, X1);
        const finalSoft = t > F0 + 0.25 && t < X1;

        toggle(section, "is-final", finalSoft);

        /* --- World parallax (pointer) --- */
        const wTilt = finePointer && !L.mobile ? 1 : 0;
        css(els.world, "transform", `translate3d(${f2(-px * 9 * wTilt)}px, ${f2(-py * 7 * wTilt)}px, 0) rotateX(${f2(-py * 2.4 * wTilt)}deg) rotateY(${f2(px * 3 * wTilt)}deg)`);
        css(els.world, "opacity", String(f3(1 - range(t, X0, X0 + 0.6))));

        /* --- Orbit (3D tilt, spin, contraction) --- */
        const tilt = 66 * act;
        const oScale = (1 + 0.32 * act) * lerp(1, 0.12, ringsOut);
        const oZ = -280 * act;
        const spin = 360 * ease(range(t, ST[0].go, G1 - 0.1));
        css(els.orbit, "transform", `translate3d(${f2(cx)}px, ${f2(cy)}px, ${f2(oZ)}px) rotateX(${f2(tilt)}deg) scale(${f3(oScale)})`);
        const orbitOpacity = lerp(1, 0.5, act) * (1 - ringsOut);
        css(els.rings, "opacity", String(f3(orbitOpacity)));
        css(els.rings, "transform", `rotate(${f2(spin * 0.5)}deg)`);
        const runA = (t * 0.9 + time * 0.05) * Math.PI * 2;
        attr(els.runner, "cx", f2(Math.cos(runA) * 96));
        attr(els.runner, "cy", f2(Math.sin(runA) * 96));

        /* Chips: billboarded on the tilted ring */
        const allLit = t >= ST[3].at - 0.1 && t < P1;
        const chipVis = lerp(1, 0.45, act) * (1 - range(t, P1, F0 + 0.3) * 0.55) * (1 - exit);
        els.chips.forEach((chip, i) => {
            const a = ((L.angles[i] + spin) * Math.PI) / 180;
            const x = Math.cos(a) * orbitR, y = Math.sin(a) * orbitR;
            const s = 1 / (oScale || 1) * lerp(1, 0.82, act);
            css(chip, "transform", `translate3d(${f2(x)}px, ${f2(y)}px, 0) translate(-50%, -50%) rotateX(${f2(-tilt)}deg) scale(${f3(s)})`);
            const st = CHIP_STAGE[i];
            const lit = allLit || (t >= ST[st].go + 0.3 && t < ST[st].out + 0.2);
            toggle(chip, "is-lit", lit);
            /* chips hand over to the logo before the rings contract */
            const vis = chipVis * (1 - range(t, R0 - 0.2, R0 + 0.15));
            show(chip, vis);
            css(chip, "pointerEvents", vis > 0.7 ? "auto" : "none");
            attr(chip, "tabindex", vis > 0.7 ? "0" : "-1");
        });

        /* --- Intro --- */
        const introOut = range(t, 0.15, 0.75);
        show(els.intro, 1 - introOut);
        css(els.intro, "transform", `translate3d(0, ${f2(-36 * easeIn(introOut))}px, 0)`);
        if (els.hint) show(els.hint, 1 - range(t, 0.05, 0.4));

        /* --- Capability copy --- */
        els.copies.forEach((copy, i) => renderCopy(copy, i, t));

        /* --- Visualisations --- */
        els.vizzes.forEach((viz, i) => renderViz(viz, i, t, time));

        /* --- Logo --- */
        renderLogo(t, time, exit);

        /* --- Integration streams --- */
        renderStreams(t, time);

        /* --- Final presentation --- */
        const fe = easeOut(fin);
        const exitDy = easeIn(range(t, X0 + 0.15, X1)) * (H * 0.62 + L.fh / 2 + 60);
        css(els.final, "transform", `translate3d(${f2(cx)}px, ${f2(cy + exitDy)}px, 0)`);
        show(els.glass, range(t, F0, F0 + 0.3));
        css(els.glass, "transform", `scale(${f3(lerp(0.08, 1, fe))})`);
        css(els.glass, "borderRadius", `${f2(lerp(L.fh / 2, L.mobile ? 22 : 30, fe))}px`);
        const edgeOn = range(t, F1 - 0.25, F1 + 0.2) * (1 - range(t, X0, X0 + 0.4));
        css(els.edge, "opacity", String(f3(edgeOn)));
        attr(els.edgeRect, "stroke-dashoffset", f3(-((t - F0) * 0.55 + time * 0.035)));

        const titleIn = range(t, F1 - 0.35, F1 + 0.2);
        const titleOut = range(t, X0 + 0.45, X1 - 0.15);
        css(els.fTitle, "opacity", String(f3(easeOut(titleIn) * (1 - titleOut))));
        css(els.fTitle, "transform", `translate3d(0, ${f2(22 * (1 - easeOut(titleIn)))}px, 0)`);
        const lineIn = range(t, F1 - 0.05, F1 + 0.4);
        const lineOut = range(t, X0, X0 + 0.35);
        css(els.fLine, "opacity", String(f3(easeOut(lineIn) * (1 - lineOut))));
        css(els.fLine, "transform", `translate3d(0, ${f2(14 * (1 - easeOut(lineIn)) - 10 * lineOut)}px, 0)`);

        /* --- Ambient light (parallaxed by the pointer) --- */
        const pose = lastPose;
        const redBase = lerp(0.55, 0.95, act) * lerp(1, 0.7, gather) * lerp(1, 0.4, fin) * (1 - range(t, X0 + 0.1, X1 - 0.2));
        css(els.lightR, "opacity", String(f3(redBase)));
        css(els.lightR, "transform", `translate3d(${f2(pose.x + px * 60 * wTilt)}px, ${f2(pose.y + py * 44 * wTilt)}px, 0) scale(${f3(lerp(0.85, 0.6, act))})`);
        const yel = range(t, P0 - 0.35, P0 + 0.1) * (1 - range(t, W1, R1 + 0.5));
        css(els.lightY, "opacity", String(f3(yel)));
        css(els.lightY, "transform", `translate3d(${f2(cx - px * 46 * wTilt)}px, ${f2(cy - py * 34 * wTilt)}px, 0) scale(${f3(lerp(0.4, 1, easeOut(range(t, P0 - 0.35, P1))))})`);
        const blu = range(t, W0, F1) * (1 - range(t, X0 + 0.1, X1 - 0.2));
        css(els.lightB, "opacity", String(f3(blu)));
        css(els.lightB, "transform", `translate3d(${f2(cx + px * 30 * wTilt)}px, ${f2(cy + exitDy * 0.5 + py * 24 * wTilt)}px, 0)`);

        /* Cursor spotlight + dotted field */
        if (els.glow) {
            css(els.glow, "transform", `translate3d(${f2(cx + px * W * 0.3)}px, ${f2(cy + py * H * 0.24)}px, 0)`);
            css(els.glow, "opacity", f3(wTilt && pointerSeen ? 0.9 * (1 - exit) : 0));
        }
        if (els.grid) css(els.grid, "transform", `translate3d(${f2(-px * 16)}px, ${f2(-py * 12)}px, 0)`);

        /* --- HUD --- */
        css(els.hudTicks[0].parentNode.parentNode, "opacity", String(f3(1 - range(t, X0, X0 + 0.4))));
        let idx = -1;
        for (let i = 0; i < 4; i++) if (t >= ST[i].go + 0.35) idx = i;
        let num = "00", name = "BALLOTIX";
        if (idx >= 0) { num = `0${idx + 1}`; name = NAMES[idx]; }
        if (t >= G0) { num = "04"; name = "INTEGRATION"; }
        if (t >= F0) { num = "04"; name = "BALLOTIX"; }
        if (els.hudNum && els.hudNum.textContent !== num) els.hudNum.textContent = num;
        if (els.hudName && els.hudName.textContent !== name) els.hudName.textContent = name;
        els.hudTicks.forEach((tick, i) => {
            const p = i < 4 ? range(t, ST[i].go, ST[i].at) : range(t, G0, F1);
            css(tick, "--p", String(f3(p)));
        });
    }

    /* Copy blocks: masked reveals, each from its own direction */
    const COPY_IN = [[0, 30], [140, 0], [-50, 70], [0, -60]];
    const COPY_OUT = [[-40, 0], [40, 0], [0, 30], [0, -30]];
    const CLIP = [
        (v) => `inset(-0.2em ${v}% -0.2em -0.1em)`,
        (v) => `inset(-0.2em -0.1em -0.2em ${v}%)`,
        (v) => `inset(${v}% -0.1em -0.2em -0.1em)`,
        (v) => `inset(-0.2em -0.1em ${v}% -0.1em)`
    ];

    function renderCopy(copy, i, t) {
        const s = ST[i];
        const e = range(t, s.go + 0.28, s.at + 0.05);
        const x = range(t, s.out - 0.05, s.out + 0.42);
        const vis = clamp(e * 4) * (1 - x);
        show(copy, vis);
        if (vis <= 0.003) return;

        const ee = easeOut(e);
        const inn = L.mobile ? [0, 40] : COPY_IN[i];
        const out = L.mobile ? [0, -24] : COPY_OUT[i];
        const tx = inn[0] * (1 - ee) + out[0] * x;
        const ty = inn[1] * (1 - ee) + out[1] * x;
        css(copy, "transform", `translate3d(${f2(tx)}px, ${f2(ty)}px, ${f2(-160 * x)}px)`);

        const title = copy.__title || (copy.__title = copy.querySelector(".bx-copy-title > span"));
        const desc = copy.__desc || (copy.__desc = copy.querySelector(".bx-copy-desc"));
        const ctx = copy.__ctx || (copy.__ctx = copy.querySelector(".bx-copy-context"));
        const label = copy.__label || (copy.__label = copy.querySelector(".bx-copy-label"));

        css(title, "clipPath", CLIP[i](f2((1 - ee) * 100)));
        css(title, "transform", `scale(${f3(lerp(0.9, 1, ee))})`);
        css(title, "transformOrigin", i === 1 && !L.mobile ? "100% 100%" : "0% 100%");

        const ed = easeOut(range(t, s.go + 0.42, s.at + 0.28));
        const ec = easeOut(range(t, s.go + 0.55, s.at + 0.42));
        const el = easeOut(range(t, s.go + 0.2, s.at - 0.1));
        css(label, "opacity", String(f3(el)));
        css(label, "--bx-ul", f3(el));
        css(label, "transform", `translate3d(0, ${f2(10 * (1 - el))}px, 0)`);
        css(desc, "opacity", String(f3(ed)));
        css(desc, "transform", `translate3d(0, ${f2(16 * (1 - ed))}px, 0)`);
        css(ctx, "opacity", String(f3(ec)));
        css(ctx, "transform", `translate3d(0, ${f2(16 * (1 - ec))}px, 0)`);
    }

    /* Visualisation planes: fly in from depth, recede when past */
    const VIZ_TILT = [[3, -9], [2, 9], [8, 0], [10, 0]];

    function renderViz(viz, i, t, time) {
        const s = ST[i];
        const r = range(t, s.go + 0.12, s.at + 0.5);
        const x = range(t, s.out - 0.05, s.out + 0.6);
        const gone = range(t, G0 - 0.1, G0 + 0.5);
        const vis = clamp(r * 2.2) * lerp(1, 0.22, x) * (1 - gone);
        show(viz, vis);
        toggle(viz, "is-past", x > 0.45);
        if (vis <= 0.003) return;

        const ei = easeOut(range(t, s.go, s.at));
        const k = L.mobile ? 0.5 : 1;
        const [tx, ty] = VIZ_TILT[i];
        const sway = finePointer && !L.mobile ? 1 : 0;
        css(viz, "transform",
            `translate3d(${f2(-px * 10 * sway)}px, ${f2(-py * 8 * sway)}px, ${f2(-180 * (1 - ei) - 240 * x)}px) rotateX(${f2(tx * k + py * 1.6 * sway)}deg) rotateY(${f2(ty * k * (1 - 0.5 * x) - px * 2.2 * sway)}deg)`);

        /* Element reveals (only while revealing / un-revealing) */
        if (r < 1 || !viz.__done) {
            for (const it of vizItems[i]) {
                const u = clamp((r - it.d * 0.62) / 0.38);
                if (it.k === "line") {
                    attr(it.el, "stroke-dashoffset", f3(1 - easeOut(u)));
                } else if (it.k === "pop") {
                    const eu = easeOut(u);
                    css(it.el, "opacity", String(f3(eu)));
                    css(it.el, "transform", `scale(${f3(0.2 + 0.8 * eu)})`);
                } else if (it.k === "bar") {
                    css(it.el, "transform", `scaleY(${f3(easeOut(u))})`);
                } else {
                    css(it.el, "opacity", String(f3(u)));
                }
            }
            viz.__done = r >= 1;
        }

        /* Idle life (only on the active, visible plane) */
        const live = r > 0.6 && x < 0.9;
        const idle = vizIdle[i];
        if (i === 0 && idle.scan) {
            const sx = idle.x0 + idle.w * frac(time * 0.12);
            attr(idle.scan, "transform", `translate(${f2(sx)} 0)`);
            attr(idle.scan, "opacity", live ? f3(0.6 * (1 - x)) : "0");
        } else if (i === 1 && idle.g) {
            const b = 1 + 0.022 * Math.sin(time * 1.25);
            css(idle.g, "transformOrigin", "50% 50%");
            css(idle.g, "transformBox", "fill-box");
            css(idle.g, "transform", `scale(${f3(live ? b : 1)})`);
        } else if (i === 2 && idle.sig) {
            attr(idle.sig, "stroke-dashoffset", f3(-frac(time * 0.35)));
            attr(idle.sig, "opacity", live ? f3(0.9 * (1 - x)) : "0");
        } else if (i === 3 && idle.waves) {
            idle.waves.forEach((wv, k) => {
                const ph = frac(time * 0.16 + k / idle.waves.length);
                attr(wv, "r", f2(20 + ph * idle.rMax));
                attr(wv, "opacity", live ? f3((1 - ph) * 0.55 * (1 - x)) : "0");
            });
            idle.flows.forEach((fl, k) => {
                attr(fl, "stroke-dashoffset", f3(-frac(time * 0.3 + k * 0.17)));
                attr(fl, "opacity", live ? f3(1 - x) : "0");
            });
        }
    }

    /* The protagonist */
    let lastPose = { x: 0, y: 0 };

    function renderLogo(t, time, exit) {
        const pose = logoPose(t);
        const floatK = t < G0 ? 1 : 0;
        const fy = Math.sin(time * 1.1) * 4 * floatK;
        const fx = Math.cos(time * 0.8) * 2 * floatK;
        const exitDy = easeIn(range(t, X0 + 0.15, X1)) * (L.H * 0.62 + L.fh / 2 + 60);

        const x = pose.x + fx;
        const y = pose.y + fy + exitDy;
        lastPose = { x: pose.x, y: pose.y };

        const rx = pose.rx + (finePointer && !L.mobile ? -py * 4 : 0);
        const ry = pose.ry + (finePointer && !L.mobile ? px * 5 : 0);
        css(els.logo, "transform",
            `translate3d(${f2(x - L.LW / 2)}px, ${f2(y - L.lh / 2)}px, ${f2(pose.z)}px) rotateX(${f2(rx)}deg) rotateY(${f2(ry)}deg) scale(${f3(pose.s)})`);
        css(els.logo, "opacity", String(f3(1 - range(t, X1 - 0.3, X1))));

        /* Holding at a capability: soft red pulse */
        let holding = false;
        for (const s of ST) if (t >= s.at - 0.05 && t < s.out) holding = true;
        toggle(els.logo, "is-pulsing", holding);

        /* Deconstruct (gather) → reconstruct (symbol, wordmark) */
        const dec = easeIn(range(t, G1 - 0.45, G1));
        const symIn = easeOut(range(t, SY0, SY1));
        const wordIn = ease(range(t, W0, W1));
        const symV = t < SY0 ? 1 - dec : symIn;
        const wordV = t < W0 ? 1 - dec : wordIn;

        css(els.sym, "opacity", String(f3(symV)));
        css(els.sym, "transform", `scale(${f3(lerp(0.4, 1, symV))})`);
        css(els.word, "clipPath", `inset(0 ${f2((1 - wordV) * 75.5)}% 0 24.5%)`);

        /* The white plate belongs to the journey; the rebuilt logo sits on glass */
        const plateIn = t < SY0 ? 1 - dec : 0;
        css(els.plate, "opacity", String(f3(plateIn)));
        css(els.plate, "transform", `scale(${f3(lerp(0.15, 1, plateIn))})`);
        css(els.label, "opacity", String(f3(1 - range(t, 0.25, 0.7))));

        /* Core: red seed, turns yellow at the convergence pulse */
        const coreIn = easeOut(range(t, G1 - 0.35, G1));
        const coreOut = easeIn(range(t, SY0, SY1));
        const pop = Math.sin(Math.PI * range(t, P0, P1));
        css(els.core, "opacity", String(f3(coreIn * (1 - coreOut))));
        css(els.core, "transform", `scale(${f3((0.4 + 0.6 * coreIn) * (1 + 0.9 * pop) / Math.max(0.2, pose.s))})`);
        toggle(els.core, "is-yellow", t >= P0);
    }

    function renderStreams(t, time) {
        if (!streamItems) return;
        const { base, flow, pulses, glow } = streamItems;
        const merge = easeIn(range(t, P0, SY1));
        base.forEach((p, k) => {
            const d = easeOut(range(t, S0 + k * 0.08, S0 + 0.55 + k * 0.08));
            /* draw on from the capability, then retract into the centre */
            attr(p, "stroke-dasharray", "1 1");
            attr(p, "stroke-dashoffset", f3(t < P0 ? 1 - d : -merge));
            attr(p, "opacity", d > 0 ? "1" : "0");
        });
        const travel = range(t, S0 + 0.25, P0 + 0.15);
        const flowVis = range(t, S0 + 0.2, S0 + 0.45) * (1 - range(t, P0, P0 + 0.35));
        flow.forEach((p) => {
            attr(p, "stroke-dashoffset", f3(0.16 - travel * 1.5 - time * 0.04 * (flowVis > 0 ? 1 : 0)));
            attr(p, "opacity", f3(flowVis));
        });
        const pr = range(t, P0, P1 + 0.35);
        pulses.forEach((c, k) => {
            const u = clamp(pr * 1.25 - k * 0.25);
            attr(c, "r", f2(12 + easeOut(u) * L.orbitR * 0.75));
            attr(c, "opacity", f3(u > 0 && u < 1 ? (1 - u) * 0.9 : 0));
        });
        const gp = Math.sin(Math.PI * range(t, P0 - 0.05, SY1));
        attr(glow, "r", f2(6 + gp * 22));
        attr(glow, "opacity", f3(gp * 0.85));
    }

    /* ---------------------------------------------------------
       Loop: runs only while the section is on screen
    --------------------------------------------------------- */

    let rafId = 0;
    let inView = false;
    let lastNow = 0;

    function frame(now) {
        rafId = 0;
        const dt = Math.min(0.05, (now - (lastNow || now)) / 1000);
        lastNow = now;
        readScroll();

        /* Pointer easing, frame-rate independent */
        const kp = 1 - Math.exp(-dt * 7);
        px += (pxT - px) * kp;
        py += (pyT - py) * kp;

        /* Critically damped spring on the timeline: momentum without overshoot */
        const omega = 11;
        tVel += (omega * omega * (tTarget - tCur) - 2 * omega * tVel) * dt;
        tCur += tVel * dt;
        if (Math.abs(tTarget - tCur) < 0.0003 && Math.abs(tVel) < 0.002) { tCur = tTarget; tVel = 0; }

        render(now);
        if (inView) rafId = requestAnimationFrame(frame);
    }

    function start() {
        if (!rafId) { lastNow = 0; rafId = requestAnimationFrame(frame); }
    }

    function stop() {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
    }

    const io = new IntersectionObserver((entries) => {
        inView = entries.some((e) => e.isIntersecting);
        if (inView) {
            /* Entering after a jump: snap to the true position first */
            readScroll();
            tCur = tTarget;
            tVel = 0;
            start();
        } else {
            stop();
        }
    }, { rootMargin: "120px 0px" });

    /* ---------------------------------------------------------
       Chips → jump to their capability
    --------------------------------------------------------- */

    function onChip(e) {
        const chip = e.currentTarget;
        const st = Number(chip.dataset.bxGoto);
        if (!(st >= 0 && st < 4)) return;
        const targetT = ST[st].at + 0.3;
        const trackTop = window.scrollY + els.track.getBoundingClientRect().top;
        window.scrollTo({ top: trackTop + targetT * unitPx, behavior: "smooth" });
    }

    /* ---------------------------------------------------------
       Resize / refresh
    --------------------------------------------------------- */

    let resizeTimer = 0;

    function onResize() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            const W = els.stage.clientWidth;
            const H = els.stage.clientHeight;
            /* Ignore mobile toolbar show/hide (small height-only changes) */
            if (W === lastW && Math.abs(H - lastH) < 120) return;
            build();
        }, 140);
    }

    function teardown() {
        stop();
        io.disconnect();
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onPointer);
        window.removeEventListener("load", build);
        els.chips.forEach((c) => c.removeEventListener("click", onChip));
        section.classList.remove("is-cinematic", "is-final", "is-stacked");
        els.track.style.height = "";
        /* Clear inline animation styles so the static presentation is clean */
        section.querySelectorAll("[style]").forEach((n) => n.removeAttribute("style"));
    }

    /* ---------------------------------------------------------
       Init
    --------------------------------------------------------- */

    build();
    io.observe(section);
    window.addEventListener("resize", onResize, { passive: true });
    if (finePointer) window.addEventListener("pointermove", onPointer, { passive: true });
    els.chips.forEach((c) => c.addEventListener("click", onChip));

    /* Re-measure once fonts and images have settled */
    if (document.readyState !== "complete") window.addEventListener("load", build, { once: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (L) build(); });

    reduceQuery.addEventListener?.("change", (e) => { if (e.matches) teardown(); });
    window.addEventListener("pagehide", (e) => { if (!e.persisted) teardown(); });
})();

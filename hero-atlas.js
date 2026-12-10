/* =========================================================
   NBMC HOME — HERO GLOBE → INDIA ATLAS CHOREOGRAPHY
   ---------------------------------------------------------
   Companion to hero-atlas.css and globe.js. It does NOT touch
   the atlas data logic (home.js) or the globe renderer
   (globe.js). It only:
     1. maps scroll position to CSS variables on .hx
          --hx-t  headline exit        (0 → 1)
          --hx-m  state map arrives    (0 → 1)
          --hx-d  details arrive       (0 → 1, desktop only)
     2. drives the story globe through NBMCGlobe.setState():
        it starts big on the right, then turns to India, zooms
        and flattens until it sits exactly where the India map
        is, and hands over to it. Pure function of scroll, so
        scrolling back up plays it in reverse.
     3. picks the layout mode: sticky (desktop) / flow (mobile)
     4. keeps hidden controls out of tab order until they show
     5. highlights the selected state on the map
   Without JS, or with reduced motion, the page stays in the
   plain stacked layout with everything visible (no globe).
========================================================= */

(() => {
    "use strict";

    const hx = document.querySelector(".hx");
    if (!hx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stickyQuery = window.matchMedia("(min-width: 1100px) and (min-height: 700px)");

    const header = document.querySelector(".site-header");
    const center = hx.querySelector(".hx-center");
    const intro = hx.querySelector(".hx-intro");
    const mapcol = hx.querySelector(".hx-mapcol");
    const left = hx.querySelector(".hx-left");
    const right = hx.querySelector(".hx-right");
    const foot = hx.querySelector(".hx-foot");
    const svg = document.getElementById("nbmcAtlasSvg");

    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const ease = (t) => t * t * (3 - 2 * t);

    let mode = "static";
    let raf = null;

    const layer = hx.querySelector(".story-globe-layer");
    const card = document.getElementById("nbmcAtlasMapCard");
    const lerp = (a, b, k) => a + (b - a) * k;

    /* ---------------------------------------------------------
       GLOBE → MAP ALIGNMENT
       Mirrors the projection in globe.js (same lat/lon → sphere
       mapping, same rotations, long-lens camera) so the zoomed
       globe can be placed with India exactly under the map.
    --------------------------------------------------------- */

    const D2R = Math.PI / 180;
    const sph = (lat, lon) => {
        const phi = (90 - lat) * D2R;
        const th = (lon + 180) * D2R;
        return [-Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)];
    };
    const viewFor = (lat, lon) => {
        const v = sph(lat, lon);
        const spin = Math.atan2(-v[0], v[2]);
        const zr = -v[0] * Math.sin(spin) + v[2] * Math.cos(spin);
        return { spin, tilt: Math.atan2(v[1], zr) };
    };
    const FOCUS = viewFor(8, 86); // same view globe.js settles on

    // India's extent on the map: lat 6.7–37.1, lon 68.1–97.4
    const IN = { n: 37.1, s: 6.7, w: 68.1, e: 97.4 };

    function project(lat, lon, g, W, H) {
        const v = sph(lat, lon);
        const cs = Math.cos(FOCUS.spin), sn = Math.sin(FOCUS.spin);
        const x = v[0] * cs + v[2] * sn;
        const z = -v[0] * sn + v[2] * cs;
        const ct = Math.cos(FOCUS.tilt), st = Math.sin(FOCUS.tilt);
        const y2 = v[1] * ct - z * st;
        const z2 = v[1] * st + z * ct;
        const dist = 40;                                  // flat = 1
        const tanHalf = Math.tan(15 * D2R) * 10 / dist;
        const upp = (2 * dist * tanHalf) / H;
        const s = g.r * upp;
        const X = (g.x - W / 2) * upp + s * x;
        const Y = -(g.y - H / 2) * upp + s * y2;
        const Z = s * z2;
        const f = (H / 2) / tanHalf;
        return [W / 2 + (f * X) / (dist - Z), H / 2 - (f * Y) / (dist - Z)];
    }

    let align = null;      // globe state that puts India under the map
    let alignDirty = true;
    let lastAlignM = -1;   // map opacity when the alignment was last computed

    /* India's true extents on the globe, straight from its geometry when the
       globe data is available (it includes the full Jammu & Kashmir outline),
       falling back to the known lat/lon envelope. */
    function indiaExtents() {
        try {
            const geo = window.NBMCGlobe && window.NBMCGlobe.geo;
            const india = geo && geo.countries && geo.countries.find((c) => /^india\b/i.test(c.name || ""));
            if (india && india.bbox && india.bbox.length === 4) {
                const [w, s, e, n] = india.bbox;
                if (e > w && n > s) return { w, s, e, n };
            }
        } catch (err) { /* fall back to the envelope below */ }
        return IN;
    }

    function pathsBox() {
        // India's box in the SVG's own units (falls back to the viewBox)
        try {
            const b = svg.getBBox();
            if (b.width > 50 && b.height > 50) return b;
        } catch (e) { /* not rendered yet */ }
        return { x: 0, y: 0, width: 1000, height: 1115 };
    }

    function computeAlign() {
        alignDirty = false;
        if (!layer || !card || !svg) return;
        const lr = layer.getBoundingClientRect();
        /* the map is scaled while it hands over from the globe, so measure the
           SVG itself (its rendered box includes that scale), not the card */
        const sr = svg.getBoundingClientRect();
        const W = layer.clientWidth, H = layer.clientHeight;
        if (!W || !H || !sr.width || !sr.height) { alignDirty = true; return; }

        const vb = svg.viewBox.baseVal;
        const bb = pathsBox();
        const IE = indiaExtents();
        const sx = sr.width / (vb.width || 1000), sy = sr.height / (vb.height || 1115);
        // where India's edges / centre sit on screen (layer coordinates)
        const left = sr.left - lr.left + (bb.x - (vb.x || 0)) * sx;
        const top = sr.top - lr.top + (bb.y - (vb.y || 0)) * sy;
        const wPx = bb.width * sx, hPx = bb.height * sy;
        const cx = left + wPx / 2, cy = top + hPx / 2;
        const lonC = (IE.w + IE.e) / 2, latC = (IE.n + IE.s) / 2;

        const g = { x: cx, y: cy, r: hPx * 2 };
        for (let i = 0; i < 40; i++) {
            for (let k = 0; k < 4; k++) {
                const m = project(latC, lonC, g, W, H);
                g.x += (cx - m[0]) * 0.8;
                g.y += (cy - m[1]) * 0.8;
            }
            const a = project(IE.n, lonC, g, W, H);
            const b = project(IE.s, lonC, g, W, H);
            const h = b[1] - a[1];
            if (!(h > 1)) break;
            g.r *= Math.pow(hPx / h, 0.8);
        }
        align = { x: g.x, y: g.y, r: g.r, W, H };
    }

    function heroGlobe(W, H) {
        const small = W < 700;
        return small
            ? { x: W * 0.62, y: H * 0.8, r: Math.min(W * 0.42, H * 0.22) }
            : { x: W * 0.745, y: H * 0.5, r: Math.min(H * 0.39, W * 0.24) };
    }

    function driveGlobe(p, t) {
        const api = window.NBMCGlobe;
        if (!layer || !api || typeof api.setState !== "function") return;
        const op = 1 - ease(clamp((p - 0.38) / 0.16));    // hand over to the map
        // un-hide before measuring (a hidden layer has no size)
        if (op >= 0.002 && layer.style.display === "none") layer.style.display = "";
        const W = layer.clientWidth, H = layer.clientHeight;
        if (!W || !H) return;
        if (alignDirty || !align) computeAlign();

        const h = heroGlobe(W, H);
        const a = align || { x: W / 2, y: H / 2, r: Math.min(W, H) * 1.6 };

        const q = ease(clamp((p - 0.02) / 0.38));          // travel + zoom
        const focus = ease(clamp((p - 0.02) / 0.30));      // turn towards India

        // zoom in log space so it feels even
        const r = h.r * Math.pow(a.r / h.r, q);

        layer.style.display = op < 0.002 ? "none" : "";
        hx.style.setProperty("--hx-g", op.toFixed(3));

        api.setState({
            x: lerp(h.x, a.x, q),
            y: lerp(h.y, a.y, q),
            r,
            opacity: op,
            spin: p * 1.6,
            focus,
            focusSweep: 0,
            spikes: 1 - clamp(p / 0.22),
            ring: 0,
            nodes: 0,
            arcs: 0,
            labels: 0,
            ambient: 1 - clamp(p / 0.3),
            flat: q,
            interactive: mode === "sticky" && p < 0.1 ? 1 : 0,
            progress: p,
            brandDim: 0
        });
    }


    function setInert(el, on) {
        if (!el) return;
        if ("inert" in el) el.inert = on;
        else el.setAttribute("aria-hidden", on ? "true" : "false");
    }

    function headerHeight() {
        return header ? header.offsetHeight : 0;
    }

    function chooseMode() {
        mode = reduceMotion ? "static" : (stickyQuery.matches ? "sticky" : "flow");
        hx.classList.toggle("hx--anim", mode !== "static");
        hx.classList.toggle("hx--sticky", mode === "sticky");
        hx.classList.toggle("hx--flow", mode === "flow");
        alignDirty = true;

        if (mode === "static") {
            ["--hx-t", "--hx-m", "--hx-d"].forEach((v) => hx.style.removeProperty(v));
            hx.classList.remove("is-live", "is-details");
            intro && intro.classList.remove("is-gone");
            [intro, mapcol, left, right, foot].forEach((el) => setInert(el, false));
        }
        schedule();
    }

    function update() {
        raf = null;
        if (mode === "static") return;

        const vh = window.innerHeight;
        const hdr = headerHeight();
        hx.style.setProperty("--hx-hdr", hdr + "px");

        let p, d;

        if (mode === "sticky") {
            const r = hx.getBoundingClientRect();
            const span = Math.max(1, hx.offsetHeight - (vh - hdr));
            p = clamp((hdr - r.top) / span);
            d = ease(clamp((p - 0.50) / 0.28));
        } else {
            // scene is pinned for (height - one screen) of scrolling;
            // the details then simply follow below it
            const r = center.getBoundingClientRect();
            const span = Math.max(1, r.height - (vh - hdr));
            p = clamp((hdr - r.top) / span) * 0.78;
            d = 1;
        }

        const t = ease(clamp(p / 0.22));
        const m = ease(clamp((p - 0.34) / 0.24));

        hx.style.setProperty("--hx-t", t.toFixed(3));
        hx.style.setProperty("--hx-m", m.toFixed(3));
        hx.style.setProperty("--hx-d", d.toFixed(3));

        /* the coloured India map spreads out from its centre as it arrives */
        const c = ease(clamp((p - 0.35) / 0.19));
        hx.style.setProperty("--hx-c", c.toFixed(3));

        /* the map is scaled while it hands over from the globe, so the globe
           alignment under it must be recomputed whenever that scale changes */
        if (Math.abs(m - lastAlignM) > 0.004) { lastAlignM = m; alignDirty = true; }

        const live = m > 0.35;
        const details = d > 0.5;
        const gone = t > 0.985;

        hx.classList.toggle("is-live", live);
        hx.classList.toggle("is-details", details);
        intro && intro.classList.toggle("is-gone", gone);

        driveGlobe(p, t);

        setInert(intro, gone);
        setInert(mapcol, !live);
        if (mode === "sticky") {
            [left, right, foot].forEach((el) => setInert(el, !details));
        } else {
            [left, right, foot].forEach((el) => setInert(el, false));
        }
    }

    function schedule() {
        if (raf !== null) return;
        raf = requestAnimationFrame(update);
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", () => { alignDirty = true; schedule(); }, { passive: true });
    if (stickyQuery.addEventListener) stickyQuery.addEventListener("change", chooseMode);
    else if (stickyQuery.addListener) stickyQuery.addListener(chooseMode);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { alignDirty = true; schedule(); });
    if ("ResizeObserver" in window && layer) new ResizeObserver(() => { alignDirty = true; schedule(); }).observe(layer);

    chooseMode();

    /* -------------------------------------------------------
       Selected-state highlight
       home.js re-draws the map's paths on every year / legend
       change, so the highlight is re-applied after each draw.
    ------------------------------------------------------- */

    if (!svg) return;

    let selected = null;
    let applying = false;

    const observer = new MutationObserver(() => {
        if (!applying) {
            applySelection();
            alignDirty = true;
            schedule();
        }
    });

    function applySelection() {
        applying = true;
        const paths = svg.querySelectorAll("path.nbmc-atlas-st");
        let active = null;
        paths.forEach((p) => {
            const on = selected !== null && p.getAttribute("data-slug") === selected;
            p.classList.toggle("is-selected", on);
            if (on) active = p;
        });
        svg.classList.toggle("has-selection", Boolean(active));
        // keep the highlighted outline on top of its neighbours
        if (active && active !== svg.lastElementChild) {
            const hadFocus = document.activeElement === active;
            svg.appendChild(active);
            if (hadFocus) active.focus({ preventScroll: true });
        }
        // let the observer settle before listening again
        setTimeout(() => { applying = false; }, 0);
    }

    observer.observe(svg, { childList: true });

    svg.addEventListener("click", (e) => {
        const path = e.target.closest("path.nbmc-atlas-st");
        if (!path) return;
        selected = path.getAttribute("data-slug");
        applySelection();
    });

    svg.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target.closest("path.nbmc-atlas-st")) {
            selected = e.target.getAttribute("data-slug");
            applySelection();
        }
    });

    // choosing a state from the list in the panel highlights it too
    const rows = document.getElementById("nbmcAtlasRows");
    if (rows) {
        rows.addEventListener("click", (e) => {
            const b = e.target.closest("button[data-slug]");
            if (!b) return;
            selected = b.getAttribute("data-slug");
            applySelection();
        });
    }
})();

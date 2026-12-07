/* =========================================================
   NBMC HOME — HERO + INDIA ATLAS CHOREOGRAPHY
   ---------------------------------------------------------
   Companion to hero-atlas.css. It does NOT touch the atlas
   data logic (that stays in home.js). It only:
     1. maps scroll position to three CSS variables on .hx
          --hx-t  headline exit      (0 → 1)
          --hx-m  map comes in focus (0 → 1)
          --hx-d  details arrive     (0 → 1, desktop only)
     2. picks the layout mode: sticky (desktop) / flow (mobile)
     3. keeps hidden controls out of tab order until they show
     4. highlights the selected state on the map
   Without JS, or with reduced motion, the page stays in the
   plain stacked layout with everything visible.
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

        let t, m, d;

        if (mode === "sticky") {
            const r = hx.getBoundingClientRect();
            const span = Math.max(1, hx.offsetHeight - (vh - hdr));
            const p = clamp((hdr - r.top) / span);
            t = ease(clamp(p / 0.28));
            m = ease(clamp((p - 0.06) / 0.40));
            d = ease(clamp((p - 0.40) / 0.30));
        } else {
            // scene is pinned for (height - one screen) of scrolling
            const r = center.getBoundingClientRect();
            const span = Math.max(1, r.height - (vh - hdr));
            const s = clamp((hdr - r.top) / span);
            t = ease(clamp(s / 0.42));
            m = ease(clamp((s - 0.08) / 0.5));
            d = 1;
        }

        hx.style.setProperty("--hx-t", t.toFixed(3));
        hx.style.setProperty("--hx-m", m.toFixed(3));
        hx.style.setProperty("--hx-d", d.toFixed(3));

        const live = m > 0.55;
        const details = d > 0.5;
        const gone = t > 0.985;

        hx.classList.toggle("is-live", live);
        hx.classList.toggle("is-details", details);
        intro && intro.classList.toggle("is-gone", gone);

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
    window.addEventListener("resize", schedule, { passive: true });
    if (stickyQuery.addEventListener) stickyQuery.addEventListener("change", chooseMode);
    else if (stickyQuery.addListener) stickyQuery.addListener(chooseMode);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);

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
        if (!applying) applySelection();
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

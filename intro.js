/* =========================================================
   NBMC — ENTRANCE INTRO TIMELINE (branch: upg_cld)
   ---------------------------------------------------------
   Built on a vector trace of assets/nbmc-logo.PNG, split into
   four parts: the red "n" mark, the yellow dot, "NBMC" and
   "ANALYTICS". Web Animations API only (transform / opacity /
   stroke). Skippable by click, key press, wheel or touch.
   Runs only when the head script set html.intro-active.

   Timeline (ms)
     200 –  750  four data points appear (red, yellow, charcoal ×2)
     750 – 1400  the cluster orbits 180°
    1400 – 1900  points fan out to their part of the logo
    1900 – 2500  each point blooms into its part
    2700 – 4750  construction view: outlines, anchors, guides;
                 camera zooms into the mark, pans to the dot,
                 then across the wordmark
    4500 – 4900  logo restored
    5050 – 6050  logo flies into the header and lands on the
                 real header logo while the cream dissolves
========================================================= */

(() => {
    "use strict";

    const root = document.documentElement;
    const intro = document.getElementById("nbmc-intro");

    if (!intro || !root.classList.contains("intro-active")) return;

    const bg = intro.querySelector(".nbmc-intro-bg");
    const stage = intro.querySelector(".nbmc-intro-stage");
    const svg = intro.querySelector(".nbmc-intro-svg");
    const camera = intro.querySelector(".intro-camera");
    const guides = intro.querySelector(".intro-guides");
    const partEls = [...intro.querySelectorAll(".intro-part")];
    const dots = [...intro.querySelectorAll(".intro-dot")];
    const caption = intro.querySelector(".nbmc-intro-caption");
    const skipButton = intro.querySelector(".nbmc-intro-skip");

    // Without WAAPI (very old browsers) just skip the intro
    if (!svg || !camera || partEls.length !== 4 || typeof intro.animate !== "function") {
        finish();
        return;
    }

    const EASE = "cubic-bezier(.2, .7, .2, 1)";
    const EASE_IO = "cubic-bezier(.65, 0, .35, 1)";
    const EASE_OUT = "cubic-bezier(.16, 1, .3, 1)";
    const EASE_FLY = "cubic-bezier(.76, 0, .24, 1)";

    const running = [];
    let timers = [];
    let exiting = false;

    function play(el, keyframes, options) {
        const anim = el.animate(keyframes, { fill: "both", ...options });
        running.push(anim);
        return anim;
    }

    /* ---------------------------------------------------------
       Geometry (SVG user units, from the generated markup)
    --------------------------------------------------------- */

    const vb = svg.viewBox.baseVal;
    const vcx = vb.x + vb.width / 2;
    const vcy = vb.y + vb.height / 2;

    const parts = partEls.map((g) => ({
        cx: parseFloat(g.dataset.cx),
        cy: parseFloat(g.dataset.cy),
        x1: parseFloat(g.dataset.x1),
        y1: parseFloat(g.dataset.y1),
        x2: parseFloat(g.dataset.x2),
        y2: parseFloat(g.dataset.y2),
        fill: g.querySelector(".intro-part-fill"),
        outline: g.querySelector(".intro-part-outline"),
        anchors: [...g.querySelectorAll(".intro-anchors circle")]
    }));

    const [MARK, DOT, NAME, TAG] = parts;
    const DOT_R = parseFloat(dots[0].getAttribute("r")) || 26;
    const YELLOW_SCALE = ((DOT.x2 - DOT.x1) / 2) / DOT_R; // grows to the logo's dot

    /* ---------------------------------------------------------
       1–2. Data points: appear → orbit → fan out → bloom
    --------------------------------------------------------- */

    const D_START = 200;
    const D_END = 2600;
    const D_SPAN = D_END - D_START;
    const R = 58;                                  // cluster radius
    const baseAngles = [225, 315, 45, 135];        // 2 × 2 square
    const t = (ms) => Math.min(1, Math.max(0, (ms - D_START) / D_SPAN));

    dots.forEach((dot, i) => {
        const p = parts[i];
        const isYellow = i === 1;

        const orbit = (deg) => {
            const a = ((baseAngles[i] + deg) * Math.PI) / 180;
            const x = vcx + R * Math.cos(a) - p.cx;
            const y = vcy + R * Math.sin(a) - p.cy;
            return `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
        };

        const popAt = 200 + i * 90;
        const bloomAt = 1900 + i * 80;
        const home = "translate(0px, 0px)";
        const landScale = isYellow ? YELLOW_SCALE : 0.9;

        play(dot, [
            { offset: 0, transform: `${orbit(0)} scale(0)` },
            { offset: t(popAt), transform: `${orbit(0)} scale(0)`, easing: EASE_OUT },
            { offset: t(popAt + 420), transform: `${orbit(0)} scale(1)`, easing: "linear" },
            { offset: t(910), transform: `${orbit(45)} scale(1)`, easing: "linear" },
            { offset: t(1075), transform: `${orbit(90)} scale(1.08)`, easing: "linear" },
            { offset: t(1240), transform: `${orbit(135)} scale(1)`, easing: "linear" },
            { offset: t(1400), transform: `${orbit(180)} scale(1)`, easing: EASE_IO },
            { offset: t(1900), transform: `${home} scale(${landScale})`, easing: EASE },
            { offset: t(bloomAt), transform: `${home} scale(${landScale})`, easing: EASE },
            {
                offset: t(bloomAt + 420),
                transform: `${home} scale(${isYellow ? landScale : 0})`,
                opacity: isYellow ? 0 : 1
            },
            { offset: 1, transform: `${home} scale(${isYellow ? landScale : 0})`, opacity: 0 }
        ], { duration: D_SPAN, delay: D_START });

        // Each part grows out of its own data point.
        // The yellow dot already has the right size, so it simply resolves.
        play(p.fill, isYellow
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [{ opacity: 0, transform: "scale(.1)" }, { opacity: 1, transform: "scale(1)" }],
            { duration: isYellow ? 300 : 680, delay: bloomAt, easing: EASE_OUT });
    });

    play(caption, [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "translateY(0)" }
    ], { duration: 600, delay: 2350, easing: EASE });

    /* ---------------------------------------------------------
       3. Construction view + camera
    --------------------------------------------------------- */

    const CONSTRUCT_AT = 2700;
    const CONSTRUCT_FOR = 2050;

    const cam = (s, px, py) =>
        `translate(${(vcx - s * px).toFixed(2)}px, ${(vcy - s * py).toFixed(2)}px) scale(${s})`;
    const identity = "translate(0px, 0px) scale(1)";

    play(camera, [
        { offset: 0, transform: identity, easing: EASE_IO },
        // into the loop of the "n" mark
        { offset: .26, transform: cam(2.5, MARK.cx + 40, MARK.cy + 40), easing: EASE_IO },
        // up the stroke to the yellow dot
        { offset: .50, transform: cam(2.7, DOT.cx - 40, DOT.cy + 90), easing: EASE_IO },
        // across the wordmark
        { offset: .74, transform: cam(2.0, NAME.cx + 60, (NAME.cy + TAG.cy) / 2), easing: EASE_IO },
        { offset: 1, transform: identity }
    ], { duration: CONSTRUCT_FOR, delay: CONSTRUCT_AT });

    // Caption steps aside while the camera is zoomed in
    play(caption, [
        { opacity: 1 }, { opacity: 0, offset: .12 }, { opacity: 0, offset: .85 }, { opacity: 1 }
    ], { duration: CONSTRUCT_FOR, delay: CONSTRUCT_AT, easing: "ease-in-out", fill: "forwards" });

    play(guides, [
        { opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .82 }, { opacity: 0 }
    ], { duration: CONSTRUCT_FOR, delay: CONSTRUCT_AT });

    parts.forEach((p, i) => {
        // fill thins to a ghost while the outline is drawn
        play(p.fill, [
            { opacity: 1 }, { opacity: .1, offset: .2 }, { opacity: .1, offset: .8 }, { opacity: 1 }
        ], { duration: CONSTRUCT_FOR, delay: CONSTRUCT_AT + 50, easing: "ease-in-out", fill: "forwards" });

        play(p.outline, [
            { opacity: 1, strokeDashoffset: 1 },
            { opacity: 1, strokeDashoffset: 0, offset: .38 },
            { opacity: 1, strokeDashoffset: 0, offset: .82 },
            { opacity: 0, strokeDashoffset: 0 }
        ], { duration: 2000, delay: CONSTRUCT_AT + 50 + i * 70, easing: EASE, fill: "forwards" });

        p.anchors.forEach((a, j) => {
            play(a, [
                { opacity: 0, transform: "scale(0)" },
                { opacity: 1, transform: "scale(1)", offset: .2 },
                { opacity: 1, transform: "scale(1)", offset: .85 },
                { opacity: 0, transform: "scale(0)" }
            ], { duration: 1700, delay: CONSTRUCT_AT + 250 + i * 80 + Math.min(j, 60) * 6, easing: EASE_OUT });
        });
    });

    /* ---------------------------------------------------------
       4. Exit — logo flies into the header
    --------------------------------------------------------- */

    timers.push(setTimeout(() => exit(false), 5050));

    function headerTarget() {
        const img = document.querySelector(".site-header .brand img");
        const crop = (intro.dataset.crop || "").split(",").map(Number);
        if (!img || crop.length !== 4 || crop.some(Number.isNaN)) return null;

        const r = img.getBoundingClientRect();
        if (!r.width || !r.height) return null;

        // The header <img> shows the whole square PNG; the logo
        // artwork occupies the cropped region the trace was made from.
        return {
            left: r.left + crop[0] * r.width,
            top: r.top + crop[1] * r.height,
            width: crop[2] * r.width
        };
    }

    function exit(fast) {
        if (exiting) return;
        exiting = true;

        timers.forEach(clearTimeout);
        timers = [];

        // settle everything to the finished logo
        if (fast) running.forEach((a) => a.finish());

        // Hand over: hero animations resume underneath
        root.classList.add("intro-leaving");
        root.classList.remove("intro-active");

        const target = headerTarget();
        const from = stage.getBoundingClientRect();
        const duration = fast ? 750 : 1000;

        play(caption, [{ opacity: getComputedStyle(caption).opacity }, { opacity: 0 }],
            { duration: 250, easing: "ease-out" });
        play(skipButton, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });

        let done;

        if (target && from.width) {
            const k = target.width / from.width;
            const dx = target.left - from.left;
            const dy = target.top - from.top;

            done = play(stage, [
                { transform: "translate(0px, 0px) scale(1)" },
                { transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${k.toFixed(5)})` }
            ], { duration, easing: EASE_FLY });

            play(bg, [{ opacity: 1 }, { opacity: 0 }],
                { duration: duration * .75, delay: duration * .2, easing: "ease-in-out" });
        } else {
            // Fallback: lift the stage away
            play(stage, [
                { transform: "translateY(0)", opacity: 1 },
                { transform: "translateY(-40px)", opacity: 0 }
            ], { duration: 600, easing: EASE });

            done = play(bg, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "ease-in-out" });
        }

        done.finished.then(finish, finish);
    }

    function finish() {
        root.classList.remove("intro-active", "intro-leaving");
        removeSkipListeners();
        // Let scroll-driven modules (home.js) re-measure
        window.dispatchEvent(new Event("scroll"));
    }

    /* ---------------------------------------------------------
       Skip controls
    --------------------------------------------------------- */

    const skip = () => exit(true);
    const onKey = (e) => {
        if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
        skip();
    };

    skipButton?.addEventListener("click", skip);
    intro.addEventListener("click", skip);
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("touchmove", skip, { passive: true });

    function removeSkipListeners() {
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("wheel", skip);
        window.removeEventListener("touchmove", skip);
    }
})();

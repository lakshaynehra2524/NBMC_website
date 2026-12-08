/* =========================================================
   NBMC — HOMEPAGE INTERACTION LAYER (branch: upg_cld)
   ---------------------------------------------------------
   Loaded ONLY by index.html, after script.js.
   Replaces the old inline homepage script (whose Ballotix
   "orbit" handlers targeted elements that no longer exist).

   Modules:
     1. Page progress (transform-based)
     2. Scroll reveal (.motion-* / .word-highlight → .is-in)
     3. Hero: cursor spotlight + scroll-out parallax
     4. Globe story: one scroll-scrubbed, reversible timeline
     5. Generic scroll-scrubbed word reveal
     6. Card spotlight + values tilt
     7. Magnetic buttons
     8. Section locator

   All scroll work runs in ONE rAF-throttled loop.
   Every module respects prefers-reduced-motion.
========================================================= */

(() => {
    "use strict";

    const body = document.body;
    if (!body.classList.contains("page-home")) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));

    /* Shared scroll loop: modules register an update(scrollY, vh) */
    const scrollJobs = [];
    let scrollTicking = false;

    function runScrollJobs() {
        const y = window.scrollY;
        const vh = window.innerHeight;
        scrollJobs.forEach((job) => job(y, vh));
        scrollTicking = false;
    }

    function requestScrollJobs() {
        if (scrollTicking) return;
        scrollTicking = true;
        requestAnimationFrame(runScrollJobs);
    }

    /* ---------------------------------------------------------
       1. PAGE PROGRESS
    --------------------------------------------------------- */

    const progressBar = document.getElementById("page-progress");
    let pageProgress = 0;

    scrollJobs.push((y, vh) => {
        const scrollable = document.documentElement.scrollHeight - vh;
        pageProgress = scrollable > 0 ? clamp(y / scrollable) : 0;
        if (progressBar) progressBar.style.setProperty("--progress", pageProgress.toFixed(4));
    });

    /* ---------------------------------------------------------
       2. SCROLL REVEAL
    --------------------------------------------------------- */

    const revealTargets = document.querySelectorAll(
        ".motion-reveal, .motion-reveal-left, .motion-reveal-right, .motion-reveal-scale, .motion-stagger, .word-highlight"
    );

    if (!reduceMotion && "IntersectionObserver" in window) {
        const revealObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add("is-in");
                observer.unobserve(entry.target);
            });
        }, { threshold: 0.15, rootMargin: "0px 0px -35px 0px" });

        revealTargets.forEach((el) => revealObserver.observe(el));
    } else {
        revealTargets.forEach((el) => el.classList.add("is-in"));
    }

    /* ---------------------------------------------------------
       3. HERO — spotlight + scroll-out parallax
    --------------------------------------------------------- */

    const hero = document.querySelector(".hero");

    if (hero) {
        if (finePointer && !reduceMotion) {
            const spotlight = document.createElement("div");
            spotlight.className = "hero-spotlight";
            spotlight.setAttribute("aria-hidden", "true");
            hero.insertBefore(spotlight, hero.querySelector(".hero-inner"));

            let raf = null;
            let sx = 0;
            let sy = 0;

            hero.addEventListener("pointermove", (event) => {
                const rect = hero.getBoundingClientRect();
                sx = event.clientX - rect.left;
                sy = event.clientY - rect.top;
                hero.classList.add("is-pointer-in");

                if (raf !== null) return;
                raf = requestAnimationFrame(() => {
                    spotlight.style.setProperty("--spot-x", `${sx}px`);
                    spotlight.style.setProperty("--spot-y", `${sy}px`);
                    raf = null;
                });
            }, { passive: true });

            hero.addEventListener("pointerleave", () => hero.classList.remove("is-pointer-in"));
        }

        if (!reduceMotion) {
            let lastOut = -1;
            scrollJobs.push((y) => {
                const h = hero.offsetHeight || 1;
                const out = clamp(y / (h * 0.9));
                // Skip DOM writes once the hero is fully scrolled away
                if (Math.abs(out - lastOut) < 0.001) return;
                lastOut = out;
                hero.style.setProperty("--hero-out", out.toFixed(4));
            });
        }
    }

    /* Shared helper: wrap every word of a text block in .scrub-word.
       Splits text nodes only (keeps any inline markup intact). */
    function splitWords(target, accentWord) {
        const accent = (accentWord || "").toLowerCase();
        const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        while (walker.nextNode()) textNodes.push(walker.currentNode);

        textNodes.forEach((node) => {
            const parts = node.textContent.split(/(\s+)/);
            const frag = document.createDocumentFragment();

            parts.forEach((part) => {
                if (!part) return;
                if (/^\s+$/.test(part)) {
                    frag.appendChild(document.createTextNode(part));
                    return;
                }
                const span = document.createElement("span");
                span.className = "scrub-word";
                if (accent && part.toLowerCase().replace(/[^a-z]/g, "") === accent) {
                    span.classList.add("is-accent");
                }
                span.textContent = part;
                frag.appendChild(span);
            });

            node.parentNode.replaceChild(frag, node);
        });

        return [...target.querySelectorAll(".scrub-word")];
    }

    /* ---------------------------------------------------------
       4. GLOBE STORY — one scroll-scrubbed, reversible timeline
       ---------------------------------------------------------
       Hero → globe travels to centre → NBMC ANALYTICS →
       introduction around the globe → connections → CTA.

       Every visual value is a pure function of the (lightly
       smoothed) scroll position, so scrolling up replays the
       exact same path backwards. No one-way triggers.

         pre : 0 → 1   page top → story stage pinned
         tt  : 0 → 1   across the pinned stage (can be < 0
                       while the stage is still sliding in)
    --------------------------------------------------------- */

    const journey = document.querySelector(".globe-journey");
    const story = journey?.querySelector(".story");

    if (journey && story) {
        const layer = journey.querySelector(".story-globe-layer");
        const stage = story.querySelector(".story-stage");
        const brand = story.querySelector(".story-brand");
        const brandLetters = [...story.querySelectorAll(".sb-l")];
        const brandSub = story.querySelector(".sb-analytics");
        const brandRules = [...story.querySelectorAll(".sb-rule")];
        const brandKicker = story.querySelector(".story-brand-kicker");
        const content = story.querySelector(".story-content");
        const inner = story.querySelector(".story-content-inner");
        const kicker = story.querySelector(".story-kicker");
        const headWords = [...story.querySelectorAll(".sh-w")]; // --k inherited by the inner span
        const statement = story.querySelector(".story-statement");
        const desc = story.querySelector(".story-desc");
        const cta = story.querySelector(".story-cta");
        const header = document.querySelector(".site-header");
        const heroEl = journey.querySelector(".hero");
        const stackedMQ = window.matchMedia("(max-width: 900px)");
        const phoneMQ = window.matchMedia("(max-width: 650px)");

        const statementWords = statement ? splitWords(statement, statement.dataset.accent) : [];

        const lerp = (a, b, t) => a + (b - a) * t;
        const seg = (v, a, b) => clamp((v - a) / (b - a));

        /* Ambient environment strength vs overall story progress (0 → 1,
           page top → end of the pinned stage). Piecewise-linear so the
           fade is smooth and exactly reversible:
             0–20% full · 45% → 0.6 · 65% → 0.3 · 80% → 0.12 · end 0.08 */
        const AMBIENT_CURVE = [[0, 1], [0.2, 1], [0.45, 0.6], [0.65, 0.3], [0.8, 0.12], [1, 0.08]];
        function ambientAt(p) {
            for (let i = 1; i < AMBIENT_CURVE.length; i++) {
                const [x1, y1] = AMBIENT_CURVE[i];
                const [x0, y0] = AMBIENT_CURVE[i - 1];
                if (p <= x1) return lerp(y0, y1, (p - x0) / (x1 - x0));
            }
            return AMBIENT_CURVE[AMBIENT_CURVE.length - 1][1];
        }
        const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const easeOut = (t) => 1 - Math.pow(1 - t, 3);
        const globe = () => window.NBMCGlobe;

        /* Cached CSS-variable writes: skip the DOM when nothing changed */
        const varCache = new WeakMap();
        function setVar(el, name, value) {
            if (!el) return;
            let cache = varCache.get(el);
            if (!cache) {
                cache = {};
                varCache.set(el, cache);
            }
            if (cache[name] === value) return;
            cache[name] = value;
            el.style.setProperty(name, value);
        }

        let m = null;

        /* Layout metrics + the three globe key states (hero / brand / content) */
        function measure() {
            const sy = window.scrollY;
            const W = layer.clientWidth || window.innerWidth;
            const H = layer.clientHeight || window.innerHeight;
            const stageH = stage.clientHeight || window.innerHeight;
            const hdr = header ? header.offsetHeight : 0;
            const heroH = heroEl ? heroEl.offsetHeight : H;
            const stacked = stackedMQ.matches;
            const phone = phoneMQ.matches;
            const avail = stageH - hdr;

            let hero;
            if (phone) hero = {
                x: W * 0.76,
                y: heroH * 0.30,
                r: W * 0.34,
                o: 0.38
            };
            else if (stacked) hero = { x: W * 0.8, y: heroH * 0.5, r: Math.min(W * 0.34, H * 0.3), o: 0.5 };
            else hero = { x: W * 0.69, y: heroH * 0.5, r: Math.min(H * 0.26, W * 0.18), o: 0.92 };

            const brandR = stacked ? Math.min(avail * 0.3, W * 0.42) : Math.min(avail * 0.36, W * 0.3);
            const brandState = { x: W / 2, y: hdr + avail / 2, r: brandR, o: 1 };

            let contentState;
            let textTop = hdr;
            if (stacked) {
                const r = Math.min(avail * 0.15, W * 0.25);
                contentState = { x: W / 2, y: hdr + 20 + r, r, o: 1 };
                textTop = hdr + 20 + 2 * r + 26;
            } else {
                const r = Math.min(avail * 0.22, W * 0.125);
                contentState = { x: W / 2, y: hdr + avail / 2, r, o: 1 };
            }

            const gap = Math.max(28, Math.min(56, W * 0.035));
            setVar(stage, "--hdr", `${hdr}px`);
            setVar(stage, "--story-globe-slot", `${Math.round(contentState.r * 2 + gap * 2)}px`);
            setVar(stage, "--story-text-top", `${Math.round(textTop)}px`);

            const storyTop = story.getBoundingClientRect().top + sy;
            const pin = Math.max(1, story.offsetHeight - stageH);

            // content taller than the space left for it → it drifts up late in the timeline
            const overflow = Math.max(0, inner.offsetHeight - content.clientHeight);

            // After the stage releases, the globe scrolls away with the page
            // until the (still pinned) layer itself releases.
            const pinEnd = storyTop + pin;
            const layerRelease = journey.getBoundingClientRect().top + sy + journey.offsetHeight - H;
            const exitMax = Math.max(0, layerRelease - pinEnd);

            m = { W, H, stageH, hdr, storyTop, pin, pinEnd, exitMax, hero, brand: brandState, content: contentState, overflow, phone };
        }

        function render(y) {
            if (!m) return;

            const pre = clamp(y / Math.max(1, m.storyTop));
            const tt = (y - m.storyTop) / m.pin;
            const travel = easeInOut(pre);
            const settle = easeInOut(seg(tt, 0.32, 0.5));
            const shift = m.overflow * easeInOut(seg(tt, 0.6, 0.92));

            /* --- Globe ------------------------------------------------ */
            const H0 = m.hero;
            const B = m.brand;
            const C = m.content;
            const gx = lerp(lerp(H0.x, B.x, travel), C.x, settle);
            // real (unsmoothed) scroll, so the globe moves exactly with the page here
            const exit = Math.min(m.exitMax, Math.max(0, window.scrollY - m.pinEnd));
            const gy = lerp(lerp(H0.y, B.y, travel), C.y, settle) - shift - exit;
            const gr = lerp(lerp(H0.r, B.r, travel), C.r, settle);
            const go = lerp(H0.o, 1, travel);

            const g = globe();
            if (g) {
                g.setState({
                    x: gx,
                    y: gy,
                    r: gr,
                    opacity: go,
                    // small eastward drift from the hero view (Europe/Africa/India)
                    // towards the research cluster; focus completes the turn
                    spin: -(pre * 0.35 + clamp(tt) * 0.25),
                    focus: easeInOut(seg(tt, 0.34, 0.56)),
                    focusSweep: (clamp(tt) - 0.75) * 0.35,
                    ambient: ambientAt(clamp(y / Math.max(1, m.pinEnd))),
                    progress: clamp(y / Math.max(1, m.pinEnd)),
                    // the globe ignores the pointer while the NBMC lettering covers it
                    interactive: easeOut(seg(tt, -0.1, 0.1)) * (1 - easeInOut(seg(tt, 0.32, 0.47))) > 0.35 ? 0 : 1,
                    // how present the NBMC lettering is (dims the map beneath it)
                    brandDim: easeOut(seg(tt, -0.1, 0.1)) * (1 - easeInOut(seg(tt, 0.32, 0.47))),
                    spikes: lerp(lerp(1, 0.75, travel), 0.28, settle),
                    ring: easeInOut(seg(tt, 0.02, 0.24)) * (1 - 0.45 * settle),
                    nodes: easeOut(seg(tt, 0.44, 0.6)),
                    arcs: seg(tt, 0.5, 0.88),
                    labels: m.phone ? 0 : easeInOut(seg(tt, 0.6, 0.74))
                });
            }

            setVar(layer, "--gx", gx.toFixed(1));
            setVar(layer, "--gy", gy.toFixed(1));
            setVar(layer, "--gr", gr.toFixed(1));
            setVar(layer, "--go", go.toFixed(3));
            setVar(layer, "--tint", travel.toFixed(3));

            /* --- NBMC ANALYTICS identity ------------------------------ */
            brandLetters.forEach((el, i) => {
                setVar(el, "--k", easeOut(seg(tt, -0.1 + i * 0.035, 0.07 + i * 0.035)).toFixed(4));
            });
            setVar(brandSub, "--k", seg(tt, 0, 0.14).toFixed(4));
            setVar(brandSub, "--ls", `${lerp(0.9, 0.34, easeOut(seg(tt, -0.02, 0.22))).toFixed(3)}em`);
            brandRules.forEach((el) => setVar(el, "--k", easeInOut(seg(tt, 0.08, 0.26)).toFixed(4)));
            setVar(brandKicker, "--k", easeOut(seg(tt, 0.1, 0.22)).toFixed(4));
            setVar(brand, "--out", easeInOut(seg(tt, 0.32, 0.47)).toFixed(4));

            /* --- Introduction ----------------------------------------- */
            setVar(kicker, "--k", easeOut(seg(tt, 0.42, 0.5)).toFixed(4));
            headWords.forEach((el, i) => {
                setVar(el, "--k", easeOut(seg(tt, 0.42 + i * 0.03, 0.54 + i * 0.03)).toFixed(4));
            });

            setVar(statement, "--k", easeOut(seg(tt, 0.54, 0.63)).toFixed(4));
            const lit = Math.round(seg(tt, 0.56, 0.74) * statementWords.length);
            if (lit !== render.lastLit) {
                render.lastLit = lit;
                statementWords.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
            }

            setVar(desc, "--k", easeOut(seg(tt, 0.68, 0.78)).toFixed(4));
            const ctaK = easeOut(seg(tt, 0.78, 0.87));
            setVar(cta, "--k", ctaK.toFixed(4));
            if (cta) cta.classList.toggle("is-on", ctaK > 0.5);

            setVar(inner, "--shift", shift.toFixed(1));
        }

        if (reduceMotion) {
            /* Static composition: everything visible, globe still in the hero */
            statementWords.forEach((w) => w.classList.add("is-lit"));
            const placeStatic = () => {
                measure();
                const s = m.hero;
                setVar(layer, "--gx", s.x.toFixed(1));
                setVar(layer, "--gy", s.y.toFixed(1));
                setVar(layer, "--gr", s.r.toFixed(1));
                setVar(layer, "--go", "1");
                globe()?.setState({ x: s.x, y: s.y, r: s.r, opacity: Math.max(s.o, 0.6), spikes: 0.8 });
            };
            placeStatic();
            window.addEventListener("resize", placeStatic, { passive: true });
        } else {
            journey.classList.add("is-live");

            /* Light smoothing of the scroll position softens wheel steps
               without ever decoupling the animation from the scrollbar. */
            let shownY = window.scrollY;
            let rafId = null;
            let lastTime = 0;

            function tick(now) {
                const target = window.scrollY;
                const dt = lastTime ? Math.min(64, now - lastTime) : 16;
                lastTime = now;

                if (Math.abs(target - shownY) > window.innerHeight * 3) {
                    shownY = target; // anchor jumps: don't fast-forward the film
                } else {
                    shownY += (target - shownY) * (1 - Math.exp(-dt / 1000 * 11));
                    if (Math.abs(target - shownY) < 0.35) shownY = target;
                }

                render(shownY);

                if (shownY !== target) {
                    rafId = requestAnimationFrame(tick);
                } else {
                    rafId = null;
                    lastTime = 0;
                }
            }

            const kick = () => {
                if (rafId === null) rafId = requestAnimationFrame(tick);
            };

            const relayout = () => {
                measure();
                shownY = window.scrollY;
                render(shownY);
            };

            window.addEventListener("scroll", kick, { passive: true });
            window.addEventListener("resize", relayout, { passive: true });

            // The sticky header compacts (82 → 62px) after 100px of scroll,
            // which shifts every section below it: re-measure when it does.
            if (header && "ResizeObserver" in window) {
                let lastH = header.offsetHeight;
                new ResizeObserver(() => {
                    if (header.offsetHeight === lastH) return;
                    lastH = header.offsetHeight;
                    relayout();
                }).observe(header);
            }
            document.fonts?.ready?.then(relayout);
            window.addEventListener("load", relayout);

            /* Keyboard users: focusing the CTA jumps to the fully revealed state */
            story.addEventListener("focusin", () => {
                const target = m.storyTop + m.pin * 0.92;
                if (window.scrollY < target - 2) {
                    window.scrollTo({ top: target, behavior: "instant" });
                    shownY = target;
                    render(target);
                }
            });

            relayout();
        }
    }

    /* ---------------------------------------------------------
       5. SCROLL-SCRUBBED WORD REVEAL (generic [data-scrub])
    --------------------------------------------------------- */

    const scrubTargets = document.querySelectorAll("[data-scrub]");

    scrubTargets.forEach((target) => {
        const words = splitWords(target, target.dataset.scrubAccent);

        if (reduceMotion) {
            words.forEach((w) => w.classList.add("is-lit"));
            return;
        }

        let lastLit = -1;

        scrollJobs.push((y, vh) => {
            const rect = target.getBoundingClientRect();
            // Starts lighting at 88% of the viewport, completes at 40%
            const start = vh * 0.88;
            const end = vh * 0.40;
            const progress = clamp((start - rect.top) / (start - end));
            const lit = Math.round(progress * words.length);

            if (lit === lastLit) return;
            lastLit = lit;
            words.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
        });
    });

    if (finePointer && !reduceMotion) {
        document.querySelectorAll(
            ".capability-row, .value-card, .story-coda .intro-statement"
        ).forEach((card) => {

            const spot = document.createElement("span");
            spot.className = "home-spot";
            spot.setAttribute("aria-hidden", "true");

            card.prepend(spot);
            card.classList.add("has-spot");

            const isValueCard = card.classList.contains("value-card");
            const isIntroStatement = card.classList.contains("intro-statement");
            const tilt = isValueCard || isIntroStatement;

            const tiltStrength = isIntroStatement ? 8 : 5.5;

            let raf = null;
            let px = 0;
            let py = 0;

            card.addEventListener("pointermove", (event) => {
                const rect = card.getBoundingClientRect();

                px = event.clientX - rect.left;
                py = event.clientY - rect.top;

                if (raf !== null) return;

                raf = requestAnimationFrame(() => {

                    /* Move the reflection with the cursor */
                    card.style.setProperty("--spot-x", `${px}px`);
                    card.style.setProperty("--spot-y", `${py}px`);

                    if (tilt && rect.width > 0 && rect.height > 0) {

                        /* Normalised pointer position */
                        const nx = clamp(px / rect.width);
                        const ny = clamp(py / rect.height);

                        /* Controlled 3D rotation */
                        const rx = (ny - 0.5) * -tiltStrength;
                        const ry = (nx - 0.5) * tiltStrength;

                        card.style.setProperty(
                            "--tilt-x",
                            `${rx.toFixed(2)}deg`
                        );

                        card.style.setProperty(
                            "--tilt-y",
                            `${ry.toFixed(2)}deg`
                        );

                        card.classList.add("is-tilting");
                    }

                    raf = null;
                });

            }, { passive: true });

            card.addEventListener("pointerleave", () => {

                /* Prevent an unfinished animation frame from restoring tilt */
                if (raf !== null) {
                    cancelAnimationFrame(raf);
                    raf = null;
                }

                card.classList.remove("is-tilting");

                card.style.removeProperty("--tilt-x");
                card.style.removeProperty("--tilt-y");
                card.style.removeProperty("--spot-x");
                card.style.removeProperty("--spot-y");
            });
        });
    }

    /* ---------------------------------------------------------
       7. MAGNETIC BUTTONS (desktop only)
    --------------------------------------------------------- */

    if (finePointer && !reduceMotion) {
        document.querySelectorAll("[data-magnetic]").forEach((el) => {
            const strength = parseFloat(el.dataset.magnetic) || 0.3;

            el.addEventListener("pointermove", (event) => {
                const rect = el.getBoundingClientRect();
                const dx = event.clientX - (rect.left + rect.width / 2);
                const dy = event.clientY - (rect.top + rect.height / 2);
                el.classList.add("is-magnet-active");
                el.style.setProperty("--mag-x", `${(dx * strength).toFixed(1)}px`);
                el.style.setProperty("--mag-y", `${(dy * strength).toFixed(1)}px`);
            }, { passive: true });

            el.addEventListener("pointerleave", () => {
                el.classList.remove("is-magnet-active");
                el.style.setProperty("--mag-x", "0px");
                el.style.setProperty("--mag-y", "0px");
            });
        });
    }

    /* ---------------------------------------------------------
       8. SECTION LOCATOR (desktop only, CSS hides elsewhere)
    --------------------------------------------------------- */

    const locator = document.querySelector(".section-locator");
    const locatorLabel = locator?.querySelector(".section-locator-label");
    const locatorBar = locator?.querySelector(".section-locator-bar");
    const locatedSections = [...document.querySelectorAll("[data-locator]")];

    if (locator && locatorLabel && locatedSections.length) {
        let current = "";
        let swapTimer = null;

        scrollJobs.push((y, vh) => {
            const probe = vh * 0.45;
            let active = null;

            locatedSections.forEach((section) => {
                const rect = section.getBoundingClientRect();
                if (rect.top <= probe && rect.bottom > probe) active = section;
            });

            // Hide over the hero and once the footer comes into view
            const footer = document.querySelector(".footer");
            const footerIn = footer ? footer.getBoundingClientRect().top < vh - 20 : false;
            const show = Boolean(active) && y > vh * 0.6 && !footerIn;
            locator.classList.toggle("is-visible", show);
            if (locatorBar) locatorBar.style.setProperty("--progress", pageProgress.toFixed(4));

            const label = active ? active.dataset.locator : "";
            if (!label || label === current) return;
            current = label;

            if (reduceMotion) {
                locatorLabel.textContent = label;
                return;
            }

            clearTimeout(swapTimer);
            locatorLabel.classList.add("is-swapping");
            swapTimer = setTimeout(() => {
                locatorLabel.textContent = label;
                locatorLabel.classList.remove("is-swapping");
            }, 220);
        });
    }

    /* ---------------------------------------------------------
       9. WHAT WE DO — SCROLL-DRIVEN SECTION HANDOFF
    --------------------------------------------------------- */

    const capabilitiesSection = document.querySelector(".capabilities");

    if (capabilitiesSection) {

        const resetCapabilitiesTransition = () => {
            capabilitiesSection.style.setProperty("--cap-rise", "0px");
            capabilitiesSection.style.setProperty("--cap-clip", "0px");
            capabilitiesSection.style.setProperty("--cap-round", "0px");
        };

        if (reduceMotion) {
            resetCapabilitiesTransition();
        } else {

            scrollJobs.push((y, vh) => {

                const rect = capabilitiesSection.getBoundingClientRect();

                // Transition begins as the section approaches the viewport
                const start = vh * 0.92;
                const end = vh * 0.28;

                const progress = clamp(
                    (start - rect.top) / (start - end)
                );

                const remaining = 1 - progress;

                capabilitiesSection.style.setProperty(
                    "--cap-progress",
                    progress.toFixed(4)
                );

                capabilitiesSection.style.setProperty(
                    "--cap-rise",
                    `${(remaining * 16).toFixed(2)}px`
                );

                capabilitiesSection.style.setProperty(
                    "--cap-clip",
                    `${(remaining * 38).toFixed(2)}px`
                );

                capabilitiesSection.style.setProperty(
                    "--cap-round",
                    `${(remaining * 30).toFixed(2)}px`
                );
            });
        }
    }

    /* ---------------------------------------------------------
       INIT
    --------------------------------------------------------- */

    window.addEventListener("scroll", requestScrollJobs, { passive: true });
    window.addEventListener("resize", requestScrollJobs, { passive: true });

    // Fonts change text metrics — re-measure once they load
    document.fonts?.ready?.then(requestScrollJobs);

    runScrollJobs();
})();


/* =========================================================
   NBMC — CENTRE-OUT ROTATING HEADLINE
========================================================= */

(() => {
    "use strict";

    const headline = document.querySelector(
        "#nbmc-rotating-headline .rotating-headline-text"
    );

    const accessibleText = document.getElementById(
        "nbmc-headline-accessible"
    );

    if (!headline) return;

    const phrases = [
        "What We Do",
        "What We Build",
        "Where We Work",
        "What We Stand For"
    ];

    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    let currentIndex = 0;
    let timer = null;
    let active = true;

    const makeCharacters = (phrase) => {
        headline.replaceChildren();

        const chars = [...phrase].map((character) => {
            const span = document.createElement("span");

            span.className = "headline-char";
            span.textContent = character === " " ? "\u00A0" : character;
            span.setAttribute("aria-hidden", "true");

            headline.appendChild(span);
            return span;
        });

        return chars;
    };

    const revealFromCentre = (chars) => {
        const middle = (chars.length - 1) / 2;

        const order = chars
            .map((char, index) => ({
                char,
                distance: Math.abs(index - middle)
            }))
            .sort((a, b) => a.distance - b.distance);

        order.forEach((item, index) => {
            setTimeout(() => {
                if (active) {
                    item.char.classList.add("is-visible");
                }
            }, index * 32);
        });
    };

    const showPhrase = (index) => {
        const phrase = phrases[index];

        const chars = makeCharacters(phrase);

        if (accessibleText) {
            accessibleText.textContent = phrase;
        }

        revealFromCentre(chars);
    };

    const transitionPhrase = () => {
        if (!active) return;

        const oldChars = headline.querySelectorAll(".headline-char");

        oldChars.forEach((char, index) => {
            setTimeout(() => {
                char.classList.remove("is-visible");
                char.classList.add("is-exiting");
            }, index * 12);
        });

        setTimeout(() => {
            if (!active) return;

            currentIndex = (currentIndex + 1) % phrases.length;
            showPhrase(currentIndex);

        }, 700);
    };

    if (reduceMotion) {
        headline.textContent = phrases[0];
        if (accessibleText) accessibleText.textContent = phrases[0];
        return;
    }

    showPhrase(currentIndex);

    timer = setInterval(transitionPhrase, 3600);

    // Pause when the page is not visible
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            active = false;
            clearInterval(timer);
        } else {
            active = true;
            showPhrase(currentIndex);
            timer = setInterval(transitionPhrase, 3600);
        }
    });

})();


/* =========================================================
   NBMC — WHAT WE DO
   CURSOR-RESPONSIVE SPECTRUM
   Scoped exclusively to #capabilities
========================================================= */

(() => {
    "use strict";

    const section = document.querySelector("#capabilities");

    if (!section) return;

    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    const finePointer = window.matchMedia(
        "(hover: hover) and (pointer: fine)"
    ).matches;

    if (reduceMotion || !finePointer) return;

    let raf = null;
    let targetX = 0;
    let targetY = 0;

    section.addEventListener("pointermove", (event) => {
        const rect = section.getBoundingClientRect();

        const relativeX =
            (event.clientX - rect.left) / rect.width - 0.5;

        const relativeY =
            (event.clientY - rect.top) / rect.height - 0.5;

        targetX = relativeX * 30;
        targetY = relativeY * 22;

        if (raf !== null) return;

        raf = requestAnimationFrame(() => {
            section.style.setProperty(
                "--spectrum-dx",
                `${targetX.toFixed(2)}px`
            );

            section.style.setProperty(
                "--spectrum-dy",
                `${targetY.toFixed(2)}px`
            );

            raf = null;
        });

    }, { passive: true });

    section.addEventListener("pointerleave", () => {
        section.style.setProperty("--spectrum-dx", "0px");
        section.style.setProperty("--spectrum-dy", "0px");
    });

})();

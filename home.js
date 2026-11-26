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
     4. Signal marquee (scroll-velocity aware)
     5. Intro: scroll-scrubbed word reveal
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

    /* ---------------------------------------------------------
       4. SIGNAL MARQUEE — base drift + scroll velocity
    --------------------------------------------------------- */

    const band = document.querySelector(".signal-band");
    const bandTrack = band?.querySelector(".signal-band-track");
    const bandGroup = band?.querySelector(".signal-band-group");

    if (band && bandTrack && bandGroup && !reduceMotion) {
        const BASE_SPEED = 42;          // px per second
        let groupWidth = bandGroup.offsetWidth;
        let x = 0;
        let direction = -1;
        let boost = 0;
        let lastY = window.scrollY;
        let lastTime = 0;
        let rafId = null;
        let visible = false;

        function loop(time) {
            if (!visible || document.hidden) {
                rafId = null;
                lastTime = 0;
                return;
            }

            const dt = lastTime ? Math.min(64, time - lastTime) / 1000 : 0;
            lastTime = time;

            boost *= 0.92; // decay scroll impulse
            x += direction * (BASE_SPEED + boost) * dt;

            // Seamless wrap: the track holds two identical groups
            if (x <= -groupWidth) x += groupWidth;
            if (x > 0) x -= groupWidth;

            bandTrack.style.setProperty("--marquee-x", `${x.toFixed(2)}px`);
            rafId = requestAnimationFrame(loop);
        }

        function start() {
            if (rafId === null && visible) rafId = requestAnimationFrame(loop);
        }

        scrollJobs.push((y) => {
            const delta = y - lastY;
            lastY = y;
            if (Math.abs(delta) < 0.5) return;
            direction = delta > 0 ? -1 : 1;
            boost = Math.min(600, boost + Math.abs(delta) * 6);
        });

        new IntersectionObserver((entries) => {
            visible = entries[0].isIntersecting;
            start();
        }).observe(band);

        document.addEventListener("visibilitychange", start);
        window.addEventListener("resize", () => {
            groupWidth = bandGroup.offsetWidth;
        });
    }

    /* ---------------------------------------------------------
       5. INTRO — scroll-scrubbed word reveal
       Splits text nodes only (keeps any inline markup intact).
    --------------------------------------------------------- */

    const scrubTargets = document.querySelectorAll("[data-scrub]");

    scrubTargets.forEach((target) => {
        const accent = (target.dataset.scrubAccent || "").toLowerCase();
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

        const words = [...target.querySelectorAll(".scrub-word")];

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

    /* ---------------------------------------------------------
       6. CARD SPOTLIGHT + VALUES TILT (desktop only)
    --------------------------------------------------------- */

    if (finePointer && !reduceMotion) {
        document.querySelectorAll(".capability-row, .value-card").forEach((card) => {
            const spot = document.createElement("span");
            spot.className = "home-spot";
            spot.setAttribute("aria-hidden", "true");
            card.prepend(spot);
            card.classList.add("has-spot");

            const tilt = card.classList.contains("value-card");
            let raf = null;
            let px = 0;
            let py = 0;

            card.addEventListener("pointermove", (event) => {
                const rect = card.getBoundingClientRect();
                px = event.clientX - rect.left;
                py = event.clientY - rect.top;

                if (raf !== null) return;
                raf = requestAnimationFrame(() => {
                    card.style.setProperty("--spot-x", `${px}px`);
                    card.style.setProperty("--spot-y", `${py}px`);

                    if (tilt) {
                        const rx = ((py / rect.height) - 0.5) * -7;
                        const ry = ((px / rect.width) - 0.5) * 7;
                        card.style.setProperty("--tilt-x", `${rx.toFixed(2)}deg`);
                        card.style.setProperty("--tilt-y", `${ry.toFixed(2)}deg`);
                        card.classList.add("is-tilting");
                    }
                    raf = null;
                });
            }, { passive: true });

            card.addEventListener("pointerleave", () => {
                card.classList.remove("is-tilting");
                card.style.removeProperty("--tilt-x");
                card.style.removeProperty("--tilt-y");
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
       INIT
    --------------------------------------------------------- */

    window.addEventListener("scroll", requestScrollJobs, { passive: true });
    window.addEventListener("resize", requestScrollJobs, { passive: true });

    // Fonts change text metrics — re-measure once they load
    document.fonts?.ready?.then(requestScrollJobs);

    runScrollJobs();
})();

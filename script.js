// Mobile navigation
const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");

menuButton?.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("nav-open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});

nav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
        nav.classList.remove("nav-open");
        menuButton?.setAttribute("aria-expanded", "false");
    });
});

// Reveal elements as they enter the viewport.
const revealElements = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries, currentObserver) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("is-visible");
                currentObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });
    revealElements.forEach((element) => observer.observe(element));
} else {
    revealElements.forEach((element) => element.classList.add("is-visible"));
}

// Current copyright year.
document.querySelector("#year").textContent = new Date().getFullYear();

/* =========================================================
   NBMC — TRANSPARENT VANTA GLOBE
========================================================= */

let vantaEffect = null;
const globeElement = document.querySelector("#vanta-globe");

function initVantaGlobe() {
    if (
        !globeElement ||
        !window.VANTA ||
        !window.VANTA.GLOBE ||
        vantaEffect
    ) {
        return;
    }

    vantaEffect = window.VANTA.GLOBE({
        el: globeElement,

        mouseControls: true,
        touchControls: true,
        gyroControls: false,

        minHeight: 200,
        minWidth: 200,

        scale: 1,
        scaleMobile: 0.85,

        /* Network colours */
        color: 0xe43636,
        color2: 0xff5100,

        /* IMPORTANT: Remove the opaque background */
        backgroundColor: 0xf6efd2,
        backgroundAlpha: 0,

        size: 0.85
    });

    /* Keep the canvas transparent */
    const canvas = globeElement.querySelector("canvas");

    if (canvas) {
        canvas.style.background = "transparent";
    }
}

/* Initialize */
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initVantaGlobe);
} else {
    initVantaGlobe();
}

/* Pause when tab is hidden */
document.addEventListener("visibilitychange", () => {
    if (!vantaEffect) return;

    if (document.hidden && typeof vantaEffect.pause === "function") {
        vantaEffect.pause();
    } else if (!document.hidden && typeof vantaEffect.play === "function") {
        vantaEffect.play();
    }
});

/* Clean up */
window.addEventListener("beforeunload", () => {
    if (vantaEffect && typeof vantaEffect.destroy === "function") {
        vantaEffect.destroy();
    }
});


/* =========================================================
   BALLOTIX — SMOOTH CONNECTED SCROLL EXPERIENCE
========================================================= */

(() => {
    const section = document.querySelector("#ballotix");
    if (!section) return;

    const track = section.querySelector(".ballotix-story-track");
    const system = document.querySelector("#ballotixStorySystem");

    const stages = [...document.querySelectorAll(".ballotix-story-stage")];
    const nodes = [...document.querySelectorAll(".ballotix-story-node")];

    const currentNumber = document.querySelector("#ballotixStoryCurrent");
    const storyIndex = document.querySelector("#ballotixStoryIndex");
    const storyTitle = document.querySelector("#ballotixStoryTitle");
    const storyDescription = document.querySelector("#ballotixStoryDescription");
    const storyNext = document.querySelector("#ballotixStoryNext");

    const progressFill = document.querySelector("#ballotixStoryProgress");
    const connectionPoint = document.querySelector("#ballotixConnectionPoint");
    const systemStatus = document.querySelector("#ballotixSystemStatus");

    if (!track || !system || !stages.length || !nodes.length) return;

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    const stagePositions = [
        { x: 300, y: 55 },   // Elections
        { x: 545, y: 300 },  // Governance
        { x: 300, y: 545 },   // Outreach
        { x: 55, y: 300 }    // Sentiment
    ];

    let currentStage = -1;
    let ticking = false;
    let contentTransitioning = false;

    /* -----------------------------------------------------
       Stage content
    ----------------------------------------------------- */

    const stageData = stages.map(stage => ({
        title: stage.dataset.title,
        index: stage.dataset.index,
        label: stage.dataset.label,
        description: stage.dataset.description,
        next: stage.dataset.next
    }));

    /* -----------------------------------------------------
       Smoothly move the connection point
    ----------------------------------------------------- */

    function updateConnectionPoint(progress) {
        if (!connectionPoint) return;

        // Complete one orbital cycle across the scroll section.
        const position = progress * 4;
        const segment = Math.floor(position);
        const segmentProgress = position - segment;

        const start = stagePositions[segment % 4];
        const end = stagePositions[(segment + 1) % 4];

        // Smooth interpolation
        const eased = segmentProgress * segmentProgress *
            (3 - 2 * segmentProgress);

        const x = start.x + (end.x - start.x) * eased;
        const y = start.y + (end.y - start.y) * eased;

        connectionPoint.setAttribute("cx", x);
        connectionPoint.setAttribute("cy", y);
    }

    /* -----------------------------------------------------
       Update active stage
    ----------------------------------------------------- */

    function setStage(index) {
        if (index === currentStage) return;

        currentStage = index;

        const data = stageData[index];

        nodes.forEach((node, nodeIndex) => {
            const active = nodeIndex === index;

            node.classList.toggle("is-active", active);
            node.setAttribute("aria-pressed", String(active));
        });

        stages.forEach((stage, stageIndex) => {
            stage.classList.toggle("is-active", stageIndex === index);
        });

        if (currentNumber) {
            currentNumber.textContent = data.index;
        }

        if (systemStatus) {
            systemStatus.textContent =
                index === 3 ? "SYSTEM CONNECTED" : "SYSTEM ACTIVE";
        }

        if (progressFill) {
            progressFill.style.width =
                `${((index + 1) / 4) * 100}%`;
        }

        const contentElements = [
            storyIndex,
            storyTitle,
            storyDescription,
            storyNext
        ];

        contentElements.forEach(element => {
            if (!element) return;

            element.style.opacity = "0";
            element.style.transform = "translateY(12px)";
        });

        const transitionDelay = reducedMotion ? 0 : 220;

        window.setTimeout(() => {

            // Prevent an older transition from overwriting newer content
            if (currentStage !== index) return;

            if (storyIndex) {
                storyIndex.textContent =
                    `${data.index} — ${data.label}`;
            }

            if (storyTitle) {
                storyTitle.textContent = data.title;
            }

            if (storyDescription) {
                storyDescription.textContent = data.description;
            }

            if (storyNext) {
                storyNext.textContent = data.next;
            }

            contentElements.forEach(element => {
                if (!element) return;

                element.style.opacity = "1";
                element.style.transform = "translateY(0)";
            });

        }, transitionDelay);
    }

    /* -----------------------------------------------------
       Scroll progress
    ----------------------------------------------------- */

    function updateScroll() {
        const rect = section.getBoundingClientRect();
        const scrollDistance = section.offsetHeight - window.innerHeight;

        if (scrollDistance <= 0) return;

        const progress = Math.max(
            0,
            Math.min(1, -rect.top / scrollDistance)
        );

        // Continuous orbital movement
        updateConnectionPoint(progress);

        // Four stage activation
        const index = Math.min(
            3,
            Math.floor(progress * 4)
        );

        setStage(index);
    }

    function onScroll() {
        if (ticking) return;

        ticking = true;

        window.requestAnimationFrame(() => {
            updateScroll();
            ticking = false;
        });
    }

    /* -----------------------------------------------------
       Click node — scroll directly to its stage
    ----------------------------------------------------- */

    nodes.forEach((node, index) => {
        node.addEventListener("click", () => {
            const rect = section.getBoundingClientRect();
            const sectionTop = window.scrollY + rect.top;

            const scrollDistance =
                section.offsetHeight - window.innerHeight;

            // Center the selected stage in its scroll range
            const targetProgress = (index + 0.5) / 4;

            const targetScroll =
                sectionTop + scrollDistance * targetProgress;

            window.scrollTo({
                top: targetScroll,
                behavior: reducedMotion ? "auto" : "smooth"
            });
        });
    });

    /* -----------------------------------------------------
       Initialize
    ----------------------------------------------------- */

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    updateScroll();

})();

/* =========================================
   NBMC — ADAPTIVE HEADER CONTROLLER
========================================= */

(() => {
    const header = document.querySelector(".site-header");
    if (!header) return;

    const DARK_THRESHOLD = 0.42;

    function getLuminance(color) {
        const match = color.match(/\d+/g);
        if (!match || match.length < 3) return 1;

        const rgb = match.slice(0, 3).map(Number);

        const linear = rgb.map(value => {
            value /= 255;
            return value <= 0.03928
                ? value / 12.92
                : Math.pow((value + 0.055) / 1.055, 2.4);
        });

        return (
            0.2126 * linear[0] +
            0.7152 * linear[1] +
            0.0722 * linear[2]
        );
    }

    function detectSectionTheme() {
        const headerHeight = header.offsetHeight;
        const x = window.innerWidth / 2;
        const y = headerHeight + 8;

        const elements = document.elementsFromPoint(x, y);

        const target = elements.find(element =>
            !header.contains(element) &&
            element !== header &&
            element !== document.body &&
            element !== document.documentElement
        );

        if (!target) return;

        let current = target;
        let background = "rgba(0, 0, 0, 0)";

        while (current && current !== document.body) {
            const bg = getComputedStyle(current).backgroundColor;

            if (bg && bg !== "rgba(0, 0, 0, 0)" &&
                bg !== "transparent") {
                background = bg;
                break;
            }

            current = current.parentElement;
        }

        const luminance = getLuminance(background);
        const isDark = luminance < DARK_THRESHOLD;

        header.classList.toggle("header-dark", isDark);
    }

    function updateHeader() {
        header.classList.toggle(
            "is-scrolled",
            window.scrollY > 30
        );
        header.classList.toggle(
            "is-compact",
            window.scrollY > 100
        );

        detectSectionTheme();
    }

    let ticking = false;

    window.addEventListener("scroll", () => {
        if (ticking) return;

        ticking = true;

        requestAnimationFrame(() => {
            updateHeader();
            ticking = false;
        });
    }, { passive: true });

    window.addEventListener("resize", updateHeader);

    updateHeader();
})();

/* =========================================
   NBMC — CUSTOM CURSOR ENGINE V2
========================================= */

(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        return;
    }

    // Prevent duplicate cursor initialization
    if (document.querySelector(".nbmc-cursor-dot")) {
        return;
    }

    const dot = document.createElement("div");
    dot.className = "nbmc-cursor-dot";

    const ring = document.createElement("div");
    ring.className = "nbmc-cursor-ring";

    document.body.appendChild(ring);
    document.body.appendChild(dot);

    let mouseX = 0;
    let mouseY = 0;

    let ringX = 0;
    let ringY = 0;

    let hasMouseMoved = false;

    const hoverSelector = [
        "a",
        "button",
        "[role='button']",
        ".capability-row",
        ".value-card",
        ".ballotix-story-node",
        ".contact-option"
    ].join(",");

    /* =========================================
       MOUSE MOVEMENT
    ========================================= */

    document.addEventListener("mousemove", (event) => {
        mouseX = event.clientX;
        mouseY = event.clientY;

        if (!hasMouseMoved) {
            ringX = mouseX;
            ringY = mouseY;

            hasMouseMoved = true;

            document.body.classList.add("cursor-visible");
        }

        document.body.classList.remove("cursor-out");
    }, { passive: true });


    /* =========================================
       VIEWPORT VISIBILITY
    ========================================= */

    document.addEventListener("mouseleave", () => {
        document.body.classList.add("cursor-out");
    });

    document.addEventListener("mouseenter", () => {
        document.body.classList.remove("cursor-out");
    });


    /* =========================================
       CLICK EFFECT
    ========================================= */

    document.addEventListener("mousedown", () => {
        document.body.classList.add("cursor-click");
    });

    document.addEventListener("mouseup", () => {
        document.body.classList.remove("cursor-click");
    });


    /* =========================================
       INTERACTIVE ELEMENT DETECTION
    ========================================= */

    document.addEventListener("mouseover", (event) => {
        const target = event.target.closest(hoverSelector);

        if (target) {
            document.body.classList.add("cursor-hover");
        }
    });

    document.addEventListener("mouseout", (event) => {
        const current = event.target.closest(hoverSelector);
        const next = event.relatedTarget?.closest?.(hoverSelector);

        if (current && !next) {
            document.body.classList.remove("cursor-hover");
        }
    });


    /* =========================================
       CURSOR POSITIONING
    ========================================= */

    function animateCursor() {

        // Dot follows mouse directly
        dot.style.left = `${mouseX}px`;
        dot.style.top = `${mouseY}px`;

        // Ring follows with smooth lag
        ringX += (mouseX - ringX) * 0.16;
        ringY += (mouseY - ringY) * 0.16;

        ring.style.left = `${ringX}px`;
        ring.style.top = `${ringY}px`;

        requestAnimationFrame(animateCursor);
    }

    animateCursor();

})();

/* =========================================================
   NBMC — SCROLL-LINKED CAPABILITY CONNECTION
   Step 3: Draw the pathway as the section enters view
========================================================= */

(() => {
    const list = document.querySelector(".capability-list");
    const svg = list?.querySelector(".capability-connection");
    const progressPath = list?.querySelector(
        ".capability-connection-progress"
    );
    const signal = list?.querySelector(
        ".capability-connection-signal"
    );
    const nodes = [
        ...list?.querySelectorAll(".capability-connection-node") || []
    ];
    const rows = [
        ...list?.querySelectorAll(".capability-row") || []
    ];

    if (!list || !svg || !progressPath || !rows.length) return;

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    const pathLength = progressPath.getTotalLength();

    progressPath.style.strokeDasharray = pathLength;
    progressPath.style.strokeDashoffset = pathLength;
    progressPath.style.opacity = "1";

    let ticking = false;

    function updateCapabilityPath() {
        const rect = list.getBoundingClientRect();

        const startPoint = window.innerHeight * 0.78;
        const endPoint = window.innerHeight * 0.25;

        const totalDistance = rect.height + startPoint - endPoint;

        const travelled = startPoint - rect.top;

        const progress = Math.max(
            0,
            Math.min(1, travelled / totalDistance)
        );

        const drawLength = pathLength * progress;

        progressPath.style.strokeDashoffset =
            pathLength - drawLength;

        // Move the red signal along the actual SVG curve
        if (signal) {
            const point = progressPath.getPointAtLength(
                Math.max(0, Math.min(pathLength, drawLength))
            );

            signal.setAttribute("cx", point.x);
            signal.setAttribute("cy", point.y);
        }

        rows.forEach((row, index) => {
            const rowRect = row.getBoundingClientRect();

            const rowCenter =
                rowRect.top + rowRect.height / 2;

            const active = rowCenter <= window.innerHeight * 0.65;

            if (nodes[index]) {
                nodes[index].classList.toggle(
                    "is-active",
                    active
                );
            }

            row.classList.toggle(
                "is-connected",
                active
            );
        });

        ticking = false;
    }

    function requestUpdate() {
        if (ticking) return;

        ticking = true;

        window.requestAnimationFrame(updateCapabilityPath);
    }

    if (reducedMotion) {
        progressPath.style.strokeDashoffset = 0;
        nodes.forEach(node => node.classList.add("is-active"));
        rows.forEach(row => row.classList.add("is-connected"));
        return;
    }

    window.addEventListener("scroll", requestUpdate, {
        passive: true
    });

    window.addEventListener("resize", requestUpdate);

    updateCapabilityPath();
})();

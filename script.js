// Mobile navigation
const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");

menuButton?.addEventListener("click", () => {
    if (!nav) return;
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
const yearElement = document.querySelector("#year");
if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}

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

/* =========================================================
   NBMC — CONTACT PARTICLE FIELD
   Floating geometric particles with cursor interaction
========================================================= */

(() => {
    const section = document.querySelector(".page-contact");
    const canvas = section?.querySelector(".contact-particle-canvas");

    if (!section || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    const isDesktop = window.matchMedia(
        "(hover: hover) and (pointer: fine)"
    ).matches;

    const colors = [
        "#E43636",
        "#171717",
        "#A5A5A5",
        "#D9D9D9",
        "#F08A8A"
    ];

    const shapes = ["circle", "square", "triangle", "diamond"];

    let width = 0;
    let height = 0;
    let particles = [];
    let animationId = null;
    let isVisible = false;

    const pointer = {
        x: -1000,
        y: -1000,
        active: false
    };

    /* -----------------------------------------------------
       CREATE PARTICLES
    ----------------------------------------------------- */

    function createParticles() {
        particles = [];

        const area = width * height;
        const count = Math.min(
            170,
            Math.max(65, Math.floor(area / 8500))
        );

        for (let i = 0; i < count; i++) {
            particles.push({
                x: Math.random() * width,
                y: Math.random() * height,

                vx: (Math.random() - 0.5) * 0.35,
                vy: (Math.random() - 0.5) * 0.35,

                size: Math.random() * 3 + 1.5,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.012,

                shape: shapes[
                    Math.floor(Math.random() * shapes.length)
                ],

                color: colors[
                    Math.floor(Math.random() * colors.length)
                ],

                opacity: Math.random() * 0.4 + 0.15
            });
        }
    }

    /* -----------------------------------------------------
       CANVAS RESIZE
    ----------------------------------------------------- */

    function resizeCanvas() {
        const rect = section.getBoundingClientRect();

        width = rect.width;
        height = rect.height;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        createParticles();
        drawParticles();
    }

    /* -----------------------------------------------------
       DRAW GEOMETRIC SHAPES
    ----------------------------------------------------- */

    function drawShape(particle) {
        const {
            x, y, size, rotation, shape, color, opacity
        } = particle;

        ctx.save();

        ctx.translate(x, y);
        ctx.rotate(rotation);

        ctx.globalAlpha = opacity;
        ctx.fillStyle = color;

        ctx.beginPath();

        if (shape === "circle") {
            ctx.arc(0, 0, size, 0, Math.PI * 2);
        }

        else if (shape === "square") {
            ctx.rect(-size, -size, size * 2, size * 2);
        }

        else if (shape === "triangle") {
            ctx.moveTo(0, -size * 1.5);
            ctx.lineTo(size * 1.3, size);
            ctx.lineTo(-size * 1.3, size);
            ctx.closePath();
        }

        else if (shape === "diamond") {
            ctx.moveTo(0, -size * 1.5);
            ctx.lineTo(size, 0);
            ctx.lineTo(0, size * 1.5);
            ctx.lineTo(-size, 0);
            ctx.closePath();
        }

        ctx.fill();
        ctx.restore();
    }

    /* -----------------------------------------------------
       PARTICLE MOVEMENT
    ----------------------------------------------------- */

    function updateParticles() {
        particles.forEach(particle => {

            // Natural floating movement
            particle.vx += (Math.random() - 0.5) * 0.012;
            particle.vy += (Math.random() - 0.5) * 0.012;

            // Cursor repulsion
            if (pointer.active && isDesktop) {
                const dx = particle.x - pointer.x;
                const dy = particle.y - pointer.y;

                const distance = Math.sqrt(dx * dx + dy * dy);

                const radius = 125;

                if (distance < radius && distance > 0) {
                    const force = (radius - distance) / radius;

                    particle.vx += (dx / distance) * force * 0.12;
                    particle.vy += (dy / distance) * force * 0.12;
                }
            }

            // Limit movement speed
            particle.vx *= 0.985;
            particle.vy *= 0.985;

            particle.vx = Math.max(-1.1, Math.min(1.1, particle.vx));
            particle.vy = Math.max(-1.1, Math.min(1.1, particle.vy));

            particle.x += particle.vx;
            particle.y += particle.vy;

            particle.rotation += particle.rotationSpeed;

            // Wrap particles around section boundaries
            if (particle.x < -10) particle.x = width + 10;
            if (particle.x > width + 10) particle.x = -10;

            if (particle.y < -10) particle.y = height + 10;
            if (particle.y > height + 10) particle.y = -10;
        });
    }

    /* -----------------------------------------------------
       RENDER
    ----------------------------------------------------- */

    function drawParticles() {
        ctx.clearRect(0, 0, width, height);

        particles.forEach(drawShape);
    }

    function animate() {
        if (!isVisible || document.hidden) {
            animationId = null;
            return;
        }

        updateParticles();
        drawParticles();

        animationId = requestAnimationFrame(animate);
    }

    function startAnimation() {
        if (reducedMotion || !isVisible || animationId !== null) {
            return;
        }

        animationId = requestAnimationFrame(animate);
    }

    /* -----------------------------------------------------
       CURSOR INTERACTION
    ----------------------------------------------------- */

    if (isDesktop && !reducedMotion) {

        section.addEventListener("pointermove", event => {
            const rect = canvas.getBoundingClientRect();

            pointer.x = event.clientX - rect.left;
            pointer.y = event.clientY - rect.top;
            pointer.active = true;
        });

        section.addEventListener("pointerleave", () => {
            pointer.active = false;
        });
    }

    /* -----------------------------------------------------
       PERFORMANCE — VIEWPORT VISIBILITY
    ----------------------------------------------------- */

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                isVisible = entry.isIntersecting;

                if (isVisible) {
                    startAnimation();
                } else if (animationId !== null) {
                    cancelAnimationFrame(animationId);
                    animationId = null;
                }
            });
        }, {
            threshold: 0
        });

        observer.observe(section);

    } else {
        isVisible = true;
        startAnimation();
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden && animationId !== null) {
            cancelAnimationFrame(animationId);
            animationId = null;
        } else {
            startAnimation();
        }
    });

    /* -----------------------------------------------------
       INITIALIZE
    ----------------------------------------------------- */

    resizeCanvas();

    if (reducedMotion) {
        drawParticles();
    }

    window.addEventListener("resize", resizeCanvas);

})();


/* =========================================
   NBMC — CAREERS CURSOR SPOTLIGHT
   Smooth pointer-following ambient light
========================================= */

(() => {
    const hero = document.querySelector(".careers-page-hero");

    if (!hero) return;

    const isDesktop = window.matchMedia(
        "(hover: hover) and (pointer: fine)"
    ).matches;

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!isDesktop || reducedMotion) return;

    // Create spotlight dynamically
    const glow = document.createElement("div");
    glow.className = "careers-cursor-glow";

    hero.appendChild(glow);

    let targetX = 0;
    let targetY = 0;

    let currentX = 0;
    let currentY = 0;

    let animationId = null;
    let isActive = false;

    // Track cursor position relative to hero
    hero.addEventListener("pointermove", (event) => {
        const rect = hero.getBoundingClientRect();

        targetX = event.clientX - rect.left;
        targetY = event.clientY - rect.top;

        if (!isActive) {
            currentX = targetX;
            currentY = targetY;
            isActive = true;
        }

        if (animationId === null) {
            animationId = requestAnimationFrame(animateGlow);
        }
    }, { passive: true });

    // Smooth spotlight movement
    function animateGlow() {
        currentX += (targetX - currentX) * 0.12;
        currentY += (targetY - currentY) * 0.12;

        glow.style.transform =
            `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;

        const distance =
            Math.abs(targetX - currentX) +
            Math.abs(targetY - currentY);

        if (distance > 0.5) {
            animationId = requestAnimationFrame(animateGlow);
        } else {
            animationId = null;
        }
    }

    // Hide spotlight when leaving hero
    hero.addEventListener("pointerleave", () => {
        glow.style.opacity = "0";
        isActive = false;
    });

    hero.addEventListener("pointerenter", () => {
        glow.style.opacity = "1";
    });

})();






/* =====================================================
   NBMC — FIND YOUR FIT | Smooth Circular Magnifier
===================================================== */

(() => {
    const stage = document.getElementById("find-fit-stage");
    const title = document.getElementById("find-fit-title");
    const lens = stage?.querySelector(".find-fit-lens");
    const lensText = stage?.querySelector(".find-fit-lens-text");

    if (!stage || !title || !lens || !lensText) return;

    const words = {
        FIND: title.querySelector('[data-word="FIND"]'),
        YOUR: title.querySelector('[data-word="YOUR"]'),
        FIT: title.querySelector('[data-word="FIT"]')
    };

    if (Object.values(words).some(word => !word)) return;

    const targets = [
        { word: "FIND", start: 0, end: 4 },
        { word: "FIND", start: 1, end: 4 },
        { word: "FIND", start: 2, end: 4 },
        { word: "YOUR", start: 0, end: 4 },
        { word: "YOUR", start: 1, end: 4 },
        { word: "YOUR", start: 0, end: 3 },
        { word: "FIT", start: 0, end: 3 },
        { word: "FIT", start: 1, end: 3 }
    ];

    const targetSequence = [
        targets[2], // ND
        targets[4], // OUR
        targets[7], // IT
        targets[0], // FIND
        targets[3], // YOUR
        targets[6]  // FIT
    ];

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    let isVisible = false;
    let animationFrameId = null;
    let pauseTimer = null;
    let currentTarget = null;
    let sequenceIndex = 0;

    const TRAVEL_DURATION = 1300;
    const PAUSE_DURATION = 500;
    const ZOOM_SCALE = 1.18;

    function buildLensText() {
        lensText.innerHTML = title.innerHTML;

        const originalStyle = getComputedStyle(title);

        const copiedProperties = [
            "fontFamily",
            "fontSize",
            "fontWeight",
            "fontStyle",
            "lineHeight",
            "letterSpacing",
            "textTransform",
            "textAlign",
            "whiteSpace",
            "gap",
            "columnGap",
            "rowGap",
            "alignItems",
            "justifyContent",
            "flexWrap",
            "boxSizing",
            "paddingTop",
            "paddingRight",
            "paddingBottom",
            "paddingLeft"
        ];

        copiedProperties.forEach(property => {
            lensText.style[property] = originalStyle[property];
        });

        lensText.style.position = "absolute";
        lensText.style.display = "flex";
        lensText.style.width = `${title.offsetWidth}px`;
        lensText.style.height = `${title.offsetHeight}px`;
        lensText.style.margin = "0";
        lensText.style.color = "#F6EFD2";
        lensText.style.flexShrink = "0";

        lensText.querySelectorAll(".fit-word").forEach(word => {
            word.style.color = "#F6EFD2";
        });
    }

    function alignLensText() {
        const titleRect = title.getBoundingClientRect();
        const lensRect = lens.getBoundingClientRect();

        const offsetX = titleRect.left - lensRect.left;
        const offsetY = titleRect.top - lensRect.top;

        const centerX = lens.offsetWidth / 2;
        const centerY = lens.offsetHeight / 2;

        lensText.style.left = `${offsetX}px`;
        lensText.style.top = `${offsetY}px`;

        lensText.style.transformOrigin =
            `${centerX - offsetX}px ${centerY - offsetY}px`;

        lensText.style.transform = `scale(${ZOOM_SCALE})`;
    }

    function getCharacterCenter(target) {
        const word = words[target.word];
        const textNode = word.firstChild;

        if (!textNode || textNode.nodeType !== Node.TEXT_NODE) {
            return null;
        }

        const range = document.createRange();

        range.setStart(textNode, target.start);
        range.setEnd(textNode, target.end);

        const rect = range.getBoundingClientRect();
        const stageRect = stage.getBoundingClientRect();

        return {
            x: rect.left + rect.width / 2 - stageRect.left,
            y: rect.top + rect.height / 2 - stageRect.top
        };
    }

    function moveLens(target) {
        const position = getCharacterCenter(target);
        if (!position) return;

        // Disable only position transitions.
        // Keep the lens reveal animation intact.
        lens.style.transition =
            "left 0s linear, top 0s linear, " +
            "opacity 0.45s ease, " +
            "transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)";

        lens.style.left = `${position.x}px`;
        lens.style.top = `${position.y}px`;

        currentTarget = target;
        alignLensText();
    }

    function moveToNextTarget() {
        if (!isVisible || animationFrameId !== null) return;

        const target = targetSequence[sequenceIndex];

        sequenceIndex =
            (sequenceIndex + 1) % targetSequence.length;

        const destination = getCharacterCenter(target);
        if (!destination) return;

        const startX = parseFloat(lens.style.left);
        const startY = parseFloat(lens.style.top);

        const startTime = performance.now();

        function animate(time) {
            if (!isVisible) {
                animationFrameId = null;
                return;
            }

            const progress = Math.min(
                (time - startTime) / TRAVEL_DURATION,
                1
            );

            // Smooth ease-in-out movement.
            const eased = progress < 0.5
                ? 4 * progress * progress * progress
                : 1 - Math.pow(-2 * progress + 2, 3) / 2;

            const x = startX +
                (destination.x - startX) * eased;

            const y = startY +
                (destination.y - startY) * eased;

            lens.style.left = `${x}px`;
            lens.style.top = `${y}px`;

            // Continuously track the letters beneath the lens.
            alignLensText();

            if (progress < 1) {
                animationFrameId =
                    requestAnimationFrame(animate);
            } else {
                animationFrameId = null;
                currentTarget = target;

                // Hold on the selected letters.
                pauseTimer = window.setTimeout(() => {
                    pauseTimer = null;
                    moveToNextTarget();
                }, PAUSE_DURATION);
            }
        }

        animationFrameId = requestAnimationFrame(animate);
    }

    function startMovement() {
        if (
            !isVisible ||
            reducedMotion ||
            animationFrameId !== null ||
            pauseTimer !== null
        ) {
            return;
        }

        moveToNextTarget();
    }

    function stopMovement() {
        if (animationFrameId !== null) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }

        if (pauseTimer !== null) {
            clearTimeout(pauseTimer);
            pauseTimer = null;
        }
    }

    function refreshLayout() {
        buildLensText();

        if (currentTarget) {
            moveLens(currentTarget);
        } else {
            alignLensText();
        }
    }

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            isVisible = entry.isIntersecting;

            stage.classList.toggle(
                "is-in-view",
                isVisible
            );

            if (isVisible) {
                requestAnimationFrame(() => {
                    refreshLayout();

                    if (!currentTarget) {
                        moveLens(targets[0]);
                    }

                    startMovement();
                });
            } else {
                stopMovement();
            }
        });
    }, {
        threshold: 0.2
    });

    async function initialize() {
        if (document.fonts?.ready) {
            await document.fonts.ready;
        }

        refreshLayout();
        observer.observe(stage);
    }

    window.addEventListener("resize", () => {
        requestAnimationFrame(refreshLayout);
    });

    initialize();
})();


/* =========================================
   CAREERS — WORK WITH US SCROLL REVEAL
========================================= */

(() => {
    const label = document.querySelector(
        ".careers-detail .section-kicker"
    );

    const intro = document.querySelector(
        ".work-with-us-intro"
    );

    if (!label && !intro) return;

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.target === label) {
                    label.classList.toggle(
                        "is-visible",
                        entry.isIntersecting
                    );
                }

                if (entry.target === intro) {
                    intro.classList.toggle(
                        "is-visible",
                        entry.isIntersecting
                    );
                }
            });
        },
        {
            threshold: 0.2
        }
    );

    if (label) observer.observe(label);
    if (intro) observer.observe(intro);
})();

/* =========================================
   CAREERS — COPY CARD CURSOR BORDER
   Cursor-responsive red border highlight
========================================= */

(() => {
    const card = document.querySelector(".careers-copy-card");

    if (!card) return;

    const isDesktop = window.matchMedia(
        "(hover: hover) and (pointer: fine)"
    ).matches;

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!isDesktop || reducedMotion) return;

    card.addEventListener("pointermove", (event) => {
        const rect = card.getBoundingClientRect();

        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        card.style.setProperty("--pointer-x", `${x}px`);
        card.style.setProperty("--pointer-y", `${y}px`);
    }, { passive: true });

    card.addEventListener("pointerleave", () => {
        card.style.setProperty("--pointer-x", "50%");
        card.style.setProperty("--pointer-y", "50%");
    });
})();


/* =========================================
   CAREERS — CONTACT SECTION SCROLL REVEAL
   Uses the existing Index page animation system
========================================= */

(() => {
    const contactSection = document.querySelector(".page-contact");

    if (!contactSection) return;

    const revealTargets = contactSection.querySelectorAll(
        ".motion-reveal, .motion-reveal-left, .motion-reveal-right, .word-highlight"
    );

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reducedMotion || !("IntersectionObserver" in window)) {
        revealTargets.forEach(element => {
            element.classList.add("is-in");
        });

        return;
    }

    const revealObserver = new IntersectionObserver(
        (entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-in");
                    observer.unobserve(entry.target);
                }
            });
        },
        {
            threshold: 0.15,
            rootMargin: "0px 0px -35px 0px"
        }
    );

    revealTargets.forEach(element => {
        revealObserver.observe(element);
    });
})();


/* =========================================================
   NBMC CAREERS — DATABASE-DRIVEN VACANCIES
   Fetch published jobs from FastAPI and render dynamically
========================================================= */

(() => {
    const jobsList = document.getElementById("nbmc-jobs-list");

    // This script runs only on pages containing the Careers jobs section.
    if (!jobsList) return;

    const API_BASE_URL = "https://talentdesk-snic.onrender.com";

    const searchInput = document.getElementById("nbmc-role-search");
    const teamFilter = document.getElementById("nbmc-team-filter");
    const modeFilter = document.getElementById("nbmc-mode-filter");

    const loadingMessage = document.getElementById("nbmc-loading-jobs");
    const emptyMessage = document.getElementById("nbmc-empty-jobs");
    const errorMessage = document.getElementById("nbmc-jobs-error");

    let allJobs = [];

    /* ---------------------------------------------------------
       SAFE ELEMENT CREATION
    --------------------------------------------------------- */

    function createElement(tag, className, text = "") {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        element.textContent = text;

        return element;
    }

    function normalizeText(value) {
        if (Array.isArray(value)) {
            return value.join(", ");
        }

        if (value === null || value === undefined) {
            return "";
        }

        return String(value);
    }

    function getRequirementTags(requirements) {
        if (Array.isArray(requirements)) {
            return requirements
                .map(item => normalizeText(item).trim())
                .filter(Boolean)
                .slice(0, 4);
        }

        return normalizeText(requirements)
            .split(/[\n,;|]+/)
            .map(item => item.trim())
            .filter(Boolean)
            .slice(0, 4);
    }

    /* ---------------------------------------------------------
       DYNAMIC FILTER OPTIONS
    --------------------------------------------------------- */

    function populateFilter(selectElement, values, defaultLabel) {
        if (!selectElement) return;

        const previousValue = selectElement.value;

        selectElement.replaceChildren();

        const defaultOption = document.createElement("option");
        defaultOption.value = "all";
        defaultOption.textContent = defaultLabel;

        selectElement.appendChild(defaultOption);

        [...new Set(values.filter(Boolean))]
            .sort((a, b) => a.localeCompare(b))
            .forEach(value => {
                const option = document.createElement("option");

                option.value = value;
                option.textContent = value;

                selectElement.appendChild(option);
            });

        if ([...selectElement.options].some(
            option => option.value === previousValue
        )) {
            selectElement.value = previousValue;
        }
    }

    function updateFilters() {
        populateFilter(
            teamFilter,
            allJobs.map(job => normalizeText(job.department).trim()),
            "All teams"
        );

        populateFilter(
            modeFilter,
            allJobs.map(job => normalizeText(job.work_mode).trim()),
            "All modes"
        );
    }

    /* ---------------------------------------------------------
       BUILD VACANCY CARD
    --------------------------------------------------------- */

    function createJobCard(job) {
        const card = createElement("article", "job-card");

        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");

        card.dataset.jobId = String(job.id);
        card.dataset.team = normalizeText(job.department).trim();
        card.dataset.mode = normalizeText(job.work_mode).trim();

        card.setAttribute(
            "aria-label",
            `View ${normalizeText(job.title)} and application form`
        );

        const searchableContent = [
            job.title,
            job.department,
            job.employment_type,
            job.location,
            job.work_mode,
            job.description,
            job.requirements
        ].map(normalizeText).join(" ");

        card.dataset.search = searchableContent.toLowerCase();

        const content = createElement("div");

        const meta = createElement("div", "job-meta");

        meta.appendChild(
            createElement("span", "", normalizeText(job.department))
        );

        meta.appendChild(
            createElement("span", "", normalizeText(job.employment_type))
        );

        content.appendChild(meta);

        content.appendChild(
            createElement("h3", "", normalizeText(job.title))
        );

        content.appendChild(
            createElement("p", "", normalizeText(job.description))
        );

        const tagsContainer = createElement("div", "job-tags");

        const tags = getRequirementTags(job.requirements);

        tags.forEach(tag => {
            tagsContainer.appendChild(
                createElement("span", "tag", tag)
            );
        });

        if (tags.length) {
            content.appendChild(tagsContainer);
        }

        const applyButton = createElement("button", "job-apply");

        applyButton.type = "button";
        applyButton.dataset.jobId = String(job.id);

        applyButton.appendChild(
            document.createTextNode("Apply for role ")
        );

        applyButton.appendChild(
            createElement("span", "", "↗")
        );

        card.appendChild(content);
        card.appendChild(applyButton);

        return card;
    }

    /* ---------------------------------------------------------
       RENDER VACANCIES
    --------------------------------------------------------- */

    function renderJobs(jobs) {
        jobsList.replaceChildren();

        jobs.forEach(job => {
            jobsList.appendChild(createJobCard(job));
        });

        if (emptyMessage) {
            emptyMessage.hidden = jobs.length > 0;
        }
    }

    /* ---------------------------------------------------------
       SEARCH AND FILTER
    --------------------------------------------------------- */

    function filterJobs() {
        const query = searchInput?.value.trim().toLowerCase() || "";
        const selectedTeam = teamFilter?.value || "all";
        const selectedMode = modeFilter?.value || "all";

        const filteredJobs = allJobs.filter(job => {
            const searchableContent = [
                job.title,
                job.department,
                job.employment_type,
                job.location,
                job.work_mode,
                job.description,
                job.requirements
            ].map(normalizeText).join(" ").toLowerCase();

            const matchesSearch = searchableContent.includes(query);

            const matchesTeam =
                selectedTeam === "all" ||
                normalizeText(job.department).trim() === selectedTeam;

            const matchesMode =
                selectedMode === "all" ||
                normalizeText(job.work_mode).trim() === selectedMode;

            return matchesSearch && matchesTeam && matchesMode;
        });

        renderJobs(filteredJobs);
    }

    searchInput?.addEventListener("input", filterJobs);
    teamFilter?.addEventListener("change", filterJobs);
    modeFilter?.addEventListener("change", filterJobs);

    /* ---------------------------------------------------------
       FETCH PUBLISHED JOBS FROM FASTAPI
    --------------------------------------------------------- */

    async function loadJobs() {
        if (loadingMessage) loadingMessage.hidden = false;
        if (errorMessage) errorMessage.hidden = true;
        if (emptyMessage) emptyMessage.hidden = true;

        try {
            const response = await fetch(
                `${API_BASE_URL}/public/nbmc/jobs/`
            );

            if (!response.ok) {
                throw new Error(`Server returned ${response.status}`);
            }

            const payload = await response.json();

            if (!Array.isArray(payload.items)) {
                throw new Error("Invalid jobs response from server");
            }

            allJobs = payload.items;

            if (loadingMessage) loadingMessage.hidden = true;

            updateFilters();
            filterJobs();

        } catch (error) {
            console.error("NBMC Careers API error:", error);

            jobsList.replaceChildren();

            if (loadingMessage) loadingMessage.hidden = true;
            if (emptyMessage) emptyMessage.hidden = true;
            if (errorMessage) errorMessage.hidden = false;
        }
    }

    loadJobs();

})();

/* =========================================
   CONTACT HERO — CURSOR-SENSITIVE BACKGROUND
========================================= */

(() => {
    const hero = document.querySelector(".contact-page-hero");
    const atmosphere = hero?.querySelector(".contact-hero-atmosphere");

    if (!hero || !atmosphere) return;

    const finePointer = window.matchMedia(
        "(hover: hover) and (pointer: fine)"
    ).matches;

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!finePointer || reducedMotion) return;

    let targetX = 50;
    let targetY = 50;
    let currentX = 50;
    let currentY = 50;
    let frameId = null;

    function animateBackground() {
        currentX += (targetX - currentX) * 0.08;
        currentY += (targetY - currentY) * 0.08;

        atmosphere.style.setProperty(
            "--contact-pointer-x",
            `${currentX}%`
        );

        atmosphere.style.setProperty(
            "--contact-pointer-y",
            `${currentY}%`
        );

        const distance =
            Math.abs(targetX - currentX) +
            Math.abs(targetY - currentY);

        if (distance > 0.08) {
            frameId = requestAnimationFrame(animateBackground);
        } else {
            frameId = null;
        }
    }

    function moveBackground(event) {
        const rect = hero.getBoundingClientRect();

        targetX = ((event.clientX - rect.left) / rect.width) * 100;
        targetY = ((event.clientY - rect.top) / rect.height) * 100;

        if (frameId === null) {
            frameId = requestAnimationFrame(animateBackground);
        }
    }

    function resetBackground() {
        targetX = 50;
        targetY = 50;

        if (frameId === null) {
            frameId = requestAnimationFrame(animateBackground);
        }
    }

    hero.addEventListener("pointermove", moveBackground, {
        passive: true
    });

    hero.addEventListener("pointerleave", resetBackground);
})();

/* =========================================
   CONTACT ENQUIRY — CURSOR-FOLLOWING GLOW
   Matches the smooth Careers spotlight
========================================= */

(() => {
    const section = document.querySelector(".contact-enquiry");
    if (!section) return;

    const isDesktop = window.matchMedia(
        "(hover: hover) and (pointer: fine)"
    ).matches;

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!isDesktop || reducedMotion) return;

    const glow = document.createElement("div");
    glow.className = "contact-enquiry-cursor-glow";
    glow.setAttribute("aria-hidden", "true");
    section.prepend(glow);

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let animationId = null;
    let isActive = false;

    section.addEventListener("pointermove", (event) => {
        const rect = section.getBoundingClientRect();

        targetX = event.clientX - rect.left;
        targetY = event.clientY - rect.top;

        if (!isActive) {
            currentX = targetX;
            currentY = targetY;
            isActive = true;
        }

        if (animationId === null) {
            animationId = requestAnimationFrame(animateGlow);
        }
    }, { passive: true });

    function animateGlow() {
        currentX += (targetX - currentX) * 0.12;
        currentY += (targetY - currentY) * 0.12;

        glow.style.transform =
            `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;

        const distance =
            Math.abs(targetX - currentX) +
            Math.abs(targetY - currentY);

        if (distance > 0.5) {
            animationId = requestAnimationFrame(animateGlow);
        } else {
            animationId = null;
        }
    }

    section.addEventListener("pointerleave", () => {
        glow.style.opacity = "0";
        isActive = false;
    });

    section.addEventListener("pointerenter", () => {
        glow.style.opacity = "1";
    });
})();

/* =========================================
   CONTACT OPTIONS — HORIZONTAL REORDERING
========================================= */

(() => {
    const grid = document.querySelector(".contact-options-grid");
    if (!grid) return;

    const items = [...grid.querySelectorAll(".contact-option")];
    if (items.length !== 4) return;

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    let drag = null;
    let suppressNextClick = false;

    function setOrder() {
        items.forEach((item, index) => {
            item.style.setProperty("--widget-order", index);
        });
    }

    function getSlotCenter(index) {
        const gridRect = grid.getBoundingClientRect();
        const slotWidth = gridRect.width / items.length;
        return gridRect.left + slotWidth * (index + 0.5);
    }

    function animateReorder(update) {
        const before = items.map(item => item.getBoundingClientRect().left);

        update();
        setOrder();

        if (reducedMotion) return;

        items.forEach((item, index) => {
            const after = item.getBoundingClientRect().left;
            const delta = before[index] - after;

            if (Math.abs(delta) < 1) return;

            item.style.transition = "none";
            item.style.transform = `translateX(${delta}px)`;
        });

        requestAnimationFrame(() => {
            items.forEach(item => {
                if (item !== drag?.item) {
                    item.style.transition = "";
                    item.style.transform = "";
                }
            });
        });
    }

    function swapTo(targetIndex) {
        const currentIndex = items.indexOf(drag.item);
        if (targetIndex === currentIndex) return;

        animateReorder(() => {
            const [movingItem] = items.splice(currentIndex, 1);
            items.splice(targetIndex, 0, movingItem);
        });
    }

    items.forEach(item => {
        item.addEventListener("dragstart", event => event.preventDefault());

        item.addEventListener("pointerdown", event => {
            if (event.button !== 0 || drag) return;

            drag = {
                item,
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                moved: false
            };
        });

        item.addEventListener("pointermove", event => {
            if (!drag || drag.item !== item || drag.pointerId !== event.pointerId) {
                return;
            }

            const dx = event.clientX - drag.startX;
            const dy = event.clientY - drag.startY;

            if (!drag.moved) {
                if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;

                drag.moved = true;
                item.classList.add("is-dragging");
                item.setPointerCapture(event.pointerId);
                item.querySelector(".option-icon").style.animationPlayState = "paused";
            }

            event.preventDefault();

            const currentIndex = items.indexOf(item);
            const gridRect = grid.getBoundingClientRect();
            const slotWidth = gridRect.width / items.length;
            const targetIndex = Math.max(
                0,
                Math.min(
                    items.length - 1,
                    Math.floor((event.clientX - gridRect.left) / slotWidth)
                )
            );

            swapTo(targetIndex);

            const slotCenter = getSlotCenter(items.indexOf(item));
            item.style.transform = `translateX(${event.clientX - slotCenter}px)`;
        });

        function finishDrag(event) {
            if (!drag || drag.item !== item || drag.pointerId !== event.pointerId) {
                return;
            }

            const didMove = drag.moved;

            item.classList.remove("is-dragging");
            item.style.transition = "";
            item.style.transform = "";
            item.querySelector(".option-icon").style.animationPlayState = "";

            if (didMove) {
                suppressNextClick = true;
                window.setTimeout(() => {
                    suppressNextClick = false;
                }, 0);
            }

            drag = null;
        }

        item.addEventListener("pointerup", finishDrag);
        item.addEventListener("pointercancel", finishDrag);

        item.addEventListener("click", event => {
            if (!suppressNextClick) return;
            event.preventDefault();
            event.stopPropagation();
            suppressNextClick = false;
        }, true);

        item.addEventListener("keydown", event => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

            event.preventDefault();

            const currentIndex = items.indexOf(item);
            const nextIndex = event.key === "ArrowLeft"
                ? Math.max(0, currentIndex - 1)
                : Math.min(items.length - 1, currentIndex + 1);

            if (nextIndex === currentIndex) return;

            animateReorder(() => {
                const [movingItem] = items.splice(currentIndex, 1);
                items.splice(nextIndex, 0, movingItem);
            });
        });

        item.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight");
        item.setAttribute(
            "title",
            "Drag horizontally to reorder, or use the left and right arrow keys"
        );
    });

    setOrder();
})();

// Mobile number: allow only 10 digits
document.addEventListener("input", function (event) {
    if (event.target.id === "phone") {
        event.target.value = event.target.value
            .replace(/\D/g, "")
            .slice(0, 10);
    }
});

/* =========================================================
   NBMC — CONTACT ENQUIRY FORM SUBMISSION
========================================================= */

(() => {
    const form = document.querySelector("#nbmc-enquiry-form");

    if (!form) return;

    const API_BASE_URL = "https://talentdesk-snic.onrender.com";

    const submitButton = form.querySelector(".enquiry-submit");
    const buttonText = submitButton.querySelector("span:first-child");

    // Create an accessible response message.
    const responseMessage = document.createElement("p");
    responseMessage.className = "enquiry-response";
    responseMessage.setAttribute("role", "status");
    responseMessage.setAttribute("aria-live", "polite");

    submitButton.insertAdjacentElement("afterend", responseMessage);

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (!form.reportValidity()) return;

        const formData = new FormData(form);

        const enquiry = {
            name: formData.get("name").trim(),
            email: formData.get("email").trim(),
            organisation: formData.get("organisation").trim() || null,
            category: formData.get("category"),
            message: formData.get("message").trim(),
        };

        submitButton.disabled = true;
        buttonText.textContent = "Sending...";
        responseMessage.textContent = "";
        responseMessage.className = "enquiry-response";

        try {
            const response = await fetch(
                `${API_BASE_URL}/public/nbmc/enquiries/`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(enquiry),
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.detail || "Unable to submit your enquiry."
                );
            }

            form.reset();

            responseMessage.textContent =
                "Thank you! Your enquiry has been submitted successfully.";

            responseMessage.classList.add("success");

        } catch (error) {
            console.error("Enquiry submission error:", error);

            responseMessage.textContent =
                error.message || "Something went wrong. Please try again.";

            responseMessage.classList.add("error");

        } finally {
            submitButton.disabled = false;
            buttonText.textContent = "Send enquiry";
        }
    });
})();
/* =========================================================
   PAGE TRANSITION (logo curtain between pages)
   Leaving: intercept internal links, play the curtain, then
   navigate. Arriving: the head script already set .pt-enter
   before first paint; here we just clean it up.
========================================================= */
(() => {
    "use strict";
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    /* arrival: drop the enter state once the sheet has passed */
    if (root.classList.contains("pt-enter")) {
        setTimeout(() => root.classList.remove("pt-enter"), 420);
    }
    /* back/forward cache restores a frozen page: never leave a curtain stuck */
    window.addEventListener("pageshow", (e) => {
        if (e.persisted) root.classList.remove("pt-enter", "pt-exit");
    });

    let leaving = false;
    document.addEventListener("click", (e) => {
        if (leaving || reduce.matches) return;
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const a = e.target.closest("a[href]");
        if (!a) return;
        const target = a.getAttribute("target");
        if ((target && target !== "_self") || a.hasAttribute("download")) return;
        const href = (a.getAttribute("href") || "").trim();
        if (!href || href.charAt(0) === "#" || /^(mailto|tel|javascript):/i.test(href)) return;
        let url;
        try { url = new URL(a.href, location.href); } catch (err) { return; }
        if (url.origin !== location.origin) return;
        /* in-page anchor on the same document: let the browser handle it */
        if (url.pathname === location.pathname && url.search === location.search && url.hash) return;

        e.preventDefault();
        leaving = true;
        try { sessionStorage.setItem("nbmc-pt", "1"); } catch (err) {}
        root.classList.add("pt-exit");
        setTimeout(() => { window.location.href = a.href; }, 260);
    }, true);
})();

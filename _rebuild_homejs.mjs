import { writeFileSync } from 'node:fs';

const out = `/* =========================================================
   NBMC — HOMEPAGE INTERACTION LAYER (homepage-only)
   ---------------------------------------------------------
   Loaded ONLY by index.html, after script.js.
   Modules:
     1. Page progress (transform-based)
     2. Scroll reveal (.motion-* / .word-highlight -> .is-in)
     3. Hero: cursor spotlight + scroll-out parallax
     4. India map: interactive focus points + tooltip (no external geo deps)
     5. Generic scroll-scrubbed word reveal
     6. Card spotlight + values tilt
     7. Magnetic buttons
     8. Section locator
   All scroll work runs in ONE rAF-throttled loop.
   Respects prefers-reduced-motion.
========================================================= */

(() => {
  "use strict";

  const body = document.body;
  if (!body.classList.contains("page-home")) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));

  /* Shared scroll loop */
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

  /* 1. PAGE PROGRESS */
  const progressBar = document.getElementById("page-progress");
  let pageProgress = 0;
  scrollJobs.push((y, vh) => {
    const scrollable = document.documentElement.scrollHeight - vh;
    pageProgress = scrollable > 0 ? clamp(y / scrollable) : 0;
    if (progressBar) progressBar.style.setProperty("--progress", pageProgress.toFixed(4));
  });

  /* 2. SCROLL REVEAL */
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

  /* 3. HERO spotlight + parallax */
  const hero = document.querySelector(".hero");
  if (hero) {
    if (finePointer && !reduceMotion) {
      const spotlight = document.createElement("div");
      spotlight.className = "hero-spotlight";
      spotlight.setAttribute("aria-hidden", "true");
      const heroInner = hero.querySelector(".hero-inner");
      if (heroInner) hero.insertBefore(spotlight, heroInner);
      let raf = null;
      let sx = 0, sy = 0;
      hero.addEventListener("pointermove", (event) => {
        const rect = hero.getBoundingClientRect();
        sx = event.clientX - rect.left;
        sy = event.clientY - rect.top;
        hero.classList.add("is-pointer-in");
        if (raf !== null) return;
        raf = requestAnimationFrame(() => {
          spotlight.style.setProperty("--spot-x", sx + "px");
          spotlight.style.setProperty("--spot-y", sy + "px");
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
        if (Math.abs(out - lastOut) < 0.001) return;
        lastOut = out;
        hero.style.setProperty("--hero-out", out.toFixed(4));
      });
    }
  }

  /* Helper: wrap words */
  function splitWords(target, accentWord) {
    const accent = (accentWord || "").toLowerCase();
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    textNodes.forEach((node) => {
      const parts = node.textContent.split(/(\\s+)/);
      const frag = document.createDocumentFragment();
      parts.forEach((part) => {
        if (!part) return;
        if (/^\\s+$/.test(part)) {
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
    return Array.from(target.querySelectorAll(".scrub-word"));
  }

  /* 4. INDIA MAP interactions */
  (function initIndiaMap() {
    const section = document.querySelector(".india-map-section");
    if (!section) return;
    const points = Array.from(section.querySelectorAll(".india-point"));
    const tooltip = section.querySelector("#indiaTooltip");
    if (!tooltip || points.length === 0) return;
    const ttTitle = tooltip.querySelector(".india-tt-title");
    const ttDesc = tooltip.querySelector(".india-tt-desc");
    const stage = section.querySelector(".india-map-stage");

    function showTip(pt) {
      const title = pt.getAttribute("data-title") || "";
      const desc = pt.getAttribute("data-desc") || "";
      if (ttTitle) ttTitle.textContent = title;
      if (ttDesc) ttDesc.textContent = desc;
      tooltip.setAttribute("aria-hidden", "false");
      tooltip.classList.add("is-visible");
      // position near point
      if (stage && pt.querySelector("circle")) {
        const svg = section.querySelector(".india-svg");
        if (!svg) return;
        const c = pt.querySelector(".india-dot");
        const cx = parseFloat(c.getAttribute("cx") || "0");
        const cy = parseFloat(c.getAttribute("cy") || "0");
        const vb = svg.viewBox.baseVal;
        const stageRect = stage.getBoundingClientRect();
        const px = (cx / vb.width) * stageRect.width;
        const py = (cy / vb.height) * stageRect.height;
        tooltip.style.left = px + "px";
        tooltip.style.top = py + "px";
      }
    }
    function hideTip() {
      tooltip.setAttribute("aria-hidden", "true");
      tooltip.classList.remove("is-visible");
    }

    points.forEach((pt) => {
      pt.addEventListener("mouseenter", () => showTip(pt));
      pt.addEventListener("mouseleave", hideTip);
      pt.addEventListener("focus", () => showTip(pt));
      pt.addEventListener("blur", hideTip);
      pt.addEventListener("click", () => {
        if (tooltip.classList.contains("is-visible")) hideTip();
        else showTip(pt);
      });
    });
  })();

  /* 5. GENERIC SCRUB WORD REVEAL */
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
      const start = vh * 0.88;
      const end = vh * 0.40;
      const progress = clamp((start - rect.top) / (start - end));
      const lit = Math.round(progress * words.length);
      if (lit === lastLit) return;
      lastLit = lit;
      words.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
    });
  });

  /* 6. CARD SPOTLIGHT + TILT */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll(".capability-row, .value-card, .story-coda .intro-statement, .analytics-stat-card").forEach((card) => {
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
      let px = 0, py = 0;
      card.addEventListener("pointermove", (event) => {
        const rect = card.getBoundingClientRect();
        px = event.clientX - rect.left;
        py = event.clientY - rect.top;
        if (raf !== null) return;
        raf = requestAnimationFrame(() => {
          card.style.setProperty("--spot-x", px + "px");
          card.style.setProperty("--spot-y", py + "px");
          if (tilt && rect.width > 0 && rect.height > 0) {
            const nx = clamp(px / rect.width);
            const ny = clamp(py / rect.height);
            const rx = (ny - 0.5) * -tiltStrength;
            const ry = (nx - 0.5) * tiltStrength;
            card.style.setProperty("--tilt-x", rx.toFixed(2) + "deg");
            card.style.setProperty("--tilt-y", ry.toFixed(2) + "deg");
            card.classList.add("is-tilting");
          }
          raf = null;
        });
      }, { passive: true });
      card.addEventListener("pointerleave", () => {
        if (raf !== null) { cancelAnimationFrame(raf); raf = null; }
        card.classList.remove("is-tilting");
        card.style.removeProperty("--tilt-x");
        card.style.removeProperty("--tilt-y");
        card.style.removeProperty("--spot-x");
        card.style.removeProperty("--spot-y");
      });
    });
  }

  /* 7. MAGNETIC BUTTONS */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll("[data-magnetic]").forEach((el) => {
      const strength = parseFloat(el.dataset.magnetic) || 0.3;
      el.addEventListener("pointermove", (event) => {
        const rect = el.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        el.classList.add("is-magnet-active");
        el.style.setProperty("--mag-x", (dx * strength).toFixed(1) + "px");
        el.style.setProperty("--mag-y", (dy * strength).toFixed(1) + "px");
      }, { passive: true });
      el.addEventListener("pointerleave", () => {
        el.classList.remove("is-magnet-active");
        el.style.setProperty("--mag-x", "0px");
        el.style.setProperty("--mag-y", "0px");
      });
    });
  }

  /* 8. SECTION LOCATOR */
  const locator = document.querySelector(".section-locator");
  const locatorLabel = locator?.querySelector(".section-locator-label");
  const locatorBar = locator?.querySelector(".section-locator-bar");
  const locatedSections = Array.from(document.querySelectorAll("[data-locator]"));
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
      const footer = document.querySelector(".footer");
      const footerIn = footer ? footer.getBoundingClientRect().top < vh - 20 : false;
      const show = Boolean(active) && y > vh * 0.6 && !footerIn;
      locator.classList.toggle("is-visible", show);
      if (locatorBar) locatorBar.style.setProperty("--progress", pageProgress.toFixed(4));
      const label = active ? active.dataset.locator : "";
      if (!label || label === current) return;
      current = label;
      if (reduceMotion) { locatorLabel.textContent = label; return; }
      clearTimeout(swapTimer);
      locatorLabel.classList.add("is-swapping");
      swapTimer = setTimeout(() => {
        locatorLabel.textContent = label;
        locatorLabel.classList.remove("is-swapping");
      }, 220);
    });
  }

  /* 9. CAPABILITIES TRANSITION */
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
        const start = vh * 0.92;
        const end = vh * 0.28;
        const progress = clamp((start - rect.top) / (start - end));
        const remaining = 1 - progress;
        capabilitiesSection.style.setProperty("--cap-progress", progress.toFixed(4));
        capabilitiesSection.style.setProperty("--cap-rise", (remaining * 16).toFixed(2) + "px");
        capabilitiesSection.style.setProperty("--cap-clip", (remaining * 38).toFixed(2) + "px");
        capabilitiesSection.style.setProperty("--cap-round", (remaining * 30).toFixed(2) + "px");
      });
    }
  }

  /* INIT */
  window.addEventListener("scroll", requestScrollJobs, { passive: true });
  window.addEventListener("resize", requestScrollJobs, { passive: true });
  document.fonts?.ready?.then(requestScrollJobs);
  runScrollJobs();
})();

/* ROTATING HEADLINE */
(() => {
  "use strict";
  const headline = document.querySelector("#nbmc-rotating-headline .rotating-headline-text");
  const accessibleText = document.getElementById("nbmc-headline-accessible");
  if (!headline) return;
  const phrases = ["What We Do", "What We Build", "Where We Work", "What We Stand For"];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let currentIndex = 0;
  let timer = null;
  let active = true;
  const makeCharacters = (phrase) => {
    headline.replaceChildren();
    const chars = Array.from(phrase).map((character) => {
      const span = document.createElement("span");
      span.className = "headline-char";
      span.textContent = character === " " ? "\\u00A0" : character;
      span.setAttribute("aria-hidden", "true");
      headline.appendChild(span);
      return span;
    });
    return chars;
  };
  const revealFromCentre = (chars) => {
    const middle = (chars.length - 1) / 2;
    const order = chars.map((char, index) => ({ char, distance: Math.abs(index - middle) })).sort((a, b) => a.distance - b.distance);
    order.forEach((item, index) => {
      setTimeout(() => { if (active) item.char.classList.add("is-visible"); }, index * 32);
    });
  };
  const showPhrase = (index) => {
    const phrase = phrases[index];
    const chars = makeCharacters(phrase);
    if (accessibleText) accessibleText.textContent = phrase;
    revealFromCentre(chars);
  };
  const transitionPhrase = () => {
    if (!active) return;
    const oldChars = headline.querySelectorAll(".headline-char");
    oldChars.forEach((char, index) => {
      setTimeout(() => { char.classList.remove("is-visible"); char.classList.add("is-exiting"); }, index * 12);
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
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { active = false; clearInterval(timer); }
    else { active = true; showPhrase(currentIndex); timer = setInterval(transitionPhrase, 3600); }
  });
})();

/* CAPABILITIES spectrum hover */
(() => {
  "use strict";
  const section = document.querySelector("#capabilities");
  if (!section) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (reduceMotion || !finePointer) return;
  let raf = null;
  let targetX = 0, targetY = 0;
  section.addEventListener("pointermove", (event) => {
    const rect = section.getBoundingClientRect();
    const relativeX = (event.clientX - rect.left) / rect.width - 0.5;
    const relativeY = (event.clientY - rect.top) / rect.height - 0.5;
    targetX = relativeX * 30;
    targetY = relativeY * 22;
    if (raf !== null) return;
    raf = requestAnimationFrame(() => {
      section.style.setProperty("--spectrum-dx", targetX.toFixed(2) + "px");
      section.style.setProperty("--spectrum-dy", targetY.toFixed(2) + "px");
      raf = null;
    });
  }, { passive: true });
  section.addEventListener("pointerleave", () => {
    section.style.setProperty("--spectrum-dx", "0px");
    section.style.setProperty("--spectrum-dy", "0px");
  });
})();
`;

writeFileSync('E:/NBMC/Coding_one/Nbmc website 01/home.js', out, 'utf8');
console.log('done');

/* Analytics & visualisation page — page-specific behavior */
(() => {
  "use strict";

  // Scroll reveal for the Analytics preview section (same behavior as home.js).
  const revealTargets = document.querySelectorAll(
    ".motion-reveal, .motion-reveal-left, .motion-reveal-right, .motion-reveal-scale, .motion-stagger, .word-highlight"
  );

  if (!revealTargets.length) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealTargets.forEach((el) => el.classList.add("is-in"));
    return;
  }

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -35px 0px" }
  );

  revealTargets.forEach((el) => revealObserver.observe(el));
})();

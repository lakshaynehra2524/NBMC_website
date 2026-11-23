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

// Vanta Globe: replaces the old decorative circles in the hero.
let vantaEffect = null;
const globeElement = document.querySelector("#vanta-globe");

function initVantaGlobe() {
  if (!globeElement || !window.VANTA || !window.VANTA.GLOBE || vantaEffect) return;

  vantaEffect = window.VANTA.GLOBE({
    el: globeElement,
    mouseControls: true,
    touchControls: true,
    gyroControls: false,
    minHeight: 200.00,
    minWidth: 200.00,
    scale: 1.00,
    scaleMobile: 0.85,
    color: 0xe43636,
    color2: 0xff5100,
    // Match the hero's cream background so the canvas blends in.
    backgroundColor: 0xf6efd2,
    size: 0.85
  });
}

// CDN scripts are loaded before this file; guard against load failures.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initVantaGlobe);
} else {
  initVantaGlobe();
}

// Keep the WebGL effect from consuming resources when the page is hidden.
document.addEventListener("visibilitychange", () => {
  if (!vantaEffect) return;
  if (document.hidden && typeof vantaEffect.pause === "function") vantaEffect.pause();
  else if (!document.hidden && typeof vantaEffect.play === "function") vantaEffect.play();
});
window.addEventListener("beforeunload", () => {
  if (vantaEffect && typeof vantaEffect.destroy === "function") vantaEffect.destroy();
});

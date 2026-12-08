/* =========================================================
   NBMC — HOMEPAGE INTERACTION LAYER (homepage-only)
   Interactive atlas loaded from assets/nbmc-atlas-data.json
========================================================= */

(() => {
  "use strict";

  const body = document.body;
  if (!body.classList.contains("page-home")) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));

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

  const progressBar = document.getElementById("page-progress");
  scrollJobs.push((y, vh) => {
    const scrollable = document.documentElement.scrollHeight - vh;
    const pageProgress = scrollable > 0 ? clamp(y / scrollable) : 0;
    if (progressBar) progressBar.style.setProperty("--progress", pageProgress.toFixed(4));
  });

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
    return Array.from(target.querySelectorAll(".scrub-word"));
  }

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
      if (locatorBar) {
        const scrollable = document.documentElement.scrollHeight - vh;
        const pageProgress = scrollable > 0 ? clamp(y / scrollable) : 0;
        locatorBar.style.setProperty("--progress", pageProgress.toFixed(4));
      }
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

  const capabilitiesSection = document.querySelector(".capabilities");
  if (capabilitiesSection) {
    if (!reduceMotion) {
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

  window.addEventListener("scroll", requestScrollJobs, { passive: true });
  window.addEventListener("resize", requestScrollJobs, { passive: true });
  document.fonts?.ready?.then(requestScrollJobs);
  runScrollJobs();

  /* ----- NBMC Atlas (from compiled data JSON) ----- */
  (async function initAtlas() {
    const svg = document.getElementById("nbmcAtlasSvg");
    if (!svg) return;
    const tip = document.getElementById("nbmcAtlasTip");
    const kSeats = document.getElementById("nbmc-atlas-k-seats");
    const kLead = document.getElementById("nbmc-atlas-k-lead");
    const kWon = document.getElementById("nbmc-atlas-k-won");
    const natbar = document.getElementById("nbmcAtlasNatbar");
    const legendEl = document.getElementById("nbmcAtlasLegend");
    const pTitle = document.getElementById("nbmcAtlasPTitle");
    const pSub = document.getElementById("nbmcAtlasPSub");
    const rowsEl = document.getElementById("nbmcAtlasRows");
    const searchEl = document.getElementById("nbmcAtlasSearch");
    const yearBtns = Array.from(document.querySelectorAll(".nbmc-atlas-year-btn"));

    let D;
    try {
      const res = await fetch("assets/nbmc-atlas-data.json", { cache: "force-cache" });
      if (!res.ok) throw new Error("fetch failed");
      D = await res.json();
    } catch (e) {
      if (pTitle) pTitle.textContent = "Atlas unavailable";
      if (pSub) pSub.textContent = "Could not load the compiled atlas data file (assets/nbmc-atlas-data.json).";
      return;
    }

    let year = (D.years && D.years.length) ? D.years[D.years.length - 1] : "2024";
    let sel = null;
    let focusParty = null;

    function col(p) {
      return (D.colors && D.colors[p]) || "#8C96A6";
    }
    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }
    function st(slug) {
      return (D.states || []).find((x) => x.slug === slug);
    }
    function yr(slug, y) {
      const s = st(slug);
      return s && s.years && s.years[y];
    }

    yearBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        year = btn.getAttribute("data-atlas-year") || year;
        yearBtns.forEach((b) => {
          const on = b.getAttribute("data-atlas-year") === year;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", String(on));
        });
        render();
      });
    });

    function renderRows(list) {
      if (!rowsEl) return;
      if (!list.length) {
        rowsEl.innerHTML = '<li class="nbmc-atlas-empty">No match.</li>';
        return;
      }
      rowsEl.innerHTML = list.map((p) => {
        const w = p.y && p.y[year];
        if (!w) return "";
        const cname = (p.c && p.c[year]) || "";
        return `<li><div><span class="nm">${esc(p.s)}</span>${cname ? `<span class="cd">${esc(cname)}</span>` : ""}</div><span class="pt"><i style="background:${col(w)}"></i><span class="party-label" style="color:${col(w)}">${esc(w)}</span></span></li>`;
      }).join("");
    }

    function showIndia() {
      sel = null;
      let tot = 0;
      Object.keys(D.geo || {}).forEach((slug) => {
        const r = yr(slug, year);
        if (r && r.total) tot += r.total;
      });
      if (pTitle) pTitle.textContent = "India · " + year;
      if (pSub) pSub.textContent = tot + " seats in mapped layer for " + year + ". Hover a state, or search a constituency.";
      const list = (D.states || []).slice().sort((a, b) => {
        const ra = a.years && a.years[year];
        const rb = b.years && b.years[year];
        return (rb && rb.total ? rb.total : 0) - (ra && ra.total ? ra.total : 0);
      });
      if (rowsEl) {
        rowsEl.innerHTML = list.map((s0) => {
          const r = s0.years && s0.years[year];
          if (!r || !r.total) return "";
          return `<li><button type="button" data-slug="${esc(s0.slug)}"><span class="nm">${esc(s0.name)}</span><span class="pt"><i style="background:${col(r.winner)}"></i><span class="party-label" style="color:${col(r.winner)}">${esc(r.winner)}</span> ${r.winnerSeats}<span style="color:var(--muted);font-weight:400;">/${r.total}</span></span></button></li>`;
        }).join("");
      }
    }

    function showState(slug, scroll) {
      sel = slug;
      const s0 = st(slug);
      const r = yr(slug, year);
      if (!s0) return;
      if (pTitle) pTitle.textContent = s0.name;
      if (!r || !r.total) {
        if (pSub) pSub.textContent = "No result in " + year + " for this entry.";
        if (rowsEl) rowsEl.innerHTML = "";
        return;
      }
      const ru = r.parties && r.parties[1];
      if (pSub) {
        pSub.innerHTML = `<b style="color:${col(r.winner)}">${esc(r.winner)}</b> won ${r.winnerSeats} of ${r.total} seats in ${year}${ru ? " · runner-up " + `<span class="party-label" style="color:${col(ru[0])}">${esc(ru[0])}</span>` + " " + ru[1] : ""}`;
      }
      const list = (D.pcs || []).filter((p) => p.st === slug && p.y && p.y[year]).sort((a, b) => (a.s || "").localeCompare(b.s || ""));
      renderRows(list);
      if (scroll) {
        document.querySelector(".nbmc-atlas-panel")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
      }
    }

    function tipFor(slug) {
      const s0 = st(slug), r = yr(slug, year);
      if (!s0 || !r || !r.total) return "";
      return `<b>${esc(s0.name)}</b><br><span class="nbmc-tip-dot" style="background:${col(r.winner)}"></span>${esc(r.winner)} won ${r.winnerSeats} of ${r.total} (${year})<br><span style="opacity:.85">Click to list seats</span>`;
    }
    function showTip(e, slug) {
      if (!tip || !tipFor(slug)) { if (tip) tip.hidden = true; return; }
      tip.innerHTML = tipFor(slug);
      tip.hidden = false;
      const card = document.getElementById("nbmcAtlasMapCard");
      if (!card) return;
      const box = card.getBoundingClientRect();
      let x = e.clientX - box.left + 14;
      let y = e.clientY - box.top + 14;
      if (x > box.width - 270) x -= 290;
      if (y > box.height - 90) y -= 100;
      tip.style.left = x + "px";
      tip.style.top = y + "px";
    }

    function render() {
      const nat = {};
      let total = 0;
      Object.keys(D.geo || {}).forEach((slug) => {
        const r = yr(slug, year);
        if (!r || !r.total) return;
        total += r.total;
        (r.parties || []).forEach((p) => { nat[p[0]] = (nat[p[0]] || 0) + p[1]; });
      });
      const ranking = Object.keys(nat).sort((a, b) => nat[b] - nat[a]);
      if (kSeats) kSeats.textContent = String(total || "—");
      if (kLead) {
        kLead.textContent = ranking[0] || "—";
        kLead.style.color = ranking[0] ? col(ranking[0]) : "";
      }
      if (kWon) kWon.textContent = ranking[0] ? String(nat[ranking[0]]) : "—";
      if (natbar) {
        natbar.innerHTML = ranking.slice(0, 8).map((p) => `<i style="flex:${nat[p]};background:${col(p)}" title="${esc(p)} ${nat[p]}"></i>`).join("");
      }
      if (legendEl) {
        const chips = ranking.slice(0, 10).map((p) =>
          `<button type="button" class="nbmc-atlas-chip${focusParty === p ? " is-on" : ""}" data-ap="${esc(p)}" aria-pressed="${focusParty === p}"><i style="background:${col(p)}"></i><span class="party-label" style="color:${col(p)}">${esc(p)}</span> <b>${nat[p]}</b></button>`
        ).join("");
        const more = ranking.length > 10 ? `<span class="nbmc-atlas-chip" style="cursor:default">+${ranking.length - 10} more</span>` : "";
        legendEl.innerHTML = chips + more;
      }

      let h = "";
      Object.keys(D.geo || {}).forEach((slug) => {
        const r = yr(slug, year);
        const p = r && r.winner;
        const dim = focusParty && p !== focusParty ? " is-dim" : "";
        const name = (st(slug) && st(slug).name) || slug;
        const label = p ? `${name}: ${p} won ${r.winnerSeats} of ${r.total} seats` : `${name}: no result`;
        h += `<path class="nbmc-atlas-st${dim}" data-slug="${esc(slug)}" tabindex="0" role="button" d="${D.geo[slug]}" fill="${p ? col(p) : "#E4E2DB"}" aria-label="${esc(label)}"/>`;
      });
      svg.innerHTML = h;

      if (sel) showState(sel, false);
      else showIndia();
    }

    svg.addEventListener("mousemove", (e) => {
      const path = e.target.closest("path.nbmc-atlas-st");
      if (!path) { if (tip) tip.hidden = true; return; }
      showTip(e, path.getAttribute("data-slug"));
    });
    svg.addEventListener("mouseleave", () => { if (tip) tip.hidden = true; });
    svg.addEventListener("focusin", (e) => {
      const path = e.target.closest("path.nbmc-atlas-st");
      if (!path) return;
      const b = path.getBoundingClientRect();
      const box = document.getElementById("nbmcAtlasMapCard");
      const br = box ? box.getBoundingClientRect() : b;
      showTip({ clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 }, path.getAttribute("data-slug"));
    });
    svg.addEventListener("focusout", () => { if (tip) tip.hidden = true; });
    svg.addEventListener("click", (e) => {
      const path = e.target.closest("path.nbmc-atlas-st");
      if (path) { sel = path.getAttribute("data-slug"); showState(sel, true); }
    });
    svg.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.closest("path.nbmc-atlas-st")) {
        e.preventDefault();
        sel = e.target.getAttribute("data-slug");
        showState(sel, true);
      }
    });

    if (legendEl) {
      legendEl.addEventListener("click", (e) => {
        const c = e.target.closest(".nbmc-atlas-chip");
        if (!c || !c.getAttribute("data-ap")) return;
        const p = c.getAttribute("data-ap");
        focusParty = focusParty === p ? null : p;
        render();
      });
    }
    if (rowsEl) {
      rowsEl.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-slug]");
        if (b) showState(b.getAttribute("data-slug"), false);
      });
    }
    if (searchEl) {
      searchEl.addEventListener("input", () => {
        const v = searchEl.value.trim().toLowerCase();
        if (!v) { sel ? showState(sel, false) : showIndia(); return; }
        const list = (D.pcs || []).filter((p) => ((p.s || "") + " " + (p.st || "")).toLowerCase().includes(v));
        if (pTitle) pTitle.textContent = "Search";
        if (pSub) pSub.textContent = list.length + (list.length === 1 ? " seat" : " seats") + ' matching “' + searchEl.value.trim() + '”';
        if (!rowsEl) return;
        rowsEl.innerHTML = list.slice(0, 60).map((p) => {
          const w = p.y && p.y[year];
          const stateName = (D.states || []).find((s0) => s0.slug === p.st)?.name || p.st || "";
          return `<li><div><span class="nm">${esc(p.s)}</span><span class="cd">${esc(stateName)}${w ? " · " + esc(w) : " · no " + year + " result"}</span></div>${w ? `<span class="pt"><i style="background:${col(w)}"></i><span class="party-label" style="color:${col(w)}">${esc(w)}</span></span>` : ""}</li>`;
        }).join("") || '<li class="nbmc-atlas-empty">No match.</li>';
      });
    }

    render();
  })();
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
      span.textContent = character === " " ? "\u00A0" : character;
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

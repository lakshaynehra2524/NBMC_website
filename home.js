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
    const viewBtns = Array.from(document.querySelectorAll(".nbmc-atlas-view-btn"));
    const pcCaption = document.getElementById("nbmcPcCaption");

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
    let view = "state";      // "state" = aggregate Lok Sabha view, "pc" = constituency view
    let pcData = null;
    const pcByKey = new Map();
    let pcSelKey = null;
    let pcPanel = { type: "india" };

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

    viewBtns.forEach((btn) => {
      btn.addEventListener("click", () => { setView(btn.getAttribute("data-atlas-view")); });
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
      placeTip(e, tipFor(slug));
    }
    function placeTip(e, html) {
      if (!tip || !html) { if (tip) tip.hidden = true; return; }
      tip.innerHTML = html;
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

    /* ----- constituency view (543 Lok Sabha seats) ----- */

    async function ensurePcData() {
      if (pcData) return true;
      try {
        const res = await fetch("assets/pc-data.json", { cache: "force-cache" });
        if (!res.ok) throw new Error("pc-data fetch failed");
        pcData = await res.json();
        (pcData.pcs || []).forEach((g) => pcByKey.set(g.st + "|" + g.n, g));
        return true;
      } catch (e) {
        console.warn("Constituency map data unavailable", e);
        return false;
      }
    }
    function pcGeo(p) { return pcByKey.get(p.st + "|" + p.s) || null; }
    function pcMargin(p, y) { const g = pcGeo(p); return g && g.m ? g.m[y] : null; }
    function seatByKey(key) { return (D.pcs || []).find((p) => p.st + "|" + p.s === key) || null; }
    function stateName(slug) { const s0 = st(slug); return (s0 && s0.name) || slug; }

    function fmtK(v) {
      if (v == null) return "–";
      if (v >= 100000) return (v / 100000).toFixed(1).replace(/\.0$/, "") + "L";
      if (v >= 1000) return Math.round(v / 1000) + "k";
      return String(Math.round(v));
    }
    function fmtMargin(m) { return m == null ? "uncontested / no data" : m.toLocaleString("en-IN") + " votes margin"; }

    function clearPcSelection() {
      pcSelKey = null;
      svg.querySelectorAll("path.nbmc-atlas-pc.is-selected").forEach((n) => n.classList.remove("is-selected"));
      svg.classList.remove("has-pc-selection");
    }

    function renderPcView() {
      const counts = {};
      let seats = 0;
      (D.pcs || []).forEach((p) => {
        const w = p.y && p.y[year];
        if (!w) return;
        seats++;
        counts[w] = (counts[w] || 0) + 1;
      });
      const ranking = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
      if (kSeats) kSeats.textContent = String(seats || "—");
      if (kLead) {
        kLead.textContent = ranking[0] || "—";
        kLead.style.color = ranking[0] ? col(ranking[0]) : "";
      }
      if (kWon) kWon.textContent = ranking[0] ? String(counts[ranking[0]]) : "—";

      if (natbar) {
        natbar.innerHTML = ranking.slice(0, 8).map((p) => `<i style="flex:${counts[p]};background:${col(p)}" title="${esc(p)} ${counts[p]}"></i>`).join("");
      }
      if (legendEl) {
        const chips = ranking.slice(0, 10).map((p) =>
          `<button type="button" class="nbmc-atlas-chip${focusParty === p ? " is-on" : ""}" data-ap="${esc(p)}" aria-pressed="${focusParty === p}"><i style="background:${col(p)}"></i><span class="party-label" style="color:${col(p)}">${esc(p)}</span> <b>${counts[p]}</b></button>`
        ).join("");
        const more = ranking.length > 10 ? `<span class="nbmc-atlas-chip" style="cursor:default">+${ranking.length - 10} more</span>` : "";
        legendEl.innerHTML = chips + more;
      }

      let h = "";
      (D.pcs || []).forEach((p) => {
        const g = pcGeo(p);
        if (!g) return;
        const key = p.st + "|" + p.s;
        const w = p.y && p.y[year];
        const m = pcMargin(p, year);
        const fill = w ? col(w) : "#E4E2DB";
        const dim = focusParty && w !== focusParty ? " is-dim" : "";
        const selc = pcSelKey === key ? " is-selected" : "";
        const label = p.s + ", " + stateName(p.st) + (w ? ": " + w + " won" + (m != null ? ", margin " + m : "") : ": no result");
        h += `<path class="nbmc-atlas-pc${dim}${selc}" data-key="${esc(key)}" d="${g.d}" fill="${fill}" tabindex="-1" role="button" aria-label="${esc(label)}"/>`;
      });
      Object.keys(D.geo || {}).forEach((slug) => {
        h += `<path class="nbmc-pc-state" d="${D.geo[slug]}" aria-hidden="true"/>`;
      });
      svg.innerHTML = h;
      svg.classList.toggle("has-pc-selection", Boolean(pcSelKey));

      if (pcCaption) {
        const total = (D.pcs || []).filter((p) => pcGeo(p)).length;
        const matched = (D.pcs || []).filter((p) => pcGeo(p) && p.y && p.y[year]).length;
        pcCaption.textContent = matched + " of " + total + " constituencies matched · " + year;
        pcCaption.hidden = view !== "pc";
      }
      refreshPcPanel();
    }

    function refreshPcPanel() {
      if (pcPanel.type === "pc") showPcDetail(pcPanel.key);
      else if (pcPanel.type === "state") showStatePc(pcPanel.slug);
      else showIndiaPc();
    }

    function showIndiaPc() {
      pcPanel = { type: "india" };
      if (pTitle) pTitle.textContent = "India · " + year;
      if (pSub) pSub.textContent = "543 constituencies · click one on the map, or pick a state to list its seats.";
      if (!rowsEl) return;
      const list = (D.states || []).slice().sort((a, b) => {
        const ra = a.years && a.years[year], rb = b.years && b.years[year];
        return (rb && rb.total ? rb.total : 0) - (ra && ra.total ? ra.total : 0);
      });
      rowsEl.innerHTML = list.map((s0) => {
        const r = s0.years && s0.years[year];
        if (!r || !r.total) return "";
        return `<li><button type="button" data-pcstate="${esc(s0.slug)}"><span class="nm">${esc(s0.name)}</span><span class="pt"><i style="background:${col(r.winner)}"></i><span class="party-label" style="color:${col(r.winner)}">${esc(r.winner)}</span> ${r.winnerSeats}<span style="color:var(--muted);font-weight:400;">/${r.total}</span></span></button></li>`;
      }).join("");
    }

    function showStatePc(slug) {
      pcPanel = { type: "state", slug };
      const list = (D.pcs || []).filter((p) => p.st === slug && p.y && p.y[year]).sort((a, b) => (a.s || "").localeCompare(b.s || ""));
      if (pTitle) pTitle.textContent = stateName(slug);
      if (pSub) pSub.textContent = list.length + " constituencies · click one for details";
      if (!rowsEl) return;
      rowsEl.innerHTML = list.map((p) => {
        const w = p.y[year];
        return `<li><button type="button" data-pckey="${esc(p.st + "|" + p.s)}"><span class="nm">${esc(p.s)}</span><span class="pt"><i style="background:${col(w)}"></i><span class="party-label" style="color:${col(w)}">${esc(w)}</span></span></button></li>`;
      }).join("") || '<li class="nbmc-atlas-empty">No seat in this year.</li>';
    }

    function showPcDetail(key) {
      const p = seatByKey(key);
      if (!p) return;
      pcPanel = { type: "pc", key };
      pcSelKey = key;
      if (pTitle) pTitle.textContent = p.s;
      if (pSub) pSub.textContent = stateName(p.st) + " · Lok Sabha constituency";
      if (rowsEl) {
        const w = p.y && p.y[year];
        const cname = (p.c && p.c[year]) || "";
        const m = pcMargin(p, year);
        let html = "";
        if (w) {
          html += `<li class="nbmc-pc-now"><div><span class="nm" style="color:${col(w)}">${esc(w)} won ${esc(year)}</span><span class="cd">${esc(cname)}${m != null ? " · " + fmtMargin(m) : ""}</span></div><span class="pt"><i style="background:${col(w)}"></i></span></li>`;
        } else {
          html += `<li class="nbmc-pc-now"><div><span class="nm">No result</span><span class="cd">${esc(year)}</span></div></li>`;
        }
        html += (D.years || []).slice().reverse().filter((y) => String(y) !== String(year)).map((y) => {
          const ww = p.y && p.y[y];
          if (!ww) return "";
          const nn = (p.c && p.c[y]) || "";
          const mm = pcMargin(p, y);
          return `<li><div><span class="nm">${esc(y)}</span><span class="cd">${esc(nn)}${mm != null ? " · " + fmtK(mm) + " margin" : ""}</span></div><span class="pt"><i style="background:${col(ww)}"></i><span class="party-label" style="color:${col(ww)}">${esc(ww)}</span></span></li>`;
        }).join("");
        html += `<li class="nbmc-pc-backrow"><button type="button" class="nbmc-pc-back" data-pcback="1">← Back to ${esc(stateName(p.st))}</button></li>`;
        rowsEl.innerHTML = html;
      }
      svg.querySelectorAll("path.nbmc-atlas-pc.is-selected").forEach((n) => n.classList.remove("is-selected"));
      const el = Array.from(svg.querySelectorAll("path.nbmc-atlas-pc")).find((n) => n.getAttribute("data-key") === key);
      if (el) el.classList.add("is-selected");
      svg.classList.add("has-pc-selection");
    }

    function pcTipHtml(key) {
      const p = seatByKey(key);
      if (!p) return "";
      const w = p.y && p.y[year];
      const cname = (p.c && p.c[year]) || "";
      const m = pcMargin(p, year);
      return `<b>${esc(p.s)}</b><br><span style="opacity:.85">${esc(stateName(p.st))}</span><br>` +
        (w ? `<span class="nbmc-tip-dot" style="background:${col(w)}"></span>${esc(w)}${cname ? " · " + esc(cname) : ""}` + (m != null ? `<br><span style="opacity:.85">Margin ${esc(fmtMargin(m))}</span>` : "") : "No result for " + esc(year));
    }

    async function setView(v) {
      if (v !== "state" && v !== "pc") v = "state";
      if (v === view) return;
      if (v === "pc") {
        const ok = await ensurePcData();
        if (!ok) {
          if (pTitle) pTitle.textContent = "Constituency map unavailable";
          if (pSub) pSub.textContent = "Could not load assets/pc-data.json.";
          return;
        }
      }
      view = v;
      viewBtns.forEach((b) => {
        const on = b.getAttribute("data-atlas-view") === view;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      if (pcCaption) pcCaption.hidden = view !== "pc";
      clearPcSelection();
      pcPanel = { type: "india" };
      focusParty = null;
      sel = null;
      if (searchEl) searchEl.value = "";
      svg.setAttribute("aria-label", view === "pc"
        ? "Map of India coloured by Lok Sabha constituency result for the selected year"
        : "Map of India coloured by leading party per state for selected year");
      render();
    }

    /* ----- end constituency view helpers ----- */

    function render() {
      if (view === "pc") { renderPcView(); return; }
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

    /* constituency view interactions (same svg, different layer) */
    svg.addEventListener("mousemove", (e) => {
      const path = e.target.closest("path.nbmc-atlas-pc");
      if (!path) return;
      placeTip(e, pcTipHtml(path.getAttribute("data-key")));
    });
    svg.addEventListener("click", (e) => {
      const path = e.target.closest("path.nbmc-atlas-pc");
      if (path) showPcDetail(path.getAttribute("data-key"));
    });
    svg.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.closest("path.nbmc-atlas-pc")) {
        e.preventDefault();
        showPcDetail(e.target.getAttribute("data-key"));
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
      rowsEl.addEventListener("click", (e) => {
        const back = e.target.closest("[data-pcback]");
        if (back) {
          const p = pcPanel.type === "pc" ? seatByKey(pcPanel.key) : null;
          clearPcSelection();
          if (p) showStatePc(p.st); else showIndiaPc();
          return;
        }
        const stBtn = e.target.closest("button[data-pcstate]");
        if (stBtn) { showStatePc(stBtn.getAttribute("data-pcstate")); return; }
        const pcBtn = e.target.closest("button[data-pckey]");
        if (pcBtn) showPcDetail(pcBtn.getAttribute("data-pckey"));
      });
    }
    if (searchEl) {
      searchEl.addEventListener("input", () => {
        const v = searchEl.value.trim().toLowerCase();
        if (!v) {
          if (view === "pc") refreshPcPanel();
          else sel ? showState(sel, false) : showIndia();
          return;
        }
        const list = (D.pcs || []).filter((p) => ((p.s || "") + " " + (p.st || "")).toLowerCase().includes(v));
        if (pTitle) pTitle.textContent = "Search";
        if (pSub) pSub.textContent = list.length + (list.length === 1 ? " seat" : " seats") + ' matching “' + searchEl.value.trim() + '”';
        if (!rowsEl) return;
        rowsEl.innerHTML = list.slice(0, 60).map((p) => {
          const w = p.y && p.y[year];
          const sName = stateName(p.st);
          const body = `<div><span class="nm">${esc(p.s)}</span><span class="cd">${esc(sName)}${w ? " · " + esc(w) : " · no " + year + " result"}</span></div>` + (w ? `<span class="pt"><i style="background:${col(w)}"></i><span class="party-label" style="color:${col(w)}">${esc(w)}</span></span>` : "");
          if (view === "pc") return `<li><button type="button" class="nbmc-pc-row" data-pckey="${esc(p.st + "|" + p.s)}">${body}</button></li>`;
          return `<li>${body}</li>`;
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
  async function initStateFocus() {
    const mapCard = document.getElementById("nbmcAtlasMapCard");
    const focus = document.getElementById("nbmcStateFocus");
    const backdrop = document.getElementById("nbmcStateFocusBackdrop");
    const closeBtn = document.getElementById("nbmcStateClose");
    const backBtn = document.getElementById("nbmcStateBack");
    const titleEl = document.getElementById("nbmcStateFocusTitle");
    const subEl = document.getElementById("nbmcStateFocusSub");
    const dSvg = document.getElementById("nbmcDistrictSvg");
    const acCanvas = document.getElementById("nbmcAcCanvas");
    const acCtx = acCanvas ? acCanvas.getContext("2d") : null;
    const dTip = document.getElementById("nbmcDistrictTip");
    const dNote = document.getElementById("nbmcDistrictNote");
    const dList = document.getElementById("nbmcDistrictList");
    const dCount = document.getElementById("nbmcDistrictCount");
    const dSearch = document.getElementById("nbmcDistrictSearch");
    const statsNote = document.getElementById("nbmcStateStatsNote");
    const mapLevelLabel = document.getElementById("nbmcMapLevelLabel");
    const mapContext = document.getElementById("nbmcMapContext");
    const mapReset = document.getElementById("nbmcMapReset");
    const selectionBody = document.getElementById("nbmcSelectionBody");
    const statEls = {
      districts: document.getElementById("nbmcStatDistricts"),
      wards: document.getElementById("nbmcStatWards"),
      villages: document.getElementById("nbmcStatVillages"),
      mlas: document.getElementById("nbmcStatMLAs"),
      councillors: document.getElementById("nbmcStatCouncillors"),
      sarpanchs: document.getElementById("nbmcStatSarpanchs"),
    };
    if (!mapCard || !focus || !dSvg) return;

    let districtsData = null;
    let detailsData = null;
    let activeSlug = null;
    let activeDistrict = null;
    let lastTrigger = null;

    /* While the state stage is open the page behind it is frozen:
       the background must not move until the user goes back to the
       India map. The body is pinned at its current offset so nothing
       shifts (no jump, no scrollbar-width jump either). */
    let savedScrollY = 0;
    let scrollLocked = false;

    function lockScroll() {
      if (scrollLocked) return;
      scrollLocked = true;
      savedScrollY = window.scrollY || window.pageYOffset || 0;
      /* cancel any in-flight smooth scroll so it cannot resume later */
      try { window.scrollTo({ top: savedScrollY, left: 0, behavior: "instant" }); }
      catch (e) { window.scrollTo(0, savedScrollY); }
      const root = document.documentElement;
      const gap = window.innerWidth - root.clientWidth;
      root.classList.add("nbmc-scroll-locked");
      /* scroll anchoring would shift the page when the lock is released */
      root.style.overflowAnchor = "none";
      document.body.style.position = "fixed";
      document.body.style.top = `-${savedScrollY}px`;
      document.body.style.left = "0";
      document.body.style.right = "0";
      document.body.style.width = "100%";
      if (gap > 0) document.body.style.paddingRight = gap + "px";
    }

    function unlockScroll() {
      if (!scrollLocked) return;
      scrollLocked = false;
      const root = document.documentElement;
      root.classList.remove("nbmc-scroll-locked");
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.right = "";
      document.body.style.width = "";
      document.body.style.paddingRight = "";
      /* restore the exact position without the site's smooth scrolling */
      const prev = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      try { window.scrollTo({ top: savedScrollY, left: 0, behavior: "instant" }); }
      catch (e) { window.scrollTo(0, savedScrollY); }
      requestAnimationFrame(() => {
        root.style.scrollBehavior = prev;
        /* a late focus/scroll adjustment must not leave the page offset */
        if (Math.abs(window.scrollY - savedScrollY) > 1) {
          try { window.scrollTo({ top: savedScrollY, left: 0, behavior: "instant" }); }
          catch (err) { window.scrollTo(0, savedScrollY); }
        }
        requestAnimationFrame(() => { root.style.overflowAnchor = ""; });
      });
    }

    async function loadJson(url) {
      const res = await fetch(url, { cache: "force-cache" });
      if (!res.ok) throw new Error("Failed " + url);
      return res.json();
    }
    async function ensureData() {
      if (districtsData && detailsData) return;
      try {
        const [d, det] = await Promise.all([
          districtsData ? Promise.resolve(districtsData) : loadJson("assets/geo/india-districts.json"),
          detailsData ? Promise.resolve(detailsData) : loadJson("assets/state-details.json"),
        ]);
        districtsData = d;
        detailsData = det;
      } catch (e) {
        console.warn("State focus data load failed", e);
      }
    }

    function fmt(v) {
      if (v === null || v === undefined || v === "") return "N/A";
      if (typeof v === "number") return v.toLocaleString("en-IN");
      return String(v);
    }
    function setStat(key, value) {
      const el = statEls[key];
      if (!el) return;
      const na = value === null || value === undefined || value === "";
      el.textContent = na ? "" : fmt(value);
      const card = el.closest(".nbmc-state-stat");
      if (card) {
        card.classList.toggle("is-na", na);
        card.hidden = na;   // no N/A tiles - only figures that actually exist
      }
    }
    function getStateName(slug) {
      const det = detailsData && detailsData.states && detailsData.states[slug];
      if (det && det.name) return det.name;
      return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).replace("Andaman And Nicobar Islands","Andaman & Nicobar Islands").replace("Jammu And Kashmir","Jammu & Kashmir").replace("Dadra And Nagar Haveli And Daman And Diu","Dadra & Nagar Haveli and Daman & Diu");
    }
    function positionTip(e, tip, container) {
      if (!tip || tip.hidden || !container) return;
      const r = container.getBoundingClientRect();
      const x = e.clientX - r.left + 12;
      const y = e.clientY - r.top + 12;
      tip.style.left = Math.min(x, r.width - 180) + "px";
      tip.style.top = Math.min(y, r.height - 60) + "px";
    }

    function renderDetails(slug) {
      const det = (detailsData && detailsData.states && detailsData.states[slug]) || {};
      const districtCount = (districtsData && districtsData.states && districtsData.states[slug] && districtsData.states[slug].count) || det.districts || null;
      setStat("districts", districtCount);
      setStat("wards", det.wards);
      setStat("villages", det.villages);
      setStat("mlas", det.mlas);
      setStat("councillors", det.councillors);
      setStat("sarpanchs", det.sarpanchs);

      const notes = [];
      if (det.mlas === null && det.mlasLabel) notes.push(det.mlasLabel + ".");
      if (det.sarpanchsLabel) notes.push("Sarpanchs: " + det.sarpanchsLabel + ".");
      if (det.sourceYear) notes.push("Data vintage: " + det.sourceYear + ".");
      statsNote.textContent = notes.join(" ");
    }

    function bboxOfPath(d) {
      const nums = (d||"").match(/-?\d+(?:\.\d+)?/g) || [];
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
      for (let i=0;i<nums.length;i+=2){ const x=+nums[i], y=+nums[i+1]; if(!isFinite(x)||!isFinite(y)) continue; if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
      return isFinite(minX) ? {minX,minY,maxX,maxY} : null;
    }
    function setViewToBBox(bb, padRatio=0.08) {
      if (!bb) return;
      const pad = Math.max((bb.maxX-bb.minX),(bb.maxY-bb.minY)) * padRatio;
      const vb = [bb.minX-pad, bb.minY-pad, (bb.maxX-bb.minX)+pad*2, (bb.maxY-bb.minY)+pad*2].map(n=>Math.round(n));
      dSvg.setAttribute('viewBox', vb.join(' '));
    }

    let fullStateViewBox = null;
    function clearSelection() {
      activeDistrict = null;
      dSvg.querySelectorAll(".nbmc-district-shape.is-active").forEach(n=>n.classList.remove("is-active"));
      dSvg.querySelectorAll(".nbmc-district-shape.is-dimmed").forEach(n=>n.classList.remove("is-dimmed"));
      dSvg.querySelectorAll(".nbmc-district-label").forEach(n=>{ n.style.display = ""; });
      dList.querySelectorAll(".nbmc-district-btn.is-active").forEach(n=>n.classList.remove("is-active"));
      selectionBody.innerHTML = '<p class="nbmc-selection-empty">Click a district on the map to see its assembly constituencies.</p>';
      mapLevelLabel.textContent = "District map";
      mapContext.textContent = "Click a district to explore";
      mapReset.hidden = true;
      if (fullStateViewBox) dSvg.setAttribute('viewBox', fullStateViewBox);
      if (acCtx && acCanvas) acCtx.clearRect(0, 0, acCanvas.width, acCanvas.height);
      // remove AC overlay if any
      const overlay = dSvg.querySelector('#nbmcAcOverlay'); if (overlay) overlay.remove();
    }

    function renderAcOverlay(district, slug) {
      if (!acCtx || !acCanvas) return;
      const acs = district.acs || district.constituencies || [];
      const rect = dSvg.getBoundingClientRect();
      const cw = Math.max(1, Math.round(rect.width));
      const ch = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      acCanvas.width = Math.round(cw * dpr);
      acCanvas.height = Math.round(ch * dpr);
      acCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      acCtx.clearRect(0, 0, cw, ch);
      if (!Array.isArray(acs) || !acs.length) return;

      const vb = (dSvg.getAttribute("viewBox") || "0 0 1000 1115").split(/\s+/).map(Number);
      const scale = Math.min(cw / vb[2], ch / vb[3]);
      const ox = (cw - vb[2] * scale) / 2;
      const oy = (ch - vb[3] * scale) / 2;
      const tx = x => ox + (x - vb[0]) * scale;
      const ty = y => oy + (y - vb[1]) * scale;

      acCtx.save();
      acCtx.translate(ox - vb[0] * scale, oy - vb[1] * scale);
      acCtx.scale(scale, scale);
      acs.forEach((ac) => {
        if (!ac.d) return;
        const p = new Path2D(ac.d);
        acCtx.fillStyle = "rgba(228, 54, 54, 0.10)";
        acCtx.strokeStyle = "rgba(185, 58, 51, 0.95)";
        acCtx.lineWidth = 1.5 / scale;
        acCtx.fill(p);
        acCtx.stroke(p);
      });
      acCtx.restore();

      // AC name labels, collision-aware, in screen space
      const fontSize = Math.max(9, Math.min(12, cw * 0.012));
      acCtx.font = "500 " + fontSize + 'px "Host Grotesk", sans-serif';
      acCtx.textAlign = "center";
      acCtx.textBaseline = "middle";
      const placed = [];
      let shown = 0;
      acs.forEach((ac) => {
        if (shown >= 10 || ac.lx == null || ac.ly == null || !ac.name) return;
        const label = String(ac.name).replace(/\s*\(SC\)\s*/i, "");
        const x = tx(ac.lx), y = ty(ac.ly);
        if (x < 6 || y < 6 || x > cw - 6 || y > ch - 6) return;
        const w = acCtx.measureText(label).width + 6;
        const h = fontSize + 4;
        const box = { x: x - w / 2, y: y - h / 2, w: w, h: h };
        if (placed.some((b) => !(box.x + box.w < b.x || b.x + b.w < box.x || box.y + box.h < b.y || b.y + b.h < box.y))) return;
        placed.push(box);
        shown++;
        acCtx.lineWidth = 3;
        acCtx.strokeStyle = "rgba(251, 248, 238, 0.95)";
        acCtx.strokeText(label, x, y);
        acCtx.fillStyle = "#5a2622";
        acCtx.fillText(label, x, y);
      });

      // Selected district title chip (top-left of map)
      const title = district.n;
      const countTxt = acs.length + (acs.length === 1 ? " AC" : " ACs");
      const fs2 = Math.max(11, Math.min(14, cw * 0.016));
      acCtx.font = "700 " + fs2 + 'px "Host Grotesk", sans-serif';
      const tw = Math.max(acCtx.measureText(title).width, acCtx.measureText(countTxt).width) + 20;
      const th = fs2 * 2.6;
      acCtx.fillStyle = "rgba(255, 253, 247, 0.94)";
      acCtx.strokeStyle = "rgba(185, 58, 51, 0.55)";
      acCtx.lineWidth = 1;
      acCtx.beginPath();
      if (acCtx.roundRect) acCtx.roundRect(12, 12, tw, th, 8); else acCtx.rect(12, 12, tw, th);
      acCtx.fill();
      acCtx.stroke();
      acCtx.textAlign = "left";
      acCtx.textBaseline = "top";
      acCtx.fillStyle = "#1c1c1c";
      acCtx.fillText(title, 22, 18);
      acCtx.font = "500 " + (fs2 - 2) + 'px "Host Grotesk", sans-serif';
      acCtx.fillStyle = "#8a2e2a";
      acCtx.fillText(countTxt, 22, 20 + fs2 * 1.15);
    }

    async function loadDistrictAcData(slug, district) {
      // Optional data hook: assets/ac-data/<state-slug>.json => { districts: { "District Name": { acs:[{name,d,lx,ly,booths:[...]}] } } }
      try {
        const res = await fetch('assets/ac-data/' + slug + '.json', { cache: 'force-cache' });
        if (!res.ok) return null;
        const data = await res.json();
        const key = district.n;
        const d = (data.districts && (data.districts[key] || data.districts[key.toUpperCase()] || data.districts[key.toLowerCase()])) || null;
        return d;
      } catch (e) { return null; }
    }

    async function renderSelection(district, slug) {
      activeDistrict = district;
      dSvg.querySelectorAll(".nbmc-district-shape.is-active").forEach(n=>n.classList.remove("is-active"));
      dSvg.querySelectorAll(".nbmc-district-shape").forEach(n=>n.classList.add("is-dimmed"));
      const match = Array.from(dSvg.querySelectorAll(".nbmc-district-shape")).find(p => p.getAttribute("data-name") === district.n);
      if (match) { match.classList.add("is-active"); match.classList.remove("is-dimmed"); }
      dSvg.querySelectorAll(".nbmc-district-label").forEach(n => { n.style.display = "none"; });
      dList.querySelectorAll(".nbmc-district-btn").forEach(btn => btn.classList.toggle("is-active", btn.dataset.name === district.n));
      mapLevelLabel.textContent = "District selected";
      mapContext.textContent = district.n + " · zoomed view";
      mapReset.hidden = false;

      // Zoom map to selected district
      const bb = bboxOfPath(district.d);
      if (bb) setViewToBBox(bb, 0.12);

      // Try optional AC/booth data
      let extra = null;
      if (!(district.acs && district.acs.length)) {
        extra = await loadDistrictAcData(slug, district);
        if (extra && Array.isArray(extra.acs)) district.acs = extra.acs;
      }
      renderAcOverlay(district, slug);

      const ac = district.acs || district.constituencies || null;
      const acCount = Array.isArray(ac) ? ac.length : 0;
      let html = '<div class="nbmc-selection-card">' +
        '<p class="nbmc-selection-title">'+district.n+'</p>' +
        '<p class="nbmc-selection-sub">'+getStateName(slug)+' district · '+(acCount ? acCount+(acCount===1?' assembly constituency':' assembly constituencies') : 'no assembly constituency data')+'</p>';
      if (acCount) {
        html += '<ul class="nbmc-ac-list" id="nbmcAcList">' + ac.map((a, i) => {
          const booths = Array.isArray(a.booths) ? a.booths : [];
          const meta = (a.type||'Assembly constituency')+(a.number?(' · AC '+a.number):'')+(booths.length?(' · '+booths.length+' booths'):'');
          const name = '<span class="nbmc-ac-name">'+(a.name||'Constituency')+'</span><span class="nbmc-ac-meta">'+meta+'</span>';
          if (!booths.length) return '<li class="nbmc-ac-item" data-ac-index="'+i+'">'+name+'</li>';
          const boothText = 'Booths: '+booths.slice(0,10).map(b=> (typeof b==='string'?b:(b.name||b.booth||'Booth'))).join(', ')+(booths.length>10?'… ('+booths.length+' total)':'');
          return '<li class="nbmc-ac-item" data-ac-index="'+i+'"><button type="button" class="nbmc-ac-btn" data-ac-index="'+i+'">'+name+'</button><div class="nbmc-ac-booths" id="nbmc-ac-booths-'+i+'" hidden><span class="nbmc-ac-meta">'+boothText+'</span></div></li>';
        }).join('') + '</ul>';
      } else {
        html += '<p class="nbmc-selection-sub">Constituency boundaries are not available for this district yet.</p>';
      }
      html += '</div>';
      selectionBody.innerHTML = html;

      const acList = selectionBody.querySelector('#nbmcAcList');
      if (acList && Array.isArray(ac)) {
        acList.addEventListener('click', (e) => {
          const btn = e.target.closest('.nbmc-ac-btn');
          if (!btn) return;
          const idx = Number(btn.dataset.acIndex);
          const item = acList.querySelector('.nbmc-ac-item[data-ac-index="'+idx+'"]');
          const panel = acList.querySelector('#nbmc-ac-booths-'+idx);
          const wasOpen = item && item.classList.contains('is-open');
          acList.querySelectorAll('.nbmc-ac-item').forEach(n=>n.classList.remove('is-open'));
          acList.querySelectorAll('.nbmc-ac-booths').forEach(n=>{ n.hidden = true; });
          dSvg.querySelectorAll('.nbmc-ac-shape.is-active').forEach(n=>n.classList.remove('is-active'));
          if (!wasOpen && item && panel) {
            item.classList.add('is-open');
            panel.hidden = false;
            const shape = dSvg.querySelector('.nbmc-ac-shape[data-ac-index="'+idx+'"]');
            if (shape) shape.classList.add('is-active');
          }
        });
      }

      // Keep the drill-down result visible: bring the selection card into view
      const detailCol = document.getElementById("nbmcStateDetail");
      const selPanel = document.getElementById("nbmcSelectionPanel");
      if (detailCol && selPanel) {
        const delta = selPanel.getBoundingClientRect().top - detailCol.getBoundingClientRect().top;
        detailCol.scrollTo({ top: Math.max(0, detailCol.scrollTop + delta - 10), behavior: "smooth" });
      }
    }

    function renderDistricts(slug) {
      const stData = districtsData && districtsData.states && districtsData.states[slug];
      dSvg.innerHTML = "";
      dList.innerHTML = "";
      dCount.textContent = "";
      dNote.textContent = "";
      clearSelection();
      if (!stData || !stData.districts || !stData.districts.length) {
        const msg = (stData && stData.note) ? stData.note : "District boundary data is not available for this state/UT in the bundled dataset.";
        dSvg.setAttribute("viewBox", "0 0 1000 420");
        dSvg.innerHTML = '<text x="500" y="190" text-anchor="middle" fill="#5f5b52" font-family="Host Grotesk, sans-serif" font-size="20">District boundary map not available in the bundled dataset.</text><text x="500" y="228" text-anchor="middle" fill="#7a756a" font-family="Host Grotesk, sans-serif" font-size="13">You can add an updated district GeoJSON for this state to show boundaries.</text>';
        dList.innerHTML = '<li class="nbmc-district-empty">' + msg + '</li>';
        dNote.textContent = msg;
        dCount.textContent = "0 districts";
        return [];
      }

      const districts = stData.districts.slice().sort((a,b)=>a.n.localeCompare(b.n));
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
      const numRe = /-?\d+(?:\.\d+)?/g;
      for (const dist of districts) {
        const nums = dist.d.match(numRe);
        if (!nums) continue;
        for (let i=0;i<nums.length;i+=2){
          const x=parseFloat(nums[i]), y=parseFloat(nums[i+1]);
          if (!isFinite(x)||!isFinite(y)) continue;
          if (x<minX) minX=x; if (x>maxX) maxX=x; if (y<minY) minY=y; if (y>maxY) maxY=y;
        }
      }
      if (!isFinite(minX)) { minX=0;minY=0;maxX=1000;maxY=1115; }
      const pad = Math.max((maxX-minX),(maxY-minY))*0.06;
      const vb = [minX-pad, minY-pad, (maxX-minX)+pad*2, (maxY-minY)+pad*2].map(n=>Math.round(n));
      dSvg.setAttribute("viewBox", vb.join(" "));
      dSvg.setAttribute("aria-label", getStateName(slug) + " district map");

      const frag = document.createDocumentFragment();
      const labelsFrag = document.createDocumentFragment();
      const w = vb[2], h = vb[3];
      const labelMin = Math.min(w,h) * 0.045;
      districts.forEach((dist, di) => {
        const p = document.createElementNS("http://www.w3.org/2000/svg","path");
        p.setAttribute("d", dist.d);
        p.setAttribute("class","nbmc-district-shape");
        p.setAttribute("tabindex","0");
        p.setAttribute("data-name", dist.n);
        p.setAttribute("role","button");
        p.style.setProperty("--d", String(di));
        p.innerHTML = "<title>" + dist.n + "</title>";
        p.addEventListener("click", () => renderSelection(dist, slug));
        p.addEventListener("keydown", (e) => { if (e.key==="Enter"||e.key===" ") { e.preventDefault(); renderSelection(dist, slug); } });
        frag.appendChild(p);
      });
      const labelFont = Math.max(4, Math.min(10, w * 0.012));
      const labelBoxes = [];
      const labelCandidates = [];
      districts.forEach((dist) => {
        const nums = dist.d.match(numRe) || [];
        let dx=0,dy=0;
        if (nums.length>=4){
          let lx=Infinity,ly=Infinity,hx=-Infinity,hy=-Infinity;
          for(let i=0;i<nums.length;i+=2){ const x=+nums[i],y=+nums[i+1]; if(x<lx)lx=x; if(x>hx)hx=x; if(y<ly)ly=y; if(y>hy)hy=y; }
          dx=hx-lx; dy=hy-ly;
        }
        if (dx < labelMin && dy < labelMin) return;
        labelCandidates.push({ dist, area: dx * dy });
      });
      labelCandidates.sort((a,b)=>b.area-a.area).forEach(({ dist }) => {
        const text = dist.n;
        const estW = Math.max(labelFont, text.length * labelFont * 0.52);
        const estH = labelFont * 1.3;
        const box = { x: dist.x - estW/2, y: dist.y - estH/2, w: estW, h: estH };
        if (labelBoxes.some(b => !(box.x + box.w < b.x || b.x + b.w < box.x || box.y + box.h < b.y || b.y + b.h < box.y))) return;
        labelBoxes.push(box);
        const t = document.createElementNS("http://www.w3.org/2000/svg","text");
        t.setAttribute("x", dist.x); t.setAttribute("y", dist.y);
        t.setAttribute("class","nbmc-district-label");
        t.style.fontSize = labelFont.toFixed(2) + "px";
        t.style.strokeWidth = Math.max(0.6, labelFont * 0.3).toFixed(2) + "px";
        t.textContent = text;
        labelsFrag.appendChild(t);
      });
      dSvg.appendChild(frag);
      dSvg.appendChild(labelsFrag);

      function renderList(filter) {
        const q = (filter||"").trim().toLowerCase();
        const items = districts.filter(d => !q || d.n.toLowerCase().includes(q));
        dList.innerHTML = items.map(d => '<li><button type="button" class="nbmc-district-btn'+(activeDistrict&&activeDistrict.n===d.n?' is-active':'')+'" data-name="'+d.n.replace(/"/g,'&quot;')+'">'+d.n+'</button></li>').join('') || '<li class="nbmc-district-empty">No districts match.</li>';
      }
      renderList("");
      dSearch.value = "";
      dSearch.oninput = () => renderList(dSearch.value);
      dList.onclick = (e) => {
        const btn = e.target.closest('.nbmc-district-btn');
        if (!btn) return;
        const dist = districts.find(x=>x.n===btn.dataset.name);
        if (dist) { renderSelection(dist, slug); const shape = Array.from(dSvg.querySelectorAll('.nbmc-district-shape')).find(p=>p.getAttribute('data-name')===dist.n); if(shape) shape.scrollIntoView && shape.scrollIntoView({block:'nearest'}); }
      };

      dCount.textContent = districts.length + " districts";
      dNote.textContent = "District boundaries from India_Hex (india-hex). Click a district to inspect it.";
      fullStateViewBox = dSvg.getAttribute('viewBox');
      return districts;
    }

    async function openState(slug, triggerEl) {
      activeSlug = slug;
      lastTrigger = triggerEl || lastTrigger;
      await ensureData();
      const name = getStateName(slug);
      titleEl.textContent = name;
      subEl.textContent = "Click a district to explore its assembly constituencies and booth-level details (when available).";
      renderDetails(slug);
      renderDistricts(slug);
      const detailCol = document.getElementById("nbmcStateDetail");
      if (detailCol) detailCol.scrollTop = 0;
      focus.classList.add("is-open");
      focus.setAttribute("aria-hidden","false");
      lockScroll();
      backdrop.hidden = false;
      requestAnimationFrame(()=>backdrop.classList.add("is-on"));
      mapCard.classList.add("state-focus-open");
      closeBtn.focus({preventScroll:true});
    }

    function closeState() {
      focus.classList.remove("is-open");
      focus.setAttribute("aria-hidden","true");
      backdrop.classList.remove("is-on");
      mapCard.classList.remove("state-focus-open");
      activeSlug = null;
      if (dTip) dTip.hidden = true;
      /* refocus while the page is still pinned, then restore the scroll */
      if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus({preventScroll:true});
      unlockScroll();
      setTimeout(()=>{ if(!focus.classList.contains("is-open")) backdrop.hidden = true; }, 380);
    }

    dSvg.addEventListener("mousemove", (e) => {
      const p = e.target.closest(".nbmc-district-shape");
      if (!p) { dTip.hidden = true; return; }
      dTip.hidden = false;
      dTip.textContent = p.getAttribute("data-name") || "";
      positionTip(e, dTip, dSvg.closest(".nbmc-state-mapwrap"));
    });
    dSvg.addEventListener("mouseleave", ()=>{ dTip.hidden = true; });
    if (mapReset) mapReset.addEventListener('click', clearSelection);

    closeBtn.addEventListener("click", closeState);
    backBtn.addEventListener("click", closeState);
    backdrop.addEventListener("click", closeState);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && focus.classList.contains("is-open")) { e.preventDefault(); closeState(); }
    });

    const indiaSvg = document.getElementById("nbmcAtlasSvg");
    if (indiaSvg) {
      indiaSvg.addEventListener("click", (e) => {
        const path = e.target.closest("path.nbmc-atlas-st");
        if (!path) return;
        const slug = path.getAttribute("data-slug");
        if (slug) openState(slug, path);
      });
      indiaSvg.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target.closest("path.nbmc-atlas-st")) {
          const path = e.target.closest("path.nbmc-atlas-st");
          const slug = path && path.getAttribute("data-slug");
          if (slug) { e.preventDefault(); openState(slug, path); }
        }
      });
    }
    const rows = document.getElementById("nbmcAtlasRows");
    if (rows) {
      rows.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-slug]");
        if (!b) return;
        openState(b.getAttribute("data-slug"), b);
      });
    }
    window.NBMCStateFocus = { open: openState, close: closeState };
  }
  initStateFocus();

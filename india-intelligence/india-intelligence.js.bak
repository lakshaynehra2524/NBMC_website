(function () {
  "use strict";

  const svg = document.getElementById("iiAtlasSvg");
  if (!svg) return;

  const tip = document.getElementById("iiAtlasTip");
  const panelName = document.getElementById("iiPanelStateName");
  const panelSub = document.getElementById("iiPanelSub");
  const statTotal = document.getElementById("iiStatTotal");
  const statLeaderLabel = document.getElementById("iiStatLeaderLabel");
  const statLeaderSeats = document.getElementById("iiStatLeaderSeats");
  const statShare = document.getElementById("iiStatShare");
  const panelYearTag = document.getElementById("iiPanelYearTag");
  const yearBtns = Array.from(document.querySelectorAll(".ii-year-btn"));
  const connector = document.getElementById("iiMapConnector");
  const mapCard = document.getElementById("iiMapCard");

  let D = null;
  let year = "2024";
  let selectedSlug = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function st(slug) {
    return (D && D.states || []).find(function (x) { return x.slug === slug; });
  }

  function yrData(slug, y) {
    var s = st(slug);
    return s && s.years && s.years[y] ? s.years[y] : null;
  }

  function formatShare(won, total) {
    if (!total || total <= 0) return "—";
    var pct = (won / total) * 100;
    return pct.toFixed(pct >= 10 ? 0 : 1) + "%";
  }

  function setPanelToIndia() {
    selectedSlug = null;
    if (panelName) panelName.textContent = "India";
    if (panelSub) panelSub.textContent = "Hover or click a state on the map to explore.";
    if (statTotal) statTotal.textContent = "—";
    if (statLeaderLabel) statLeaderLabel.textContent = "Leading party seats";
    if (statLeaderSeats) statLeaderSeats.textContent = "—";
    if (statShare) statShare.textContent = "—";
    if (panelYearTag) panelYearTag.textContent = "Year " + year;
    if (connector) connector.style.display = "none";
    document.querySelectorAll("path.ii-st.is-active").forEach(function (p) { p.classList.remove("is-active"); });
  }

  function positionConnectorToSlug(slug) {
    if (!connector || !mapCard || !svg) return;
    var path = svg.querySelector('path.ii-st[data-slug="' + CSS.escape(slug) + '"]');
    if (!path) {
      connector.style.display = "none";
      return;
    }
    try {
      var bb = path.getBBox();
      var ctm = path.getScreenCTM();
      var cardRect = mapCard.getBoundingClientRect();
      if (!ctm) {
        connector.style.display = "none";
        return;
      }
      var pt = svg.createSVGPoint();
      pt.x = bb.x;
      pt.y = bb.y + bb.height * 0.42;
      var screenPt = pt.matrixTransform(ctm);
      var localX = screenPt.x - cardRect.left;
      var localY = screenPt.y - cardRect.top;
      if (localX < 4 || localX > cardRect.width - 4) {
        connector.style.display = "none";
        return;
      }
      connector.style.display = "flex";
      connector.style.left = "0";
      connector.style.top = "0";
      connector.style.transform = "translate(" + Math.max(0, localX - 2) + "px, " + Math.max(0, localY - 4) + "px)";
    } catch (e) {
      connector.style.display = "none";
    }
  }

  function setPanelToState(slug) {
    var s = st(slug);
    var r = yrData(slug, year);
    if (!s) return;
    selectedSlug = slug;

    document.querySelectorAll("path.ii-st.is-active").forEach(function (p) { p.classList.remove("is-active"); });
    var activePath = svg.querySelector('path.ii-st[data-slug="' + CSS.escape(slug) + '"]');
    if (activePath) activePath.classList.add("is-active");

    if (panelName) panelName.textContent = s.name || slug;

    if (!r || !r.total) {
      if (panelSub) panelSub.textContent = "No compiled result available for " + year + " for this entry.";
      if (statTotal) statTotal.textContent = "—";
      if (statLeaderLabel) statLeaderLabel.textContent = "Leading party seats";
      if (statLeaderSeats) statLeaderSeats.textContent = "—";
      if (statShare) statShare.textContent = "—";
    } else {
      var ru = r.parties && r.parties[1] ? r.parties[1] : null;
      if (panelSub) {
        panelSub.textContent = (r.winner || "—") + " led in " + year + (ru ? " (runner-up " + ru[0] + " " + ru[1] + ")." : ".");
      }
      if (statTotal) statTotal.textContent = String(r.total);
      if (statLeaderLabel) statLeaderLabel.textContent = (r.winner || "Leader") + " seats";
      if (statLeaderSeats) statLeaderSeats.textContent = String(r.winnerSeats != null ? r.winnerSeats : "—");
      if (statShare) statShare.textContent = formatShare(r.winnerSeats, r.total);
    }

    if (panelYearTag) panelYearTag.textContent = "Year " + year;

    requestAnimationFrame(function () {
      requestAnimationFrame(function () { positionConnectorToSlug(slug); });
    });
  }

  function showTip(e, slug) {
    if (!tip) return;
    var s = st(slug);
    var r = yrData(slug, year);
    if (!s || !r || !r.total) {
      tip.hidden = true;
      return;
    }
    tip.innerHTML = "<b>" + esc(s.name) + "</b><span class=\"ii-tip-sub\">" + esc(r.winner) + " · " + r.winnerSeats + "/" + r.total + " seats (" + year + ")</span>";
    tip.hidden = false;
    var card = mapCard || svg.parentElement;
    if (!card) return;
    var box = card.getBoundingClientRect();
    var x = e.clientX - box.left + 14;
    var y = e.clientY - box.top + 14;
    if (x > box.width - 220) x -= 240;
    if (y > box.height - 80) y -= 90;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }

  function renderMap() {
    if (!D || !D.geo) return;
    var html = "";
    Object.keys(D.geo).forEach(function (slug) {
      var r = yrData(slug, year);
      var isActive = selectedSlug === slug ? " is-active" : "";
      var name = (st(slug) && st(slug).name) || slug;
      var label = r && r.total
        ? name + ": " + r.winner + " won " + r.winnerSeats + " of " + r.total + " seats in " + year
        : name + ": no compiled result for " + year;
      html += '<path class="ii-st' + isActive + '" data-slug="' + esc(slug) + '" tabindex="0" role="button" d="' + D.geo[slug] + '" aria-label="' + esc(label) + '"/>';
    });
    svg.innerHTML = html;

    if (selectedSlug) {
      var rSel = yrData(selectedSlug, year);
      if (!rSel || !rSel.total) {
        setPanelToState(selectedSlug);
      } else {
        setPanelToState(selectedSlug);
      }
    }
  }

  function initYearButtons() {
    yearBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        year = btn.getAttribute("data-year") || year;
        yearBtns.forEach(function (b) {
          var on = b.getAttribute("data-year") === year;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-checked", String(on));
        });
        renderMap();
        if (selectedSlug) setPanelToState(selectedSlug);
        else setPanelToIndia();
      });
    });
  }

  svg.addEventListener("mousemove", function (e) {
    var path = e.target.closest("path.ii-st");
    if (!path) { if (tip) tip.hidden = true; return; }
    showTip(e, path.getAttribute("data-slug"));
  });
  svg.addEventListener("mouseleave", function () { if (tip) tip.hidden = true; });
  svg.addEventListener("focusin", function (e) {
    var path = e.target.closest("path.ii-st");
    if (!path) return;
    var b = path.getBoundingClientRect();
    showTip({ clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 }, path.getAttribute("data-slug"));
  });
  svg.addEventListener("focusout", function () { if (tip) tip.hidden = true; });

  svg.addEventListener("click", function (e) {
    var path = e.target.closest("path.ii-st");
    if (!path) return;
    var slug = path.getAttribute("data-slug");
    if (selectedSlug === slug) {
      setPanelToIndia();
      renderMap();
    } else {
      setPanelToState(slug);
    }
  });

  svg.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.closest("path.ii-st")) {
      e.preventDefault();
      var slug = e.target.getAttribute("data-slug");
      if (selectedSlug === slug) {
        setPanelToIndia();
        renderMap();
      } else {
        setPanelToState(slug);
      }
    }
  });

  window.addEventListener("resize", function () {
    if (selectedSlug) positionConnectorToSlug(selectedSlug);
  }, { passive: true });

  fetch("assets/nbmc-atlas-data.json", { cache: "force-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("Failed to load atlas data");
      return res.json();
    })
    .then(function (data) {
      D = data;
      if (D.years && D.years.indexOf(year) < 0) {
        year = D.years[D.years.length - 1] || year;
        yearBtns.forEach(function (b) {
          var on = b.getAttribute("data-year") === year;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-checked", String(on));
        });
      }
      initYearButtons();
      setPanelToIndia();
      renderMap();
    })
    .catch(function () {
      if (panelName) panelName.textContent = "Atlas unavailable";
      if (panelSub) panelSub.textContent = "Could not load assets/nbmc-atlas-data.json. Serve the site over HTTP (not file://).";
    });
})();

/* =========================================
   MOBILE MENU
   The shared script.js only manages .nav; this page uses
   .mobile-menu, so wire the hamburger here.
========================================= */
(function () {
  var toggle = document.getElementById("menu-toggle");
  var menu = document.getElementById("mobile-menu");
  if (!toggle || !menu) return;

  function closeMenu() {
    menu.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
  }

  toggle.addEventListener("click", function () {
    var isOpen = menu.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
  });

  menu.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", closeMenu);
  });
})();

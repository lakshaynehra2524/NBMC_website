/* =========================================================
   NBMC India Intelligence
   Geographic drill-down: India → State → District → AC → Booth
   - camera-driven expansion (viewBox interpolation)
   - progressive polygon fill + boundary tracing
   - collision-aware, zoom-proportional labels
   - synchronized side panel + map highlighting
   ========================================================= */
(function () {
  "use strict";

  var svg = document.getElementById("iiAtlasSvg");
  if (!svg) return;

  var NS = "http://www.w3.org/2000/svg";
  var HOME = { x: 0, y: 0, w: 1000, h: 1115 };
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var els = {
    base: document.getElementById("iiLayerBase"),
    states: document.getElementById("iiLayerStates"),
    districts: document.getElementById("iiLayerDistricts"),
    acs: document.getElementById("iiLayerACs"),
    booths: document.getElementById("iiLayerBooths"),
    labels: document.getElementById("iiLayerLabels"),
    highlight: document.getElementById("iiLayerHighlight"),
    tip: document.getElementById("iiAtlasTip"),
    popout: document.getElementById("iiBoothPopout"),
    mapCard: document.getElementById("iiMapCard"),
    mapStage: document.getElementById("iiMapStage"),
    status: document.getElementById("iiMapStatus"),
    statusText: document.getElementById("iiMapStatusText"),
    hintText: document.getElementById("iiMapHintText"),
    breadcrumb: document.getElementById("iiBreadcrumb"),
    kicker: document.getElementById("iiPanelKicker"),
    index: document.getElementById("iiPanelIndex"),
    name: document.getElementById("iiPanelStateName"),
    sub: document.getElementById("iiPanelSub"),
    l1: document.getElementById("iiStatLabel1"),
    v1: document.getElementById("iiStatValue1"),
    l2: document.getElementById("iiStatLabel2"),
    v2: document.getElementById("iiStatValue2"),
    l3: document.getElementById("iiStatLabel3"),
    v3: document.getElementById("iiStatValue3"),
    l4: document.getElementById("iiStatLabel4"),
    v4: document.getElementById("iiStatValue4"),
    yearTag: document.getElementById("iiPanelYearTag"),
    source: document.getElementById("iiPanelSource"),
    listWrap: document.getElementById("iiPanelListWrap"),
    listTitle: document.getElementById("iiPanelListTitle"),
    list: document.getElementById("iiPanelList"),
    search: document.getElementById("iiSearch"),
    searchResults: document.getElementById("iiSearchResults"),
    reset: document.getElementById("iiResetBtn"),
    depthRail: document.getElementById("iiDepthRail"),
    partyLegend: document.getElementById("iiPartyLegend"),
    partyList: document.getElementById("iiPartyList"),
    zoomIn: document.getElementById("iiZoomIn"),
    zoomOut: document.getElementById("iiZoomOut"),
    back: document.getElementById("iiBackBtn")
  };

  var yearBtns = Array.prototype.slice.call(document.querySelectorAll(".ii-year-btn"));
  var depthItems = Array.prototype.slice.call(document.querySelectorAll(".ii-depth-item"));

  var state = {
    year: "2024",
    atlas: null,
    stateDetails: null,
    districtIndex: null,
    acCache: {},
    level: "india", // india | state | district | ac
    selectedState: null,
    selectedDistrict: null,
    selectedAC: null,
    selectedBooth: null,
    animating: false,
    hoverSync: null
  };

  /* ---------------------------------------------------------
     Utilities
  --------------------------------------------------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function slugify(s) {
    return String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function num(n) { return (n === null || n === undefined || n === "") ? "—" : String(n); }
  function fmtPct(won, total) {
    if (!total) return "—";
    var p = (won / total) * 100;
    return (p >= 10 ? p.toFixed(0) : p.toFixed(1)) + "%";
  }
  function showStatus(msg) {
    if (els.statusText) els.statusText.textContent = msg;
    if (els.status) els.status.classList.remove("is-hidden");
  }
  function hideStatus() { if (els.status) els.status.classList.add("is-hidden"); }
  function setHint(msg) { if (els.hintText) els.hintText.textContent = msg; }
  function getState(slug) { return (state.atlas.states || []).find(function (s) { return s.slug === slug; }); }
  function getYearData(slug, y) {
    var s = getState(slug);
    return s && s.years && s.years[y] ? s.years[y] : null;
  }
  function getDetails(slug) { return state.stateDetails && state.stateDetails.states && state.stateDetails.states[slug]; }
  function getDistrictsGeo(slug) { return state.districtIndex && state.districtIndex.states && state.districtIndex.states[slug]; }

  function clearGroup(g) { while (g && g.firstChild) g.removeChild(g.firstChild); }
  function clearAll() {
    [els.base, els.states, els.districts, els.acs, els.booths, els.labels, els.highlight].forEach(clearGroup);
  }
  function svgEl(name, attrs, parent) {
    var el = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(el);
    return el;
  }
  function delay(fn, ms) { return reduceMotion ? fn() : setTimeout(fn, ms); }
  function duration(ms) { return reduceMotion ? 0 : ms; }

  /* ---------------------------------------------------------
     Party colour system (muted, editorial)
  --------------------------------------------------------- */
  var PARTY_COLORS = {
    "BJP": "#C0452F", "INC": "#4E7391", "AAP": "#D2A03F", "AITC": "#5E7F5C",
    "DMK": "#A5533F", "SP": "#B04A34", "BSP": "#5C6B8A", "JD(U)": "#8B6E4B",
    "RJD": "#4F7A5A", "TDP": "#C8A227", "YSRCP": "#3F7D8C", "BRS": "#B85A7E",
    "NCP": "#7A8B5C", "SHS": "#CE7A2E", "SS": "#CE7A2E", "JMM": "#6C8E4E",
    "CPM": "#A93A30", "CPI": "#A93A30", "AIADMK": "#2F6E5B", "BJD": "#8A5A2B",
    "JDS": "#7C9A42", "NPP": "#7B6E9A", "SKM": "#9A6A3A", "ZPM": "#4E7A5A",
    "NPF": "#6B8E4E", "NDPP": "#8A5A6B", "MNF": "#5B6B8C", "KEC(M)": "#8B6E4B",
    "AIMIM": "#5E7F5C", "VCK": "#A5533F", "IUML": "#4F7A5A", "TMC": "#5E7F5C",
    "AGP": "#C0452F", "BOPF": "#8A5A2B", "SDF": "#8A5A2B", "AINRC": "#4E7391",
    "MNF2": "#5B6B8C", "VOTER": "#7A7368", "OTH": "#8A8478"
  };
  function partyColor(p) { return PARTY_COLORS[p] || PARTY_COLORS.OTH; }

  /* ---------------------------------------------------------
     Measurements & camera
  --------------------------------------------------------- */
  function pathBBox(d) {
    var p = svgEl("path", { d: d, visibility: "hidden" });
    svg.appendChild(p);
    var b = p.getBBox();
    svg.removeChild(p);
    return b;
  }
  function getCurrentView() {
    var vb = svg.getAttribute("viewBox").split(/\s+/).map(Number);
    return { x: vb[0], y: vb[1], w: vb[2], h: vb[3] };
  }
  function stageAspect() {
    var w = (els.mapStage && els.mapStage.clientWidth) || HOME.w;
    var h = (els.mapStage && els.mapStage.clientHeight) || HOME.h;
    return (w && h) ? (w / h) : (HOME.w / HOME.h);
  }
  function viewForBox(b, padRatio) {
    var pad = Math.max(b.width, b.height) * (padRatio == null ? 0.14 : padRatio);
    pad = Math.max(pad, 6);
    var w = b.width + pad * 2;
    var h = b.height + pad * 2;
    var cx = b.x + b.width / 2;
    var cy = b.y + b.height / 2;
    var aspect = stageAspect();
    if (w / h < aspect) w = h * aspect; else h = w / aspect;
    return { x: cx - w / 2, y: cy - h / 2, w: w, h: h };
  }
  function clampView(b) {
    var slackX = HOME.w * 0.2, slackY = HOME.h * 0.2;
    var minW = 1.2, minH = 1.2;
    var w = Math.max(minW, b.w), h = Math.max(minH, b.h);
    var maxW = HOME.w + slackX * 2, maxH = HOME.h + slackY * 2;
    if (w > maxW) w = maxW;
    if (h > maxH) h = maxH;
    var x = b.x, y = b.y;
    x = Math.min(Math.max(x, HOME.x - slackX), HOME.x + HOME.w + slackX - w);
    y = Math.min(Math.max(y, HOME.y - slackY), HOME.y + HOME.h + slackY - h);
    return { x: x, y: y, w: w, h: h };
  }
  function setView(b) {
    b = clampView(b);
    svg.setAttribute("viewBox", b.x.toFixed(2) + " " + b.y.toFixed(2) + " " + b.w.toFixed(2) + " " + b.h.toFixed(2));
  }

  var viewToken = 0;
  function animateViewBox(to, ms, done) {
    var token = ++viewToken;
    var from = getCurrentView();
    to = clampView(to);
    var dur = duration(ms == null ? 780 : ms);
    if (!dur) { setView(to); if (done) done(); return; }
    var start = null;
    state.animating = true;
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function step(ts) {
      if (token !== viewToken) return;
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var e = ease(p);
      var x = from.x + (to.x - from.x) * e;
      var y = from.y + (to.y - from.y) * e;
      var w = from.w + (to.w - from.w) * e;
      var h = from.h + (to.h - from.h) * e;
      svg.setAttribute("viewBox", x.toFixed(2) + " " + y.toFixed(2) + " " + w.toFixed(2) + " " + h.toFixed(2));
      if (p < 1) requestAnimationFrame(step);
      else { state.animating = false; if (done) done(); }
    }
    requestAnimationFrame(step);
  }

  /* ---------------------------------------------------------
     Shape helpers
  --------------------------------------------------------- */
  function makePath(attrs, parent) {
    return svgEl("path", attrs, parent);
  }
  function tracePath(p, ms, drawDelay) {
    var len;
    try { len = p.getTotalLength(); } catch (e) { len = 0; }
    if (!len || !isFinite(len)) return;
    p.style.strokeDasharray = len.toFixed(1);
    p.style.strokeDashoffset = len.toFixed(1);
    p.style.transition = "none";
    var d = duration(ms == null ? 800 : ms);
    if (!d) return;
    setTimeout(function () {
      p.getBoundingClientRect();
      p.style.transition = "stroke-dashoffset " + d + "ms cubic-bezier(.4,0,.2,1), fill-opacity " + d + "ms ease";
      p.style.strokeDashoffset = "0";
    }, duration(drawDelay || 0) + 20);
  }
  function revealFills(paths, baseDelay) {
    paths.forEach(function (p, i) {
      p.style.fillOpacity = "0";
      delay(function () {
        p.style.transition = "fill-opacity " + duration(520) + "ms ease";
        p.style.fillOpacity = "1";
      }, (baseDelay || 0) + Math.min(i * 18, 420));
    });
  }
  function fadeLayer(el, to, ms) {
    if (!el) return;
    el.style.transition = "opacity " + duration(ms) + "ms ease";
    el.style.opacity = String(to);
  }

  /* ---------------------------------------------------------
     Tooltip & booth popout
  --------------------------------------------------------- */
  function showTip(html, evt) {
    if (!els.tip) return;
    els.tip.innerHTML = html;
    els.tip.hidden = false;
    positionTip(evt);
  }
  function positionTip(evt) {
    if (!els.tip || els.tip.hidden || !evt || !els.mapCard) return;
    var box = els.mapCard.getBoundingClientRect();
    var x = evt.clientX - box.left + 16;
    var y = evt.clientY - box.top + 16;
    var tw = 270, th = 110;
    if (x + tw > box.width) x = x - tw - 32;
    if (y + th > box.height) y = y - th - 24;
    els.tip.style.left = Math.max(8, x) + "px";
    els.tip.style.top = Math.max(8, y) + "px";
  }
  function hideTip() { if (els.tip) els.tip.hidden = true; }

  function showBoothPopout(html, marker) {
    if (!els.popout || !marker) return;
    els.popout.innerHTML = html;
    els.popout.hidden = false;
    var stage = els.mapStage.getBoundingClientRect();
    var r = marker.getBoundingClientRect();
    var left = r.left - stage.left + r.width / 2 + 14;
    var top = r.top - stage.top - 8;
    if (left + 240 > stage.width) left = left - 260;
    if (top < 8) top = 8;
    els.popout.style.left = left + "px";
    els.popout.style.top = top + "px";
  }
  function hideBoothPopout() { if (els.popout) els.popout.hidden = true; }

  /* ---------------------------------------------------------
     Labels: collision avoidance, priority, leader lines
  --------------------------------------------------------- */
  function estimateWidth(text, fontSize) {
    var w = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (c === " ") w += 0.30;
      else if (/[ilI.,:;'|]/.test(c)) w += 0.30;
      else if (/[MW@%]/.test(c)) w += 0.82;
      else if (/[A-Z]/.test(c)) w += 0.64;
      else w += 0.53;
    }
    return Math.max(fontSize, w * fontSize);
  }

  function overlaps(a, b) {
    return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
  }

  function placeLabels(items, kind, opts) {
    opts = opts || {};
    var vb = getCurrentView();
    var k = opts.scale || 0.0105;
    var fontSize = opts.fontSize || Math.min(16, Math.max(1.4, vb.w * k));
    var pad = fontSize * 0.34;
    var placed = [];
    var maxLabels = opts.max || Math.min(26, Math.max(4, Math.round(vb.w * vb.h / (fontSize * fontSize * 220))));
    var sorted = items.slice().sort(function (a, b) {
      return (b.priority || 0) - (a.priority || 0) || (b.area || 0) - (a.area || 0);
    });

    var offs = [
      [0, 0],
      [0, -1.55], [0, 1.55], [1.7, 0], [-1.7, 0],
      [1.35, -1.35], [1.35, 1.35], [-1.35, -1.35], [-1.35, 1.35],
      [0, -2.9], [0, 2.9], [3, 0], [-3, 0],
      [2.6, -2.6], [2.6, 2.6], [-2.6, -2.6], [-2.6, 2.6]
    ];

    sorted.forEach(function (it, idx) {
      if (placed.length >= maxLabels) return;
      var text = it.label;
      if (!text) return;
      var estW = estimateWidth(text, fontSize);
      var estH = fontSize * 1.12;
      var chosen = null;
      for (var oi = 0; oi < offs.length; oi++) {
        var ox = offs[oi][0] * fontSize;
        var oy = offs[oi][1] * fontSize;
        var x = it.x + ox, y = it.y + oy;
        var box = { x: x - estW / 2 - pad, y: y - estH / 2 - pad, w: estW + pad * 2, h: estH + pad * 2 };
        var hit = placed.some(function (p) { return overlaps(box, p); });
        if (!hit) { chosen = { x: x, y: y, box: box }; break; }
      }
      if (!chosen && (idx === 0 || opts.force)) {
        var x0 = it.x, y0 = it.y;
        chosen = { x: x0, y: y0, box: { x: x0 - estW / 2 - pad, y: y0 - estH / 2 - pad, w: estW + pad * 2, h: estH + pad * 2 } };
      }
      if (!chosen) return;
      placed.push(chosen.box);

      var g = svgEl("g", {
        class: "ii-label ii-label--" + kind + (it.muted ? " is-muted" : "") + (it.strong ? " is-strong" : ""),
        "aria-hidden": "true"
      }, els.labels);
      g.style.setProperty("--d", String(Math.min(idx * 42, 520)));

      var moved = Math.abs(chosen.x - it.x) > fontSize * 0.7 || Math.abs(chosen.y - it.y) > fontSize * 0.7;
      if (moved && opts.leader !== false) {
        svgEl("line", {
          x1: it.x.toFixed(2), y1: it.y.toFixed(2),
          x2: chosen.x.toFixed(2), y2: chosen.y.toFixed(2),
          class: "ii-leader"
        }, g);
      }
      var t = svgEl("text", {
        x: chosen.x.toFixed(2),
        y: chosen.y.toFixed(2),
        "text-anchor": "middle",
        "dominant-baseline": "central"
      }, g);
      t.style.fontSize = fontSize.toFixed(2) + "px";
      t.style.strokeWidth = Math.max(0.5, fontSize * 0.26).toFixed(2) + "px";
      t.textContent = text;

      if (it.id) {
        g.setAttribute("data-sync", it.id);
        g.addEventListener("mouseenter", function () { syncList(it.id, true); if (opts.onHover) opts.onHover(it); });
        g.addEventListener("mouseleave", function () { syncList(it.id, false); });
        g.addEventListener("click", function (e) { e.stopPropagation(); if (opts.onClick) opts.onClick(it); });
      }
    });
    return placed.length;
  }

  function addLabel(x, y, text, kind, parent) {
    var g = svgEl("g", { class: "ii-label ii-label--" + kind, "aria-hidden": "true" }, parent || els.labels);
    var t = svgEl("text", {
      x: x.toFixed(1), y: y.toFixed(1),
      "text-anchor": "middle", "dominant-baseline": "central"
    }, g);
    var fs = Math.min(16, Math.max(1.4, getCurrentView().w * (kind === "empty" ? 0.006 : 0.013)));
    t.style.fontSize = fs.toFixed(2) + "px";
    t.style.strokeWidth = Math.max(0.5, fs * 0.26).toFixed(2) + "px";
    t.textContent = text;
    return g;
  }

  /* ---------------------------------------------------------
     Panel synchronization
  --------------------------------------------------------- */
  function syncList(id, on) {
    if (!els.list || id == null) return;
    var btns = els.list.querySelectorAll(".ii-list-btn");
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].getAttribute("data-id") === String(id)) btns[i].classList.toggle("is-synced", !!on);
    }
  }
  function syncMap(id, on) {
    if (!id) return;
    [els.states, els.districts, els.acs, els.booths].forEach(function (layer) {
      if (!layer) return;
      var nodes = layer.querySelectorAll("[data-sync]");
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].getAttribute("data-sync") === String(id)) nodes[i].classList.toggle("is-synced", !!on);
      }
    });
  }
  function clearSync() {
    if (els.list) Array.prototype.slice.call(els.list.querySelectorAll(".is-synced")).forEach(function (n) { n.classList.remove("is-synced"); });
    [els.districts, els.acs, els.booths].forEach(function (layer) {
      if (!layer) return;
      Array.prototype.slice.call(layer.querySelectorAll(".is-synced")).forEach(function (n) { n.classList.remove("is-synced"); });
    });
  }

  /* ---------------------------------------------------------
     Panels
  --------------------------------------------------------- */
  function pulsePanel() {
    var p = document.getElementById("iiStatePanel");
    if (!p) return;
    p.classList.remove("is-updating");
    void p.offsetWidth;
    p.classList.add("is-updating");
    setTimeout(function () { p.classList.remove("is-updating"); }, 700);
  }

  function setStats(rows, source) {
    var pairs = [[els.l1, els.v1], [els.l2, els.v2], [els.l3, els.v3], [els.l4, els.v4]];
    pairs.forEach(function (p, i) {
      var row = (rows || [])[i] || { label: "—", value: "—" };
      p[0].textContent = row.label;
      p[1].textContent = row.value;
      p[1].classList.toggle("ii-stat-note", !!row.note);
    });
    if (els.source) els.source.textContent = source || "Source: NBMC atlas data";
  }

  function setPanelList(title, items, onClick) {
    if (!items || !items.length) {
      els.listWrap.hidden = true;
      els.list.innerHTML = "";
      return;
    }
    els.listTitle.textContent = title;
    els.list.innerHTML = items.map(function (it) {
      return '<li><button type="button" class="ii-list-btn" data-id="' + esc(it.id) + '">' +
        '<span class="ii-list-name">' + esc(it.label) + '</span>' +
        (it.meta ? '<span class="ii-list-meta">' + esc(it.meta) + '</span>' : '') +
        '</button></li>';
    }).join("");
    els.listWrap.hidden = false;
    Array.prototype.slice.call(els.list.querySelectorAll(".ii-list-btn")).forEach(function (btn) {
      var id = btn.getAttribute("data-id");
      btn.addEventListener("click", function () { if (onClick) onClick(id); });
      btn.addEventListener("mouseenter", function () { syncMap(id, true); });
      btn.addEventListener("mouseleave", function () { syncMap(id, false); });
    });
  }

  function setPartyLegend(entries) {
    if (!els.partyLegend || !els.partyList) return;
    var list = (entries || []).filter(function (e) { return e && e[0]; }).slice(0, 6);
    if (!list.length) { els.partyLegend.hidden = true; els.partyList.innerHTML = ""; return; }
    els.partyLegend.hidden = false;
    els.partyList.innerHTML = list.map(function (e) {
      return '<li class="ii-party-item"><span class="ii-party-chip" style="--pc:' + partyColor(e[0]) + '"></span>' +
        '<span class="ii-party-name">' + esc(e[0]) + '</span>' +
        '<span class="ii-party-seats">' + esc(e[1]) + '</span></li>';
    }).join("");
  }

  function panelIndia() {
    els.kicker.textContent = "National overview";
    if (els.index) els.index.textContent = "01";
    els.name.textContent = "India";
    els.sub.textContent = "Select a state to expand its boundaries and explore districts, constituencies and booth locations.";

    var totalSeats = 0, topParty = null, topSeats = 0, partyTotals = {};
    (state.atlas.states || []).forEach(function (s) {
      var yr = s.years && s.years[state.year];
      if (!yr) return;
      totalSeats += (yr.total || 0);
      (yr.parties || []).forEach(function (p) { partyTotals[p[0]] = (partyTotals[p[0]] || 0) + (p[1] || 0); });
    });
    var ordered = Object.keys(partyTotals).map(function (p) { return [p, partyTotals[p]]; }).sort(function (a, b) { return b[1] - a[1]; });
    if (ordered.length) { topParty = ordered[0][0]; topSeats = ordered[0][1]; }
    var majority = totalSeats ? Math.floor(totalSeats / 2) + 1 : null;

    setStats([
      { label: "Lok Sabha seats mapped", value: totalSeats ? String(totalSeats) : "—" },
      { label: "Leading party", value: topParty || "—", note: true },
      { label: "Leading party seats", value: totalSeats ? String(topSeats) : "—" },
      { label: "Majority mark", value: majority ? String(majority) : "—", note: true }
    ], "Source: NBMC atlas data (Lok Sabha)");

    els.yearTag.textContent = "Year " + state.year;
    setPartyLegend(ordered);
    setPanelList("States & union territories", (state.atlas.states || []).slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (s) {
      var yr = s.years && s.years[state.year];
      return { id: s.slug, label: s.name, meta: yr ? (yr.winner + " · " + yr.winnerSeats + "/" + yr.total) : "" };
    }), function (id) { selectState(id); });
    pulsePanel();
  }

  function panelState(slug) {
    var s = getState(slug);
    var yr = getYearData(slug, state.year);
    var det = getDetails(slug);
    var dGeo = getDistrictsGeo(slug);
    var districtCount = dGeo ? dGeo.districts.length : (det ? det.districts : null);
    var acCount = det ? det.mlas : null;
    if (state.acCache[slug]) {
      acCount = 0;
      Object.keys(state.acCache[slug].districts || {}).forEach(function (k) { acCount += (state.acCache[slug].districts[k].acs || []).length; });
    }
    els.kicker.textContent = "State selected";
    if (els.index) els.index.textContent = "02";
    els.name.textContent = s ? s.name : slug;
    if (!yr || !yr.total) {
      els.sub.textContent = "No compiled Lok Sabha result available for " + state.year + " for this state/UT.";
    } else {
      var runner = yr.parties && yr.parties[1] ? yr.parties[1] : null;
      els.sub.textContent = yr.winner + " led in " + state.year + (runner ? " (runner-up " + runner[0] + " " + runner[1] + ")." : ".") + " Select a district to drill deeper.";
    }
    setStats([
      { label: "Districts", value: num(districtCount) },
      { label: "Assembly constituencies", value: num(acCount) },
      { label: "Lok Sabha seats (" + state.year + ")", value: yr ? num(yr.total) : "—" },
      { label: "Polling booths", value: "Select constituency", note: true }
    ], "Source: NBMC atlas + India-Hex district boundaries");
    els.yearTag.textContent = "Year " + state.year;
    setPartyLegend(yr && yr.parties ? yr.parties : []);

    var items = [];
    if (dGeo && dGeo.districts) {
      items = dGeo.districts.slice().sort(function (a, b) { return a.n.localeCompare(b.n); }).map(function (d) {
        return { id: d.n, label: d.n, meta: "" };
      });
    }
    setPanelList(items.length ? "Districts" : "", items, function (name) { selectDistrict(name); });
    pulsePanel();
  }

  function panelDistrict(slug, districtName) {
    var s = getState(slug);
    var acData = state.acCache[slug];
    var acs = [];
    if (acData && acData.districts && acData.districts[districtName]) acs = acData.districts[districtName].acs || [];
    els.kicker.textContent = "District selected";
    if (els.index) els.index.textContent = "03";
    els.name.textContent = districtName;
    els.sub.textContent = "Assembly constituencies inside " + districtName + ", " + (s ? s.name : "") + ". Select a constituency to see booth locations.";
    setStats([
      { label: "District", value: districtName, note: true },
      { label: "Assembly constituencies", value: acs.length ? String(acs.length) : "—" },
      { label: "State", value: s ? s.name : slug, note: true },
      { label: "Booth data", value: (acs.some(function (a) { return a.booths && a.booths.length; }) ? "Available" : "Not in dataset"), note: true }
    ], "Source: India-Hex AC boundaries (integrated)");
    els.yearTag.textContent = "Year " + state.year;
    setPartyLegend([]);
    setPanelList(acs.length ? "Assembly constituencies" : "", acs.slice().sort(function (a, b) { return (a.number || 0) - (b.number || 0); }).map(function (a) {
      return { id: String(a.number) + "||" + a.name, label: (a.number ? "AC " + a.number + " · " : "") + a.name, meta: (a.booths && a.booths.length) ? (a.booths.length + " booths") : "" };
    }), function (id) { var parts = id.split("||"); selectAC(parts[1], Number(parts[0])); });
    pulsePanel();
  }

  function panelAC(slug, districtName, acName) {
    var s = getState(slug);
    var ac = findAC(slug, districtName, acName);
    var booths = ac && ac.booths ? ac.booths : [];
    els.kicker.textContent = "Assembly constituency";
    if (els.index) els.index.textContent = "04";
    els.name.textContent = acName;
    els.sub.textContent = "Constituency boundary" + (ac && ac.number ? " (AC " + ac.number + ")" : "") + " in " + districtName + ", " + (s ? s.name : "") + ".";
    setStats([
      { label: "AC number", value: ac && ac.number ? String(ac.number) : "—" },
      { label: "District", value: districtName, note: true },
      { label: "Polling booths", value: booths.length ? String(booths.length) : "Not available" },
      { label: "Booth geometry", value: "Points only", note: true }
    ], "Source: NBMC constituency data" + (booths.length ? " + booth locations" : ""));
    els.yearTag.textContent = "Year " + state.year;
    setPartyLegend([]);
    if (booths.length) {
      setPanelList("Polling booths", booths.map(function (b, i) {
        var label = b.name || b.boothName || b.psName || b.address || ("Booth " + (b.number || b.booth || (i + 1)));
        var meta = b.number ? ("#" + b.number) : (b.booth ? ("#" + b.booth) : "");
        return { id: String(i), label: label, meta: meta };
      }), function (id) { selectBooth(Number(id)); });
    } else {
      setPanelList("", [], null);
      els.listWrap.hidden = false;
      els.listTitle.textContent = "Polling booths";
      els.list.innerHTML = '<li class="ii-list-empty">Booth-level location data is not available for this constituency in the current dataset. The boundary shown is the constituency boundary, not a booth catchment area.</li>';
    }
    pulsePanel();
  }

  function panelBooth(slug, districtName, acName, boothIndex) {
    var ac = findAC(slug, districtName, acName);
    var b = ac && ac.booths ? ac.booths[boothIndex] : null;
    if (!b) return;
    var label = b.name || b.boothName || b.psName || b.address || ("Booth " + (b.number || b.booth || (boothIndex + 1)));
    els.kicker.textContent = "Polling booth";
    if (els.index) els.index.textContent = "05";
    els.name.textContent = label;
    els.sub.textContent = "Booth location in " + acName + ", " + districtName + ". Displayed as a point; catchment boundary not inferred.";
    setStats([
      { label: "Booth number", value: num(b.number || b.booth || (boothIndex + 1)) },
      { label: "Constituency", value: acName, note: true },
      { label: "District", value: districtName, note: true },
      { label: "Location type", value: "Point", note: true }
    ], "Source: booth location data (where available)");
    els.yearTag.textContent = "Year " + state.year;
    setPartyLegend([]);
    pulsePanel();
  }

  function findAC(slug, districtName, acName) {
    var acData = state.acCache[slug];
    if (!acData || !acData.districts || !acData.districts[districtName]) return null;
    var acs = acData.districts[districtName].acs || [];
    return acs.find(function (a) { return a.name === acName; }) || null;
  }
  function findACByNumber(slug, districtName, number, name) {
    var acData = state.acCache[slug];
    if (!acData || !acData.districts || !acData.districts[districtName]) return null;
    var acs = acData.districts[districtName].acs || [];
    return acs.find(function (a) { return String(a.number) === String(number) && (!name || a.name === name); }) || acs.find(function (a) { return a.name === name; }) || null;
  }

  /* ---------------------------------------------------------
     Breadcrumb / depth / back
  --------------------------------------------------------- */
  function setBreadcrumb() {
    var parts = [{ label: "India", level: "india" }];
    if (state.selectedState) parts.push({ label: (getState(state.selectedState) || {}).name || state.selectedState, level: "state", slug: state.selectedState });
    if (state.selectedDistrict) parts.push({ label: state.selectedDistrict, level: "district" });
    if (state.selectedAC) parts.push({ label: state.selectedAC, level: "ac" });
    els.breadcrumb.innerHTML = parts.map(function (p, i) {
      var cur = i === parts.length - 1;
      return '<button type="button" class="ii-crumb ' + (cur ? 'is-current' : '') + '" data-level="' + esc(p.level) + '"' + (cur ? ' aria-current="page"' : '') + '>' + esc(p.label) + '</button>';
    }).join('<span class="ii-crumb-sep" aria-hidden="true">/</span>');
  }

  function setDepth(level) {
    var order = ["india", "state", "district", "ac"];
    var idx = order.indexOf(level);
    depthItems.forEach(function (li, i) {
      li.classList.toggle("is-active", i === idx);
      li.classList.toggle("is-complete", i < idx);
      var btn = li.querySelector(".ii-depth-step");
      if (!btn) return;
      btn.disabled = i > idx;
      if (i === idx) btn.setAttribute("aria-current", "step"); else btn.removeAttribute("aria-current");
    });
    if (els.back) els.back.disabled = level === "india";
  }

  /* ---------------------------------------------------------
     India view
  --------------------------------------------------------- */
  function stateFill(slug) {
    var yr = getYearData(slug, state.year);
    return yr && yr.winner ? partyColor(yr.winner) : "#B9AF97";
  }

  function renderIndia() {
    clearAll();
    viewToken++;
    state.animating = false;
    els.states.style.opacity = "1";
    els.states.style.transition = "none";
    setView(HOME);
    els.base.style.opacity = "1";
    els.labels.style.opacity = "1";
    hideBoothPopout();

    var geo = state.atlas.geo || {};
    var slugs = Object.keys(geo);
    slugs.forEach(function (slug, i) {
      var s = getState(slug);
      var p = makePath({
        d: geo[slug],
        class: "ii-shape ii-state-shape",
        "data-slug": slug,
        "data-sync": slug,
        tabindex: "0",
        role: "button",
        "aria-label": (s ? s.name : slug) + ". Click to expand state."
      }, els.states);
      p.style.fill = stateFill(slug);
      p.dataset.fill = stateFill(slug);
      p.style.animationDelay = Math.min(i * 14, 500) + "ms";

      p.addEventListener("mouseenter", function (e) { onStateHover(e, slug); syncList(slug, true); });
      p.addEventListener("mousemove", function (e) { positionTip(e); });
      p.addEventListener("mouseleave", function () { p.style.fill = p.dataset.fill; hideTip(); syncList(slug, false); });
      p.addEventListener("click", function () { if (consumeClick()) return; selectState(slug); });
      p.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectState(slug); }
      });
    });

    // state labels, collision-aware and prioritised by area
    var items = [];
    slugs.forEach(function (slug) {
      if (!geo[slug]) return;
      var b = pathBBox(geo[slug]);
      var s = getState(slug);
      items.push({ x: b.x + b.width / 2, y: b.y + b.height / 2, label: (s ? s.name : slug), area: b.width * b.height, priority: b.width * b.height, id: slug });
    });
    placeLabels(items, "state", {
      scale: 0.0095, max: 20, leader: false,
      onClick: function (it) { selectState(it.id); }
    });

    hideStatus();
    setHint("Click a state to expand");
    setDepth("india");
    setBreadcrumb();
    panelIndia();
  }

  function onStateHover(evt, slug) {
    if (state.level !== "india" || state.animating) return;
    var s = getState(slug);
    var yr = getYearData(slug, state.year);
    if (!s) return;
    var html = "<b>" + esc(s.name) + "</b>";
    if (yr && yr.total) html += '<span class="ii-tip-sub">' + esc(yr.winner) + " · " + yr.winnerSeats + "/" + yr.total + " seats (" + esc(state.year) + ")</span>";
    html += '<span class="ii-tip-sub ii-tip-muted">Click to expand state</span>';
    showTip(html, evt);
    var path = els.states.querySelector('[data-slug="' + slug + '"]');
    if (path) path.style.fill = "#B8322C";
  }

  function updateIndiaFills() {
    Array.prototype.slice.call(els.states.querySelectorAll(".ii-state-shape")).forEach(function (p) {
      var c = stateFill(p.getAttribute("data-slug"));
      p.style.fill = c;
      p.dataset.fill = c;
    });
  }

  /* ---------------------------------------------------------
     State view
  --------------------------------------------------------- */
  function selectState(slug) {
    if (state.animating) return;
    enterState(slug, true);
  }

  function enterState(slug, animate) {
    if (!slug || !state.atlas.geo[slug]) return;
    state.level = "state";
    state.selectedState = slug;
    state.selectedDistrict = null;
    state.selectedAC = null;
    state.selectedBooth = null;
    hideTip(); hideBoothPopout();
    setBreadcrumb(); setDepth("state");
    panelState(slug);
    showStatus("Expanding state…");
    fadeLayer(els.labels, 0, 220);
    fadeLayer(els.states, 0.18, 520);

    var target = viewForBox(pathBBox(state.atlas.geo[slug]), 0.16);
    var go = function () { renderStateDetail(slug); };
    if (animate === false) { setView(target); go(); }
    else animateViewBox(target, 820, go);
  }

  function renderStateDetail(slug) {
    clearAll();
    els.states.style.opacity = "1";
    els.states.style.transition = "none";
    els.labels.style.opacity = "1";
    var dGeo = getDistrictsGeo(slug);
    var statePath = state.atlas.geo[slug];
    var outline = makePath({ d: statePath, class: "ii-shape ii-state-outline" }, els.base);
    outline.style.fillOpacity = "1";

    if (!dGeo || !dGeo.districts || !dGeo.districts.length) {
      var bb = pathBBox(statePath);
      addLabel(bb.x + bb.width / 2, bb.y + bb.height / 2, "District boundaries not available in the dataset", "empty");
      hideStatus();
      panelState(slug);
      setHint("No district geometry for this state");
      ensureACData(slug);
      return;
    }

    var districtPaths = [];
    var items = [];
    dGeo.districts.forEach(function (d, i) {
      var p = makePath({
        d: d.d,
        class: "ii-shape ii-district-shape",
        "data-district": d.n,
        "data-sync": d.n,
        tabindex: "0",
        role: "button",
        "aria-label": d.n + " district. Click to explore assembly constituencies."
      }, els.districts);
      districtPaths.push(p);
      p.style.animationDelay = Math.min(i * 20, 480) + "ms";

      var bb = p.getBBox();
      items.push({
        x: (d.x != null ? d.x : bb.x + bb.width / 2),
        y: (d.y != null ? d.y : bb.y + bb.height / 2),
        label: d.n,
        area: bb.width * bb.height,
        priority: bb.width * bb.height,
        id: d.n
      });

      p.addEventListener("mouseenter", function (e) { onDistrictHover(e, slug, d.n); syncList(d.n, true); });
      p.addEventListener("mousemove", function (e) { positionTip(e); });
      p.addEventListener("mouseleave", function () { hideTip(); syncList(d.n, false); });
      p.addEventListener("click", function () { if (consumeClick()) return; selectDistrict(d.n); });
      p.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectDistrict(d.n); }
      });
    });

    // fit the camera to the districts' real extent (stable aspect)
    var bAll = null;
    districtPaths.forEach(function (p) {
      var bb = p.getBBox();
      if (!bAll) bAll = { minX: bb.x, minY: bb.y, maxX: bb.x + bb.width, maxY: bb.y + bb.height };
      else {
        bAll.minX = Math.min(bAll.minX, bb.x); bAll.minY = Math.min(bAll.minY, bb.y);
        bAll.maxX = Math.max(bAll.maxX, bb.x + bb.width); bAll.maxY = Math.max(bAll.maxY, bb.y + bb.height);
      }
    });
    if (bAll) {
      var box = { x: bAll.minX, y: bAll.minY, width: bAll.maxX - bAll.minX, height: bAll.maxY - bAll.minY };
      setView(viewForBox(box, 0.1));
    }

    // progressive fill + boundary tracing
    districtPaths.forEach(function (p, i) { tracePath(p, 900, Math.min(i * 18, 320)); });
    revealFills(districtPaths, 120);

    placeLabels(items, "district", {
      scale: 0.012, max: 18, leader: true,
      onClick: function (it) { selectDistrict(it.id); }
    });

    hideStatus();
    panelState(slug);
    setHint("Click a district to expand");
    ensureACData(slug);
  }

  function onDistrictHover(evt, slug, districtName) {
    if (state.level !== "state" || state.animating) return;
    var html = "<b>" + esc(districtName) + "</b>";
    var acData = state.acCache[slug];
    if (acData && acData.districts && acData.districts[districtName]) {
      var n = (acData.districts[districtName].acs || []).length;
      html += '<span class="ii-tip-sub">' + n + " assembly constituencies</span>";
    }
    html += '<span class="ii-tip-sub ii-tip-muted">Click to expand district</span>';
    showTip(html, evt);
  }

  function ensureACData(slug) {
    if (state.acCache[slug]) return Promise.resolve(state.acCache[slug]);
    if (state.acCache["__loading_" + slug]) return state.acCache["__loading_" + slug];
    var p = fetch("../assets/ac-data/" + slug + ".json", { cache: "force-cache" }).then(function (r) {
      if (!r.ok) throw new Error("not found");
      return r.json();
    }).then(function (data) {
      state.acCache[slug] = data;
      delete state.acCache["__loading_" + slug];
      return data;
    }).catch(function () {
      delete state.acCache["__loading_" + slug];
      return null;
    });
    state.acCache["__loading_" + slug] = p;
    return p;
  }

  /* ---------------------------------------------------------
     District view
  --------------------------------------------------------- */
  function selectDistrict(districtName) {
    if (state.animating) return;
    var slug = state.selectedState;
    if (!slug) return;
    hideTip();
    showStatus("Expanding district…");
    ensureACData(slug).then(function () {
      state.level = "district";
      state.selectedDistrict = districtName;
      state.selectedAC = null;
      state.selectedBooth = null;
      setBreadcrumb(); setDepth("district");
      enterDistrict(slug, districtName, true);
    });
  }

  function enterDistrict(slug, districtName, animate) {
    var dGeo = getDistrictsGeo(slug);
    if (!dGeo) { hideStatus(); return; }
    var district = dGeo.districts.find(function (d) { return d.n === districtName; });
    if (!district) { hideStatus(); return; }
    fadeLayer(els.labels, 0, 200);
    var target = viewForBox(pathBBox(district.d), 0.16);
    var go = function () { renderDistrictDetail(slug, districtName, district); };
    if (animate === false) { setView(target); go(); }
    else animateViewBox(target, 780, go);
  }

  function renderDistrictDetail(slug, districtName, district) {
    clearAll();
    els.labels.style.opacity = "1";
    var dGeo = getDistrictsGeo(slug);
    var acData = state.acCache[slug];
    var acs = (acData && acData.districts && acData.districts[districtName]) ? acData.districts[districtName].acs : [];

    // faded neighbouring context
    dGeo.districts.forEach(function (d) {
      makePath({
        d: d.d,
        class: "ii-shape ii-district-shape " + (d.n === districtName ? "is-context-selected" : "is-context")
      }, els.base);
    });

    makePath({ d: district.d, class: "ii-shape ii-district-focus-outline" }, els.districts);

    if (acs && acs.length) {
      var acPaths = [];
      var items = [];
      acs.forEach(function (ac) {
        var syncId = String(ac.number || "") + "||" + ac.name;
        var p = makePath({
          d: ac.d,
          class: "ii-shape ii-ac-shape",
          "data-ac": ac.name,
          "data-acno": ac.number || "",
          "data-sync": syncId,
          tabindex: "0",
          role: "button",
          "aria-label": (ac.number ? "AC " + ac.number + " " : "") + ac.name + ". Click to explore booths."
        }, els.acs);
        acPaths.push(p);
        var bb = p.getBBox();
        items.push({
          x: (ac.lx != null ? ac.lx : bb.x + bb.width / 2),
          y: (ac.ly != null ? ac.ly : bb.y + bb.height / 2),
          label: ac.name.replace(/\s*\(SC\)\s*/i, ""),
          area: bb.width * bb.height,
          priority: bb.width * bb.height,
          id: syncId
        });
        p.addEventListener("mouseenter", function (e) { onACHover(e, slug, districtName, ac); syncList(syncId, true); });
        p.addEventListener("mousemove", function (e) { positionTip(e); });
        p.addEventListener("mouseleave", function () { hideTip(); syncList(syncId, false); });
        p.addEventListener("click", function () { if (consumeClick()) return; selectAC(ac.name, ac.number); });
        p.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectAC(ac.name, ac.number); }
        });
      });
      acPaths.forEach(function (p, i) { tracePath(p, 820, Math.min(i * 20, 380)); });
      revealFills(acPaths, 100);

      placeLabels(items, "ac", {
        scale: 0.0115, max: 16, leader: true,
        onClick: function (it) { var parts = it.id.split("||"); selectAC(parts[1], Number(parts[0])); }
      });
    } else {
      var bb = pathBBox(district.d);
      addLabel(bb.x + bb.width / 2, bb.y + bb.height / 2, "Assembly constituency boundaries not available", "empty");
    }

    hideStatus();
    panelDistrict(slug, districtName);
    setHint("Click a constituency to view booths");
  }

  function onACHover(evt, slug, districtName, ac) {
    if (state.level !== "district" || state.animating) return;
    var html = "<b>" + esc(ac.name) + "</b>";
    if (ac.number) html += '<span class="ii-tip-sub">AC ' + esc(ac.number) + " · " + esc(districtName) + "</span>";
    var hasBooths = ac.booths && ac.booths.length;
    html += '<span class="ii-tip-sub ii-tip-muted">' + (hasBooths ? (ac.booths.length + " booth points available") : "Booth data may be unavailable") + "</span>";
    showTip(html, evt);
  }

  /* ---------------------------------------------------------
     AC / Booth view
  --------------------------------------------------------- */
  function selectAC(acName, acNumber) {
    if (state.animating) return;
    var slug = state.selectedState;
    var districtName = state.selectedDistrict;
    if (!slug || !districtName) return;
    var ac = findACByNumber(slug, districtName, acNumber, acName);
    if (!ac) return;
    hideTip(); hideBoothPopout();
    state.level = "ac";
    state.selectedAC = ac.name;
    state.selectedBooth = null;
    setBreadcrumb(); setDepth("ac");
    enterAC(slug, districtName, ac, true);
  }

  function enterAC(slug, districtName, ac, animate) {
    fadeLayer(els.labels, 0, 180);
    var target = viewForBox(pathBBox(ac.d), 0.2);
    var go = function () { renderACDetail(slug, districtName, ac); };
    if (animate === false) { setView(target); go(); }
    else animateViewBox(target, 720, go);
  }

  function renderACDetail(slug, districtName, ac) {
    clearAll();
    els.labels.style.opacity = "1";
    var dGeo = getDistrictsGeo(slug);
    var acData = state.acCache[slug];
    var district = dGeo && dGeo.districts.find(function (d) { return d.n === districtName; });
    var acs = (acData && acData.districts && acData.districts[districtName]) ? acData.districts[districtName].acs : [];

    if (district) makePath({ d: district.d, class: "ii-shape ii-district-context-outline" }, els.base);
    acs.forEach(function (a) {
      makePath({
        d: a.d,
        class: "ii-shape ii-ac-shape " + (a.name === ac.name ? "is-focus" : "is-context")
      }, els.acs);
    });

    var focus = makePath({ d: ac.d, class: "ii-shape ii-ac-focus", filter: "url(#ii-glow-soft)" }, els.highlight);
    tracePath(focus, 780, 40);

    var bb = pathBBox(ac.d);
    addLabel((ac.lx != null ? ac.lx : bb.x + bb.width / 2), (ac.ly != null ? ac.ly : bb.y + bb.height / 2), ac.name, "ac-focus");

    renderBooths(ac);

    hideStatus();
    panelAC(slug, districtName, ac.name);
    setHint(ac.booths && ac.booths.length ? "Click a booth point for details" : "Booth points not available for this constituency");
  }

  function renderBooths(ac) {
    clearGroup(els.booths);
    hideBoothPopout();
    var booths = ac.booths || [];
    if (!booths.length) return;

    var pts = [];
    var vb = getCurrentView();
    booths.forEach(function (b, i) {
      var lat = b.lat || b.latitude || b.y;
      var lon = b.lon || b.lng || b.longitude || b.x;
      if (typeof lat !== "number" || typeof lon !== "number") return;
      if (lon < vb.x - 50 || lon > vb.x + vb.w + 50 || lat < vb.y - 50 || lat > vb.y + vb.h + 50) return;
      pts.push({ x: lon, y: lat, b: b, i: i });
    });

    if (!pts.length) {
      var bb = pathBBox(ac.d);
      addLabel(bb.x + bb.width / 2, bb.y + bb.height * 0.86, "Booth locations not mapped in the current dataset", "empty");
      return;
    }

    pts.forEach(function (pt, n) {
      var g = svgEl("g", {
        class: "ii-booth",
        transform: "translate(" + pt.x.toFixed(2) + " " + pt.y.toFixed(2) + ")",
        tabindex: "0", role: "button",
        "data-sync": String(pt.i),
        "aria-label": (pt.b.name || pt.b.boothName || ("Booth " + (pt.b.number || pt.i + 1))) + ". Press Enter for details.",
        style: "animation-delay:" + Math.min(n * 60, 700) + "ms"
      }, els.booths);
      svgEl("circle", { r: "3.4", class: "ii-booth-ring" }, g);
      svgEl("circle", { r: "1.7", class: "ii-booth-dot" }, g);
      svgEl("circle", { r: "4.6", class: "ii-booth-hit" }, g);

      var open = function (e) {
        e.stopPropagation();
        state.selectedBooth = pt.i;
        panelBooth(state.selectedState, state.selectedDistrict, state.selectedAC, pt.i);
        highlightBooth(pt.i);
        var label = pt.b.name || pt.b.boothName || pt.b.psName || ("Booth " + (pt.b.number || pt.i + 1));
        showBoothPopout(
          '<p class="ii-pop-kicker">Polling booth</p>' +
          '<p class="ii-pop-title">' + esc(label) + '</p>' +
          (pt.b.number ? '<p class="ii-pop-meta">Booth #' + esc(pt.b.number) + '</p>' : '') +
          '<p class="ii-pop-meta">' + esc(state.selectedAC) + ' · ' + esc(state.selectedDistrict) + '</p>',
          g
        );
      };
      g.addEventListener("click", open);
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(e); } });
      g.addEventListener("mouseenter", function (e) {
        var label = pt.b.name || pt.b.boothName || pt.b.psName || ("Booth " + (pt.b.number || pt.i + 1));
        showTip("<b>" + esc(label) + "</b>" + (pt.b.number ? '<span class="ii-tip-sub">Booth #' + esc(pt.b.number) + '</span>' : ''), e);
        syncList(String(pt.i), true);
      });
      g.addEventListener("mouseleave", function () { hideTip(); syncList(String(pt.i), false); });
    });
  }

  function highlightBooth(index) {
    Array.prototype.slice.call(els.booths.querySelectorAll(".ii-booth")).forEach(function (g) {
      g.classList.toggle("is-active", g.getAttribute("data-sync") === String(index));
    });
  }

  function selectBooth(index) {
    var ac = findAC(state.selectedState, state.selectedDistrict, state.selectedAC);
    if (!ac || !ac.booths || !ac.booths[index]) return;
    state.selectedBooth = index;
    panelBooth(state.selectedState, state.selectedDistrict, state.selectedAC, index);
    highlightBooth(index);
  }

  /* ---------------------------------------------------------
     Navigation
  --------------------------------------------------------- */
  function goToLevel(level) {
    hideTip(); hideBoothPopout();
    if (level === "india") {
      state.level = "india";
      state.selectedState = null; state.selectedDistrict = null; state.selectedAC = null; state.selectedBooth = null;
      setBreadcrumb(); setDepth("india");
      fadeLayer(els.labels, 0, 220);
      animateViewBox(HOME, 700, renderIndia);
      return;
    }
    if (level === "state" && state.selectedState) {
      state.level = "state";
      state.selectedDistrict = null; state.selectedAC = null; state.selectedBooth = null;
      setBreadcrumb(); setDepth("state");
      enterState(state.selectedState, true);
      return;
    }
    if (level === "district" && state.selectedState && state.selectedDistrict) {
      state.level = "district";
      state.selectedAC = null; state.selectedBooth = null;
      setBreadcrumb(); setDepth("district");
      enterDistrict(state.selectedState, state.selectedDistrict, true);
      return;
    }
    if (level === "ac" && state.selectedState && state.selectedDistrict && state.selectedAC) {
      var ac = findAC(state.selectedState, state.selectedDistrict, state.selectedAC);
      if (!ac) return;
      state.level = "ac";
      state.selectedBooth = null;
      setBreadcrumb(); setDepth("ac");
      enterAC(state.selectedState, state.selectedDistrict, ac, true);
    }
  }

  function backOneLevel() {
    if (state.level === "ac") goToLevel("district");
    else if (state.level === "district") goToLevel("state");
    else if (state.level === "state") goToLevel("india");
  }

  function resetView() {
    hideTip(); hideBoothPopout();
    state.level = "india";
    state.selectedState = null; state.selectedDistrict = null; state.selectedAC = null; state.selectedBooth = null;
    setBreadcrumb(); setDepth("india");
    fadeLayer(els.labels, 0, 200);
    animateViewBox(HOME, 650, renderIndia);
  }

  els.breadcrumb.addEventListener("click", function (e) {
    var btn = e.target.closest(".ii-crumb");
    if (!btn || btn.classList.contains("is-current")) return;
    goToLevel(btn.getAttribute("data-level"));
  });
  els.reset.addEventListener("click", resetView);
  if (els.back) els.back.addEventListener("click", backOneLevel);
  if (els.depthRail) {
    els.depthRail.addEventListener("click", function (e) {
      var btn = e.target.closest(".ii-depth-step");
      if (!btn || btn.disabled) return;
      var level = btn.getAttribute("data-level");
      if (level === state.level) return;
      goToLevel(level);
    });
  }

  /* ---------------------------------------------------------
     Search
  --------------------------------------------------------- */
  function buildSearchIndex() {
    var items = [];
    (state.atlas.states || []).forEach(function (s) {
      items.push({ type: "State", label: s.name, meta: "State/UT", slug: s.slug, action: function () { selectState(s.slug); } });
    });
    if (state.districtIndex && state.districtIndex.states) {
      Object.keys(state.districtIndex.states).forEach(function (slug) {
        var st = state.districtIndex.states[slug];
        (st.districts || []).forEach(function (d) {
          items.push({ type: "District", label: d.n, meta: st.name, slug: slug, district: d.n, action: function () { goToDistrictFromSearch(slug, d.n); } });
        });
      });
    }
    Object.keys(state.acCache).forEach(function (slug) {
      if (slug.indexOf("__loading_") === 0) return;
      var acData = state.acCache[slug];
      if (!acData || !acData.districts) return;
      Object.keys(acData.districts).forEach(function (dn) {
        (acData.districts[dn].acs || []).forEach(function (ac) {
          items.push({ type: "AC", label: ac.name, meta: dn + (ac.number ? " · AC " + ac.number : ""), slug: slug, district: dn, ac: ac.name, acn: ac.number, action: function () { goToACFromSearch(slug, dn, ac.name, ac.number); } });
        });
      });
    });
    return items;
  }

  var searchIndex = [];
  function refreshSearchIndex() { searchIndex = buildSearchIndex(); }

  function goToDistrictFromSearch(slug, districtName) {
    hideTip();
    viewToken++;
    state.animating = false;
    state.selectedState = slug;
    state.level = "state";
    setBreadcrumb(); setDepth("state");
    renderStateDetail(slug);
    setView(viewForBox(pathBBox(state.atlas.geo[slug]), 0.16));
    panelState(slug);
    selectDistrict(districtName);
  }

  function goToACFromSearch(slug, districtName, acName, acNumber) {
    hideTip();
    viewToken++;
    state.animating = false;
    ensureACData(slug).then(function () {
      state.selectedState = slug;
      state.level = "state";
      setBreadcrumb(); setDepth("state");
      renderStateDetail(slug);
      setView(viewForBox(pathBBox(state.atlas.geo[slug]), 0.16));
      panelState(slug);
      state.selectedDistrict = districtName;
      state.level = "district";
      setBreadcrumb(); setDepth("district");
      var dGeo = getDistrictsGeo(slug);
      var district = dGeo && dGeo.districts.find(function (d) { return d.n === districtName; });
      if (district) {
        renderDistrictDetail(slug, districtName, district);
        setView(viewForBox(pathBBox(district.d), 0.16));
      }
      selectAC(acName, acNumber);
      refreshSearchIndex();
    });
  }

  function runSearch(q) {
    q = (q || "").trim().toLowerCase();
    if (!q) { els.searchResults.innerHTML = ""; els.searchResults.classList.remove("is-open"); return; }
    if (!searchIndex.length) refreshSearchIndex();
    var hits = searchIndex.filter(function (it) {
      return it.label.toLowerCase().indexOf(q) >= 0 || (it.meta && it.meta.toLowerCase().indexOf(q) >= 0);
    }).slice(0, 8);
    if (!hits.length) {
      els.searchResults.innerHTML = '<div class="ii-search-empty">No match found. Try a state, district, or constituency name.</div>';
      els.searchResults.classList.add("is-open");
      return;
    }
    els.searchResults.innerHTML = hits.map(function (it, idx) {
      return '<button type="button" class="ii-search-item" data-idx="' + idx + '"><span class="ii-search-type">' + esc(it.type) + '</span><span class="ii-search-label">' + esc(it.label) + '</span><span class="ii-search-meta">' + esc(it.meta || "") + '</span></button>';
    }).join("");
    els.searchResults.classList.add("is-open");
    Array.prototype.slice.call(els.searchResults.querySelectorAll(".ii-search-item")).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var i = Number(btn.getAttribute("data-idx"));
        var hit = hits[i];
        if (hit && hit.action) hit.action();
        els.searchResults.innerHTML = "";
        els.searchResults.classList.remove("is-open");
        els.search.value = hit ? hit.label : "";
      });
    });
  }

  els.search.addEventListener("input", function (e) { runSearch(e.target.value); });
  els.search.addEventListener("focus", function () { if (els.search.value.trim()) runSearch(els.search.value); });
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".ii-search") && !e.target.closest(".ii-search-results")) els.searchResults.classList.remove("is-open");
  });

  /* ---------------------------------------------------------
     Year buttons
  --------------------------------------------------------- */
  function initYearButtons() {
    yearBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var y = btn.getAttribute("data-year");
        if (!y || y === state.year) return;
        state.year = y;
        yearBtns.forEach(function (b) {
          var on = b.getAttribute("data-year") === state.year;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-checked", String(on));
        });
        if (state.level === "india") { updateIndiaFills(); panelIndia(); }
        else if (state.level === "state") panelState(state.selectedState);
        else if (state.level === "district") panelDistrict(state.selectedState, state.selectedDistrict);
        else if (state.level === "ac") panelAC(state.selectedState, state.selectedDistrict, state.selectedAC);
        els.yearTag.textContent = "Year " + state.year;
      });
    });
  }

  /* ---------------------------------------------------------
     Zoom / pan / keyboard
  --------------------------------------------------------- */
  function zoomAt(factor, cx, cy) {
    if (state.animating) return;
    var vb = getCurrentView();
    if (vb.w * factor < 1) return;
    var nw = vb.w * factor, nh = vb.h * factor;
    var nx = cx - (cx - vb.x) * factor;
    var ny = cy - (cy - vb.y) * factor;
    setView({ x: nx, y: ny, w: nw, h: nh });
  }
  function zoomCenter(factor) {
    var vb = getCurrentView();
    zoomAt(factor, vb.x + vb.w / 2, vb.y + vb.h / 2);
  }
  if (els.zoomIn) els.zoomIn.addEventListener("click", function () { zoomCenter(0.78); });
  if (els.zoomOut) els.zoomOut.addEventListener("click", function () { zoomCenter(1.28); });

  svg.addEventListener("wheel", function (e) {
    e.preventDefault();
    var r = svg.getBoundingClientRect();
    var vb = getCurrentView();
    var cx = vb.x + ((e.clientX - r.left) / r.width) * vb.w;
    var cy = vb.y + ((e.clientY - r.top) / r.height) * vb.h;
    zoomAt(e.deltaY > 0 ? 1.12 : 0.89, cx, cy);
  }, { passive: false });

  // drag to pan
  var drag = { active: false, moved: false, sx: 0, sy: 0, view: null, suppress: false };
  svg.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || state.animating) return;
    drag.active = true; drag.moved = false;
    drag.sx = e.clientX; drag.sy = e.clientY;
    drag.view = getCurrentView();
  });
  window.addEventListener("pointermove", function (e) {
    if (!drag.active) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    drag.moved = true;
    var r = svg.getBoundingClientRect();
    var kx = drag.view.w / r.width, ky = drag.view.h / r.height;
    setView({ x: drag.view.x - dx * kx, y: drag.view.y - dy * ky, w: drag.view.w, h: drag.view.h });
    hideTip();
  });
  window.addEventListener("pointerup", function () {
    if (drag.active && drag.moved) {
      drag.suppress = true;
      setTimeout(function () { drag.suppress = false; }, 0);
    }
    drag.active = false;
  });
  function consumeClick() {
    if (drag.suppress || drag.moved) return true;
    return false;
  }

  // keyboard map navigation
  svg.setAttribute("tabindex", "0");
  svg.setAttribute("aria-label", "Interactive India map. Arrow keys pan, plus and minus zoom, Enter selects.");
  svg.addEventListener("keydown", function (e) {
    var vb = getCurrentView();
    var step = 0.08;
    if (e.key === "ArrowLeft") { setView({ x: vb.x - vb.w * step, y: vb.y, w: vb.w, h: vb.h }); e.preventDefault(); }
    else if (e.key === "ArrowRight") { setView({ x: vb.x + vb.w * step, y: vb.y, w: vb.w, h: vb.h }); e.preventDefault(); }
    else if (e.key === "ArrowUp") { setView({ x: vb.x, y: vb.y - vb.h * step, w: vb.w, h: vb.h }); e.preventDefault(); }
    else if (e.key === "ArrowDown") { setView({ x: vb.x, y: vb.y + vb.h * step, w: vb.w, h: vb.h }); e.preventDefault(); }
    else if (e.key === "+" || e.key === "=") { zoomCenter(0.85); e.preventDefault(); }
    else if (e.key === "-" || e.key === "_") { zoomCenter(1.18); e.preventDefault(); }
    else if (e.key === "Escape") { backOneLevel(); }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!els.searchResults.classList.contains("is-open") && els.tip && els.tip.hidden) return;
    els.searchResults.classList.remove("is-open");
    hideTip();
    hideBoothPopout();
  });

  /* ---------------------------------------------------------
     Boot
  --------------------------------------------------------- */
  function boot() {
    setBreadcrumb();
    setDepth("india");
    initYearButtons();
    showStatus("Loading national map…");

    Promise.all([
      fetch("../assets/nbmc-atlas-data.json", { cache: "force-cache" }).then(function (r) { if (!r.ok) throw new Error("atlas"); return r.json(); }),
      fetch("../assets/state-details.json", { cache: "force-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("../assets/geo/india-districts.json", { cache: "force-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      state.atlas = res[0];
      state.stateDetails = res[1];
      state.districtIndex = res[2];

      if (state.atlas && state.atlas.years && state.atlas.years.indexOf(state.year) < 0) {
        state.year = state.atlas.years[state.atlas.years.length - 1] || state.year;
        yearBtns.forEach(function (b) {
          var on = b.getAttribute("data-year") === state.year;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-checked", String(on));
        });
      }

      refreshSearchIndex();
      renderIndia();
    }).catch(function (err) {
      console.error(err);
      showStatus("Could not load map data.");
      if (els.name) els.name.textContent = "Atlas unavailable";
      if (els.sub) els.sub.textContent = "Could not load ../assets/nbmc-atlas-data.json. Serve the site over HTTP (not file://).";
    });
  }

  svg.addEventListener("mousemove", function (e) { positionTip(e); });
  boot();
})();

 /* =========================================================
   NBMC — STORY GLOBE (homepage only, branch: upg_cld)
   ---------------------------------------------------------
   A custom Three.js (r134, already loaded) globe that replaces
   the Vanta GLOBE effect on the homepage. It keeps the same
   identity — red latitude/longitude wireframe, orange radiating
   signal lines, transparent on cream — and adds a lit core,
   fresnel rim, atmosphere, depth-faded back lines, research
   nodes and great-circle connection arcs.

   This file only RENDERS. All choreography (position, scale,
   which elements are visible) comes from home.js through
   window.NBMCGlobe.setState(), so the animation stays a pure
   function of scroll and reverses exactly.
========================================================= */

(() => {
    "use strict";

    const layer = document.querySelector(".story-globe-layer");
    if (!layer) return;

    const canvas = layer.querySelector(".story-globe-canvas");
    const labelHost = layer.querySelector(".story-globe-labels");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    /* Public state — written by home.js. Units: CSS px inside the layer. */
    const state = {
        x: 0, y: 0, r: 0, opacity: 0,
        spin: 0,          // scroll-linked rotation (rad)
        focus: 0,         // 0 = free rotation, 1 = rotated to the research hub
        focusSweep: 0,    // small scroll-linked drift while focused
        tilt: 0.36,
        spikes: 1, ring: 0, nodes: 0, arcs: 0, labels: 0,
        ambient: 1,       // background environment strength (scroll-driven)
        interactive: 1,   // 0 while the globe should ignore the pointer (brand reveal)
        progress: 0,      // overall story progress, used to relax user offsets
        brandDim: 0,      // how present the NBMC lettering is over the globe
        flat: 0           // 0 = normal perspective, 1 = near-orthographic (used when the globe hands over to the flat India map)
    };

    const api = {
        ready: false,
        setState(next) {
            Object.assign(state, next);
            // without WebGL the renderer never initialises: keep the state
            // (home.js still drives the fallback via CSS) but don't render
            if (api.ready) requestRender();
        }
    };
    window.NBMCGlobe = api;

    function useFallback() {
        layer.classList.add("is-fallback");
    }

    if (!window.THREE || !canvas) {
        useFallback();
        return;
    }

    const THREE = window.THREE;

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: true,
            powerPreference: "high-performance"
        });
    } catch (err) {
        useFallback();
        return;
    }

    renderer.setClearColor(0x000000, 0);

    /* ---------------------------------------------------------
       PALETTE
    --------------------------------------------------------- */

    const RED = 0xe43636;
    const ORANGE = 0xff5100;
    const INK = 0x090909;
    const LIGHT = 0xfffdf7;
    const SHADOW = 0xe4dccb;

    const D2R = Math.PI / 180;
    const SMALL = window.innerWidth <= 650;

    /* lat/lon → unit vector */
    function sph(lat, lon, radius = 1) {
        const phi = (90 - lat) * D2R;
        const theta = (lon + 180) * D2R;
        return new THREE.Vector3(
            -radius * Math.sin(phi) * Math.cos(theta),
            radius * Math.cos(phi),
            radius * Math.sin(phi) * Math.sin(theta)
        );
    }

    /* ---------------------------------------------------------
       SCENE GRAPH
       posGroup  (screen position + scale)
         ├ halo, shadow          (camera-facing, never rotate)
         ├ ringGroup             (orbital path)
         └ tiltGroup (x)
             └ spinGroup (y)     (core, grid, dots, spikes, nodes, arcs)
    --------------------------------------------------------- */

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 0, 10);

    const posGroup = new THREE.Group();
    const tiltGroup = new THREE.Group();
    const spinGroup = new THREE.Group();
    const ringGroup = new THREE.Group();
    scene.add(posGroup);
    posGroup.add(tiltGroup);
    posGroup.add(ringGroup);
    tiltGroup.add(spinGroup);

    const disposables = [];
    const track = (obj) => {
        disposables.push(obj);
        return obj;
    };

    /* ---------------------------------------------------------
       SHADERS
    --------------------------------------------------------- */

    /* Cursor on the globe, in sphere-local space. These uniform objects are
       SHARED by every material that reacts to the cursor, so one write per
       frame updates them all. uCursorOn eases 0 → 1 while the pointer is
       over the globe. */
    const cursorU = {
        uCursor: { value: new THREE.Vector3(0, 0, 1) },
        uCursorOn: { value: 0 }
    };

    /* Lines/points glued to the sphere: fade by how much they face the
       camera, and brighten near the cursor (uBoost = how much they react) */
    const FACING_VERT = `
        varying float vFacing;
        varying float vProx;
        uniform float uPointSize;
        uniform vec3 uCursor;
        uniform float uCursorOn;
        uniform float uBoost;
        void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec3 dir = normalize(position);
            vec3 n = normalize(normalMatrix * dir);
            vFacing = dot(n, normalize(-mv.xyz));
            vProx = uBoost * uCursorOn * smoothstep(0.24, 0.0, distance(dir, uCursor));
            gl_PointSize = uPointSize * (1.0 + vProx * 1.2);
            gl_Position = projectionMatrix * mv;
        }
    `;

    const FACING_FRAG = `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uBack;
        uniform float uRound;
        varying float vFacing;
        varying float vProx;
        void main() {
            float a = mix(uBack, 1.0, smoothstep(-0.12, 0.38, vFacing));
            if (uRound > 0.5) {
                float d = length(gl_PointCoord - 0.5);
                a *= smoothstep(0.5, 0.3, d);
            }
            gl_FragColor = vec4(uColor, min(1.0, uOpacity * a * (1.0 + vProx * 1.8)));
        }
    `;

    function facingMaterial(color, back, extra = {}) {
        return track(new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: new THREE.Color(color) },
                uOpacity: { value: 0 },
                uBack: { value: back },
                uRound: { value: extra.round ? 1 : 0 },
                uPointSize: { value: extra.size || 1 },
                uBoost: { value: extra.boost || 0 },
                uCursor: cursorU.uCursor,
                uCursorOn: cursorU.uCursorOn
            },
            vertexShader: FACING_VERT,
            fragmentShader: FACING_FRAG,
            transparent: true,
            depthWrite: false
        }));
    }

    /* ---------------------------------------------------------
       1. CORE — lit, slightly translucent sphere with fresnel rim
    --------------------------------------------------------- */

    const coreMat = track(new THREE.ShaderMaterial({
        uniforms: {
            uLight: { value: new THREE.Color(LIGHT) },
            uShadow: { value: new THREE.Color(SHADOW) },
            uRim: { value: new THREE.Color(RED) },
            uLightDir: { value: new THREE.Vector3(-0.55, 0.62, 0.56).normalize() },
            uOpacity: { value: 0 },
            uTime: { value: 0 },
            uCursor: cursorU.uCursor,
            uCursorOn: cursorU.uCursorOn
        },
        vertexShader: `
            varying vec3 vN;
            varying vec3 vV;
            varying vec3 vDir;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vN = normalize(normalMatrix * normal);
                vV = normalize(-mv.xyz);
                vDir = normalize(position);
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform vec3 uLight;
            uniform vec3 uShadow;
            uniform vec3 uRim;
            uniform vec3 uLightDir;
            uniform float uOpacity;
            uniform float uTime;
            uniform vec3 uCursor;
            uniform float uCursorOn;
            varying vec3 vN;
            varying vec3 vV;
            varying vec3 vDir;
            void main() {
                vec3 n = normalize(vN);
                float lambert = dot(n, uLightDir) * 0.5 + 0.5;
                float facing = max(dot(n, normalize(vV)), 0.0);
                float fres = pow(1.0 - facing, 2.4);

                vec3 col = mix(uShadow, uLight, smoothstep(0.08, 0.95, lambert));
                col = mix(col, uRim, fres * 0.32);

                float spec = pow(max(dot(reflect(-uLightDir, n), normalize(vV)), 0.0), 28.0);
                col += vec3(spec * 0.22);

                /* cursor: a soft white lens on the surface + a slow red ripple */
                float cd = distance(normalize(vDir), uCursor);
                float lens = smoothstep(0.34, 0.0, cd) * uCursorOn;
                col = mix(col, vec3(1.0, 0.995, 0.975), lens * 0.55);
                float life = fract(uTime * 0.45);
                float ring = exp(-pow((cd - life * 0.42) / 0.014, 2.0)) * (1.0 - life) * uCursorOn;
                col = mix(col, uRim, ring * 0.35);

                float alpha = uOpacity * (0.94 + 0.06 * fres);
                gl_FragColor = vec4(col, alpha);
            }
        `,
        transparent: true,
        // writes depth so particles and arcs behind the globe are hidden by it
        depthWrite: true
    }));

    const core = new THREE.Mesh(track(new THREE.SphereGeometry(0.996, 72, 48)), coreMat);
    core.renderOrder = 0;
    spinGroup.add(core);

    /* ---------------------------------------------------------
       2. GRATICULE — kept as a delicate latitude/longitude grid
          beneath the geography (full strength only as a fallback)
    --------------------------------------------------------- */

    (() => {
        const pts = [];
        const SEG = 120;

        for (let lat = -75; lat <= 75; lat += 15) {
            for (let i = 0; i < SEG; i++) {
                const a = -180 + (i / SEG) * 360;
                const b = -180 + ((i + 1) / SEG) * 360;
                pts.push(sph(lat, a), sph(lat, b));
            }
        }

        for (let lon = -180; lon < 180; lon += 15) {
            for (let j = 0; j < 60; j++) {
                const a = -90 + (j / 60) * 180;
                const b = -90 + ((j + 1) / 60) * 180;
                pts.push(sph(a, lon), sph(b, lon));
            }
        }

        const geo = track(new THREE.BufferGeometry().setFromPoints(pts));
        const mat = facingMaterial(RED, 0.1);
        mat.userData.base = 0.62;
        const grid = new THREE.LineSegments(geo, mat);
        grid.renderOrder = 2;
        spinGroup.add(grid);
        api._grid = mat;
    })();

    /* ---------------------------------------------------------
       3. GEOGRAPHY — real country borders + land network
       ---------------------------------------------------------
       Source: Natural Earth 1:50m Admin 0 – Countries (public
       domain), compacted by tools/build-geo.js into
       assets/geo/countries.json.

       LAYER 1 (geographic source) — `geoSource` below. Decoded
       once into frozen typed arrays and never modified. Any
       interactive / deforming layer must copy from it.
    --------------------------------------------------------- */

    // borders brighten slightly near the cursor, network links more so
    const borderMat = facingMaterial(RED, 0.03, { boost: 0.6 });
    const linkMat = facingMaterial(RED, 0.0, { boost: 1.4 });

    /* Land-network nodes: the nearest ones swell and glow as the cursor
       approaches (distance-based, so only a small neighbourhood reacts) */
    const plexMat = track(new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(RED) },
            uOpacity: { value: 0 },
            uPx: { value: 1 },
            uHover: { value: -1 },
            uSelect: { value: -1 },
            uCursor: cursorU.uCursor,
            uCursorOn: cursorU.uCursorOn
        },
        vertexShader: `
            attribute float aSize;
            attribute float aCountry;
            uniform float uPx;
            uniform float uHover;
            uniform float uSelect;
            uniform vec3 uCursor;
            uniform float uCursorOn;
            varying float vFacing;
            varying float vProx;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vec3 dir = normalize(position);
                vec3 n = normalize(normalMatrix * dir);
                vFacing = dot(n, normalize(-mv.xyz));
                // hovered / selected country: its nodes light up as one shape
                float hl = max(step(abs(aCountry - uHover), 0.5) * 0.55, step(abs(aCountry - uSelect), 0.5));
                vProx = max(uCursorOn * smoothstep(0.2, 0.0, distance(dir, uCursor)), hl * 0.75);
                gl_PointSize = aSize * uPx * (1.0 + vProx * 2.4 - hl * 0.9);
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uOpacity;
            varying float vFacing;
            varying float vProx;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                float core = smoothstep(0.5, 0.28, d);
                float glow = smoothstep(0.5, 0.0, d) * vProx * 0.7;
                float a = max(core * (1.0 - vProx * 0.55), glow) * smoothstep(-0.05, 0.3, vFacing);
                // a hot white centre on the nodes right under the cursor
                vec3 col = mix(uColor, vec3(1.0, 0.93, 0.9), smoothstep(0.25, 0.0, d) * vProx * 0.8);
                gl_FragColor = vec4(col, min(1.0, a * uOpacity * (1.0 + vProx)));
            }
        `,
        transparent: true,
        depthWrite: false
    }));

    let geoSource = null;   // immutable decoded data (layer 1)
    let geoFade = 0;        // 0 → 1 once the data has arrived

    /* lat/lon (degrees) → unit-sphere xyz written into a typed array */
    function writeSph(arr, o, lon, lat, radius) {
        const phi = (90 - lat) * D2R;
        const theta = (lon + 180) * D2R;
        const s = Math.sin(phi);
        arr[o] = -radius * s * Math.cos(theta);
        arr[o + 1] = radius * Math.cos(phi);
        arr[o + 2] = radius * s * Math.sin(theta);
    }

    function buildGeography(data) {
        const q = data.q || 100;

        /* Borders: decode every ring into segment pairs */
        let segCount = 0;
        data.countries.forEach((c) => c.p.forEach((poly) => poly.forEach((ring) => { segCount += ring.length / 2; })));
        const borderPos = new Float32Array(segCount * 6);
        let o = 0;

        const countries = data.countries.map((c) => {
            const polygons = c.p.map((poly) => poly.map((ring) => {
                const pts = new Float32Array(ring.length);
                let x = 0, y = 0;
                for (let i = 0; i < ring.length; i += 2) {
                    x += ring[i];
                    y += ring[i + 1];
                    pts[i] = x / q;
                    pts[i + 1] = y / q;
                }
                const n = pts.length / 2;
                for (let i = 0; i < n; i++) {
                    const j = (i + 1) % n;
                    writeSph(borderPos, o, pts[i * 2], pts[i * 2 + 1], 1.0015);
                    writeSph(borderPos, o + 3, pts[j * 2], pts[j * 2 + 1], 1.0015);
                    o += 6;
                }
                return pts; // typed arrays can't be frozen; read-only by convention
            }));
            return Object.freeze({
                name: c.n,
                region: c.r,
                subregion: c.s,
                bbox: Object.freeze(c.b.map((v) => v / q)),
                polygons: Object.freeze(polygons.map((p) => Object.freeze(p)))
            });
        });

        const borderGeo = track(new THREE.BufferGeometry());
        borderGeo.setAttribute("position", new THREE.BufferAttribute(borderPos, 3));
        const borders = new THREE.LineSegments(borderGeo, borderMat);
        borders.renderOrder = 2;
        spinGroup.add(borders);

                /* Land network (img1 look) ? optional (omitted in compact boundary datasets) */
        let nodePos = new Float32Array(0);
        let overlayPos = new Float32Array(0);
        let linkPos = new Float32Array(0);
        let linkRefs = [];
        let nodeCount = 0;
        if (data.land && data.land.p && data.land.l && data.land.c) {
            const lp = data.land.p;
            nodeCount = lp.length / 2;
            nodePos = new Float32Array(nodeCount * 3);
            const nodeSize = new Float32Array(nodeCount);
            for (let i = 0; i < nodeCount; i++) {
                writeSph(nodePos, i * 3, lp[i * 2] / q, lp[i * 2 + 1] / q, 1.003);
                const h = Math.sin(i * 12.9898) * 43758.5453;
                const r = h - Math.floor(h);
                nodeSize[i] = r > 0.93 ? 4.2 : r > 0.7 ? 2.8 : 2.0;
            }
            overlayPos = nodePos.slice();
            const ll = data.land.l;
            linkPos = new Float32Array(ll.length * 3);
            linkRefs = Array.from({ length: nodeCount }, () => []);
            for (let i = 0; i < ll.length; i++) {
                const k = ll[i] * 3;
                linkPos[i * 3] = overlayPos[k];
                linkPos[i * 3 + 1] = overlayPos[k + 1];
                linkPos[i * 3 + 2] = overlayPos[k + 2];
                linkRefs[ll[i]].push(i * 3);
            }
            const linkGeo = track(new THREE.BufferGeometry());
            linkGeo.setAttribute("position", new THREE.BufferAttribute(linkPos, 3));
            const links = new THREE.LineSegments(linkGeo, linkMat);
            links.renderOrder = 2;
            spinGroup.add(links);

            const plexGeo = track(new THREE.BufferGeometry());
            plexGeo.setAttribute("position", new THREE.BufferAttribute(overlayPos, 3));
            plexGeo.setAttribute("aSize", new THREE.BufferAttribute(nodeSize, 1));
            plexGeo.setAttribute("aCountry", new THREE.BufferAttribute(Float32Array.from(data.land.c), 1));
            const plex = new THREE.Points(plexGeo, plexMat);
            plex.renderOrder = 3;
            spinGroup.add(plex);
            overlay = { pos: overlayPos, linkPos, linkRefs, plexGeo, linkGeo, count: nodeCount };
        } else {
            // no land network in this dataset: keep globe borders only
            plexMat.uniforms.uOpacity.value = 0;
            linkMat.uniforms.uOpacity.value = 0;
            overlay = null;
        }

        geoSource = Object.freeze({
            countries: Object.freeze(countries),
            landNodes: nodePos,
            landCountry: (data.land && data.land.c) ? Int16Array.from(data.land.c) : new Int16Array(0),
            landLinks: (data.land && data.land.l) ? Uint32Array.from(data.land.l) : new Uint32Array(0)
        });
        api.geo = geoSource;
        requestRender();
    }

    let overlay = null;     // layer 2 buffers (see buildGeography)

    /* Write one overlay node (and its link endpoints) */
    function setOverlayNode(i, x, y, z) {
        const o = i * 3;
        overlay.pos[o] = x; overlay.pos[o + 1] = y; overlay.pos[o + 2] = z;
        const refs = overlay.linkRefs[i];
        for (let r = 0; r < refs.length; r++) {
            const k = refs[r];
            overlay.linkPos[k] = x; overlay.linkPos[k + 1] = y; overlay.linkPos[k + 2] = z;
        }
    }

    function flagOverlay() {
        overlay.plexGeo.attributes.position.needsUpdate = true;
        overlay.linkGeo.attributes.position.needsUpdate = true;
    }

    fetch("assets/geo/countries.json")
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(res.status))))
        .then(buildGeography)
        .catch((err) => {
            // no geography: the globe keeps its graticule as the visible surface
            console.warn("[NBMC globe] geography unavailable:", err && err.message ? err.message : err);
            api.geoFailed = true;
            requestRender();
        });

    /* ---------------------------------------------------------
       4. SIGNAL SPIKES — the orange radiating lines, now breathing
    --------------------------------------------------------- */

    const spikeMat = track(new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(ORANGE) },
            uOpacity: { value: 0 },
            uTime: { value: 0 },
            uAmount: { value: 1 }
        },
        vertexShader: `
            attribute float aEnd;
            attribute float aLen;
            attribute float aPhase;
            uniform float uTime;
            uniform float uAmount;
            varying float vFacing;
            varying float vEnd;
            void main() {
                vec3 dir = normalize(position);
                float pulse = 0.55 + 0.45 * sin(uTime * 0.8 + aPhase);
                vec3 p = dir * (1.004 + aEnd * aLen * uAmount * pulse);
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                vec3 n = normalize(normalMatrix * dir);
                vFacing = dot(n, normalize(-mv.xyz));
                vEnd = aEnd;
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uOpacity;
            varying float vFacing;
            varying float vEnd;
            void main() {
                float a = mix(0.08, 1.0, smoothstep(-0.35, 0.25, vFacing));
                a *= 1.0 - vEnd * 0.9;
                gl_FragColor = vec4(uColor, uOpacity * a);
            }
        `,
        transparent: true,
        depthWrite: false
    }));

    (() => {
        const N = SMALL ? 60 : 130;
        const pos = new Float32Array(N * 6);
        const end = new Float32Array(N * 2);
        const len = new Float32Array(N * 2);
        const phase = new Float32Array(N * 2);
        for (let i = 0; i < N; i++) {
            const v = sph(Math.asin(Math.random() * 2 - 1) / D2R, Math.random() * 360 - 180);
            const l = 0.05 + Math.pow(Math.random(), 2.2) * 0.42;
            const ph = Math.random() * Math.PI * 2;
            for (let k = 0; k < 2; k++) {
                pos.set([v.x, v.y, v.z], (i * 2 + k) * 3);
                end[i * 2 + k] = k;
                len[i * 2 + k] = l;
                phase[i * 2 + k] = ph;
            }
        }
        const geo = track(new THREE.BufferGeometry());
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        geo.setAttribute("aEnd", new THREE.BufferAttribute(end, 1));
        geo.setAttribute("aLen", new THREE.BufferAttribute(len, 1));
        geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
        const spikes = new THREE.LineSegments(geo, spikeMat);
        spikes.renderOrder = 3;
        spinGroup.add(spikes);
    })();

    /* ---------------------------------------------------------
       5. HALO + CONTACT SHADOW — camera-facing, never rotate
    --------------------------------------------------------- */

    const haloMat = track(new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(RED) },
            uOpacity: { value: 0 },
            uTime: { value: 0 },
            uAmbient: { value: 1 }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uOpacity;
            uniform float uTime;
            uniform float uAmbient;
            varying vec2 vUv;
            void main() {
                float d = length((vUv - 0.5) * 3.2);
                float rim = exp(-pow((d - 1.0) / 0.16, 2.0)) * 0.17;
                float soft = smoothstep(1.7, 1.0, d) * 0.07;
                float a = (rim + soft) * (d < 1.0 ? 0.35 : 1.0);

                /* ambient: soft atmospheric waves rolling out from the limb */
                float waves = 0.0;
                for (int k = 0; k < 3; k++) {
                    float w = fract(uTime * 0.06 + float(k) / 3.0);
                    float r = 1.06 + w * 0.5;
                    // fade in as each wave leaves the limb, out as it travels
                    waves += exp(-pow((d - r) / 0.006, 2.0)) * smoothstep(0.0, 0.15, w) * (1.0 - w) * (1.0 - w);
                }
                a += waves * 0.1 * uAmbient * step(1.0, d);

                gl_FragColor = vec4(uColor, a * uOpacity);
            }
        `,
        transparent: true,
        depthWrite: false
    }));

    const halo = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 3.2)), haloMat);
    halo.position.z = 0; // same depth as the globe so perspective never offsets the glow
    halo.renderOrder = -2;
    posGroup.add(halo);

    const shadowMat = track(new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 0 } },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uOpacity;
            varying vec2 vUv;
            void main() {
                float d = length(vUv - 0.5) * 2.0;
                float a = smoothstep(1.0, 0.0, d);
                gl_FragColor = vec4(0.36, 0.24, 0.16, a * a * 0.16 * uOpacity);
            }
        `,
        transparent: true,
        depthWrite: false
    }));

    const shadow = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), shadowMat);
    shadow.scale.set(2.3, 0.32, 1);
    shadow.position.set(0.04, -1.24, 0);
    shadow.renderOrder = -1;
    posGroup.add(shadow);

    /* ---------------------------------------------------------
       6. ORBITAL PATH — dashed ring, back half dimmed
    --------------------------------------------------------- */

    const ringMat = track(new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(RED) },
            uOpacity: { value: 0 }
        },
        vertexShader: `
            varying float vDepth;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
                vDepth = (mv.z - c.z) / max(length(mv.xyz - c.xyz), 1e-4);
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uOpacity;
            varying float vDepth;
            void main() {
                float a = mix(0.1, 1.0, smoothstep(-0.25, 0.3, vDepth));
                gl_FragColor = vec4(uColor, a * uOpacity);
            }
        `,
        transparent: true,
        depthWrite: false
    }));

    const ringSpin = new THREE.Group();
    (() => {
        const pts = [];
        const DASHES = 84;
        const R = 1.34;
        for (let i = 0; i < DASHES; i++) {
            const a0 = (i / DASHES) * Math.PI * 2;
            const a1 = a0 + (Math.PI * 2 / DASHES) * 0.55;
            for (let s = 0; s < 3; s++) {
                const t0 = a0 + (a1 - a0) * (s / 3);
                const t1 = a0 + (a1 - a0) * ((s + 1) / 3);
                pts.push(
                    new THREE.Vector3(Math.cos(t0) * R, Math.sin(t0) * R, 0),
                    new THREE.Vector3(Math.cos(t1) * R, Math.sin(t1) * R, 0)
                );
            }
        }
        const ring = new THREE.LineSegments(track(new THREE.BufferGeometry().setFromPoints(pts)), ringMat);
        ring.renderOrder = 3;
        ringSpin.add(ring);
    })();
    ringGroup.rotation.set(1.18, 0, -0.34);
    ringGroup.add(ringSpin);

    /* ---------------------------------------------------------
       7. RESEARCH NODES, ARCS AND SIGNALS
       Research, data, technology and evidence flow into
       intelligence, which flows into informed action.
    --------------------------------------------------------- */

    const NODES = [
        { key: "intelligence", label: "Intelligence", lat: 28.6, lon: 77.2, hub: true },
        { key: "research", label: "Research", lat: 51.5, lon: -0.1 },
        { key: "data", label: "Data", lat: 1.35, lon: 103.8 },
        { key: "technology", label: "Technology", lat: -1.3, lon: 36.8 },
        { key: "evidence", label: "Evidence", lat: 35.7, lon: 139.7 },
        { key: "action", label: "Informed action", lat: -31.95, lon: 115.86 }
    ];
    NODES.forEach((n) => { n.v = sph(n.lat, n.lon, 1.012); });

    const LINKS = [
        ["research", "intelligence"],
        ["data", "intelligence"],
        ["technology", "intelligence"],
        ["evidence", "intelligence"],
        ["intelligence", "action"]
    ];

    /* Spin/tilt that bring a lat/lon to face the camera */
    function viewFor(lat, lon) {
        const v = sph(lat, lon);
        const spin = Math.atan2(-v.x, v.z);
        const zr = -v.x * Math.sin(spin) + v.z * Math.cos(spin);
        return { spin, tilt: Math.atan2(v.y, zr) };
    }

    // Hero: Europe, Africa, the Middle East and India in view
    const HERO_VIEW = viewFor(24, 42);
    // Story: the research cluster around India
    const FOCUS = viewFor(8, 86);

    const nodeMat = facingMaterial(RED, 0, { round: true, size: 9 });
    const hubMat = facingMaterial(INK, 0, { round: true, size: 13 });

    /* Story-node point geometries are kept so dragged nodes can update them.
       n.home = the node's true geographic position (never changes);
       n.v    = its current overlay position (moved by dragging). */
    NODES.forEach((n) => { n.home = n.v.clone(); });
    const storyPointSets = [
        { list: NODES.filter((n) => !n.hub), mat: nodeMat },
        { list: NODES.filter((n) => n.hub), mat: hubMat }
    ].map(({ list, mat }) => {
        const geo = track(new THREE.BufferGeometry().setFromPoints(list.map((n) => n.v)));
        const p = new THREE.Points(geo, mat);
        p.renderOrder = 6;
        spinGroup.add(p);
        return { list, geo };
    });

    function syncStoryPoints() {
        storyPointSets.forEach(({ list, geo }) => {
            const a = geo.attributes.position;
            list.forEach((n, i) => a.setXYZ(i, n.v.x, n.v.y, n.v.z));
            a.needsUpdate = true;
        });
        const pa = storyPulseGeo.attributes.position;
        NODES.forEach((n, i) => pa.setXYZ(i, n.v.x, n.v.y, n.v.z));
        pa.needsUpdate = true;
    }

    /* Great-circle arc from a to b (unit-ish vectors), written into pts */
    const arcQ = new THREE.Quaternion();
    const arcAxis = new THREE.Vector3();
    const arcA = new THREE.Vector3();
    const arcB = new THREE.Vector3();
    function writeArc(pts, a, b, base, liftK) {
        arcA.copy(a).normalize();
        arcB.copy(b).normalize();
        const angle = arcA.angleTo(arcB);
        arcAxis.crossVectors(arcA, arcB);
        if (arcAxis.lengthSq() < 1e-10) arcAxis.set(0, 1, 0);
        arcAxis.normalize();
        const lift = liftK[0] + liftK[1] * (angle / Math.PI);
        const seg = pts.length - 1;
        for (let s = 0; s <= seg; s++) {
            const t = s / seg;
            arcQ.setFromAxisAngle(arcAxis, angle * t);
            pts[s].copy(arcA).applyQuaternion(arcQ).multiplyScalar(base + lift * Math.sin(Math.PI * t));
        }
    }

    /* Pulse rings around every node */
    const pulseMat = track(new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(RED) },
            uOpacity: { value: 0 },
            uTime: { value: 0 },
            uPx: { value: 1 }
        },
        vertexShader: `
            attribute float aPhase;
            uniform float uTime;
            uniform float uPx;
            varying float vFacing;
            varying float vLife;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vec3 n = normalize(normalMatrix * normalize(position));
                vFacing = dot(n, normalize(-mv.xyz));
                vLife = fract(uTime * 0.45 + aPhase);
                gl_PointSize = (10.0 + vLife * 26.0) * uPx;
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uOpacity;
            varying float vFacing;
            varying float vLife;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                float ring = smoothstep(0.5, 0.44, d) * smoothstep(0.36, 0.43, d);
                float a = ring * (1.0 - vLife) * smoothstep(0.0, 0.35, vFacing);
                gl_FragColor = vec4(uColor, a * uOpacity);
            }
        `,
        transparent: true,
        depthWrite: false
    }));

    const storyPulseGeo = track(new THREE.BufferGeometry().setFromPoints(NODES.map((n) => n.v)));
    storyPulseGeo.setAttribute("aPhase", new THREE.BufferAttribute(new Float32Array(NODES.map((_, i) => i * 0.37)), 1));
    (() => {
        const p = new THREE.Points(storyPulseGeo, pulseMat);
        p.renderOrder = 5;
        spinGroup.add(p);
    })();

    /* Great-circle arcs, lifted above the surface, drawn progressively */
    const ARC_VERT = `
        attribute float aT;
        varying float vFacing;
        varying float vT;
        void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec3 n = normalize(normalMatrix * normalize(position));
            vFacing = dot(n, normalize(-mv.xyz));
            vT = aT;
            gl_Position = projectionMatrix * mv;
        }
    `;
    const ARC_FRAG = `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uProg;
        varying float vFacing;
        varying float vT;
        void main() {
            if (vT > uProg) discard;
            float head = smoothstep(uProg - 0.3, uProg, vT);
            float a = (0.55 + 0.45 * head) * mix(0.15, 1.0, smoothstep(-0.2, 0.3, vFacing));
            gl_FragColor = vec4(uColor, a * uOpacity);
        }
    `;

    const STORY_LIFT = [0.06, 0.22];
    const arcs = LINKS.map(([from, to], i) => {
        const nFrom = NODES.find((n) => n.key === from);
        const nTo = NODES.find((n) => n.key === to);
        const SEG = 72;
        const pts = Array.from({ length: SEG + 1 }, () => new THREE.Vector3());
        writeArc(pts, nFrom.v, nTo.v, 1.012, STORY_LIFT);
        const ts = new Float32Array(SEG + 1);
        for (let s = 0; s <= SEG; s++) ts[s] = s / SEG;
        const geo = track(new THREE.BufferGeometry().setFromPoints(pts));
        geo.setAttribute("aT", new THREE.BufferAttribute(ts, 1));
        const mat = track(new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: new THREE.Color(i === LINKS.length - 1 ? INK : RED) },
                uOpacity: { value: 0 },
                uProg: { value: 0 }
            },
            vertexShader: ARC_VERT,
            fragmentShader: ARC_FRAG,
            transparent: true,
            depthWrite: false
        }));
        const line = new THREE.Line(geo, mat);
        line.renderOrder = 4;
        spinGroup.add(line);
        return { pts, mat, geo, from: nFrom, to: nTo };
    });

    /* Re-shape the story arcs attached to a moved node */
    function rebuildStoryArcs(node) {
        arcs.forEach((arc) => {
            if (node && arc.from !== node && arc.to !== node) return;
            writeArc(arc.pts, arc.from.v, arc.to.v, 1.012, STORY_LIFT);
            const a = arc.geo.attributes.position;
            arc.pts.forEach((p, s) => a.setXYZ(s, p.x, p.y, p.z));
            a.needsUpdate = true;
            arc.geo.computeBoundingSphere();
        });
    }

    /* One travelling signal per arc (positions updated on the CPU — 5 points) */
    const signalPos = new Float32Array(arcs.length * 3);
    const signalGeo = track(new THREE.BufferGeometry());
    signalGeo.setAttribute("position", new THREE.BufferAttribute(signalPos, 3));
    const signalMat = facingMaterial(RED, 0.1, { round: true, size: 6 });
    const signals = new THREE.Points(signalGeo, signalMat);
    signals.renderOrder = 7;
    spinGroup.add(signals);

    /* ---------------------------------------------------------
       7b. AMBIENT ENVIRONMENT — spatially tied to the globe
       ---------------------------------------------------------
       Everything here is scaled by state.ambient (0 → 1), which
       home.js derives from scroll progress, so it fades out by
       ~80% of the story and returns on the way back up. Objects
       are skipped entirely once their contribution is ~0.
    --------------------------------------------------------- */

    const ambientObjects = [];

    /* (a) Second orbit: fine dotted ring + travelling satellites */
    const orbit2 = new THREE.Group();
    orbit2.rotation.set(1.42, 0.38, 0.62);
    posGroup.add(orbit2);
    const orbit2Spin = new THREE.Group();
    orbit2.add(orbit2Spin);

    const ring2Mat = ringMat.clone();
    (() => {
        const pts = [];
        const DOTS = 160;
        const R = 1.6;
        for (let i = 0; i < DOTS; i++) {
            const a0 = (i / DOTS) * Math.PI * 2;
            const a1 = a0 + (Math.PI * 2 / DOTS) * 0.22;
            pts.push(
                new THREE.Vector3(Math.cos(a0) * R, Math.sin(a0) * R, 0),
                new THREE.Vector3(Math.cos(a1) * R, Math.sin(a1) * R, 0)
            );
        }
        const ring2 = new THREE.LineSegments(track(new THREE.BufferGeometry().setFromPoints(pts)), ring2Mat);
        ring2.renderOrder = 3;
        orbit2Spin.add(ring2);
    })();

    const satMat = track(new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(RED) },
            uOpacity: { value: 0 },
            uPx: { value: 1 }
        },
        vertexShader: `
            varying float vDepth;
            uniform float uPx;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
                vDepth = (mv.z - c.z) / max(length(mv.xyz - c.xyz), 1e-4);
                gl_PointSize = 5.5 * uPx;
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uOpacity;
            varying float vDepth;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                float a = smoothstep(0.5, 0.2, d) * mix(0.15, 1.0, smoothstep(-0.25, 0.3, vDepth));
                gl_FragColor = vec4(uColor, a * uOpacity);
            }
        `,
        transparent: true,
        depthWrite: false
    }));
    const SATS = 3;
    const satPos = new Float32Array(SATS * 3);
    const satGeo = track(new THREE.BufferGeometry());
    satGeo.setAttribute("position", new THREE.BufferAttribute(satPos, 3));
    const sats = new THREE.Points(satGeo, satMat);
    sats.renderOrder = 4;
    orbit2.add(sats);
    ambientObjects.push(orbit2);

    /* (b) Particle shell drifting around the globe */
    const PARTICLES = SMALL ? 80 : window.innerWidth <= 1024 ? 160 : 260;
    const partMat = track(new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(RED) },
            uInk: { value: new THREE.Color(INK) },
            uOpacity: { value: 0 },
            uTime: { value: 0 },
            uPx: { value: 1 }
        },
        vertexShader: `
            attribute vec4 aOrbit;   // radius, start angle, elevation, angular speed
            attribute float aSeed;
            uniform float uTime;
            uniform float uPx;
            varying float vTw;
            varying float vInk;
            void main() {
                float ang = aOrbit.y + uTime * aOrbit.w;
                float el = aOrbit.z + sin(uTime * 0.2 + aSeed * 6.28) * 0.05;
                vec3 p = vec3(cos(ang) * cos(el), sin(el), sin(ang) * cos(el)) * aOrbit.x;
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                vTw = 0.4 + 0.6 * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed) + aSeed * 40.0));
                vInk = step(0.82, aSeed);
                gl_PointSize = (1.4 + aSeed * 2.2) * uPx;
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform vec3 uInk;
            uniform float uOpacity;
            varying float vTw;
            varying float vInk;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                float a = smoothstep(0.5, 0.15, d) * vTw;
                gl_FragColor = vec4(mix(uColor, uInk, vInk * 0.7), a * uOpacity);
            }
        `,
        transparent: true,
        depthWrite: false
    }));
    const partGeo = track(new THREE.BufferGeometry());
    (() => {
        const orbitA = new Float32Array(PARTICLES * 4);
        const seed = new Float32Array(PARTICLES);
        const pos = new Float32Array(PARTICLES * 3); // unused by the shader; keeps three's bounds happy
        let s = 7;
        const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < PARTICLES; i++) {
            orbitA[i * 4] = 1.12 + Math.pow(rnd(), 1.6) * 0.75;
            orbitA[i * 4 + 1] = rnd() * Math.PI * 2;
            orbitA[i * 4 + 2] = (rnd() - 0.5) * 1.5;
            orbitA[i * 4 + 3] = (0.02 + rnd() * 0.06) * (rnd() > 0.5 ? 1 : -1);
            seed[i] = rnd();
        }
        partGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        partGeo.setAttribute("aOrbit", new THREE.BufferAttribute(orbitA, 4));
        partGeo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
        partGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    })();
    const particles = new THREE.Points(partGeo, partMat);
    particles.renderOrder = 4;
    particles.rotation.x = 0.35;
    posGroup.add(particles);
    ambientObjects.push(particles);

    /* (c) Ambient arcs across Europe, Africa and the Middle East,
           each with a light trail running along it */
    /* Cities are shared objects so a dragged hub moves its arcs with it.
       c.home = true geographic position, c.v = current overlay position. */
    const CITY = {};
    [
        ["london", 51.5, -0.1], ["lagos", 6.5, 3.4], ["paris", 48.9, 2.35], ["cairo", 30.0, 31.2],
        ["istanbul", 41.0, 29.0], ["dubai", 25.2, 55.3], ["nairobi", -1.3, 36.8], ["mumbai", 19.1, 72.9],
        ["johannesburg", -26.2, 28.0], ["riyadh", 24.7, 46.7], ["berlin", 52.5, 13.4], ["tehran", 35.7, 51.4],
        ["moscow", 55.8, 37.6], ["tashkent", 41.3, 69.3]
    ].forEach(([key, lat, lon]) => {
        const v = sph(lat, lon, 1.01);
        CITY[key] = { key, v, home: v.clone() };
    });

    const AMBIENT_LINKS = [
        ["london", "lagos"], ["paris", "cairo"], ["istanbul", "dubai"], ["nairobi", "mumbai"],
        ["johannesburg", "riyadh"], ["berlin", "tehran"], ["moscow", "tashkent"]
    ].map(([a, b]) => ({ a: CITY[a], b: CITY[b] }));

    // draggable regional hubs (each sits on an ambient arc)
    const HUBS = ["cairo", "lagos", "dubai", "nairobi", "mumbai", "paris"].map((k) => CITY[k]);
    const AMBIENT_SEG = 48;
    const AMBIENT_LIFT = [0.04, 0.16];

    const trailMat = track(new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(RED) },
            uOpacity: { value: 0 },
            uTime: { value: 0 }
        },
        vertexShader: `
            attribute float aT;
            attribute float aPhase;
            varying float vT;
            varying float vPhase;
            varying float vFacing;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vec3 n = normalize(normalMatrix * normalize(position));
                vFacing = dot(n, normalize(-mv.xyz));
                vT = aT;
                vPhase = aPhase;
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uOpacity;
            uniform float uTime;
            varying float vT;
            varying float vPhase;
            varying float vFacing;
            void main() {
                float head = fract(uTime * 0.16 + vPhase);
                float behind = head - vT;
                float trail = step(0.0, behind) * smoothstep(0.24, 0.0, behind);
                float a = (0.14 + 0.86 * trail) * smoothstep(-0.1, 0.3, vFacing);
                gl_FragColor = vec4(uColor, a * uOpacity);
            }
        `,
        transparent: true,
        depthWrite: false
    }));

    // one merged segment buffer for all ambient arcs (single draw call)
    const trailPos = new Float32Array(AMBIENT_LINKS.length * AMBIENT_SEG * 6);
    const trailGeo = track(new THREE.BufferGeometry());
    AMBIENT_LINKS.forEach((link) => {
        link.pts = Array.from({ length: AMBIENT_SEG + 1 }, () => new THREE.Vector3());
    });

    function writeAmbientArc(k) {
        const link = AMBIENT_LINKS[k];
        writeArc(link.pts, link.a.v, link.b.v, 1.008, AMBIENT_LIFT);
        let o = k * AMBIENT_SEG * 6;
        for (let s = 0; s < AMBIENT_SEG; s++) {
            const p = link.pts[s];
            const q = link.pts[s + 1];
            trailPos[o++] = p.x; trailPos[o++] = p.y; trailPos[o++] = p.z;
            trailPos[o++] = q.x; trailPos[o++] = q.y; trailPos[o++] = q.z;
        }
    }

    function rebuildAmbientArcs(city) {
        AMBIENT_LINKS.forEach((link, k) => {
            if (city && link.a !== city && link.b !== city) return;
            writeAmbientArc(k);
        });
        trailGeo.attributes.position.needsUpdate = true;
        trailGeo.computeBoundingSphere();
    }

    (() => {
        const ts = [];
        const ph = [];
        AMBIENT_LINKS.forEach((_, k) => {
            writeAmbientArc(k);
            for (let s = 0; s < AMBIENT_SEG; s++) {
                ts.push(s / AMBIENT_SEG, (s + 1) / AMBIENT_SEG);
                ph.push(k * 0.37, k * 0.37);
            }
        });
        trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
        trailGeo.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(ts), 1));
        trailGeo.setAttribute("aPhase", new THREE.BufferAttribute(new Float32Array(ph), 1));
        const trails = new THREE.LineSegments(trailGeo, trailMat);
        trails.renderOrder = 4;
        spinGroup.add(trails);
        ambientObjects.push(trails);
    })();

    /* (d) Regional hubs: a small dot + pulse ring each (draggable) */
    const ambientPulseMat = pulseMat.clone();
    const hubDotMat = facingMaterial(RED, 0, { round: true, size: 7 });
    const hubGeo = track(new THREE.BufferGeometry().setFromPoints(HUBS.map((c) => c.v)));
    hubGeo.setAttribute("aPhase", new THREE.BufferAttribute(new Float32Array(HUBS.map((_, i) => i * 0.29 + 0.1)), 1));
    (() => {
        const ring = new THREE.Points(hubGeo, ambientPulseMat);
        ring.renderOrder = 5;
        spinGroup.add(ring);
        ambientObjects.push(ring);
        const dots = new THREE.Points(hubGeo, hubDotMat);
        dots.renderOrder = 6;
        spinGroup.add(dots);
        ambientObjects.push(dots);
    })();

    function syncHubPoints() {
        const a = hubGeo.attributes.position;
        HUBS.forEach((c, i) => a.setXYZ(i, c.v.x, c.v.y, c.v.z));
        a.needsUpdate = true;
        hubGeo.computeBoundingSphere();
    }
    track(ambientPulseMat);
    track(ring2Mat);

    /* ---------------------------------------------------------
       8. DOM LABELS — projected from the node positions
    --------------------------------------------------------- */

    const labels = labelHost ? NODES.map((n) => {
        const el = document.createElement("span");
        el.className = "sg-label" + (n.hub ? " is-hub" : "");
        el.innerHTML = `<i></i>${n.label}`;
        labelHost.appendChild(el);
        return { el, node: n, last: "" };
    }) : [];

    /* ---------------------------------------------------------
       SIZE
    --------------------------------------------------------- */

    let W = 1;
    let H = 1;
    let dpr = 1;

    function resize() {
        const w = layer.clientWidth || window.innerWidth;
        const h = layer.clientHeight || window.innerHeight;
        if (w === W && h === H) return;
        W = w;
        H = h;
        dpr = Math.min(window.devicePixelRatio || 1, W * H > 1.6e6 ? 1.5 : 1.75);
        renderer.setPixelRatio(dpr);
        renderer.setSize(W, H, false);
        camera.aspect = W / H;
        camera.updateProjectionMatrix();

        plexMat.uniforms.uPx.value = dpr;
        nodeMat.uniforms.uPointSize.value = 8 * dpr;
        hubMat.uniforms.uPointSize.value = 12 * dpr;
        signalMat.uniforms.uPointSize.value = 6 * dpr;
        pulseMat.uniforms.uPx.value = dpr;
        ambientPulseMat.uniforms.uPx.value = dpr;
        hubDotMat.uniforms.uPointSize.value = 6 * dpr;
        satMat.uniforms.uPx.value = dpr;
        partMat.uniforms.uPx.value = dpr;
        requestRender();
    }

    /* ---------------------------------------------------------
       FRAME
    --------------------------------------------------------- */

    const tmp = new THREE.Vector3();
    const tmp2 = new THREE.Vector3();
    const center = new THREE.Vector3();
    let time = 0;
    let idle = 0;
    let swayPhase = 0;      // advances only while nobody interacts, so a pause freezes in place
    let lockTurns = null;
    let entrance = reduceMotion ? 1 : 0;
    let pointerX = 0;
    let pointerY = 0;
    let pointerTX = 0;
    let pointerTY = 0;

    /* Cursor environment state */
    let pointerClientX = 0;
    let pointerClientY = 0;
    let pointerPresent = false;
    let cursorOn = 0;
    const cursorLocal = new THREE.Vector3(0, 0, 1);
    const cursorHit = new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const globeSphere = new THREE.Sphere();
    const BASE_LIGHT = new THREE.Vector3(-0.55, 0.62, 0.56).normalize();
    const lightTarget = new THREE.Vector3();
    const spotCache = { cx: "", cy: "", s: "" };

    const lerp = (a, b, t) => a + (b - a) * t;
    const clamp01 = (v) => Math.min(1, Math.max(0, v));

    /* Pointer → sphere-local cursor, light direction and DOM spotlight.
       Runs after the globe's transforms are set for this frame. */
    function updateCursor(dt, op) {
        let target = 0;
        let near = 0;
        let lx = 0;
        let ly = 0;

        if (finePointer && pointerPresent && !reduceMotion && op > 0.05) {
            const rect = layer.getBoundingClientRect();
            lx = pointerClientX - rect.left;
            ly = pointerClientY - rect.top;

            // how close the pointer is to the globe, in globe radii
            const dist = Math.hypot(lx - state.x, ly - state.y) / Math.max(1, rNow);
            near = clamp01(1 - (dist - 1) / 1.6);

            if (dist < 1.02) {
                scene.updateMatrixWorld();
                ndc.set((lx / W) * 2 - 1, -(ly / H) * 2 + 1);
                raycaster.setFromCamera(ndc, camera);
                globeSphere.set(posGroup.position, posGroup.scale.x);
                if (raycaster.ray.intersectSphere(globeSphere, cursorHit)) {
                    spinGroup.worldToLocal(cursorHit).normalize();
                    // glide to the new point instead of snapping
                    if (cursorOn < 0.02) cursorLocal.copy(cursorHit);
                    else cursorLocal.lerp(cursorHit, 1 - Math.exp(-dt * 18)).normalize();
                    target = 1;
                }
            }

            // light leans towards the cursor when it is around the globe
            const dx = (lx - state.x) / Math.max(1, rNow);
            const dy = (ly - state.y) / Math.max(1, rNow);
            lightTarget.set(dx * 0.9, -dy * 0.9, 0.75).normalize().lerp(BASE_LIGHT, 1 - 0.6 * near).normalize();
        } else {
            lightTarget.copy(BASE_LIGHT);
        }

        cursorOn += (target - cursorOn) * (1 - Math.exp(-dt * 6));
        if (reduceMotion) cursorOn = 0;
        cursorU.uCursor.value.copy(cursorLocal);
        // keep the effect quiet while the NBMC lettering is over the globe
        cursorU.uCursorOn.value = cursorOn * (1 - 0.7 * state.brandDim);
        coreMat.uniforms.uLightDir.value.lerp(lightTarget, 1 - Math.exp(-dt * 3)).normalize();

        // DOM spotlight (soft red/white lens around the globe)
        const s = (near * 0.85 + cursorOn * 0.15) * op;
        const cx = `${lx.toFixed(0)}px`;
        const cy = `${ly.toFixed(0)}px`;
        const ss = s.toFixed(3);
        if (cx !== spotCache.cx) layer.style.setProperty("--cx", (spotCache.cx = cx));
        if (cy !== spotCache.cy) layer.style.setProperty("--cy", (spotCache.cy = cy));
        if (ss !== spotCache.s) layer.style.setProperty("--spot", (spotCache.s = ss));
    }

    function draw(dt) {
        if (!reduceMotion) {
            time += dt;
            entrance = Math.min(1, entrance + dt / 1.4);
            // idle sway (not a full spin, so India stays in view);
            // fades out as the globe settles on the research cluster
            swayPhase += dt * 0.12 * user.calm;
            idle = Math.sin(swayPhase) * 0.32 * (1 - state.focus);
            if (geoSource) geoFade = Math.min(1, geoFade + dt / 0.9);
            const k = 1 - Math.exp(-dt * 4);
            pointerX += (pointerTX - pointerX) * k;
            pointerY += (pointerTY - pointerY) * k;
        }

        const enter = 1 - Math.pow(1 - entrance, 3);
        const op = state.opacity * enter;

        updateInteraction(dt, op);
        rNow = state.r * user.zoom;

        /* Optional "long lens": camera moves back and the field of view
           narrows so the z = 0 plane keeps its scale, but a large, zoomed-in
           globe no longer distorts like a fisheye. */
        const flatK = clamp01(state.flat || 0);
        const camDist = 10 + 30 * flatK;
        if (Math.abs(camera.position.z - camDist) > 1e-4) {
            camera.position.z = camDist;
            camera.fov = (2 * Math.atan(Math.tan(15 * D2R) * 10 / camDist)) / D2R;
            camera.updateProjectionMatrix();
        }

        /* Screen position → world (z = 0 plane) */
        const unitsPerPx = (2 * camera.position.z * Math.tan((camera.fov * D2R) / 2)) / H;
        posGroup.position.set((state.x - W / 2) * unitsPerPx, -(state.y - H / 2) * unitsPerPx, 0);
        posGroup.scale.setScalar(Math.max(0.0001, rNow * unitsPerPx * (0.94 + 0.06 * enter)));

        /* Rotation: hero view + idle sway + scroll offset, blended
           towards the research cluster as the story settles */
        if (reduceMotion) geoFade = geoSource ? 1 : 0;
        const free = HERO_VIEW.spin + state.spin + idle;
        if (state.focus > 0.0005) {
            if (lockTurns === null) lockTurns = Math.round((free - FOCUS.spin) / (Math.PI * 2));
        } else {
            lockTurns = null;
        }
        const target = FOCUS.spin + (lockTurns || 0) * Math.PI * 2 + state.focusSweep;
        spinGroup.rotation.y = lerp(free, target, state.focus) + pointerX * 0.14 * (1 - state.focus) + user.yaw;
        tiltGroup.rotation.x = lerp(HERO_VIEW.tilt, FOCUS.tilt, state.focus) + pointerY * 0.08 * (1 - state.focus) + user.pitch;
        ringSpin.rotation.z = -(state.spin * 0.6 + time * 0.05);

        updateCursor(dt, op);

        /* Uniforms */
        const geoK = geoFade * (1 - (api.geoFailed ? 1 : 0));
        // geography steps back while the NBMC lettering sits on top of it
        const geoVis = geoK * (1 - 0.65 * (state.brandDim || 0));
        // on a small globe the network would read as noise: thin it out
        const small = clamp01((state.r - 80) / 170);
        coreMat.uniforms.uOpacity.value = op;
        // graticule: delicate under the geography, full strength only without it
        api._grid.uniforms.uOpacity.value = op * lerp(0.5, 0.1, geoK);
        borderMat.uniforms.uOpacity.value = op * lerp(0.5, 0.62, small) * geoVis;
        linkMat.uniforms.uOpacity.value = op * 0.34 * small * small * geoVis;
        plexMat.uniforms.uOpacity.value = op * lerp(0.45, 0.85, small) * geoVis;
        plexMat.uniforms.uPx.value = dpr * lerp(0.55, 1, small);
        coreMat.uniforms.uTime.value = time;

        /* Ambient environment — all scaled by the scroll-driven strength */
        const amb = clamp01(state.ambient);
        const ambOp = op * amb;
        lastAmbOp = ambOp;
        hubDotMat.uniforms.uOpacity.value = ambOp * 0.9;
        const ambOn = ambOp > 0.004;
        ambientObjects.forEach((o) => { o.visible = ambOn; });
        if (ambOn) {
            orbit2Spin.rotation.z = time * 0.03 + state.spin * 0.4;
            for (let i = 0; i < SATS; i++) {
                const a = time * 0.16 + i * 2.1;
                satPos[i * 3] = Math.cos(a) * 1.6;
                satPos[i * 3 + 1] = Math.sin(a) * 1.6;
                satPos[i * 3 + 2] = 0;
            }
            satGeo.attributes.position.needsUpdate = true;
            // fewer particles drawn as the environment fades
            partGeo.setDrawRange(0, Math.ceil(PARTICLES * (0.2 + 0.8 * amb)));
        }
        ring2Mat.uniforms.uOpacity.value = ambOp * 0.38;
        satMat.uniforms.uOpacity.value = ambOp * 0.85;
        partMat.uniforms.uOpacity.value = ambOp * 0.6;
        partMat.uniforms.uTime.value = time;
        trailMat.uniforms.uOpacity.value = ambOp * 0.8 * geoK;
        trailMat.uniforms.uTime.value = time;
        ambientPulseMat.uniforms.uOpacity.value = ambOp * 0.55;
        ambientPulseMat.uniforms.uTime.value = time * 0.8;
        haloMat.uniforms.uAmbient.value = amb;
        haloMat.uniforms.uTime.value = time;

        spikeMat.uniforms.uOpacity.value = op * 0.45 * clamp01(state.spikes * 1.4) * amb;
        spikeMat.uniforms.uAmount.value = state.spikes;
        spikeMat.uniforms.uTime.value = time;
        haloMat.uniforms.uOpacity.value = op;
        shadowMat.uniforms.uOpacity.value = op;
        ringMat.uniforms.uOpacity.value = op * 0.55 * state.ring * (0.3 + 0.7 * amb);
        nodeMat.uniforms.uOpacity.value = op * state.nodes;
        hubMat.uniforms.uOpacity.value = op * state.nodes;
        pulseMat.uniforms.uOpacity.value = op * state.nodes * 0.8;
        pulseMat.uniforms.uTime.value = time;

        const n = arcs.length;
        arcs.forEach((arc, i) => {
            // the four inputs draw first, the output arc last
            const start = i === n - 1 ? 0.62 : i * 0.1;
            const span = i === n - 1 ? 0.38 : 0.45;
            const prog = clamp01((state.arcs - start) / span);
            arc.prog = prog;
            arc.mat.uniforms.uProg.value = prog;
            arc.mat.uniforms.uOpacity.value = prog > 0 ? op * 0.9 : 0;

            // signal travels once the arc is fully drawn
            const f = (time * 0.32 + i * 0.23) % 1;
            const idx = Math.min(arc.pts.length - 1, Math.floor(f * (arc.pts.length - 1)));
            const p = arc.pts[idx];
            signalPos[i * 3] = p.x;
            signalPos[i * 3 + 1] = p.y;
            signalPos[i * 3 + 2] = p.z;
        });
        signalGeo.attributes.position.needsUpdate = true;
        const allDrawn = arcs.every((a) => a.prog >= 1);
        signalMat.uniforms.uOpacity.value = allDrawn && !reduceMotion ? op : 0;

        renderer.render(scene, camera);
        updateInteractionUI(op, geoK);
        updateLabels(op);
    }

    function updateLabels(op) {
        if (!labels.length) return;
        const show = state.labels * op;
        labelHost.style.visibility = show > 0.01 ? "visible" : "hidden";
        if (show <= 0.01) return;

        center.setFromMatrixPosition(posGroup.matrixWorld);
        labels.forEach((item) => {
            tmp.copy(item.node.v).applyMatrix4(spinGroup.matrixWorld);
            tmp2.copy(tmp).sub(center).normalize();
            const view = camera.position.clone().sub(tmp).normalize();
            const facing = tmp2.dot(view);
            // small globe → only the hub label, so labels never crowd
            const room = item.node.hub ? 1 : clamp01((state.r - 150) / 25);
            const a = show * room * clamp01((facing - 0.12) / 0.3);

            tmp.project(camera);
            const sx = (tmp.x * 0.5 + 0.5) * W;
            const sy = (-tmp.y * 0.5 + 0.5) * H;
            // labels always point inward, so they stay over the globe
            // instead of drifting into the text columns beside it
            const inward = sx > state.x;
            const css = item.node.hub
                ? `translate3d(${sx.toFixed(1)}px, ${(sy + 14).toFixed(1)}px, 0) translateX(-50%)|${a.toFixed(3)}`
                : inward
                ? `translate3d(${(sx - 12).toFixed(1)}px, ${(sy - 11).toFixed(1)}px, 0) translateX(-100%)|${a.toFixed(3)}`
                : `translate3d(${(sx + 12).toFixed(1)}px, ${(sy - 11).toFixed(1)}px, 0)|${a.toFixed(3)}`;
            if (css === item.last) return;
            item.last = css;
            item.el.style.transform = css.split("|")[0];
            item.el.style.opacity = a.toFixed(3);
        });
    }

    /* ---------------------------------------------------------
       9. INTERACTION — countries, draggable overlay nodes,
          rotate / zoom / reset, cursor states
       ---------------------------------------------------------
       Ownership of the globe's transform (no competing writers):
         · scroll timeline (home.js) → position, size, story turn
         · user                      → yaw / pitch / zoom OFFSETS on top,
                                       which decay back to 0 as the story
                                       scrolls, so the timeline always wins
         · idle sway                 → only while nobody is interacting
       Dragging only ever edits LAYER 2 (overlay buffers, node .v
       positions). geoSource (layer 1) is read, never written.
    --------------------------------------------------------- */

    const ui = document.querySelector(".globe-ui");
    const infoEl = ui && ui.querySelector(".globe-info");
    const infoTag = infoEl && infoEl.querySelector(".globe-info-tag");
    const infoName = infoEl && infoEl.querySelector(".globe-info-name");
    const infoRegion = infoEl && infoEl.querySelector(".globe-info-region");
    const liveEl = ui && ui.querySelector(".globe-live");
    const ctrlEl = ui && ui.querySelector(".globe-controls");
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const R2D = 180 / Math.PI;

    const user = {
        yaw: 0, pitch: 0, vYaw: 0, vPitch: 0,
        zoom: 1, zoomTarget: 1,
        calm: 1, lastInteract: -100
    };
    let rNow = 1;               // on-screen radius including user zoom
    let interactiveNow = false;
    let lastProgress = null;
    let lastAmbOp = 0;
    let hoverCountry = -1;
    let hoverNode = null;
    let selectedCountry = -1;
    const selectAnchor = new THREE.Vector3();
    let drag = null;            // active pointer gesture
    let settle = null;          // post-release spring for a dragged node
    let resetAnim = null;
    let frameRect = null;
    const hitV = new THREE.Vector3();
    const projV = new THREE.Vector3();
    const deltaV = new THREE.Vector3();
    const nodeTmp = new THREE.Vector3();

    const maxZoom = () => lerp(1.6, 1.15, state.focus);

    /* --- geography lookups (read-only on layer 1) ---------- */

    function toLatLon(v) {
        const lat = Math.asin(Math.max(-1, Math.min(1, v.y))) * R2D;
        let lon = Math.atan2(v.z, -v.x) * R2D - 180;
        if (lon < -180) lon += 360;
        return [lat, lon];
    }

    function ringContains(pts, lon, lat) {
        let inside = false;
        const n = pts.length / 2;
        for (let i = 0, j = n - 1; i < n; j = i++) {
            const xi = pts[i * 2], yi = pts[i * 2 + 1];
            const xj = pts[j * 2], yj = pts[j * 2 + 1];
            if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }

    function countryAt(lat, lon) {
        if (!geoSource) return -1;
        const list = geoSource.countries;
        for (let i = 0; i < list.length; i++) {
            const b = list[i].bbox;
            if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
            for (const poly of list[i].polygons) {
                let inside = false;
                for (const ring of poly) if (ringContains(ring, lon, lat)) inside = !inside;
                if (inside) return i;
            }
        }
        return -1;
    }

    /* --- country highlight outlines (built on demand, cached) --- */

    const emptyGeo = track(new THREE.BufferGeometry());
    const outlineCache = new Map();
    function countryOutline(i, radius) {
        const key = `${i}|${radius}`;
        if (outlineCache.has(key)) return outlineCache.get(key);
        let segs = 0;
        geoSource.countries[i].polygons.forEach((p) => p.forEach((r) => { segs += r.length / 2; }));
        const arr = new Float32Array(segs * 6);
        let o = 0;
        geoSource.countries[i].polygons.forEach((p) => p.forEach((r) => {
            const n = r.length / 2;
            for (let k = 0; k < n; k++) {
                const j = (k + 1) % n;
                writeSph(arr, o, r[k * 2], r[k * 2 + 1], radius);
                writeSph(arr, o + 3, r[j * 2], r[j * 2 + 1], radius);
                o += 6;
            }
        }));
        const geo = track(new THREE.BufferGeometry());
        geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
        outlineCache.set(key, geo);
        return geo;
    }

    const hoverLineMat = facingMaterial(RED, 0.0);
    const selectLineMat = facingMaterial(RED, 0.0);
    const selectLineMat2 = facingMaterial(RED, 0.0);
    const hoverLine = new THREE.LineSegments(emptyGeo, hoverLineMat);
    const selectLine = new THREE.LineSegments(emptyGeo, selectLineMat);
    const selectLine2 = new THREE.LineSegments(emptyGeo, selectLineMat2); // doubled stroke reads bolder
    [hoverLine, selectLine, selectLine2].forEach((l) => { l.renderOrder = 3; spinGroup.add(l); });

    function setHoverCountry(i) {
        if (i === hoverCountry) return;
        hoverCountry = i;
        hoverLine.geometry = i >= 0 ? countryOutline(i, 1.0028) : emptyGeo;
        plexMat.uniforms.uHover.value = i;
    }

    function setSelected(i, anchor) {
        selectedCountry = i;
        selectLine.geometry = i >= 0 ? countryOutline(i, 1.003) : emptyGeo;
        selectLine2.geometry = i >= 0 ? countryOutline(i, 1.0045) : emptyGeo;
        plexMat.uniforms.uSelect.value = i;
        if (anchor) selectAnchor.copy(anchor);
        if (liveEl) {
            const c = i >= 0 ? geoSource.countries[i] : null;
            liveEl.textContent = c ? `Selected ${c.name}, ${[c.subregion, c.region].filter(Boolean).join(", ")}` : "Selection cleared";
        }
        requestRender();
    }

    /* --- screen <-> sphere --------------------------------- */

    function toLayer(clientX, clientY) {
        const r = frameRect || layer.getBoundingClientRect();
        return [clientX - r.left, clientY - r.top];
    }

    // pointer → sphere-local unit vector; optionally clamps to the limb
    function pick(lx, ly, out, clampToLimb) {
        scene.updateMatrixWorld();
        ndc.set((lx / W) * 2 - 1, -(ly / H) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        globeSphere.set(posGroup.position, posGroup.scale.x);
        if (raycaster.ray.intersectSphere(globeSphere, out)) {
            spinGroup.worldToLocal(out).normalize();
            return true;
        }
        if (!clampToLimb) return false;
        raycaster.ray.closestPointToPoint(globeSphere.center, out);
        spinGroup.worldToLocal(out).normalize();
        return true;
    }

    // sphere-local point → [layerX, layerY, facing]
    function screenOf(v) {
        projV.copy(v).applyMatrix4(spinGroup.matrixWorld);
        center.setFromMatrixPosition(posGroup.matrixWorld);
        tmp2.copy(projV).sub(center).normalize();
        const facing = tmp2.dot(tmp.copy(camera.position).sub(projV).normalize());
        projV.project(camera);
        return [(projV.x * 0.5 + 0.5) * W, (-projV.y * 0.5 + 0.5) * H, facing];
    }

    /* --- draggable overlay nodes ---------------------------- */

    function dragCandidates() {
        const list = [];
        if (state.nodes > 0.5) NODES.forEach((n) => list.push({ kind: "story", obj: n }));
        if (lastAmbOp > 0.3) HUBS.forEach((c) => list.push({ kind: "hub", obj: c }));
        return list;
    }

    function nodeAt(lx, ly) {
        const radius = coarsePointer ? 26 : 14;
        let best = null;
        let bestD = radius;
        scene.updateMatrixWorld();
        dragCandidates().forEach((cand) => {
            const [sx, sy, facing] = screenOf(cand.obj.v);
            if (facing < 0.2) return;
            const d = Math.hypot(sx - lx, sy - ly);
            if (d < bestD) { bestD = d; best = cand; }
        });
        return best;
    }

    const DEFORM_RADIUS = 0.2;     // radians of land network pulled along
    const DRAG_LIMIT = 0.5;        // soft cap on how far a node can travel

    function startNodeDrag(cand) {
        const origin = cand.obj.v.clone().normalize();
        const idx = [];
        const w = [];
        const base = [];
        if (overlay) {
            const cosR = Math.cos(DEFORM_RADIUS);
            const p = overlay.pos;
            for (let i = 0; i < overlay.count; i++) {
                const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
                const len = Math.hypot(x, y, z);
                const dot = (x * origin.x + y * origin.y + z * origin.z) / len;
                if (dot < cosR) continue;
                const t = Math.acos(Math.min(1, dot)) / DEFORM_RADIUS;
                idx.push(i);
                w.push((1 - t * t) * (1 - t * t));   // smooth falloff → local only
                base.push(x, y, z);
            }
        }
        return {
            cand, origin, radius: cand.obj.home.length(),
            idx, w, base, target: origin.clone()
        };
    }

    // place a dragged node at origin + (target - origin) * s, pulling
    // the overlay land network around it with the same falloff
    function applyNodeDrag(nd, s) {
        deltaV.copy(nd.target).sub(nd.origin).multiplyScalar(s);
        nd.cand.obj.v.copy(nd.origin).add(deltaV).normalize().multiplyScalar(nd.radius);

        if (overlay && nd.idx.length) {
            for (let k = 0; k < nd.idx.length; k++) {
                const bx = nd.base[k * 3], by = nd.base[k * 3 + 1], bz = nd.base[k * 3 + 2];
                const len = Math.hypot(bx, by, bz);
                const wk = nd.w[k];
                nodeTmp.set(bx / len + deltaV.x * wk, by / len + deltaV.y * wk, bz / len + deltaV.z * wk).normalize().multiplyScalar(len);
                setOverlayNode(nd.idx[k], nodeTmp.x, nodeTmp.y, nodeTmp.z);
            }
            flagOverlay();
        }

        if (nd.cand.kind === "story") {
            syncStoryPoints();
            rebuildStoryArcs(nd.cand.obj);
        } else {
            syncHubPoints();
            rebuildAmbientArcs(nd.cand.obj);
        }
    }

    function setDragTarget(nd, dir) {
        // soft limit: the node follows the pointer, then resists elastically
        const ang = nd.origin.angleTo(dir);
        if (ang < 1e-5) { nd.target.copy(nd.origin); return; }
        const eff = DRAG_LIMIT * Math.tanh(ang / DRAG_LIMIT);
        arcAxis.crossVectors(nd.origin, dir).normalize();
        arcQ.setFromAxisAngle(arcAxis, eff);
        nd.target.copy(nd.origin).applyQuaternion(arcQ);
    }

    /* --- reset ---------------------------------------------- */

    function resetGlobe() {
        user.zoomTarget = 1;
        user.vYaw = user.vPitch = 0;
        settle = null;
        resetAnim = {
            t: 0,
            yaw: user.yaw,
            pitch: user.pitch,
            nodes: NODES.map((n) => n.v.clone()),
            hubs: HUBS.map((c) => c.v.clone()),
            overlay: overlay ? overlay.pos.slice() : null
        };
        setSelected(-1);
        if (reduceMotion) stepReset(1);
        user.lastInteract = time;
        requestRender();
    }

    function stepReset(k) {
        const e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1;
        user.yaw = resetAnim.yaw * (1 - e);
        user.pitch = resetAnim.pitch * (1 - e);
        NODES.forEach((n, i) => n.v.lerpVectors(resetAnim.nodes[i], n.home, e));
        HUBS.forEach((c, i) => c.v.lerpVectors(resetAnim.hubs[i], c.home, e));
        syncStoryPoints();
        rebuildStoryArcs(null);
        syncHubPoints();
        rebuildAmbientArcs(null);
        if (overlay && resetAnim.overlay) {
            const src = geoSource.landNodes;
            const from = resetAnim.overlay;
            for (let i = 0; i < overlay.count; i++) {
                const o = i * 3;
                setOverlayNode(i,
                    from[o] + (src[o] - from[o]) * e,
                    from[o + 1] + (src[o + 1] - from[o + 1]) * e,
                    from[o + 2] + (src[o + 2] - from[o + 2]) * e);
            }
            flagOverlay();
        }
        if (k >= 1) resetAnim = null;
    }

    /* --- per-frame interaction update (called from draw) ---- */

    function updateInteraction(dt, op) {
        interactiveNow = !!geoSource && op > 0.5 && state.interactive > 0.5;

        // user offsets relax back to the timeline as the story scrolls
        if (lastProgress !== null) {
            const dP = Math.abs(state.progress - lastProgress);
            if (dP > 0) {
                const k = Math.exp(-dP * 28);
                user.yaw *= k;
                user.pitch *= k;
                user.zoomTarget = 1 + (user.zoomTarget - 1) * k;
            }
        }
        lastProgress = state.progress;

        // inertia after a rotate gesture
        if (!drag || drag.mode !== "rotate") {
            user.yaw += user.vYaw * dt;
            user.pitch += user.vPitch * dt;
            const damp = Math.exp(-dt * 3.2);
            user.vYaw *= damp;
            user.vPitch *= damp;
        }
        user.pitch = Math.max(-0.7, Math.min(0.7, user.pitch));

        user.zoomTarget = Math.max(0.85, Math.min(maxZoom(), user.zoomTarget));
        user.zoom = reduceMotion ? user.zoomTarget : user.zoom + (user.zoomTarget - user.zoom) * (1 - Math.exp(-dt * 9));

        // idle sway waits until the visitor has left the globe alone for a while
        const calmTarget = drag || time - user.lastInteract < 4 ? 0 : 1;
        user.calm += (calmTarget - user.calm) * (1 - Math.exp(-dt * (calmTarget ? 0.6 : 4)));

        if (settle) {
            settle.t += dt;
            const s = settle.t >= 0.9 ? 1 : 1 + 0.14 * Math.exp(-7 * settle.t) * Math.sin(18 * settle.t);
            applyNodeDrag(settle.nd, s);
            if (settle.t >= 0.9) settle = null;
        }
        if (resetAnim) {
            resetAnim.t += dt / 0.7;
            stepReset(Math.min(1, resetAnim.t));
        }
    }

    // after transforms are final for this frame: hover, cursor, panel, controls
    function updateInteractionUI(op, highlightK) {
        frameRect = layer.getBoundingClientRect();

        let cursorClass = "";
        if (interactiveNow && finePointer && pointerPresent && !drag) {
            const [lx, ly] = toLayer(pointerClientX, pointerClientY);
            hoverNode = nodeAt(lx, ly);
            if (!hoverNode && Math.hypot(lx - state.x, ly - state.y) <= rNow && pick(lx, ly, hitV, false)) {
                const [lat, lon] = toLatLon(hitV);
                setHoverCountry(countryAt(lat, lon));
            } else {
                setHoverCountry(-1);
            }
            cursorClass = hoverNode ? "globe-cur-grab" : hoverCountry >= 0 ? "globe-cur-pointer" : "";
        } else if (!drag) {
            hoverNode = null;
            setHoverCountry(-1);
        }
        if (drag && (drag.mode === "node" || drag.mode === "rotate")) cursorClass = "globe-cur-grabbing";
        setCursorClass(cursorClass);

        hoverLineMat.uniforms.uOpacity.value = op * 0.95 * highlightK;
        selectLineMat.uniforms.uOpacity.value = op * highlightK;
        selectLineMat2.uniforms.uOpacity.value = op * 0.65 * highlightK;

        updateInfoPanel(op);
        updateControls(op);
    }

    let cursorClassNow = "";
    function setCursorClass(c) {
        if (c === cursorClassNow) return;
        if (cursorClassNow) document.body.classList.remove(cursorClassNow);
        if (c) document.body.classList.add(c);
        cursorClassNow = c;
    }

    let infoShown = "";
    function updateInfoPanel(op) {
        if (!infoEl) return;
        let idx = -1;
        let x = 0;
        let y = 0;
        let selectedMode = false;

        if (interactiveNow && hoverCountry >= 0 && !drag) {
            idx = hoverCountry;
            x = pointerClientX + 18;
            y = pointerClientY + 18;
            selectedMode = idx === selectedCountry;
        } else if (interactiveNow && selectedCountry >= 0) {
            const [sx, sy, facing] = screenOf(selectAnchor);
            if (facing > 0.15) {
                idx = selectedCountry;
                x = frameRect.left + sx + 14;
                y = frameRect.top + sy - 12;
                selectedMode = true;
            }
        }

        if (idx < 0 || op < 0.3) {
            if (infoShown !== "") {
                infoEl.classList.remove("is-on");
                infoShown = "";
            }
            return;
        }

        const key = `${idx}|${selectedMode}`;
        if (key !== infoShown) {
            const c = geoSource.countries[idx];
            infoName.textContent = c.name;
            infoRegion.textContent = [c.region, c.subregion].filter(Boolean).join(" · ");
            infoTag.textContent = selectedMode ? "Selected" : "Country";
            infoEl.classList.toggle("is-selected", selectedMode);
            infoEl.classList.add("is-on");
            infoShown = key;
        }
        const w = infoEl.offsetWidth || 180;
        const h = infoEl.offsetHeight || 60;
        x = Math.max(12, Math.min(window.innerWidth - w - 12, x));
        y = Math.max(90, Math.min(window.innerHeight - h - 12, y));
        infoEl.style.transform = `translate3d(${x.toFixed(0)}px, ${y.toFixed(0)}px, 0)`;
    }

    let ctrlShown = false;
    function updateControls(op) {
        if (!ctrlEl) return;
        const show = interactiveNow && op > 0.6 && visible;
        if (show !== ctrlShown) {
            ctrlEl.classList.toggle("is-on", show);
            ctrlShown = show;
        }
        if (!show) return;
        const w = ctrlEl.offsetWidth || 130;
        const h = ctrlEl.offsetHeight || 36;
        // anchored to the un-zoomed size so the buttons never jump under the cursor;
        // stacked layouts use a vertical column beside the globe, clear of the text
        // desktop: centred under the globe (the gap between text columns)
        const stacked = window.innerWidth <= 900;
        let x = frameRect.left + (stacked ? state.x + state.r * 1.12 : state.x - w / 2);
        let y = frameRect.top + (stacked ? state.y - h / 2 : state.y + state.r + 22);
        x = Math.max(12, Math.min(window.innerWidth - w - 12, x));
        y = Math.max(90, Math.min(window.innerHeight - h - 12, y));
        ctrlEl.style.transform = `translate3d(${x.toFixed(0)}px, ${y.toFixed(0)}px, 0)`;
    }

    /* --- pointer gestures ------------------------------------ */

    const BLOCKED = "a, button, input, select, textarea, label, [role='button'], .site-header, .globe-controls";

    document.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || !interactiveNow) return;
        if (event.target.closest && event.target.closest(BLOCKED)) return;
        frameRect = layer.getBoundingClientRect();
        const [lx, ly] = toLayer(event.clientX, event.clientY);
        const node = nodeAt(lx, ly);
        const onGlobe = Math.hypot(lx - state.x, ly - state.y) <= rNow;
        if (!node && !onGlobe) return;

        event.preventDefault(); // no text selection / native image drag
        user.lastInteract = time;
        user.vYaw = user.vPitch = 0;
        settle = null;

        if (node) {
            drag = { mode: "node", id: event.pointerId, nd: startNodeDrag(node) };
        } else {
            drag = {
                mode: "press", id: event.pointerId,
                x0: event.clientX, y0: event.clientY,
                lastX: event.clientX, lastY: event.clientY, lastT: performance.now()
            };
        }
        try { event.target.setPointerCapture(event.pointerId); } catch (e) { /* not capturable */ }
        start();
        requestRender();
    });

    document.addEventListener("pointermove", (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        user.lastInteract = time;

        if (drag.mode === "node") {
            frameRect = layer.getBoundingClientRect();
            const [lx, ly] = toLayer(event.clientX, event.clientY);
            if (pick(lx, ly, hitV, true)) {
                setDragTarget(drag.nd, hitV);
                applyNodeDrag(drag.nd, 1);
            }
            requestRender();
            return;
        }

        if (drag.mode === "press" && Math.hypot(event.clientX - drag.x0, event.clientY - drag.y0) > 5) {
            drag.mode = "rotate";
        }
        if (drag.mode === "rotate") {
            const now = performance.now();
            const dts = Math.max(0.008, (now - drag.lastT) / 1000);
            const k = 0.95 / Math.max(60, rNow);
            const dYaw = (event.clientX - drag.lastX) * k;
            const dPitch = (event.clientY - drag.lastY) * k;
            user.yaw += dYaw;
            user.pitch = Math.max(-0.7, Math.min(0.7, user.pitch + dPitch));
            // smoothed velocity for inertia on release
            user.vYaw = user.vYaw * 0.6 + (dYaw / dts) * 0.4;
            user.vPitch = user.vPitch * 0.6 + (dPitch / dts) * 0.4;
            drag.lastX = event.clientX;
            drag.lastY = event.clientY;
            drag.lastT = now;
            requestRender();
        }
    }, { passive: true });

    function endGesture(event) {
        if (!drag || event.pointerId !== drag.id) return;

        if (drag.mode === "press" && event.type === "pointerup") {
            // a click/tap: select the country under it (or clear on ocean)
            frameRect = layer.getBoundingClientRect();
            const [lx, ly] = toLayer(event.clientX, event.clientY);
            if (pick(lx, ly, hitV, false)) {
                const [lat, lon] = toLatLon(hitV);
                const c = countryAt(lat, lon);
                setSelected(c, c >= 0 ? hitV : null);
            }
            user.vYaw = user.vPitch = 0;
        }
        if (drag.mode === "rotate" && (reduceMotion || performance.now() - drag.lastT > 80)) {
            user.vYaw = user.vPitch = 0; // released after pausing: no fling
        }
        if (drag.mode === "node") {
            if (reduceMotion) applyNodeDrag(drag.nd, 1);
            else settle = { t: 0, nd: drag.nd };
        }
        drag = null;
        user.lastInteract = time;
        requestRender();
    }
    document.addEventListener("pointerup", endGesture);
    document.addEventListener("pointercancel", endGesture);

    /* Ctrl + wheel (also trackpad pinch) zooms over the globe; a plain
       wheel always scrolls the page as normal */
    window.addEventListener("wheel", (event) => {
        if (!event.ctrlKey || !interactiveNow) return;
        frameRect = layer.getBoundingClientRect();
        const [lx, ly] = toLayer(event.clientX, event.clientY);
        if (Math.hypot(lx - state.x, ly - state.y) > rNow * 1.1) return;
        event.preventDefault();
        user.zoomTarget = Math.max(0.85, Math.min(maxZoom(), user.zoomTarget * Math.exp(-event.deltaY * 0.008)));
        user.lastInteract = time;
        requestRender();
    }, { passive: false });

    if (ctrlEl) {
        ctrlEl.addEventListener("click", (event) => {
            const btn = event.target.closest("[data-globe]");
            if (!btn) return;
            const act = btn.dataset.globe;
            if (act === "in") user.zoomTarget = Math.min(maxZoom(), user.zoomTarget * 1.18);
            if (act === "out") user.zoomTarget = Math.max(0.85, user.zoomTarget / 1.18);
            if (act === "reset") resetGlobe();
            user.lastInteract = time;
            start();
            requestRender();
        });
        // keyboard: arrow keys rotate while the controls have focus
        ctrlEl.addEventListener("keydown", (event) => {
            const step = 0.12;
            const map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
            const d = map[event.key];
            if (!d) return;
            event.preventDefault();
            user.yaw += d[0];
            user.pitch = Math.max(-0.7, Math.min(0.7, user.pitch + d[1]));
            user.lastInteract = time;
            requestRender();
        });
    }

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && selectedCountry >= 0) setSelected(-1);
    });


    /* ---------------------------------------------------------
       LOOP — runs only while visible; on-demand under reduced motion
    --------------------------------------------------------- */

    let rafId = null;
    let last = 0;
    let visible = true;
    let lost = false;
    let pendingRender = false;

    function loop(now) {
        const dt = last ? Math.min(0.064, (now - last) / 1000) : 0.016;
        last = now;
        draw(dt);
        rafId = requestAnimationFrame(loop);
    }

    function start() {
        if (reduceMotion || lost || !visible || document.hidden || rafId !== null) return;
        last = 0;
        rafId = requestAnimationFrame(loop);
    }

    function stop() {
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = null;
    }

    function requestRender() {
        if (rafId !== null || pendingRender || lost) return;
        pendingRender = true;
        requestAnimationFrame(() => {
            pendingRender = false;
            if (rafId === null) draw(0);
        });
    }

    if ("IntersectionObserver" in window) {
        new IntersectionObserver((entries) => {
            visible = entries[0].isIntersecting;
            if (visible) start(); else stop();
        }).observe(layer);
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) stop(); else start();
    });

    canvas.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        lost = true;
        stop();
        useFallback();
    });

    canvas.addEventListener("webglcontextrestored", () => {
        lost = false;
        layer.classList.remove("is-fallback");
        start();
        requestRender();
    });

    /* Pointer tracking (desktop): parallax, cursor environment, hover.
       Under reduced motion there is no parallax/glow (draw ignores it),
       but hover + selection still work, so redraw on demand. */
    if (finePointer) {
        window.addEventListener("pointermove", (event) => {
            if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
            pointerTX = (event.clientX / window.innerWidth - 0.5) * 2;
            pointerTY = (event.clientY / window.innerHeight - 0.5) * 2;
            pointerClientX = event.clientX;
            pointerClientY = event.clientY;
            pointerPresent = true;
            if (reduceMotion) requestRender();
        }, { passive: true });
        document.documentElement.addEventListener("pointerleave", () => { pointerPresent = false; });
        window.addEventListener("blur", () => { pointerPresent = false; });
    }

    window.addEventListener("resize", resize, { passive: true });
    // the layer changes size when home.js switches it to the pinned layout
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(layer);

    window.addEventListener("pagehide", (event) => {
        if (event.persisted) return;
        stop();
        disposables.forEach((d) => d.dispose && d.dispose());
        renderer.dispose();
    });

    resize();
    api.ready = true;
    start();
})();

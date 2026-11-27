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
        spikes: 1, ring: 0, nodes: 0, arcs: 0, labels: 0
    };

    const api = {
        ready: false,
        setState(next) {
            Object.assign(state, next);
            requestRender();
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
    const SHADOW = 0xe9dfc2;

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

    /* Lines/points glued to the sphere: fade by how much they face the camera */
    const FACING_VERT = `
        varying float vFacing;
        uniform float uPointSize;
        void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec3 n = normalize(normalMatrix * normalize(position));
            vFacing = dot(n, normalize(-mv.xyz));
            gl_PointSize = uPointSize;
            gl_Position = projectionMatrix * mv;
        }
    `;

    const FACING_FRAG = `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uBack;
        uniform float uRound;
        varying float vFacing;
        void main() {
            float a = mix(uBack, 1.0, smoothstep(-0.12, 0.38, vFacing));
            if (uRound > 0.5) {
                float d = length(gl_PointCoord - 0.5);
                a *= smoothstep(0.5, 0.3, d);
            }
            gl_FragColor = vec4(uColor, uOpacity * a);
        }
    `;

    function facingMaterial(color, back, extra = {}) {
        return track(new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: new THREE.Color(color) },
                uOpacity: { value: 0 },
                uBack: { value: back },
                uRound: { value: extra.round ? 1 : 0 },
                uPointSize: { value: extra.size || 1 }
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
            uOpacity: { value: 0 }
        },
        vertexShader: `
            varying vec3 vN;
            varying vec3 vV;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vN = normalize(normalMatrix * normal);
                vV = normalize(-mv.xyz);
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform vec3 uLight;
            uniform vec3 uShadow;
            uniform vec3 uRim;
            uniform vec3 uLightDir;
            uniform float uOpacity;
            varying vec3 vN;
            varying vec3 vV;
            void main() {
                vec3 n = normalize(vN);
                float lambert = dot(n, uLightDir) * 0.5 + 0.5;
                float facing = max(dot(n, normalize(vV)), 0.0);
                float fres = pow(1.0 - facing, 2.4);

                vec3 col = mix(uShadow, uLight, smoothstep(0.08, 0.95, lambert));
                col = mix(col, uRim, fres * 0.32);

                float spec = pow(max(dot(reflect(-uLightDir, n), normalize(vV)), 0.0), 28.0);
                col += vec3(spec * 0.22);

                float alpha = uOpacity * (0.74 + 0.24 * fres);
                gl_FragColor = vec4(col, alpha);
            }
        `,
        transparent: true,
        depthWrite: false
    }));

    const core = new THREE.Mesh(track(new THREE.SphereGeometry(0.996, 72, 48)), coreMat);
    core.renderOrder = 0;
    spinGroup.add(core);

    /* ---------------------------------------------------------
       2. GRATICULE — the existing red wireframe identity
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
       3. SURFACE DOTS — fine halftone texture for physical depth
    --------------------------------------------------------- */

    const dotMat = facingMaterial(INK, 0, { round: true, size: 2 });
    (() => {
        const N = SMALL ? 700 : 1500;
        const pos = new Float32Array(N * 3);
        const golden = Math.PI * (3 - Math.sqrt(5));
        for (let i = 0; i < N; i++) {
            const y = 1 - (i / (N - 1)) * 2;
            const rad = Math.sqrt(1 - y * y);
            const th = golden * i;
            pos[i * 3] = Math.cos(th) * rad * 1.001;
            pos[i * 3 + 1] = y * 1.001;
            pos[i * 3 + 2] = Math.sin(th) * rad * 1.001;
        }
        const geo = track(new THREE.BufferGeometry());
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const dots = new THREE.Points(geo, dotMat);
        dots.renderOrder = 1;
        spinGroup.add(dots);
    })();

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
            uOpacity: { value: 0 }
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
            varying vec2 vUv;
            void main() {
                float d = length((vUv - 0.5) * 3.2);
                float rim = exp(-pow((d - 1.0) / 0.16, 2.0)) * 0.17;
                float soft = smoothstep(1.7, 1.0, d) * 0.07;
                float a = (rim + soft) * (d < 1.0 ? 0.35 : 1.0);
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

    /* Rotation that brings the cluster's centre to face the camera */
    const FOCUS = (() => {
        const v = sph(8, 86);
        const spin = Math.atan2(-v.x, v.z);
        const zr = -v.x * Math.sin(spin) + v.z * Math.cos(spin);
        return { spin, tilt: Math.atan2(v.y, zr) };
    })();

    const nodeMat = facingMaterial(RED, 0, { round: true, size: 9 });
    const hubMat = facingMaterial(INK, 0, { round: true, size: 13 });

    (() => {
        const make = (list, mat) => {
            const geo = track(new THREE.BufferGeometry().setFromPoints(list.map((n) => n.v)));
            const p = new THREE.Points(geo, mat);
            p.renderOrder = 6;
            spinGroup.add(p);
        };
        make(NODES.filter((n) => !n.hub), nodeMat);
        make(NODES.filter((n) => n.hub), hubMat);
    })();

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

    (() => {
        const geo = track(new THREE.BufferGeometry().setFromPoints(NODES.map((n) => n.v)));
        geo.setAttribute("aPhase", new THREE.BufferAttribute(new Float32Array(NODES.map((_, i) => i * 0.37)), 1));
        const p = new THREE.Points(geo, pulseMat);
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

    const arcs = LINKS.map(([from, to], i) => {
        const a = NODES.find((n) => n.key === from).v.clone().normalize();
        const b = NODES.find((n) => n.key === to).v.clone().normalize();
        const angle = a.angleTo(b);
        const lift = 0.06 + 0.22 * (angle / Math.PI);
        const SEG = 72;
        const pts = [];
        const ts = new Float32Array(SEG + 1);
        const qa = new THREE.Quaternion();
        const axis = new THREE.Vector3().crossVectors(a, b).normalize();
        for (let s = 0; s <= SEG; s++) {
            const t = s / SEG;
            qa.setFromAxisAngle(axis, angle * t);
            const p = a.clone().applyQuaternion(qa).multiplyScalar(1.012 + lift * Math.sin(Math.PI * t));
            pts.push(p);
            ts[s] = t;
        }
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
        return { pts, mat };
    });

    /* One travelling signal per arc (positions updated on the CPU — 5 points) */
    const signalPos = new Float32Array(arcs.length * 3);
    const signalGeo = track(new THREE.BufferGeometry());
    signalGeo.setAttribute("position", new THREE.BufferAttribute(signalPos, 3));
    const signalMat = facingMaterial(RED, 0.1, { round: true, size: 6 });
    const signals = new THREE.Points(signalGeo, signalMat);
    signals.renderOrder = 7;
    spinGroup.add(signals);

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

        dotMat.uniforms.uPointSize.value = 1.7 * dpr;
        nodeMat.uniforms.uPointSize.value = 8 * dpr;
        hubMat.uniforms.uPointSize.value = 12 * dpr;
        signalMat.uniforms.uPointSize.value = 6 * dpr;
        pulseMat.uniforms.uPx.value = dpr;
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
    let lockTurns = null;
    let entrance = reduceMotion ? 1 : 0;
    let pointerX = 0;
    let pointerY = 0;
    let pointerTX = 0;
    let pointerTY = 0;

    const lerp = (a, b, t) => a + (b - a) * t;
    const clamp01 = (v) => Math.min(1, Math.max(0, v));

    function draw(dt) {
        if (!reduceMotion) {
            time += dt;
            entrance = Math.min(1, entrance + dt / 1.4);
            // idle spin slows down and stops as the globe settles on the hub
            idle += dt * 0.085 * (1 - state.focus);
            const k = 1 - Math.exp(-dt * 4);
            pointerX += (pointerTX - pointerX) * k;
            pointerY += (pointerTY - pointerY) * k;
        }

        const enter = 1 - Math.pow(1 - entrance, 3);
        const op = state.opacity * enter;

        /* Screen position → world (z = 0 plane) */
        const unitsPerPx = (2 * camera.position.z * Math.tan((camera.fov * D2R) / 2)) / H;
        posGroup.position.set((state.x - W / 2) * unitsPerPx, -(state.y - H / 2) * unitsPerPx, 0);
        posGroup.scale.setScalar(Math.max(0.0001, state.r * unitsPerPx * (0.94 + 0.06 * enter)));

        /* Rotation: free (idle + scroll) blended towards the research hub */
        const free = state.spin + idle;
        if (state.focus > 0.0005) {
            if (lockTurns === null) lockTurns = Math.round((free - FOCUS.spin) / (Math.PI * 2));
        } else {
            lockTurns = null;
        }
        const target = FOCUS.spin + (lockTurns || 0) * Math.PI * 2 + state.focusSweep;
        spinGroup.rotation.y = lerp(free, target, state.focus) + pointerX * 0.14;
        tiltGroup.rotation.x = lerp(state.tilt, FOCUS.tilt, state.focus) + pointerY * 0.08;
        ringSpin.rotation.z = -(state.spin * 0.6 + time * 0.05);

        /* Uniforms */
        coreMat.uniforms.uOpacity.value = op;
        api._grid.uniforms.uOpacity.value = op * 0.62;
        dotMat.uniforms.uOpacity.value = op * 0.16;
        spikeMat.uniforms.uOpacity.value = op * 0.75 * clamp01(state.spikes * 1.4);
        spikeMat.uniforms.uAmount.value = state.spikes;
        spikeMat.uniforms.uTime.value = time;
        haloMat.uniforms.uOpacity.value = op;
        shadowMat.uniforms.uOpacity.value = op;
        ringMat.uniforms.uOpacity.value = op * 0.55 * state.ring;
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

    /* Subtle pointer parallax (desktop only) */
    if (finePointer && !reduceMotion) {
        window.addEventListener("pointermove", (event) => {
            pointerTX = (event.clientX / window.innerWidth - 0.5) * 2;
            pointerTY = (event.clientY / window.innerHeight - 0.5) * 2;
        }, { passive: true });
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

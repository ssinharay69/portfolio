'use client';
import { useEffect, useRef } from 'react';
import { cssRgb, onThemeChange } from './themeColor';

/**
 * The ASCII 3D `</>` mark in the hero.
 * three.js is loaded only here, after the page is interactive, so it never blocks first paint.
 *
 * How it draws, all on the GPU (no pixel read-back, no per-character canvas calls):
 * 1. the 3D mark renders into a tiny target, one pixel per character cell;
 * 2. a full-screen shader turns each cell's brightness into a character from a glyph atlas,
 *    tinted green to blue, and pushes characters away from the pointer.
 *
 * Shading, so the mark reads as a solid block at every angle:
 * - the key light always comes from the upper right, never head-on, so the front and the sides differ in brightness;
 * - strokes cast real shadows on each other, and the whole mark casts one on an unseen floor that turns with it;
 * - outlines and the corners between faces are drawn as a bright line; parts further away are dimmer;
 * - the turn lingers on the front and back and hurries through the side-on view, where the mark is only a bar.
 * Colour follows light (green highlights → blue shade). On the light theme density is reversed, pencil-style:
 * lit faces are sparse, shade and edges are dense.
 *
 * - Intro (after formflux's rose, Sxnjiq, MIT): the mark rises from below over REVEAL_MS, bottom first. Most
 *   characters condense nearby on swirling paths, flickering through random glyphs before they lock on; about
 *   one in five (FAR) flies in from across the picture and dissolves into its cell as it lands.
 *   Once formed, a few characters at a time (SHED) peel off, drift outward, rise and fade, like the rose's.
 * - No WebGL: the canvas stays empty; the hero text stands on its own.
 * - Touch and pen: no pointer effects (the scatter would stay stuck after a tap); the mark still rotates.
 * - Reduced motion: one still frame; the light follows the pointer but nothing animates.
 * - Off screen or tab hidden: nothing renders.
 */
// darkest → brightest: few, clearly different steps, so each face reads as one tone.
// No '-' or '=': on side walls they lined up into stripes.
const CHARS = ' .:;i+xoX%#@';
const TINTS = 9; // the first row is the edge colour, then green → blue
const CAM_Z = 14; // camera distance, world units
const PITCH = 0.28; // how far the camera looks down, radians
// character cell, CSS px. Phones get smaller cells so the mark keeps enough characters to read as 3D.
const CELL = { wide: [7, 12], narrow: [5, 9] } as const;
const NARROW = 640; // px, same breakpoint as site.css
const SCATTER = 120; // pointer push radius, CSS px
const REVEAL_MS = 3600; // intro: how long the mark takes to materialise
const SHED = 10; // after the intro: characters peeling off the mark, a few at a time
const SHED_MS = 2600;
const TURN = 0.28; // average turning speed, rad/s (a full turn takes about 22 s)
const POSE = -0.55; // the angle the turn starts from, and the still pose for reduced motion
const FAR = 44; // intro: characters that fly in from across the picture
const PUSH = 5.4; // how far characters fly at the centre, in cell widths (fits the shader's ±6 × ±4 cell search)

/** Can this browser make a WebGL context? Tested on a throwaway canvas, then released. */
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function HeroCanvas({ label }: { label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      // No WebGL or Data Saver on: skip three.js entirely (saves ~160 KB and its parse time).
      if (!hasWebGL() || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
      // Wait for a quiet moment so the 3D mark never competes with the page becoming interactive.
      await new Promise<void>((r) =>
        'requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 2500 }) : setTimeout(r, 300)
      );
      if (disposed) return;
      const [THREE, { FontLoader }, { TextGeometry }] = await Promise.all([
        import('three'),
        import('three/examples/jsm/loaders/FontLoader.js'),
        import('three/examples/jsm/geometries/TextGeometry.js'),
      ]);
      const out = ref.current;
      if (disposed || !out) return;
      const stage = out.parentElement as HTMLElement;
      let CW: number = CELL.wide[0];
      let CH: number = CELL.wide[1];
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // touch screens have no pointer to steer the light, so it drifts on its own to keep the faces shading
      const drift = !matchMedia('(hover: hover) and (pointer: fine)').matches;
      const ac = new AbortController();
      const on = { signal: ac.signal };
      let visible = true;
      const vis = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
      vis.observe(stage);

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ canvas: out, antialias: false, alpha: true, powerPreference: 'high-performance' });
      } catch {
        cleanup = () => {
          ac.abort();
          vis.disconnect();
        };
        return; // no WebGL: leave the canvas empty
      }
      renderer.setClearColor(0x000000, 0);

      /* ---------- the 3D scene ---------- */
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
      // looks down a little, so the floor shadow shows
      camera.position.set(0, CAM_Z * Math.sin(PITCH), CAM_Z * Math.cos(PITCH));
      camera.lookAt(0, 0, 0);
      // key light: from the upper right, nudged by the pointer. Casts the shadows.
      const light = new THREE.DirectionalLight(0xffffff, 3.3);
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.bias = -0.002;
      light.shadow.normalBias = 0.04;
      const fill = new THREE.HemisphereLight(0xffffff, 0x000000, 0.4); // tops a little lighter than undersides
      scene.add(light, fill);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      /*
       * The scene is not drawn as colours but as data for the ASCII pass, one pixel per character:
       * red = light, green/blue = the way the surface faces, alpha = 0.55..1 for the mark (nearer = higher)
       * or below 0.45 for the floor shadow.
       */
      const reach = { value: 1 }; // half the mark's width in world units: scales the depth
      const markMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
      markMat.onBeforeCompile = (sh) => {
        sh.uniforms.reach = reach;
        sh.fragmentShader = sh.fragmentShader
          .replace('void main() {', 'uniform float reach;\nvoid main() {')
          .replace(
            '#include <dithering_fragment>',
            `float near = clamp(.5 + (${CAM_Z}. - vViewPosition.z) / (2. * reach), 0., 1.);
             gl_FragColor = vec4(outgoingLight.r, normal.xy * .5 + .5, .55 + .45 * near);`,
          );
      };
      const floorMat = new THREE.ShadowMaterial();
      floorMat.blending = THREE.NoBlending;
      floorMat.depthWrite = false;
      floorMat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor = vec4(0., .5, .5, .44 * (1. - getShadowMask()));');
      };
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      floor.renderOrder = -1; // under the mark
      scene.add(floor);
      /** Fit the floor and the shadow camera around the mark, wherever placeMark put it. */
      const placeShadow = () => {
        if (!mesh) return;
        const half = (markW * mesh.scale.x) / 2;
        reach.value = half;
        floor.scale.setScalar(half * 6);
        floor.position.set(0, -(markH * mesh.scale.y) / 2 - half * 0.1, 0);
        const cam = light.shadow.camera;
        cam.left = cam.bottom = -half * 1.5;
        cam.right = cam.top = half * 1.5;
        cam.near = 1;
        cam.far = 40;
        cam.updateProjectionMatrix();
      };

      let mesh: InstanceType<typeof THREE.Mesh> | null = null;
      let markW = 1;
      let markH = 1;
      /**
       * Size and place the mark as a share of the hero, so it keeps the same proportion on every screen.
       * Wide hero: about half its width, right of centre. Tall hero (phones): most of the width,
       * centred in the space above the name, and never lower than the name's top edge, so short
       * phones (iPhone SE) shrink the mark instead of covering the name.
       */
      const placeMark = () => {
        if (!mesh) return;
        const visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z; // world units at z = 0
        const visW = visH * camera.aspect;
        const wide = camera.aspect >= 1.15;
        // The mark stays at the origin and the picture is shifted instead, so it is seen from the same
        // angle (and the floor stays visible) wherever it sits in the hero.
        const put = (x: number, y: number) => {
          const w = stage.clientWidth || 1;
          const sh = stage.clientHeight || 1;
          camera.setViewOffset(w, sh, (-x / visW) * w, (y / visH) * sh, w, sh);
          placeShadow();
        };
        if (wide) {
          mesh.scale.setScalar(Math.min((visW * 0.5) / markW, (visH * 0.62) / markH));
          put(visW * 0.16, visH * 0.06);
          return;
        }
        // the free band above the name, as shares of the hero height (0 = top)
        const over = stage.querySelector<HTMLElement>('.over');
        const h = stage.clientHeight || 1;
        const top = 12 / h;
        const bottom = over ? Math.max(top + 0.2, (over.offsetTop - 20) / h) : 0.6;
        // 0.8: room for the shadow that falls below the mark
        const scale = Math.min((visW * 0.86) / markW, (visH * Math.min(0.4, (bottom - top) * 0.8)) / markH);
        mesh.scale.setScalar(scale);
        const centre = top + (bottom - top) * 0.46;
        put(0, visH * (0.5 - centre));
      };

      /* ---------- glyph atlas: characters across, tints down ---------- */
      const atlasCanvas = document.createElement('canvas');
      const atlas = new THREE.CanvasTexture(atlasCanvas);
      atlas.flipY = false;
      atlas.generateMipmaps = false;
      atlas.minFilter = THREE.LinearFilter;
      atlas.magFilter = THREE.LinearFilter;
      const buildAtlas = (dpr: number) => {
        // green → blue, from the theme's tokens (darker shades in the light theme)
        const G = cssRgb(stage, '--glow-hot', [0x34, 0xd3, 0x99]);
        const B = cssRgb(stage, '--glow-cool', [0x4c, 0xc4, 0xe4]);
        atlasCanvas.width = CHARS.length * CW * dpr;
        atlasCanvas.height = TINTS * CH * dpr;
        const a = atlasCanvas.getContext('2d')!;
        a.setTransform(dpr, 0, 0, dpr, 0, 0);
        a.clearRect(0, 0, CHARS.length * CW, TINTS * CH);
        // lifted (phone + dark theme): a heavier face, so 8px glyphs keep their colour instead of thinning to hairlines
        a.font = `${uniforms.lift.value ? 700 : 600} ${CW < CELL.wide[0] ? 8 : 11}px ${getComputedStyle(stage).fontFamily}`;
        a.textBaseline = 'middle';
        a.textAlign = 'center';
        for (let ti = 0; ti < TINTS; ti++) {
          const k = (ti - 1) / (TINTS - 2);
          const far = uniforms.paper.value ? 0 : 255; // edges: pushed towards white, or towards black on paper
          const rgb = ti ? G.map((g, i) => g + (B[i] - g) * k) : G.map((g) => g + (far - g) * 0.5);
          a.fillStyle = `rgb(${rgb.map(Math.round).join(',')})`;
          for (let ci = 1; ci < CHARS.length; ci++) a.fillText(CHARS[ci], ci * CW + CW / 2, ti * CH + CH / 2 + 1);
        }
        atlas.needsUpdate = true;
      };

      /* ---------- the ASCII pass ---------- */
      let target = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      const uniforms = {
        tScene: { value: target.texture },
        tAtlas: { value: atlas },
        grid: { value: new THREE.Vector2(1, 1) }, // cols, rows
        cell: { value: new THREE.Vector2(CW, CH) },
        size: { value: new THREE.Vector2(1, 1) }, // stage, CSS px
        dpr: { value: 1 },
        ptr: { value: new THREE.Vector2(-1e4, -1e4) }, // CSS px, top-left origin
        pull: { value: 0 },
        paper: { value: document.documentElement.dataset.theme === 'light' ? 1 : 0 }, // light theme
        lift: { value: 0 }, // small dark-theme screens: brighter tone curve and denser ink (set in resize)
        reveal: { value: reduce ? 1 : 0 }, // intro progress 0..1 (1 = fully drawn)
        far: { value: Array.from({ length: FAR + SHED }, () => new THREE.Vector4(0, 0, 0, 0)) }, // intro flyers: x, y (CSS px), glyph, alpha
        tm: { value: 0 }, // seconds, drives the flicker while a character decodes
        bg: { value: new THREE.Vector3(0, 0, 0) }, // the page colour: the mark's solid backing (set by setBg)
      };
      /** The mark sits on a backing in the page colour, so the dot field and its glows never show through or around it. */
      const setBg = () => {
        const [r, g, b] = cssRgb(document.documentElement, '--page', [0x0a, 0x0a, 0x0a]);
        uniforms.bg.value.set(r / 255, g / 255, b / 255);
      };
      setBg();
      /** Phone-sized hero on the dark theme: fewer, smaller glyphs read dim, so lift the tone and ink. */
      const setLift = () => {
        uniforms.lift.value = CW < CELL.wide[0] && !uniforms.paper.value ? 1 : 0;
      };
      const quad = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms,
          transparent: true,
          premultipliedAlpha: true, // the shader outputs premultiplied colour
          depthTest: false,
          depthWrite: false,
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
          fragmentShader: `
            uniform sampler2D tScene; uniform sampler2D tAtlas;
            uniform vec2 grid; uniform vec2 cell; uniform vec2 size; uniform float dpr;
            uniform vec2 ptr; uniform float pull; uniform float paper; uniform float lift; uniform vec3 bg; uniform float reveal; uniform float tm; uniform vec4 far[${FAR + SHED}];
            const float NC = ${CHARS.length}.0; const float NT = ${TINTS}.0;
            const float R = ${SCATTER}.0;
            #define PUSH (${PUSH} * cell.x)

            vec4 scene(vec2 c) {
              if (c.x < 0. || c.y < 0. || c.x >= grid.x || c.y >= grid.y) return vec4(0.);
              return texture2D(tScene, vec2((c.x + .5) / grid.x, 1. - (c.y + .5) / grid.y));
            }
            // how strongly cell c is an edge, 0..1: the outline, one stroke in front of another, or a corner between faces.
            // Only the nearer side of a depth step is marked, so every edge is one character wide.
            float edge(vec2 c, vec4 s) {
              float e = 0.;
              for (int i = 0; i < 4; i++) {
                vec2 d = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.);
                vec4 n = scene(c + d);
                if (n.a < .5) { e = 1.; continue; }
                if (s.a - n.a > .07) e = 1.;
                // corners: marked on the right/lower cell only
                if ((i == 1 || i == 3) && abs(s.a - n.a) <= .07) e = max(e, .85 * smoothstep(.12, .3, length(s.gb - n.gb)));
              }
              return e;
            }
            vec4 ink(float ci, float ti, vec2 local, float a) {
              vec4 g = texture2D(tAtlas, vec2((ci + local.x) / NC, (ti + local.y) / NT));
              a *= g.a;
              return vec4(g.rgb * a, a);
            }

            // the character for cell c, sampled at 'local' (0..1 inside the cell); premultiplied colour
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            // intro progress of one character, 0 (not there yet) .. 1 (settled): bottom first, with jitter
            float born(vec2 c) {
              float th = clamp((1. - c.y / grid.y) * .65 + hash(c) * .35, 0., 1.); // bottom rows first
              float k = clamp((reveal * 1.5 - th) / .5, 0., 1.);
              return k * k * (3. - 2. * k);
            }
            // where a character still arriving is displaced to, in px
            vec2 arrive(vec2 c) {
              float k = born(c);
              if (k >= 1.) return vec2(0.);
              vec2 r = vec2(hash(c + 7.3), hash(c + 19.1)) * 2. - 1.;
              vec2 swirl = vec2(sin(c.y * .8 + tm * 3.), cos(c.x * .6 + tm * 3.));
              // starts below and a little to the side, drifts up along a swirl
              return (r * vec2(3., 1.2) + vec2(0., 3.) + swirl) * cell * pow(1. - k, 2.);
            }
            vec4 glyph(vec2 c, vec2 local) {
              vec4 s = scene(c);
              float k = born(c);
              if (k <= 0.) return vec4(0.);
              if (s.a < .5) {
                // the shadow on the floor: solid near its core, breaking into single dots at its soft rim
                float sh = s.a / .44;
                if (sh < .12 + .5 * hash(c)) return vec4(0.);
                return ink(sh > .8 ? 2. : 1., NT - 1., local, mix(mix(.4, .5, paper), .34, lift) * k);
              }
              float near = (s.a - .55) / .45;
              float b = clamp(s.r, 0., 1.) * mix(.6, 1., near);   // 0 shade .. 1 highlight, further = dimmer
              float e = edge(c, s);
              b = mix(b, 1., e * .85);
              // light theme: shade and edges are dense, lit faces sparse
              float dens = mix(b, max((1. - b) * .8, e), paper);
              float lo = 1. + lift;                                // at least '.' (':' when lifted, so the shaded side stays visible)
              float ci = clamp(lo + floor(dens * (NC - lo)), lo, NC - 1.);
              // still arriving: flicker through random characters, then lock onto the real one
              if (k < .85) ci = clamp(lo + floor(hash(c + floor(tm * 16.)) * (NC - lo)), lo, NC - 1.);
              float ti = e > .5 ? 0. : 1. + floor((1. - b) * (NT - 2.) + .5);          // highlight green → shade blue
              return ink(ci, ti, local, (mix(.45, .6, lift) + mix(.55, .4, lift) * dens) * k);
            }
            // 1 when cell c is part of the mark, its shadow, or within a cell or two of either: the backing's area
            float backed(vec2 c) {
              for (int j = -1; j <= 1; j++) {
                for (int i = -2; i <= 2; i++) {
                  vec2 n = c + vec2(float(i), float(j));
                  if (scene(n).a > .2) return 1.;
                }
              }
              return 0.;
            }
            // how far the pointer shoves the character whose cell centre is at q
            vec2 shove(vec2 q) {
              vec2 d = q - ptr; float dist = length(d);
              if (dist >= R || dist < .5) return vec2(0.);
              return d / dist * pow(1. - dist / R, 2.) * PUSH * pull;
            }

            void main(){
              vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;   // CSS px, top-left origin
              vec2 c0 = floor(p / cell);
              vec4 col = vec4(0.);
              if (reveal >= 1. && (pull < .01 || length(p - ptr) > R + PUSH + cell.x)) {
                col = glyph(c0, fract(p / cell));
              } else {
                // near the pointer whole characters fly outward: find any neighbour cell that landed here
                for (int j = -6; j <= 4; j++) {
                  for (int i = -6; i <= 6; i++) {
                    vec2 c = c0 + vec2(float(i), float(j));
                    vec2 o = c * cell;
                    vec2 q = p - o - shove(o + cell * .5) - arrive(c);
                    if (q.x < 0. || q.y < 0. || q.x >= cell.x || q.y >= cell.y) continue;
                    vec4 g = glyph(c, q / cell);
                    if (g.a > col.a) col = g;
                  }
                }
              }
              // far flyers: one character each, over whatever is in its cell
              {
                for (int f = 0; f < ${FAR + SHED}; f++) {
                  vec4 fl = far[f];
                  if (fl.w > .01 && floor(fl.xy / cell) == c0) {
                    vec4 g = ink(fl.z, 2., fract(p / cell), fl.w);
                    if (g.a > col.a) col = g;
                  }
                }
              }
              // the backing: page colour under the mark and a small margin, hiding the dot field behind it
              if (backed(c0) > .5) {
                float ba = min(1., reveal * 2.5);
                col = col + vec4(bg * ba, ba) * (1. - col.a);
              }
              if (col.a < .01) discard;
              gl_FragColor = col;
            }`,
        }),
      );
      const asciiScene = new THREE.Scene();
      asciiScene.add(quad);
      const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      const resize = () => {
        const r = stage.getBoundingClientRect();
        const dpr = Math.min(devicePixelRatio || 1, 2);
        [CW, CH] = r.width < NARROW ? CELL.narrow : CELL.wide;
        uniforms.cell.value.set(CW, CH);
        setLift();
        renderer.setPixelRatio(dpr);
        renderer.setSize(r.width, r.height, false);
        const cols = Math.ceil(r.width / CW);
        const rows = Math.ceil(r.height / CH);
        target.dispose();
        target = new THREE.WebGLRenderTarget(cols, rows, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
        uniforms.tScene.value = target.texture;
        uniforms.grid.value.set(cols, rows);
        uniforms.size.value.set(r.width, r.height);
        uniforms.dpr.value = dpr;
        camera.aspect = r.width / r.height;
        camera.updateProjectionMatrix();
        placeMark();
        buildAtlas(dpr);
      };

      /* ---------- pointer: the light follows it and characters scatter around it ---------- */
      let px = -1e4;
      let py = -1e4;
      let spx = -1e4;
      let spy = -1e4;
      let inside = false;
      let pull = 0;
      // intro flyers: homes are picked from the mark's cells once it has drawn
      type Flyer = { sx: number; sy: number; hx: number; hy: number; th: number; ci: number; bend: number };
      let flyers: Flyer[] = [];
      /** The mark's cells right now: [col, row from top] pairs. One small read-back of the cell-sized target. */
      const markCells = () => {
        const cols = uniforms.grid.value.x;
        const rows = uniforms.grid.value.y;
        const buf = new Uint8Array(cols * rows * 4);
        renderer.readRenderTargetPixels(target, 0, 0, cols, rows, buf);
        const out: number[] = [];
        for (let i = 0; i < cols * rows; i++) if (buf[i * 4 + 3] > 127) out.push(i % cols, rows - 1 - Math.floor(i / cols));
        return { cols, rows, cells: out };
      };
      const seedFlyers = () => {
        const { cols, rows, cells: marked } = markCells();
        const cells: number[] = [];
        for (let i = 0; i < marked.length; i += 2) cells.push(marked[i + 1] * cols + marked[i]);
        if (!cells.length) return;
        const w = uniforms.size.value.x;
        const h = uniforms.size.value.y;
        flyers = Array.from({ length: FAR }, () => {
          const i = cells[Math.floor(Math.random() * cells.length)];
          const cx = i % cols;
          const cy = Math.floor(i / cols);
          return {
            sx: Math.random() * w, // from across the picture, below the hero
            sy: h * (1.05 + Math.random() * 0.4),
            hx: (cx + 0.5) * CW,
            hy: (cy + 0.5) * CH,
            th: Math.min(1, (1 - cy / rows) * 0.65 + Math.random() * 0.35),
            ci: 2 + Math.floor(Math.random() * (CHARS.length - 2)),
            bend: (Math.random() - 0.5) * 2,
          };
        });
      };
      // peel-off: a few characters leave the formed mark, drift outward and up, and fade
      type Shed = { at: number; x: number; y: number; dx: number; dy: number; ci: number };
      const shed: (Shed | null)[] = Array.from({ length: SHED }, () => null);
      let shedCells: number[] = [];
      let shedRead = 0;
      let shedSpawn = 0;
      const stepShed = (now: number) => {
        if (now - shedRead > 900) {
          shedRead = now;
          shedCells = markCells().cells;
        }
        const slot = shed.findIndex((x) => !x || now - x.at > SHED_MS);
        if (slot >= 0 && shedCells.length && now - shedSpawn > 260) {
          shedSpawn = now;
          const n = Math.floor(Math.random() * (shedCells.length / 2)) * 2;
          const x = (shedCells[n] + 0.5) * CW;
          const y = (shedCells[n + 1] + 0.5) * CH;
          // away from the stage centre of the mark, so characters peel outward
          const ax = x - uniforms.size.value.x * (camera.aspect >= 1.15 ? 0.58 : 0.5);
          const ay = y - uniforms.size.value.y * 0.4;
          const len = Math.hypot(ax, ay) || 1;
          shed[slot] = { at: now, x, y, dx: (ax / len) * (30 + Math.random() * 50), dy: (ay / len) * 20 - 20 - Math.random() * 40, ci: 2 + Math.floor(Math.random() * (CHARS.length - 2)) };
        }
        shed.forEach((c, i) => {
          const v = uniforms.far.value[FAR + i];
          const k = c ? (now - c.at) / SHED_MS : 1;
          if (!c || k >= 1) return v.set(0, 0, 0, 0);
          const sway = Math.sin(k * 6 + i) * 6 * k;
          v.set(c.x + c.dx * k + sway, c.y + c.dy * k * (0.4 + k), c.ci, Math.min(1, k * 8) * (1 - k) * 0.9);
        });
      };
      let revealAt = 0; // when the intro started (set once the mark exists)
      let tx = 0; // pointer (or drift) offset of the key light, -1..1 each way
      let ty = 0;
      let lx = 0;
      let ly = 0;

      const frame = (now: number) => {
        const t = now / 1000;
        if (mesh) {
          const a = reduce || !revealAt ? 0 : ((now - revealAt) / 1000) * TURN;
          // slow around the front and the back, several times faster side-on
          const turn = (x: number) => x - 0.4 * Math.sin(2 * x);
          mesh.rotation.set(Math.sin(a * 1.2) * 0.06, turn(POSE + a), 0);
          light.position.set(6 + lx * 3, 8 + ly * 3, 11);
        }
        uniforms.ptr.value.set(spx, spy);
        uniforms.pull.value = pull;
        uniforms.tm.value = t;
        if (!reduce && revealAt > 0) {
          const r = Math.min(1, (now - revealAt) / REVEAL_MS);
          uniforms.reveal.value = r;
          if (r >= 1) stepShed(now);
          if (flyers.length) {
            flyers.forEach((f, i) => {
              const k = Math.min(1, Math.max(0, (r * 1.5 - f.th) / 0.3));
              const e = 1 - (1 - k) ** 3;
              const arc = Math.sin(Math.PI * k) * 60 * f.bend;
              const v = uniforms.far.value[i];
              const a = Math.min(1, k * 5) * (1 - Math.min(1, Math.max(0, (k - 0.85) / 0.15)));
              v.set(f.sx + (f.hx - f.sx) * e + arc, f.sy + (f.hy - f.sy) * e, k < 1 ? f.ci : 0, k > 0 && k < 1 ? a * (0.4 + 0.6 * k * k) : 0);
            });
            if (r >= 1) flyers = [];
          }
        }
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.clear();
        renderer.render(asciiScene, flat);
      };

      stage.addEventListener(
        'pointermove',
        (e) => {
          if (e.pointerType !== 'mouse') return; // touch: no scatter, no light chasing a tap
          const r = stage.getBoundingClientRect();
          const u = (e.clientX - r.left) / r.width;
          const v = (e.clientY - r.top) / r.height;
          tx = (u - 0.5) * 2;
          ty = -(v - 0.5) * 2;
          px = e.clientX - r.left;
          py = e.clientY - r.top;
          inside = true;
          if (spx < -1e3) {
            spx = px;
            spy = py;
          }
          if (reduce) {
            lx = tx;
            ly = ty;
            frame(performance.now());
          }
        },
        on,
      );
      stage.addEventListener(
        'pointerleave',
        (e) => {
          if (e.pointerType !== 'mouse') return;
          inside = false;
        },
        on,
      );
      addEventListener(
        'resize',
        () => {
          resize();
          frame(performance.now());
        },
        on,
      );

      let raf = 0;
      let last = 0;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (!visible || document.hidden) return;
        if (now - last < 16) return; // cap at ~60fps on high-refresh screens
        last = now;
        if (drift) {
          const t = now / 1000;
          tx = Math.cos(t * 0.4);
          ty = Math.sin(t * 0.55);
        }
        lx += (tx - lx) * 0.1;
        ly += (ty - ly) * 0.1;
        pull += ((inside ? 1 : 0) - pull) * 0.12;
        spx += (px - spx) * 0.35;
        spy += (py - spy) * 0.35;
        frame(now);
      };

      resize();
      frame(performance.now());
      document.fonts.ready.then(() => {
        if (disposed) return;
        buildAtlas(uniforms.dpr.value);
        placeMark(); // the name's height (and so the room above it) settles once the web font is in
        frame(performance.now());
      });
      new FontLoader().load('/fonts/helvetiker_bold.typeface.json', (font) => {
        if (disposed) return;
        const geo = new TextGeometry('</>', { font, size: 3, height: 1.7, curveSegments: 8, bevelEnabled: false });
        geo.center();
        geo.computeBoundingBox();
        const box = geo.boundingBox!;
        markW = box.max.x - box.min.x;
        markH = box.max.y - box.min.y;
        mesh = new THREE.Mesh(geo, markMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        placeMark();
        scene.add(mesh);
        frame(performance.now()); // draw once so the mark's cells can be read back
        if (!reduce) seedFlyers();
        revealAt = performance.now();
      });
      if (!reduce) raf = requestAnimationFrame(tick);
      const stopTheme = onThemeChange(() => {
        uniforms.paper.value = document.documentElement.dataset.theme === 'light' ? 1 : 0;
        setLift();
        setBg();
        buildAtlas(uniforms.dpr.value);
        frame(performance.now());
      });

      cleanup = () => {
        cancelAnimationFrame(raf);
        stopTheme();
        ac.abort();
        vis.disconnect();
        target.dispose();
        atlas.dispose();
        quad.geometry.dispose();
        (quad.material as InstanceType<typeof THREE.Material>).dispose();
        if (mesh) {
          mesh.geometry.dispose();
        }
        markMat.dispose();
        floorMat.dispose();
        floor.geometry.dispose();
        light.dispose();
        renderer.dispose();
      };
    })();
    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <canvas ref={ref} className="ascii-canvas" role="img" aria-label={label} />;
}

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
 * Light: one key light from the upper right, so front and sides differ, with strokes shadowing each other.
 * Depth: folds and whatever lies behind a nearer stroke are darker, further parts dim, lit outward edges lift a little.
 * Shading: a filmic tone curve spreads light over the whole character ramp; the side facing away
 * is still drawn (sparse dots), a soft dot shadow falls down-right, and colour follows light
 * (green highlights → blue shade, like the dot field). On the light theme density is reversed,
 * pencil-style: lit faces are sparse, shade is dense.
 *
 * - Intro: every character of the finished mark flies in from beyond the edges of the hero, from all sides, and
 *   settles in its own place over REVEAL_MS. One small quad per character cell; they are gone once all have landed.
 * - Scroll: leaving the hero plays that flight backwards, so the mark breaks into characters that fly off as the
 *   page moves on, and it builds itself again on the way back up.
 * - Hover: the turn eases to a stop while the mouse is on the mark, and picks up from there when it leaves.
 * - No WebGL: the canvas stays empty; the hero text stands on its own.
 * - Touch and pen: no pointer effects (the scatter would stay stuck after a tap); the mark still rotates.
 * - Reduced motion: one still frame; the light follows the pointer but nothing animates.
 * - Off screen or tab hidden: nothing renders.
 */
// darkest → brightest. No '-' or '=': on side walls they lined up into stripes.
const CHARS = ' .:;+*x#%@';
const TINTS = 8;
const CAM_Z = 14; // camera distance, world units
// character cell, CSS px. Phones get smaller cells so the mark keeps enough characters to read as 3D.
const CELL = { wide: [7, 12], narrow: [5, 9] } as const;
const NARROW = 640; // px, same breakpoint as site.css
const SCATTER = 120; // pointer push radius, CSS px
const REVEAL_MS = 4200; // intro: from the first character setting off to the last one landing
const LEAVE = [0.06, 0.8] as const; // the mark comes apart between these shares of the hero scrolled away
const BORDER = '1.1'; // width of the dark border between overlapping strokes, in character widths
const KEY = 4.7; // key light strength
const FOLD = '.8'; // how much darker folds get, 0..1
const GLOW = '.35'; // how much brighter lit outward edges get
const DEEP = '.5'; // how much darker the furthest parts get, 0..1
const TURN = 0.32; // average turning speed, rad/s (a full turn takes about 20 s)
const HOVER_PACE = 0.2; // the turn's speed while the mouse is on the mark, as a share of its normal speed
/** Shapes the turn: about a fifth of the average speed facing the visitor, fastest side-on, near average at the back. */
const ease = (x: number) => x - 0.35 * Math.sin(x) - 0.225 * Math.sin(2 * x);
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
      camera.position.set(0, 0, CAM_Z);
      // key: green, from the upper right and nudged by the pointer. Never head-on, so the front and the sides
      // always differ in brightness, and it casts the strokes' shadows onto each other.
      const light = new THREE.DirectionalLight(0x34d399, KEY);
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.bias = -0.002;
      light.shadow.normalBias = 0.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      let lx = 0; // eased pointer (or drift) offset of the key light
      let ly = 0;
      const placeLight = () => {
        light.position.set(7.5 + lx * 0.2, 6 + ly * 0.25, 10);
        if (mesh) {
          light.position.add(mesh.position);
          light.target.position.copy(mesh.position);
          light.target.updateMatrixWorld();
        }
      };
      // fill: blue from the lower left
      const blue = new THREE.DirectionalLight(0x05a3ca, 1.2);
      blue.position.set(-8, -3, 6);
      // sky/ground fill, so no surface goes fully black
      const fill = new THREE.HemisphereLight(0x9fe8d8, 0x06222b, 0.3);
      // rim from behind, so the silhouette and the far edges catch a little light
      const rim = new THREE.DirectionalLight(0x4cc4e4, 1.2);
      rim.position.set(2, 5, -9);
      scene.add(light, light.target, blue, fill, rim);

      let mesh: InstanceType<typeof THREE.Mesh> | null = null;
      let markW = 1;
      let markH = 1;
      /*
       * The outline and the dark border between overlapping strokes are cut at pixel level, not per character, so they
       * run smoothly along the strokes' real edges. That needs the distance of every pixel: this material draws just that.
       */
      const reach = { value: 1 }; // half the mark's width, world units
      const distance = new THREE.ShaderMaterial({
        uniforms: { reach },
        vertexShader: 'varying float d; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.); d = -v.z; gl_Position = projectionMatrix * v; }',
        fragmentShader: `uniform float reach; varying float d;
          void main(){
            float x = clamp(.5 + (${CAM_Z}. - d) / (2. * reach), 0., 1.) * 255.;
            gl_FragColor = vec4(floor(x) / 255., fract(x), 0., 1.); // green: the finer steps, for the folds
          }`,
      });
      /** Fit the shadow camera tightly around the mark, so its shadows stay sharp. */
      const fitShadow = () => {
        if (!mesh) return;
        reach.value = (markW * mesh.scale.x) / 2;
        const half = reach.value * 1.24;
        const cam = light.shadow.camera;
        cam.left = cam.bottom = -half;
        cam.right = cam.top = half;
        cam.near = 1;
        cam.far = 30;
        cam.updateProjectionMatrix();
      };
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
        if (wide) {
          mesh.scale.setScalar(Math.min((visW * 0.5) / markW, (visH * 0.62) / markH));
          mesh.position.set(visW * 0.16, visH * 0.04, 0);
          fitShadow();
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
        mesh.position.set(0, visH * (0.5 - centre), 0);
        fitShadow();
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
          const k = ti / (TINTS - 1);
          a.fillStyle = `rgb(${G.map((g, i) => Math.round(g + (B[i] - g) * k)).join(',')})`;
          for (let ci = 1; ci < CHARS.length; ci++) a.fillText(CHARS[ci], ci * CW + CW / 2, ti * CH + CH / 2 + 1);
        }
        atlas.needsUpdate = true;
      };

      /* ---------- the ASCII pass ---------- */
      let target = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      let near = new THREE.WebGLRenderTarget(1, 1); // distance and coverage per pixel, for the outline and the dark border
      let deep = new THREE.WebGLRenderTarget(1, 1); // the same, one exact value per character, for the folds
      const uniforms = {
        tScene: { value: target.texture },
        tNear: { value: near.texture },
        tDeep: { value: deep.texture },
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
      // shared by the two shaders below: which character a cell shows, and how it is drawn
      const cells = `
            uniform sampler2D tScene; uniform sampler2D tNear; uniform sampler2D tDeep; uniform sampler2D tAtlas;
            uniform vec2 grid; uniform vec2 cell; uniform vec2 size; uniform float dpr;
            uniform vec2 ptr; uniform float pull; uniform float paper; uniform float lift; uniform vec3 bg; uniform float reveal;
            const float NC = ${CHARS.length}.0; const float NT = ${TINTS}.0;
            const float R = ${SCATTER}.0;
            const float FOLD = ${FOLD}; const float GLOW = ${GLOW}; const float DEEP = ${DEEP};
            #define PUSH (${PUSH} * cell.x)
            const vec2 SHADOW = vec2(2., 1.); // drop shadow offset, in cells (right, down)

            vec4 scene(vec2 c) {
              if (c.x < 0. || c.y < 0. || c.x >= grid.x || c.y >= grid.y) return vec4(0.);
              return texture2D(tScene, vec2((c.x + .5) / grid.x, 1. - (c.y + .5) / grid.y));
            }
            // filmic (ACES) curve: highlights roll off instead of clipping
            float tone(float x) {
              x = x * mix(.9, 1.25, lift);
              return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
            }
            vec4 ink(float ci, float ti, vec2 local, float a) {
              vec4 g = texture2D(tAtlas, vec2((ci + local.x) / NC, (ti + local.y) / NT));
              a *= g.a;
              return vec4(g.rgb * a, a);
            }

            // the mark at pixel p (CSS px): x = nearness, y = how much of the pixel it covers
            vec2 solid(vec2 p) {
              vec4 s = texture2D(tNear, vec2(p.x, size.y - p.y) / size);
              return vec2(s.r / max(s.a, .01), s.a);
            }
            // how much ink pixel p keeps: none outside the mark's outline, none on the dark border next to a nearer stroke
            float kept(vec2 p) {
              vec2 s = solid(p);
              if (s.y < .02) return 0.;
              float n = 0.;
              for (int i = 0; i < 16; i++) {
                float a = float(i) * .7854 + (i < 8 ? 0. : .3927);
                vec2 o = solid(p + vec2(cos(a), sin(a)) * cell.x * (i < 8 ? ${BORDER} : ${BORDER} * .5));
                n = max(n, o.x * step(.5, o.y));
              }
              return s.y * (1. - smoothstep(.07, .13, n - s.x));
            }
            // the mark at the middle of cell c: x = nearness, y = 1 when the mark is there
            vec2 deep(vec2 c) {
              vec4 s = texture2D(tDeep, vec2((c.x + .5) / grid.x, 1. - (c.y + .5) / grid.y));
              return vec2(s.r + s.g / 255., s.a);
            }
            // how the surface bends at cell c: > 0 in a fold or beside a nearer stroke, < 0 along an outward edge, 0 on a flat face
            float bend(vec2 c) {
              vec2 s = deep(c);
              if (s.y < .5) return 0.;
              float sum = 0.; float n = 0.;
              for (int i = 0; i < 12; i++) { // four directions, one to three characters out
                float a = mod(float(i), 4.) * .7854;
                vec2 v = floor(vec2(cos(a) * 1.7, sin(a)) * (1. + floor(float(i) / 4.)) + .5);
                vec2 u = deep(c + v); vec2 w = deep(c - v);
                if (u.y < .5 || w.y < .5) continue; // past the outline: nothing to compare with
                // on a flat face the two sides average out to the middle, whatever its angle
                float d = (u.x + w.x) * .5 - s.x;
                sum += d < -.06 ? 0. : min(d, .12); // a big drop is a stroke further back, not an edge
                n += 1.;
              }
              return n > 0. ? sum / n : 0.;
            }
            // the mark's light in cell c; a cell the outline only clips takes it from the neighbour it belongs to
            vec4 lit(vec2 c) {
              vec4 s = scene(c);
              for (int i = 0; i < 8; i++) {
                if (s.a > .5) break;
                float a = float(i < 4 ? i : i - 4) * 1.5708 + (i < 4 ? 0. : .7854);
                s = scene(c + floor(vec2(cos(a), sin(a)) * 1.3 + .5));
              }
              return s;
            }

            // the character for cell c, sampled at 'local' (0..1 inside the cell); premultiplied colour
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            // intro progress of one character's flight, 0 (not set off) .. 1 (landed); they set off in random order
            float born(vec2 c) { return clamp((reveal * 1.8 - hash(c)) / .8, 0., 1.); }
            vec4 glyph(vec2 c, vec2 local) {
              float k = born(c);
              if (k <= 0.) return vec4(0.);
              k = min(1., k * 5.) * mix(.75, 1., k);
              vec4 s = scene(c);
              // characters are trimmed to the mark's real outline, so slanted edges run straight instead of in cell steps
              vec2 home = (c + local) * cell;
              float cover = solid(home).y;
              if (s.a < .5 && cover > .02) s = lit(c);
              if (s.a < .5) {
                // not the mark: a sparse dot shadow where the mark is up-left of here
                if (scene(c - SHADOW).a < .5) return vec4(0.);
                return ink(1., NT - 1., local, mix(mix(.32, .4, paper), .2, lift) * smoothstep(.65, 1., reveal)); // fainter when lifted, so the silhouette stays clear
              }
              float keep = kept(home);
              if (keep <= 0.) return vec4(0.);
              float l = dot(s.rgb, vec3(.3, .59, .11));
              float f = bend(c);
              l *= 1. - FOLD * smoothstep(.002, .03, f);                       // folds, and what lies right behind a nearer stroke, sink into shade
              l *= 1. + GLOW * smoothstep(.003, .02, -f) * smoothstep(.1, .5, l); // outward edges that face the light lift a little
              l *= mix(1. - DEEP, 1., smoothstep(.05, .5, deep(c).x + step(deep(c).y, .5))); // and so does what is further back
              float b = tone(l);     // 0 shade .. 1 highlight
              // light theme: shade is dense, capped below '%' '@', which turn into blots on paper
              float dens = mix(b, (1. - b) * .78, paper);
              float lo = 1. + lift;                                  // at least '.' (':' when lifted, so the shaded side stays visible)
              float ci = clamp(lo + floor(dens * (NC - lo)), lo, NC - 1.);
              float ti = floor((1. - b) * (NT - 1.) + .5);          // highlight green → shade blue
              return ink(ci, ti, local, (mix(.5, .7, lift) + mix(.5, .3, lift) * dens) * k * keep);
            }
            // 1 when cell c is part of the mark, its shadow, or within a cell or two of either: the backing's area
            float backed(vec2 c) {
              for (int j = -1; j <= 1; j++) {
                for (int i = -2; i <= 2; i++) {
                  vec2 n = c + vec2(float(i), float(j));
                  if (scene(n).a > .5 || scene(n - SHADOW).a > .5) return 1.;
                }
              }
              return 0.;
            }
            // how far the pointer shoves the character whose cell centre is at q
            vec2 shove(vec2 q) {
              vec2 d = q - ptr; float dist = length(d);
              if (dist >= R || dist < .5) return vec2(0.);
              return d / dist * pow(1. - dist / R, 2.) * PUSH * pull;
            }`;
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
            ${cells}
            void main(){
              vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;   // CSS px, top-left origin
              vec2 c0 = floor(p / cell);
              vec4 col = vec4(0.);
              if (reveal < 1.) {
                // intro: the characters are drawn by the flying quads instead
              } else if (pull < .01 || length(p - ptr) > R + PUSH + cell.x) {
                col = glyph(c0, fract(p / cell));
              } else {
                // near the pointer whole characters fly outward: find any neighbour cell that landed here
                for (int j = -4; j <= 4; j++) {
                  for (int i = -6; i <= 6; i++) {
                    vec2 c = c0 + vec2(float(i), float(j));
                    vec2 o = c * cell;
                    vec2 q = p - o - shove(o + cell * .5);
                    if (q.x < 0. || q.y < 0. || q.x >= cell.x || q.y >= cell.y) continue;
                    vec4 g = glyph(c, q / cell);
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
      // the intro: one quad per character cell, drawn over the backing
      const swarm = new THREE.Mesh(
        new THREE.InstancedBufferGeometry(),
        new THREE.ShaderMaterial({
          uniforms,
          transparent: true,
          premultipliedAlpha: true,
          depthTest: false,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader: `
            attribute float index1; varying vec2 vCell; varying vec2 vLocal;
            ${cells}
            void main(){
              vec2 c = vec2(mod(index1, grid.x), floor(index1 / grid.x));
              vCell = c; vLocal = position.xy;
              float k = born(c);
              bool mark = lit(c).a > .5;
              if (!(mark && k > 0.) && scene(c - SHADOW).a < .5) { gl_Position = vec4(2., 2., 0., 1.); return; }
              vec2 at = c * cell;
              if (mark) {
                // from a point on a ring around the whole hero, so they come from every side; a slight curve on the way
                float dir = 6.2832 * hash(c + 7.3);
                vec2 from = size * .5 + vec2(cos(dir), sin(dir)) * size * (.73 + .15 * hash(c + 19.1));
                float left = pow(1. - k, 2.5);
                vec2 way = from - at;
                at += way * left + vec2(-way.y, way.x) * .35 * (hash(c + 3.7) - .5) * left * (1. - left);
              }
              vec2 q = at + shove(c * cell + cell * .5) + position.xy * cell;
              gl_Position = vec4(q.x / size.x * 2. - 1., 1. - q.y / size.y * 2., 0., 1.);
            }`,
          fragmentShader: `
            varying vec2 vCell; varying vec2 vLocal;
            ${cells}
            void main(){
              gl_FragColor = glyph(floor(vCell + .5), vLocal);
              if (gl_FragColor.a < .01) discard;
            }`,
        }),
      );
      swarm.frustumCulled = false; // placed by its shader
      swarm.renderOrder = 1;
      swarm.visible = !reduce;
      asciiScene.add(swarm);
      const setSwarm = (n: number) => {
        if (reduce) return;
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        g.setAttribute('index1', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
        g.instanceCount = n;
        swarm.geometry.dispose();
        swarm.geometry = g;
      };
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
        near.dispose();
        near = new THREE.WebGLRenderTarget(Math.ceil(r.width * dpr), Math.ceil(r.height * dpr), { samples: 4 });
        uniforms.tNear.value = near.texture;
        deep.dispose();
        deep = new THREE.WebGLRenderTarget(cols, rows, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
        uniforms.tDeep.value = deep.texture;
        uniforms.grid.value.set(cols, rows);
        setSwarm(cols * rows);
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
      let apart = 0; // how far the scroll has taken the mark apart, 0..1, eased
      let revealAt = 0; // when the intro started (set once the mark exists)
      let tx = 0;
      let ty = 0;
      let spin = 0; // the turn's own clock, ms: it slows down while the mouse is on the mark
      let pace = 1; // how fast that clock runs, HOVER_PACE..1, eased

      /** Is the mouse on the mark? Tested on its box as it stands now, so the gaps between strokes count too. */
      const ray = new THREE.Raycaster();
      const spot = new THREE.Vector2();
      const turnBack = new THREE.Matrix4();
      const onMark = () => {
        const box = mesh?.geometry.boundingBox;
        if (!inside || !mesh || !box) return false;
        const { x: w, y: h } = uniforms.size.value;
        ray.setFromCamera(spot.set((px / w) * 2 - 1, 1 - (py / h) * 2), camera);
        return ray.ray.applyMatrix4(turnBack.copy(mesh.matrixWorld).invert()).intersectsBox(box);
      };

      const frame = (now: number) => {
        // the turn starts a little left of head-on, so the mark faces the visitor while it forms
        const turned = ease((spin / 1000) * TURN - 0.9);
        if (mesh) mesh.rotation.set(Math.sin((spin / 1000) * 0.6) * 0.25, turned, 0);
        placeLight();
        uniforms.ptr.value.set(spx, spy);
        uniforms.pull.value = pull;
        if (!reduce && revealAt > 0) {
          const r = Math.min(1, (now - revealAt) / REVEAL_MS) * (1 - apart);
          uniforms.reveal.value = r;
          swarm.visible = r < 1;
        }
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(near);
        renderer.clear();
        scene.overrideMaterial = distance;
        renderer.shadowMap.autoUpdate = false; // the shadows are already up to date
        renderer.render(scene, camera);
        renderer.setRenderTarget(deep);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.shadowMap.autoUpdate = true;
        scene.overrideMaterial = null;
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
          tx = (u - 0.5) * 22;
          ty = -(v - 0.5) * 14;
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
        const dt = Math.min(100, now - last);
        last = now;
        if (drift) {
          const t = now / 1000;
          tx = 7 * Math.cos(t * 0.4);
          ty = 4 * Math.sin(t * 0.55);
        }
        lx += (tx - lx) * 0.1;
        ly += (ty - ly) * 0.1;
        pull += ((inside ? 1 : 0) - pull) * 0.12;
        spx += (px - spx) * 0.35;
        spy += (py - spy) * 0.35;
        const gone = (scrollY / (stage.clientHeight || 1) - LEAVE[0]) / (LEAVE[1] - LEAVE[0]);
        apart += (Math.min(1, Math.max(0, gone)) - apart) * 0.18;
        if (apart < 0.001) apart = 0; // whole again: back to the plain drawing
        // no slowing while it is still forming or coming apart
        const whole = revealAt > 0 && now - revealAt >= REVEAL_MS && apart === 0;
        pace += ((whole && onMark() ? HOVER_PACE : 1) - pace) * 0.14;
        if (revealAt) spin += dt * pace;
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
        const geo = new TextGeometry('</>', { font, size: 3, height: 1.4, curveSegments: 8, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.12, bevelSegments: 3 });
        geo.center();
        geo.computeBoundingBox();
        const box = geo.boundingBox!;
        markW = box.max.x - box.min.x;
        markH = box.max.y - box.min.y;
        mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0 }));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        placeMark();
        scene.add(mesh);
        frame(performance.now()); // the still frame for reduced motion; compiles the shaders before the intro starts otherwise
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
        near.dispose();
        deep.dispose();
        distance.dispose();
        atlas.dispose();
        swarm.geometry.dispose();
        swarm.material.dispose();
        quad.geometry.dispose();
        (quad.material as InstanceType<typeof THREE.Material>).dispose();
        if (mesh) {
          mesh.geometry.dispose();
          (mesh.material as InstanceType<typeof THREE.Material>).dispose();
        }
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

'use client';
import { useEffect, useRef } from 'react';

/**
 * The page-wide smoke (a small WebGL noise shader) and the ASCII 3D `</>` mark in the hero.
 * three.js is loaded only here, after the page is interactive, so it never blocks first paint.
 * - No WebGL: both canvases stay empty and the static CSS gradient shows instead.
 * - Reduced motion: one still frame; the light follows the pointer but nothing animates.
 * - Off screen: the mark stops rendering; the smoke drifts at ~30fps.
 */
export function HeroCanvas({ label }: { label: string }) {
  const smokeRef = useRef<HTMLCanvasElement>(null);
  const asciiRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const [THREE, { FontLoader }, { TextGeometry }] = await Promise.all([
        import('three'),
        import('three/examples/jsm/loaders/FontLoader.js'),
        import('three/examples/jsm/geometries/TextGeometry.js'),
      ]);
      const smokeCanvas = smokeRef.current;
      const out = asciiRef.current;
      if (disposed || !smokeCanvas || !out) return;
      const stage = out.parentElement as HTMLElement;
      const ctx = out.getContext('2d');
      if (!ctx) return;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const ac = new AbortController();
      const on = { signal: ac.signal };
      let visible = true;
      const vis = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
      vis.observe(stage);

      /* ---------- smoke: fbm noise shader, rendered small and scaled up ---------- */
      const gl = smokeCanvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
      let smokeU: Record<'r' | 't' | 'm' | 'bt', WebGLUniformLocation | null> | null = null;
      if (gl) {
        const vs = 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }';
        const fs = `precision mediump float;
          uniform vec2 r; uniform float t; uniform vec2 m; uniform float bt;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
            return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
          float fbm(vec2 p){ float v=0., a=.5; for(int k=0;k<5;k++){ v+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
          float fbm2(vec2 p){ float v=0., a=.5; for(int k=0;k<2;k++){ v+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v*1.33; }
          void main(){
            vec2 uv = gl_FragCoord.xy / r; vec2 q = uv * vec2(r.x/r.y, 1.) * 1.6;
            q += (m - .5) * .35;
            float soft = 1. - smoothstep(bt - .015, bt + .015, uv.y);
            float a = mix(fbm(q + vec2(t*.06, -t*.035)), fbm2(q*.7 + vec2(t*.06, -t*.035)), soft);
            float b = mix(fbm(q*1.3 + vec2(-t*.05, t*.04) + a*1.8), fbm2(q*.9 + vec2(-t*.05, t*.04) + a*1.2), soft);
            vec3 base  = vec3(.016,.078,.098);
            vec3 green = vec3(.03,.42,.21);
            vec3 blue  = vec3(.02,.36,.5);
            float g = smoothstep(.3,.85, a) * (1.15 - uv.x*.55);
            float bl = smoothstep(.32,.9, b) * (.55 + uv.x*.7);
            vec3 c = base + green*g + blue*bl;
            c *= .85 + .15*smoothstep(0.,.6, uv.y);
            gl_FragColor = vec4(c, 1.);
          }`;
        const sh = (type: number, src: string) => {
          const s = gl.createShader(type)!;
          gl.shaderSource(s, src);
          gl.compileShader(s);
          return s;
        };
        const prog = gl.createProgram()!;
        gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
        gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
        gl.linkProgram(prog);
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'p');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        smokeU = { r: gl.getUniformLocation(prog, 'r'), t: gl.getUniformLocation(prog, 't'), m: gl.getUniformLocation(prog, 'm'), bt: gl.getUniformLocation(prog, 'bt') };
      }
      const SMOKE_SCALE = 0.25;
      const band = document.querySelector('.band');
      let mx = 0.5;
      let my = 0.5;
      let smx = 0.5;
      let smy = 0.5;
      const drawSmoke = (time: number) => {
        if (!gl || !smokeU) return;
        smx += (mx - smx) * 0.03;
        smy += (my - smy) * 0.03;
        gl.uniform2f(smokeU.r, smokeCanvas.width, smokeCanvas.height);
        gl.uniform1f(smokeU.t, time);
        gl.uniform2f(smokeU.m, smx, smy);
        const top = band ? band.getBoundingClientRect().top : innerHeight;
        gl.uniform1f(smokeU.bt, Math.min(1, Math.max(0, 1 - top / innerHeight)));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      /* ---------- 3D mark, rendered into a tiny target: one pixel per character cell ---------- */
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
      } catch {
        // no WebGL for the mark: keep whatever smoke we have, skip the ASCII
        const still = () => drawSmoke(12);
        still();
        cleanup = () => {
          ac.abort();
          vis.disconnect();
        };
        return;
      }
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
      camera.position.set(0, 0, 14);
      const light = new THREE.PointLight(0x34d399, 320, 0, 1.6);
      light.position.set(6, 4, 10);
      const blue = new THREE.DirectionalLight(0x05a3ca, 2.6);
      blue.position.set(-8, -3, 6);
      scene.add(light, blue, new THREE.AmbientLight(0x0b3a40, 0.25));

      let mesh: InstanceType<typeof THREE.Mesh> | null = null;
      const heroX = () => (innerWidth < 640 ? 0 : innerWidth < 1100 ? 1.6 : 3.2);
      const placeMark = () => {
        if (!mesh) return;
        const phone = innerWidth < 640;
        mesh.position.set(heroX(), phone ? 2.2 : 0, 0);
        mesh.scale.setScalar(phone ? 0.62 : 1);
      };

      /* ---------- glyph atlas: characters × colour tints, drawn once ---------- */
      const CHARS = ' .:-=+*#%@';
      const TINTS = 8;
      const CW = 7;
      const CH = 12;
      const family = getComputedStyle(stage).fontFamily;
      const G = [0x34, 0xd3, 0x99];
      const B = [0x4c, 0xc4, 0xe4];
      let atlas: HTMLCanvasElement;
      let dpr = 1;
      let cols = 0;
      let rows = 0;
      let target: import("three").WebGLRenderTarget | null = null;
      let pixels = new Uint8Array(0);
      const buildAtlas = () => {
        atlas = document.createElement('canvas');
        atlas.width = CHARS.length * CW * dpr;
        atlas.height = TINTS * CH * dpr;
        const a = atlas.getContext('2d')!;
        a.scale(dpr, dpr);
        a.font = `600 11px ${family}`;
        a.textBaseline = 'middle';
        a.textAlign = 'center';
        for (let ti = 0; ti < TINTS; ti++) {
          const k = ti / (TINTS - 1);
          a.fillStyle = `rgb(${G.map((g, i) => Math.round(g + (B[i] - g) * k)).join(',')})`;
          for (let ci = 1; ci < CHARS.length; ci++) a.fillText(CHARS[ci], ci * CW + CW / 2, ti * CH + CH / 2 + 1);
        }
      };
      const resize = () => {
        const r = stage.getBoundingClientRect();
        dpr = Math.min(devicePixelRatio || 1, 2);
        out.width = Math.round(r.width * dpr);
        out.height = Math.round(r.height * dpr);
        smokeCanvas.width = Math.max(64, Math.round(innerWidth * SMOKE_SCALE));
        smokeCanvas.height = Math.max(64, Math.round(innerHeight * SMOKE_SCALE));
        if (gl) gl.viewport(0, 0, smokeCanvas.width, smokeCanvas.height);
        cols = Math.ceil(r.width / CW);
        rows = Math.ceil(r.height / CH);
        target?.dispose();
        target = new THREE.WebGLRenderTarget(cols, rows);
        pixels = new Uint8Array(cols * rows * 4);
        camera.aspect = r.width / r.height;
        camera.updateProjectionMatrix();
        placeMark();
        buildAtlas();
      };

      /* ---------- pointer: the mark tilts toward it and its characters scatter around it ---------- */
      let px = -1e4;
      let py = -1e4;
      let spx = -1e4;
      let spy = -1e4;
      let inside = false;
      let pull = 0;
      let tiltTX = 0;
      let tiltTY = 0;
      let tiltX = 0;
      let tiltY = 0;
      let tx = 6;
      let ty = 4;

      const drawAscii = () => {
        if (!target) return;
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(target, 0, 0, cols, rows, pixels);
        renderer.setRenderTarget(null);
        ctx.clearRect(0, 0, out.width, out.height);
        const sw = CW * dpr;
        const shh = CH * dpr;
        const active = pull > 0.01;
        for (let y = 0; y < rows; y++) {
          const row = (rows - 1 - y) * cols * 4;
          const cy = y * CH + CH / 2;
          for (let x = 0; x < cols; x++) {
            const i = row + x * 4;
            const r = pixels[i];
            const g = pixels[i + 1];
            const b = pixels[i + 2];
            const lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
            if (lum < 0.035) continue;
            const cx = x * CW + CW / 2;
            let ox = 0;
            let oy = 0;
            const ci = Math.min(CHARS.length - 1, 1 + Math.floor(Math.pow(lum, 0.8) * (CHARS.length - 1)));
            const ti = Math.min(TINTS - 1, Math.round((b / (g + b + 1)) * 1.6 * (TINTS - 1)));
            if (active) {
              const dx = cx - spx;
              const dy = cy - spy;
              const d = Math.hypot(dx, dy) || 1;
              if (d < 95) {
                const f = Math.pow(1 - d / 95, 2) * 26 * pull;
                ox = (dx / d) * f;
                oy = (dy / d) * f;
              }
            }
            ctx.globalAlpha = 0.45 + 0.55 * Math.min(1, lum * 1.4);
            ctx.drawImage(atlas, ci * sw, ti * shh, sw, shh, Math.round((x * CW + ox) * dpr), Math.round((y * CH + oy) * dpr), sw, shh);
          }
        }
        ctx.globalAlpha = 1;
      };
      const frame = (now: number) => {
        const t = now / 1000;
        if (mesh) mesh.rotation.set(Math.sin(t * 0.6) * 0.25 + tiltX, t * 0.5 + tiltY, 0);
        drawSmoke(reduce ? 12 : t);
        drawAscii();
      };

      stage.addEventListener(
        'pointermove',
        (e) => {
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
          tiltTY = (u - 0.5) * 0.9;
          tiltTX = (v - 0.5) * 0.6;
          if (reduce) {
            light.position.set(tx, ty, 10);
            frame(performance.now());
          }
        },
        on,
      );
      stage.addEventListener(
        'pointerleave',
        () => {
          inside = false;
          tiltTX = tiltTY = 0;
        },
        on,
      );
      addEventListener(
        'pointermove',
        (e) => {
          mx = e.clientX / innerWidth;
          my = 1 - e.clientY / innerHeight;
        },
        { passive: true, signal: ac.signal },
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
      let lastSmoke = 0;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (!visible) {
          if (now - lastSmoke > 33) {
            lastSmoke = now;
            drawSmoke(now / 1000);
          }
          return;
        }
        if (now - last < 24) return;
        last = now;
        lastSmoke = now;
        light.position.x += (tx - light.position.x) * 0.1;
        light.position.y += (ty - light.position.y) * 0.1;
        pull += ((inside ? 1 : 0) - pull) * 0.12;
        spx += (px - spx) * 0.35;
        spy += (py - spy) * 0.35;
        tiltX += (tiltTX - tiltX) * 0.08;
        tiltY += (tiltTY - tiltY) * 0.08;
        frame(now);
      };

      resize();
      frame(performance.now());
      document.fonts.ready.then(() => {
        if (disposed) return;
        buildAtlas();
        frame(performance.now());
      });
      new FontLoader().load('/fonts/helvetiker_bold.typeface.json', (font) => {
        if (disposed) return;
        const geo = new TextGeometry('</>', { font, size: 3, height: 1.4, curveSegments: 8, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.12, bevelSegments: 3 });
        geo.center();
        mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0 }));
        placeMark();
        scene.add(mesh);
        frame(performance.now());
      });
      if (!reduce) raf = requestAnimationFrame(tick);

      cleanup = () => {
        cancelAnimationFrame(raf);
        ac.abort();
        vis.disconnect();
        target?.dispose();
        renderer.dispose();
        if (mesh) {
          mesh.geometry.dispose();
          (mesh.material as InstanceType<typeof THREE.Material>).dispose();
        }
      };
    })();
    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <>
      <canvas ref={smokeRef} className="smoke" aria-hidden="true" />
      <canvas ref={asciiRef} className="ascii-canvas" role="img" aria-label={label} />
    </>
  );
}

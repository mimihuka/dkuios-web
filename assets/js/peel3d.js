// DKU iOS Club — 3D apple whose peel unwinds into a ribbon that flows down the
// whole page. The canvas is fixed behind the content; the camera follows the
// scroll position, so the page moves from the first pixel of scrolling.
// Geometry is built once (and rebuilt only when the page height changes); every
// frame only updates a handful of uniforms and the draw range.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BufferGeometry, BufferAttribute,
  ShaderMaterial, LatheGeometry, CylinderGeometry, ShapeGeometry, PlaneGeometry, Shape,
  Vector2, Vector3, CatmullRomCurve3, DoubleSide, Color,
} from './vendor/three/three.module.js';

const canvas = document.querySelector('[data-scene3d]');
const hero = document.querySelector('[data-hero]');
const tagsBox = document.querySelector('[data-ribbon-tags]');
if (canvas && hero) start();

function start() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { canvas.remove(); return; }
  document.documentElement.classList.add('has-3d');
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const FOV = 35, VH = 10;                       // world units visible vertically at z = 0
  const DIST = (VH / 2) / Math.tan((FOV / 2) * Math.PI / 180);
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, DIST);

  /* ---------------- shared GLSL ---------------- */
  const LIGHT = 'normalize(vec3(-0.45, 0.75, 0.6))';

  /* ---------------- apple ---------------- */
  const appleGroup = new Group();
  scene.add(appleGroup);
  const profile = [];
  // apple silhouette: (radius, height) from bottom to top, unit size
  const prof = [[0.0, -0.86], [0.22, -0.9], [0.45, -0.84], [0.72, -0.62], [0.92, -0.3], [0.99, 0.02],
    [0.95, 0.34], [0.82, 0.6], [0.62, 0.78], [0.38, 0.82], [0.16, 0.72], [0.0, 0.6]];
  const pc = new CatmullRomCurve3(prof.map(([r, h]) => new Vector3(r, h, 0)));
  for (let i = 0; i <= 48; i++) { const p = pc.getPoint(i / 48); profile.push(new Vector2(Math.max(0, p.x), p.y)); }
  const appleGeo = new LatheGeometry(profile, 96);
  const appleMat = new ShaderMaterial({
    uniforms: { uPeel: { value: 0 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){
        vP = position;
        vN = normalize(normalMatrix * normal);
        vec4 w = modelViewMatrix * vec4(position,1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * w;
      }`,
    fragmentShader: `
      uniform float uPeel;
      varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){
        vec3 N = normalize(vN);
        vec3 V = normalize(-vW);
        vec3 L = ${LIGHT};
        float h = vP.y;
        float ang = atan(vP.z, vP.x);
        // descending helical cut: everything above it is peeled
        float cut = 0.9 - uPeel * 1.3 + 0.16 * (ang / 3.14159);
        float peeled = step(cut, h) * step(0.001, uPeel);
        vec3 skinTop = vec3(1.0, 0.62, 0.26);
        vec3 skinMid = vec3(0.94, 0.32, 0.20);
        vec3 skinLow = vec3(0.78, 0.18, 0.20);
        vec3 skin = mix(skinLow, skinMid, smoothstep(-0.9, 0.0, h));
        skin = mix(skin, skinTop, smoothstep(0.1, 0.8, h) * 0.75);
        vec3 flesh = mix(vec3(0.98, 0.88, 0.66), vec3(1.0, 0.97, 0.88), smoothstep(-0.6, 0.6, h));
        vec3 base = mix(skin, flesh, peeled);
        float dif = max(dot(N, L), 0.0);
        float wrap = 0.42 + 0.58 * dif;
        float spec = pow(max(dot(reflect(-L, N), V), 0.0), mix(46.0, 12.0, peeled)) * mix(0.85, 0.18, peeled);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 col = base * wrap + spec + rim * mix(vec3(1.0, 0.75, 0.5), vec3(1.0, 0.95, 0.85), peeled) * 0.55;
        // bright rim along the freshly cut edge
        float edge = (1.0 - smoothstep(0.0, 0.025, abs(h - cut))) * step(0.001, uPeel) * step(h, 0.82);
        col = mix(col, vec3(1.0, 0.95, 0.82), edge * 0.8);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const apple = new Mesh(appleGeo, appleMat);
  appleGroup.add(apple);

  const stem = new Mesh(new CylinderGeometry(0.03, 0.045, 0.42, 10), new ShaderMaterial({
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `varying vec3 vN; void main(){ float d = 0.5+0.5*max(dot(normalize(vN), ${LIGHT}),0.0); gl_FragColor = vec4(vec3(0.42,0.27,0.18)*d,1.0);} `,
  }));
  stem.position.set(0.0, 0.82, 0); stem.rotation.z = -0.25;
  appleGroup.add(stem);

  const leafShape = new Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.18, 0.22, 0.55, 0.26, 0.78, 0.05);
  leafShape.bezierCurveTo(0.5, -0.12, 0.2, -0.1, 0, 0);
  const leaf = new Mesh(new ShapeGeometry(leafShape, 12), new ShaderMaterial({
    side: DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `varying vec2 vUv; void main(){ vec3 a = vec3(0.36,0.72,0.32), b = vec3(0.72,0.88,0.38); vec3 c = mix(a,b,smoothstep(0.0,0.8,vUv.x)); float vein = 1.0-smoothstep(0.0,0.012,abs(vUv.y-0.06*sin(vUv.x*3.0))); gl_FragColor = vec4(mix(c, vec3(0.92,0.98,0.8), vein*0.6),1.0);} `,
  }));
  leaf.position.set(0.04, 0.98, 0.05); leaf.rotation.set(0.2, -0.5, 0.35);
  appleGroup.add(leaf);

  const shadow = new Mesh(new PlaneGeometry(2.8, 2.8), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `varying vec2 vUv; void main(){ float d = length(vUv-0.5)*2.0; gl_FragColor = vec4(0.6,0.25,0.15, (1.0-smoothstep(0.0,1.0,d))*0.32);} `,
  }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.9;
  appleGroup.add(shadow);

  /* ---------------- ribbon ---------------- */
  const ribbonMat = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uTime: { value: 0 }, uVel: { value: 0 }, uWidth: { value: 0.8 }, uLen: { value: 100 }, uHelix: { value: 0.1 } },
    vertexShader: `
      attribute vec3 aT; attribute float aSide; attribute float aU;
      uniform float uTime, uVel, uWidth, uLen, uHelix;
      varying float vU; varying vec3 vNrm; varying vec3 vView; varying float vSide;
      void main(){
        float s = aU * uLen;                                   // arc length in world units
        float free = smoothstep(uHelix, uHelix + 1.5 / uLen, aU);    // 0 while wrapped round the apple
        float energy = 0.35 + 2.6 * abs(uVel);
        float twist = free * ((s - uHelix * uLen) * 0.34 + sin(s * 0.42 - uTime * 1.9) * 0.9 * energy + uVel * 3.0 * sin(s * 0.13));
        vec3 T = normalize(aT);
        vec3 n = normalize(cross(T, vec3(0.0, 0.0, 1.0)) + vec3(1e-4));
        vec3 b = cross(n, T);
        vec3 dir = n * cos(twist) + b * sin(twist);
        vec3 p = position + dir * aSide * uWidth * 0.5;
        // exaggerated flutter: the faster you scroll, the wilder it waves
        p += free * (b * sin(s * 0.55 - uTime * 2.3) * 0.32 * energy + n * sin(s * 0.27 + uTime * 1.3) * 0.22 * energy);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vU = aU; vSide = aSide;
        vNrm = normalize(normalMatrix * cross(T, dir));
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uLen;
      varying float vU; varying vec3 vNrm; varying vec3 vView; varying float vSide;
      vec3 pal(float t){
        // Swift orange family: amber -> orange -> Swift orange -> coral -> back
        vec3 a = vec3(1.0, 0.72, 0.30), b = vec3(1.0, 0.55, 0.20), c = vec3(0.94, 0.32, 0.22), d = vec3(1.0, 0.42, 0.45);
        t = fract(t);
        if (t < 0.25) return mix(a, b, t * 4.0);
        if (t < 0.5) return mix(b, c, (t - 0.25) * 4.0);
        if (t < 0.75) return mix(c, d, (t - 0.5) * 4.0);
        return mix(d, a, (t - 0.75) * 4.0);
      }
      void main(){
        vec3 N = normalize(vNrm) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 V = normalize(vView);
        vec3 L = ${LIGHT};
        float fres = pow(1.0 - abs(dot(N, V)), 2.0);
        vec3 base = pal(vU * uLen * 0.035 + fres * 0.35);
        if (!gl_FrontFacing) base = mix(base, vec3(0.80, 0.22, 0.20), 0.35);
        float dif = abs(dot(N, L));
        float spec = pow(max(dot(reflect(-L, N), V), 0.0), 28.0);
        vec3 col = base * (0.55 + 0.5 * dif) + spec * 0.75 + fres * vec3(1.0, 0.85, 0.7) * 0.35;
        float edge = smoothstep(0.82, 1.0, abs(vSide));
        col += edge * 0.12;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const ribbon = new Mesh(new BufferGeometry(), ribbonMat);
  ribbon.frustumCulled = false;
  scene.add(ribbon);

  /* ---------------- layout ---------------- */
  let W = 1, H = 1, k = 0.01, VW = 10, pageLen = 30, R = 2.2, ax = 0, ay = 0;
  let samples = [], prefixMinY = [], helixEnd = 0, heroEnd = 0, total = 1, tagIdx = [];

  function buildRibbon() {
    const mobile = W / H < 0.8;
    const docH = document.documentElement.scrollHeight;
    pageLen = docH * k;
    R = mobile ? Math.min(2.0, VW * 0.3) : Math.min(2.8, VW * 0.18);
    ax = mobile ? VW * 0.08 : VW * 0.22;
    ay = mobile ? -0.5 : 0.45;
    appleGroup.position.set(ax, ay, 0);
    appleGroup.scale.setScalar(R);

    const pts = [];
    // 1. a loose helix around the apple, top to bottom
    const turns = 1.5, steps = 56;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = 0.15 + t * turns * Math.PI * 2;   // starts at the front-right, wraps round
      const h = 0.62 - t * 1.25;
      const rr = R * (1.08 + 0.18 * Math.sin(Math.PI * t)) * Math.sqrt(Math.max(0.15, 1 - h * h * 0.75));
      pts.push(new Vector3(ax + Math.cos(a) * rr, ay + h * R, Math.sin(a) * rr));
    }
    const hc = pts.length;
    // 2. the hero stretch, visible from the first frame: the peel slides off the
    //    apple and lies in big S-curves across the lower part of the first screen,
    //    heading for the lower right (as in the design), carrying the four tags.
    const yTop = ay - R * 0.95, yBot = -VH / 2 + (mobile ? 0.4 : 0.35);
    const heroPts = mobile
      ? [[-0.3, 0.12, 1.4], [0.05, 0.3, 2.2], [0.42, 0.22, 1.0], [0.2, 0.52, 2.0], [-0.38, 0.66, 1.6], [-0.05, 0.84, 2.3], [0.46, 1.0, 1.2]]
      : [[-0.08, 0.14, 1.6], [0.17, 0.36, 2.5], [0.43, 0.22, 0.8], [0.27, 0.55, 1.9], [-0.02, 0.7, 2.5], [0.22, 0.88, 2.1], [0.5, 1.0, 1.0]];
    for (const [fx, fy, z] of heroPts) pts.push(new Vector3(VW * fx, yTop + (yBot - yTop) * fy, z));
    const he = pts.length;
    // 3. then sweep down the rest of the page in big 3D loops
    const amp = mobile ? VW * 0.42 : VW * 0.4;
    let y = yBot - 0.5, i = 0;
    const endY = VH / 2 - pageLen - 2;
    while (y > endY) {
      y -= mobile ? 2.4 : 2.9;
      i++;
      const x = Math.sin(i * 1.05 + 0.6) * amp * (0.75 + 0.25 * Math.sin(i * 0.37));
      const z = Math.cos(i * 0.9) * 2.2 - 1.2;
      pts.push(new Vector3(x, y, z));
    }
    const curve = new CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    total = curve.getLength();
    const N = Math.min(6000, Math.max(400, Math.round(total * 9)));
    const pos = new Float32Array((N + 1) * 2 * 3), tan = new Float32Array((N + 1) * 2 * 3);
    const side = new Float32Array((N + 1) * 2), uu = new Float32Array((N + 1) * 2);
    const index = new Uint32Array(N * 6);
    samples = []; prefixMinY = [];
    const helixLen = new CatmullRomCurve3(pts.slice(0, hc), false, 'centripetal', 0.5).getLength();
    helixEnd = helixLen / total;
    heroEnd = new CatmullRomCurve3(pts.slice(0, he), false, 'centripetal', 0.5).getLength() / total;
    let minY = Infinity;
    for (let j = 0; j <= N; j++) {
      const u = j / N;
      const p = curve.getPointAt(u), t = curve.getTangentAt(u);
      samples.push({ p, t, u });
      minY = Math.min(minY, p.y); prefixMinY.push(minY);
      for (let s = 0; s < 2; s++) {
        const o = (j * 2 + s);
        pos.set([p.x, p.y, p.z], o * 3); tan.set([t.x, t.y, t.z], o * 3);
        side[o] = s ? 1 : -1; uu[o] = u;
      }
      if (j < N) index.set([j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2], j * 6);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aT', new BufferAttribute(tan, 3));
    g.setAttribute('aSide', new BufferAttribute(side, 1));
    g.setAttribute('aU', new BufferAttribute(uu, 1));
    g.setIndex(new BufferAttribute(index, 1));
    ribbon.geometry.dispose();
    ribbon.geometry = g;
    ribbonMat.uniforms.uLen.value = total;
    ribbonMat.uniforms.uWidth.value = mobile ? 0.6 : 0.8;
    ribbonMat.uniforms.uHelix.value = helixEnd;
    // ribbon tags sit on the first free stretches, a screen apart
    // the four tags sit evenly along the hero stretch
    tagIdx = [0.1, 0.36, 0.62, 0.88].map((f) => Math.round((helixEnd + (heroEnd - helixEnd) * f) * N));
  }

  function resize() {
    W = innerWidth; H = innerHeight;
    k = VH / H; VW = VH * W / H;
    renderer.setPixelRatio(Math.min(devicePixelRatio, W < 800 ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    buildRibbon();
    needs = true;
  }

  /* ---------------- frame ---------------- */
  const tags = tagsBox ? [...tagsBox.children] : [];
  const bars = [...hero.querySelectorAll('.unfold-bar i')];
  let peelShown = 0, scrollY = window.scrollY, shownY = scrollY, vel = 0, lastT = performance.now(), needs = true, idle = 0, drawn = 0;
  const tmp = new Vector3();

  function tipIndex(camY) {
    const N = samples.length - 1;
    const heroIdx = heroEnd * N;                 // the hero stretch is always shown
    const target = camY - VH * 0.28;
    let lo = Math.ceil(heroIdx), hi = N;
    while (lo < hi) { const m = (lo + hi) >> 1; if (prefixMinY[m] > target) lo = m + 1; else hi = m; }
    return Math.max(heroIdx, lo);
  }

  function placeTags(time, energy, tip) {
    for (let i = 0; i < tags.length; i++) {
      const el = tags[i], j = tagIdx[i];
      if (j === undefined || j > tip - 8) { if (el.dataset.on) { delete el.dataset.on; el.tabIndex = -1; } continue; }
      const { p, u } = samples[j];
      const s = u * total;
      tmp.set(p.x, p.y + Math.sin(s * 0.55 - time * 2.3) * 0.0, p.z + Math.sin(s * 0.55 - time * 2.3) * 0.32 * energy);
      tmp.project(camera);
      if (tmp.y < -1.1 || tmp.y > 1.1) { if (el.dataset.on) { delete el.dataset.on; el.tabIndex = -1; } continue; }
      if (!el.dataset.on) { el.dataset.on = '1'; el.tabIndex = 0; }
      const x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    const dy = scrollY - shownY;
    shownY = scrollY;                                    // locked to the page: no lag behind the text
    vel += ((dy / H) * 6 - vel) * Math.min(1, dt * 5);   // smoothed scroll speed, signed
    idle = Math.abs(dy) > 0.5 ? 0 : idle + dt;
    if (!needs && idle > 3 && (Math.round(now / 16.7) & 1)) return; // settle to ~30 fps when idle

    const camY = -shownY * k;
    camera.position.y = camY;
    const time = reduce ? 0 : now / 1000;
    const energy = 0.35 + 2.6 * Math.abs(vel);
    ribbonMat.uniforms.uTime.value = time;
    ribbonMat.uniforms.uVel.value = reduce ? 0 : vel;

    const tip = tipIndex(camY);
    drawn += (tip - drawn) * Math.min(1, dt * (drawn < heroEnd * (samples.length - 1) ? 2.2 : 8)); // unfurls on load, then tracks the scroll
    ribbon.geometry.setDrawRange(0, Math.max(0, Math.floor(drawn)) * 6);
    peelShown += ((0.42 + 0.58 * Math.min(1, shownY / (H * 0.7))) - peelShown) * Math.min(1, dt * 3);
    const peel = peelShown;
    appleMat.uniforms.uPeel.value = peel;
    appleGroup.rotation.y = reduce ? 0 : Math.sin(time * 0.4) * 0.08 + peel * 0.35;
    appleGroup.position.y = ay + (reduce ? 0 : Math.sin(time * 0.9) * 0.05);

    hero.style.setProperty('--p', peel.toFixed(3));
    const pg = Math.min(1, shownY / (H * 3));
    bars.forEach((b, i) => b.style.setProperty('--f', Math.min(1, Math.max(0, pg * 4 - i)).toFixed(3)));
    placeTags(time, reduce ? 0 : energy, drawn);
    renderer.render(scene, camera);
    needs = false;
  }

  addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });
  let rt;
  const onResize = () => { clearTimeout(rt); rt = setTimeout(resize, 150); };
  addEventListener('resize', onResize);
  new ResizeObserver(onResize).observe(document.body);
  resize();
  drawn = reduce ? tipIndex(-scrollY * k) : 0; // play the unfurl once on load
  requestAnimationFrame(frame);
}

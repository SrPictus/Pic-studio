// Vice Sunset: Spotify al atardecer en una costa de neón. El cielo, el sol, la ciudad, el mar y las palmeras se
// dibujan detrás de todo y se mueven con la música. Todo original, hecho con código
(function viceSunset() {
  if (!window.Spicetify?.Player?.addEventListener || !document.body) { window.setTimeout(viceSunset, 300); return; }

  // ---------- Al quitar el tema ----------
  // Marketplace quita el user.css pero no puede parar este código, que sigue vivo hasta reiniciar Spotify. Todo lo que
  // se repite o escucha pasa por estas versiones, que se callan cuando se quita el tema (ver "Limpieza" al final)
  let alive = true;
  const stops = [];
  const setInterval = (fn, ms) => { const id = window.setInterval(() => { if (alive) fn(); }, ms); stops.push(() => clearInterval(id)); return id; };
  const setTimeout = (fn, ms, ...args) => window.setTimeout(() => { if (alive) fn(...args); }, ms);
  const requestAnimationFrame = (fn) => (alive ? window.requestAnimationFrame(fn) : 0);
  const MutationObserver = class extends window.MutationObserver { constructor(cb) { super((...a) => { if (alive) cb(...a); }); stops.push(() => this.disconnect()); } };
  const ResizeObserver = class extends window.ResizeObserver { constructor(cb) { super((...a) => { if (alive) cb(...a); }); stops.push(() => this.disconnect()); } };
  const on = (target, type, fn, opts) => target.addEventListener(type, (...a) => { if (alive) return fn(...a); }, opts);
  const menuItem = (...a) => { const it = new Spicetify.Menu.Item(...a); stops.push(() => it.deregister()); return it; };
  const P = Spicetify.Player;
  const root = document.documentElement;
  const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- El atardecer ----------
  // Se dibuja a media resolución y a 30 cuadros por segundo, y se para con la ventana oculta. Lo que no se mueve
  // (cielo, sol, ciudad) se pinta una sola vez en lienzos aparte y cada cuadro solo los copia
  const sky = document.createElement("canvas");
  sky.className = "vs-sky";
  document.body.prepend(sky);
  const cx = sky.getContext("2d", { alpha: false });
  let SCALE = 0.5;
  let W = 1, H = 1, HZ = 1, staticLayer = null, cityLayer = null;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  function paintStatic() {
    // Cielo y mar con el sol, en un lienzo
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, HZ);
    g.addColorStop(0, "#6f7fd0"); g.addColorStop(0.3, "#9c8fda"); g.addColorStop(0.55, "#d79bd0");
    g.addColorStop(0.75, "#f6a8bf"); g.addColorStop(0.9, "#ffc3a0"); g.addColorStop(1, "#ffe0a6");
    x.fillStyle = g; x.fillRect(0, 0, W, HZ);
    // Neblina rosa en el horizonte
    const hz = x.createRadialGradient(W * 0.52, HZ, 0, W * 0.52, HZ, W * 0.7);
    hz.addColorStop(0, "rgba(255,236,190,.7)"); hz.addColorStop(1, "rgba(255,190,200,0)");
    x.fillStyle = hz; x.fillRect(0, 0, W, HZ);
    // Mar: oscuro, con un poco del color del cielo arriba
    const s = x.createLinearGradient(0, HZ, 0, H);
    s.addColorStop(0, "#c9a6d6"); s.addColorStop(0.3, "#9a8cd0"); s.addColorStop(1, "#5d5aa8");
    x.fillStyle = s; x.fillRect(0, HZ, W, H - HZ);
    // Nubes en franjas, como en una ilustración: alargadas, oscuras arriba e iluminadas por debajo por el sol
    seed = 5;
    for (let i = 0; i < 9; i++) {
      const cy = HZ * (0.18 + i * 0.085 + rnd() * 0.03), cw = W * (0.25 + rnd() * 0.35), ch = HZ * (0.018 + rnd() * 0.02);
      const cxc = W * (rnd() * 1.1 - 0.05), warm = i / 9;
      for (let k = 0; k < 4; k++) {
        const ox = cxc + (rnd() - 0.5) * cw * 0.5, ow = cw * (0.4 + rnd() * 0.5), oh = ch * (0.7 + rnd() * 0.6);
        const gg = x.createLinearGradient(0, cy - oh, 0, cy + oh);
        gg.addColorStop(0, `rgba(${170 + warm * 60},${150 + warm * 30},${225 - warm * 30},.5)`);
        gg.addColorStop(0.7, `rgba(255,${185 + warm * 40},${200 - warm * 40},.55)`);
        gg.addColorStop(1, `rgba(255,${170 + warm * 50},${150},.0)`);
        x.fillStyle = gg; x.beginPath(); x.ellipse(ox, cy, ow / 2, oh, 0, 0, Math.PI * 2); x.fill();
      }
    }
    // Algunas estrellas tímidas arriba
    seed = 3;
    for (let i = 0; i < 0; i++) {
      const sx = rnd() * W, sy = rnd() * HZ * 0.45;
      x.fillStyle = `rgba(255,230,250,${0.25 + rnd() * 0.5 * (1 - sy / (HZ * 0.45))})`;
      x.fillRect(sx, sy, rnd() < 0.15 ? 1.5 : 1, rnd() < 0.15 ? 1.5 : 1);
    }
    staticLayer = c;
  }

  // La costa de Florida en el horizonte, con neblina: detrás un centro de rascacielos altos y finos (remates
  // escalonados, agujas, coronas), delante una fila de hoteles bajos de playa en pastel con letreros de neón y
  // palmeritas en la orilla, y un puente largo sobre el agua. Lo lejano más claro, como en una ilustración
  function paintCity() {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    seed = 11;
    const u = H / 540;
    // rascacielos del centro (un grupo, más altos en medio)
    const towers = [];
    for (let i = 0; i < 16; i++) {
      const f = (i / 15 - 0.5);
      towers.push({ x: W * (0.6 + f * 0.26 + (rnd() - 0.5) * 0.01), w: (6 + rnd() * 7) * u, h: (40 + (1 - Math.abs(f) * 1.6) * 75 + rnd() * 25) * u, top: (rnd() * 4) | 0, far: rnd() < 0.5 });
    }
    towers.sort((a, b) => (b.far ? 1 : 0) - (a.far ? 1 : 0));
    for (const t of towers) {
      const col = t.far ? "#c2b6e4" : "#a99bd8", lit = t.far ? "#dccfee" : "#f0c3d6", top = HZ - t.h;
      x.fillStyle = col; x.fillRect(t.x, top, t.w, t.h + 1);
      x.fillStyle = lit; x.fillRect(t.x + t.w * 0.72, top, t.w * 0.28, t.h); // canto iluminado por el sol
      x.fillStyle = col;
      if (t.top === 1) { x.fillRect(t.x + t.w * 0.15, top - 4 * u, t.w * 0.7, 4 * u); x.fillRect(t.x + t.w * 0.3, top - 7 * u, t.w * 0.4, 3 * u); } // escalonado
      else if (t.top === 2) { x.beginPath(); x.moveTo(t.x + t.w * 0.2, top); x.lineTo(t.x + t.w / 2, top - 14 * u); x.lineTo(t.x + t.w * 0.8, top); x.fill(); } // aguja
      else if (t.top === 3) { x.beginPath(); x.arc(t.x + t.w / 2, top, t.w / 2, Math.PI, 0); x.fill(); } // corona redonda
      // franjas de ventanas finas
      x.fillStyle = "rgba(255,240,250,.35)";
      for (let wy = top + 3 * u; wy < HZ - 4 * u; wy += 3.2 * u) x.fillRect(t.x + 1 * u, wy, t.w - 2 * u, 0.6 * u);
    }
    // puente largo sobre el agua, a la izquierda
    x.fillStyle = "#a99bd8";
    const by = HZ + 6 * u;
    x.fillRect(W * 0.18, by, W * 0.3, 1.4 * u);
    for (let px = W * 0.18; px < W * 0.48; px += 9 * u) x.fillRect(px, by, 0.9 * u, 4 * u);
    // hoteles de playa: bajos, en pastel, con esquinas art déco redondeadas y letreros
    const pastels = ["#eab3c9", "#a9d9cf", "#f3c4a6", "#c9b7ea", "#f6d7a8"];
    for (let px = W * 0.3; px < W * 0.96;) {
      const bw = (14 + rnd() * 22) * u, bh = (9 + rnd() * 14) * u, top = HZ - bh;
      x.fillStyle = pastels[(rnd() * pastels.length) | 0];
      x.beginPath(); x.moveTo(px, HZ); x.lineTo(px, top + 3 * u); x.quadraticCurveTo(px, top, px + 3 * u, top);
      x.lineTo(px + bw - 3 * u, top); x.quadraticCurveTo(px + bw, top, px + bw, top + 3 * u); x.lineTo(px + bw, HZ); x.fill();
      x.fillStyle = "rgba(90,80,160,.18)"; x.fillRect(px, top + bh * 0.45, bw, 0.8 * u); // línea de balcones
      x.fillStyle = "rgba(255,255,255,.45)"; for (let wx = px + 3 * u; wx < px + bw - 3 * u; wx += 4 * u) x.fillRect(wx, top + 4 * u, 1.6 * u, 1.6 * u);
      if (rnd() < 0.45) { x.fillStyle = rnd() < 0.5 ? "#ff5fae" : "#5ce1ff"; x.globalAlpha = 0.9; x.fillRect(px + bw * 0.2, top - 3 * u, bw * 0.6, 1.4 * u); x.globalAlpha = 1; } // letrero de neón
      px += bw + (1 + rnd() * 4) * u;
    }
    // palmeritas en la orilla, delante de los hoteles
    x.strokeStyle = "#7f78c2"; x.fillStyle = "#7f78c2"; x.lineCap = "round";
    for (let px = W * 0.31; px < W * 0.95; px += (14 + rnd() * 18) * u) {
      const ph = (14 + rnd() * 10) * u, lean = (rnd() - 0.5) * 4 * u, tx = px + lean, ty = HZ - ph;
      x.lineWidth = 1.1 * u; x.beginPath(); x.moveTo(px, HZ); x.quadraticCurveTo(px + lean * 0.3, HZ - ph * 0.5, tx, ty); x.stroke();
      x.lineWidth = 0.9 * u;
      for (let k = 0; k < 7; k++) { const a = -Math.PI + (k / 6) * Math.PI; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(tx + Math.cos(a) * 3 * u, ty - 2.5 * u, tx + Math.cos(a) * 6 * u, ty + Math.abs(Math.sin(a)) * 1 * u + 2 * u); x.stroke(); }
    }
    // tornasol sobre toda la ciudad: azul lavanda arriba, rosa melocotón abajo (solo donde hay ciudad)
    x.globalCompositeOperation = "source-atop";
    const tg = x.createLinearGradient(0, HZ - 130 * u, 0, HZ + 8 * u);
    tg.addColorStop(0, "rgba(130,150,235,.45)"); tg.addColorStop(0.55, "rgba(205,160,230,.3)"); tg.addColorStop(1, "rgba(255,185,190,.5)");
    x.fillStyle = tg; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = "source-over";
    cityLayer = c;
  }

  function resize() {
    W = Math.max(1, Math.round(innerWidth * SCALE)); H = Math.max(1, Math.round(innerHeight * SCALE));
    sky.width = W; sky.height = H; HZ = Math.round(H * 0.36);
    paintStatic(); paintCity(); if (typeof paintPalms === "function" && PALMS_READY) paintPalms();
  }
  on(window, "resize", resize);

  // Palmeras como en una ilustración: tronco curvo con anillos, una copa de muchas hojas que cuelgan, cada una con
  // sus hojitas, unos cocos, y el borde que mira al sol encendido en naranja. Cada palmera se pinta una sola vez
  // (a doble resolución, para que salga fina) y cada cuadro solo se copia girándola un poco: así se mece sin coste
  const PALMS = [
    { x: 0.05, h: 0.76, lean: 0.2, ph: 0, seed: 21 }, { x: 0.14, h: 0.58, lean: 0.07, ph: 1.7, seed: 34 },
    { x: 0.93, h: 0.7, lean: -0.17, ph: 3.1, seed: 55 }, { x: 0.99, h: 0.5, lean: -0.06, ph: 4.4, seed: 89 },
  ];
  const DARK = "#4b4f9e", RING = "#5d62b0", RIM = "rgba(255,190,190,.7)";
  function paintPalm(p) {
    const SS = 2, th = p.h * H, sunSide = p.x < 0.52 ? 1 : -1;
    const pw = th * 1.25, ph = th * 1.12;
    const c = document.createElement("canvas"); c.width = Math.ceil(pw * SS); c.height = Math.ceil(ph * SS);
    const x = c.getContext("2d"); x.scale(SS, SS); x.lineCap = "round"; x.lineJoin = "round";
    seed = p.seed;
    const bx = pw / 2, by = ph, tx = bx + p.lean * th, ty = ph - th, mx = bx + p.lean * th * 0.3, my = by - th * 0.55;
    const pt = (t) => { const u = 1 - t; return [u * u * bx + 2 * u * t * mx + t * t * tx, u * u * by + 2 * u * t * my + t * t * ty]; };
    // dibuja una forma dos veces: primero el borde de luz desplazado hacia el sol, luego la silueta encima
    // silueta tornasolada: azul violeta en la copa, lila en medio y rosada abajo, como en una ilustración
    const body = x.createLinearGradient(0, ty - th * 0.2, 0, by);
    body.addColorStop(0, "#4f56a8"); body.addColorStop(0.45, "#7a6cc0"); body.addColorStop(1, "#c98ac2");
    const twice = (draw) => { x.save(); x.translate(sunSide * th * 0.004, -th * 0.002); draw(RIM); x.restore(); draw(body); };
    // tronco
    const w0 = th * 0.032, w1 = th * 0.013;
    twice((col) => {
      x.fillStyle = col; x.beginPath();
      for (let i = 0; i <= 20; i++) { const [px, py] = pt(i / 20); const w = w0 + (w1 - w0) * (i / 20); i ? x.lineTo(px - w, py) : x.moveTo(px - w, py); }
      for (let i = 20; i >= 0; i--) { const [px, py] = pt(i / 20); const w = w0 + (w1 - w0) * (i / 20); x.lineTo(px + w, py); }
      x.fill();
    });
    // anillos del tronco
    x.strokeStyle = RING; x.lineWidth = Math.max(0.6, th * 0.003);
    for (let i = 1; i < 34; i++) { const t = i / 34, [px, py] = pt(t), w = w0 + (w1 - w0) * t; x.beginPath(); x.moveTo(px - w * 0.9, py); x.quadraticCurveTo(px, py + w * 0.35, px + w * 0.9, py); x.stroke(); }
    // hojas: un nervio curvo que sale de la copa y cae, con hojitas a los lados que cuelgan
    const fronds = [];
    const n = 15;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.3;           // dirección alrededor de la copa
      const sideX = Math.cos(a), up = Math.sin(a);              // up>0: hacia atrás/arriba
      const len = th * (0.34 + rnd() * 0.12);
      fronds.push({ sideX, up, len, back: up > 0.35 });
    }
    fronds.sort((f, g) => (g.back ? 1 : 0) - (f.back ? 1 : 0)); // las de atrás primero
    for (const f of fronds) {
      const ex = tx + f.sideX * f.len, ey = ty - f.up * f.len * 0.25 + f.len * (0.42 + (1 - Math.abs(f.sideX)) * 0.25);
      const cxp = tx + f.sideX * f.len * 0.55, cyp = ty - f.len * (0.18 + f.up * 0.15);
      const rib = (t) => { const u = 1 - t; return [u * u * tx + 2 * u * t * cxp + t * t * ex, u * u * ty + 2 * u * t * cyp + t * t * ey]; };
      twice((col) => {
        x.strokeStyle = col; x.fillStyle = col;
        x.lineWidth = th * 0.006; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(cxp, cyp, ex, ey); x.stroke();
        for (let k = 2; k < 26; k++) {
          const t = k / 26, [px, py] = rib(t), [qx, qy] = rib(Math.min(1, t + 0.02));
          const ang = Math.atan2(qy - py, qx - px), ll = f.len * (0.2 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.04);
          for (const s of [-1, 1]) {
            const la = ang + s * 1.05 + 0.55 * Math.sign(Math.cos(ang) || 1) * (s > 0 ? 1 : -1) * 0 + (Math.PI / 2 - Math.abs(ang)) * 0.0;
            // las hojitas cuelgan: se inclinan hacia abajo
            const dx = Math.cos(la), dy = Math.sin(la) + 0.9;
            const nrm = Math.hypot(dx, dy);
            x.lineWidth = th * (0.0045 * (1 - t) + 0.0015);
            x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + dx / nrm * ll * 0.5, py + dy / nrm * ll * 0.35, px + dx / nrm * ll, py + dy / nrm * ll); x.stroke();
          }
        }
      });
    }
    // cocos
    twice((col) => { x.fillStyle = col; for (const [ox, oy] of [[-1, 0.6], [1.2, 0.8], [0, 1.4]]) { x.beginPath(); x.arc(tx + ox * th * 0.012, ty + oy * th * 0.012, th * 0.011, 0, Math.PI * 2); x.fill(); } });
    return { c, pw, ph, bx, by };
  }
  // Las palmeras van en capas propias encima del atardecer y se mecen con una animación de la tarjeta gráfica (solo
  // gira la capa, no se repinta nada): así van suaves a cualquier frecuencia de pantalla, no a los 30 cuadros del
  // atardecer. Con la música fuerte la animación va más deprisa (playbackRate)
  const palmLayer = document.createElement("div");
  palmLayer.className = "vs-palms";
  document.body.prepend(palmLayer);
  sky.after(palmLayer);
  let palmAnims = [];
  function paintPalms() {
    palmLayer.textContent = ""; palmAnims.forEach((a) => a.cancel()); palmAnims = [];
    PALMS.forEach((p, i) => {
      const s = paintPalm(p), k = 1 / SCALE; // de píxeles del lienzo a píxeles de pantalla
      const el = s.c; el.className = "vs-palm";
      el.style.cssText = `width:${s.pw * k}px;height:${s.ph * k}px;left:${p.x * innerWidth - s.bx * k}px;top:${innerHeight + 2 - s.by * k}px;transform-origin:${s.bx * k}px ${s.by * k}px`;
      palmLayer.append(el);
      if (calm) return;
      const a = 0.9 + (i % 2) * 0.35;
      palmAnims.push(el.animate([{ transform: `rotate(${-a}deg)` }, { transform: `rotate(${a}deg)` }], { duration: 4200 + i * 700, direction: "alternate", iterations: Infinity, easing: "ease-in-out", delay: -i * 1300 }));
    });
  }
  var PALMS_READY = true;
  resize(); paintPalms();
  let palmRate = 1;
  function swayPalms(sway) {
    const rate = Math.round(sway * 10) / 10;
    if (rate === palmRate) return;
    palmRate = rate; for (const a of palmAnims) a.playbackRate = rate;
  }

  // Manchas del velo tornasolado: [x, y, radio, color, velocidad]
  const IRIS = [[0.12, 0.18, 0.42, "rgba(110,225,255,.85)", 0.09], [0.5, 0.1, 0.45, "rgba(190,150,255,.8)", 0.07], [0.88, 0.3, 0.42, "rgba(255,140,205,.85)", 0.1], [0.35, 0.5, 0.45, "rgba(255,205,150,.8)", 0.08], [0.7, 0.62, 0.4, "rgba(150,255,220,.6)", 0.085], [0.25, 0.85, 0.4, "rgba(255,160,230,.7)", 0.075]];
  // Nubes alargadas que cruzan despacio, encendidas por el sol
  const clouds = Array.from({ length: 7 }, (_, i) => ({ y: 0.18 + i * 0.075 + Math.random() * 0.04, w: 0.18 + Math.random() * 0.25, x: Math.random(), v: 0.004 + Math.random() * 0.006 }));
  // Pájaros que cruzan de vez en cuando
  const birds = [];
  let nextBirds = performance.now() + 6000;

  // ---------- La música ----------
  const cache = new Map();
  function analysis(uri) {
    if (!uri || typeof Spicetify.getAudioData !== "function") return null;
    if (!cache.has(uri)) {
      cache.set(uri, null);
      if (cache.size > 6) cache.delete(cache.keys().next().value);
      Promise.resolve(Spicetify.getAudioData(uri)).then((d) => {
        if (!d?.segments?.length) return;
        cache.set(uri, { beats: (d.beats || []).map((b) => b.start * 1000), segs: d.segments.map((s) => [s.start * 1000, s.loudness_max]) });
      }).catch(() => {});
    }
    return cache.get(uri);
  }
  const before = (list, v, f) => { let lo = 0, hi = list.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (f(list[m]) <= v) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  let energy = 0, beat = 0, lastBeat = -1, lastFrame = 0, T0 = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || now - lastFrame < 33) return;
    render(now);
  }
  // (separado de frame para poder dibujar un cuadro a mano al probar el tema con la ventana oculta)
  function render(now) {
    const dt = Math.min(0.1, (now - (lastFrame || now)) / 1000); lastFrame = now;
    try {
      const playing = P.isPlaying?.() ?? !P.data?.isPaused;
      let target = 0;
      if (playing) {
        const an = analysis(P.data?.item?.uri), pos = P.getProgress?.() ?? 0;
        if (an) {
          const i = before(an.segs, pos, (s) => s[0]);
          if (i >= 0) target = Math.min(1, Math.max(0, (an.segs[i][1] + 28) / 24));
          const b = before(an.beats, pos, (v) => v);
          if (b >= 0 && b !== lastBeat) { lastBeat = b; beat = 1; }
        } else target = 0.35 + 0.15 * Math.sin(now / 600);
      }
      energy += (target - energy) * Math.min(1, dt * 6);
      beat *= Math.exp(-dt * 5);
      const t = calm ? 0 : (now - T0) / 1000;

      cx.drawImage(staticLayer, 0, 0);
      // El sol: disco del amarillo al rosa, con franjas que se abren abajo, y un halo que late con la música
      const sx = W * 0.52, sr = H * 0.13, sy = HZ - sr * 0.4;
      const glow = cx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * (2.4 + beat * 0.5));
      glow.addColorStop(0, `rgba(255,240,205,${0.5 + energy * 0.2 + beat * 0.2})`); glow.addColorStop(1, "rgba(255,200,210,0)");
      cx.fillStyle = glow; cx.fillRect(0, 0, W, HZ);
      // el disco, recortado al cielo (no baja al mar) y con franjas: huecos horizontales que se ensanchan hacia abajo
      // y bajan despacio; en cada hueco se vuelve a copiar el cielo de detrás
      const sg = cx.createLinearGradient(0, sy - sr, 0, sy + sr);
      sg.addColorStop(0, "#fff8d8"); sg.addColorStop(0.5, "#ffe2b0"); sg.addColorStop(1, "#ffc2b8");
      cx.save(); cx.beginPath(); cx.rect(0, 0, W, HZ); cx.clip();
      cx.beginPath(); cx.arc(sx, sy, sr, 0, Math.PI * 2); cx.clip();
      cx.fillStyle = sg; cx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      for (let k = 0; k < 0; k++) {
        const f = (k + (t * 0.08) % 1) / 7, yy = sy + sr * (0.05 + f * 0.95), hh = Math.max(1, sr * (0.012 + f * 0.07));
        cx.drawImage(staticLayer, sx - sr, yy, sr * 2, hh, sx - sr, yy, sr * 2, hh);
      }
      cx.restore();
      // nubes
      for (const c of clouds) {
        c.x += c.v * dt * (playing ? 1 : 0.4); if (c.x > 1.3) c.x = -0.4;
        const cw = c.w * W, ch = H * 0.012, cy = c.y * HZ;
        const cg = cx.createLinearGradient(0, cy - ch, 0, cy + ch);
        cg.addColorStop(0, "rgba(255,170,190,.0)"); cg.addColorStop(0.5, `rgba(255,${150 + c.y * 120},${170 + c.y * 40},.42)`); cg.addColorStop(1, "rgba(120,40,110,.0)");
        cx.fillStyle = cg; cx.beginPath(); cx.ellipse(c.x * W, cy, cw / 2, ch, 0, 0, Math.PI * 2); cx.fill();
      }
      cx.drawImage(cityLayer, 0, 0);
      // reflejo del sol en el mar: rayas que brillan y se mueven
      for (let i = 0; i < 26; i++) {
        const f = i / 26, yy = HZ + 2 + f * f * (H - HZ) * 0.9, half = sr * (0.9 - f * 0.55) * (0.75 + 0.25 * Math.sin(t * 1.6 + i * 1.7));
        cx.fillStyle = `rgba(255,${240 - f * 40},${215 - f * 20},${(0.6 - f * 0.45) * (0.7 + 0.3 * energy)})`;
        cx.fillRect(sx - half + Math.sin(t * 0.9 + i) * 3, yy, half * 2, Math.max(1, (1.2 + f * 2.2)));
      }
      // pájaros
      if (!calm && now > nextBirds) {
        nextBirds = now + 14000 + Math.random() * 16000;
        const y = HZ * (0.25 + Math.random() * 0.3), dir = Math.random() < 0.5 ? 1 : -1;
        for (let i = 0; i < 3 + ((Math.random() * 3) | 0); i++) birds.push({ x: dir > 0 ? -20 - i * 14 : W + 20 + i * 14, y: y + (Math.random() - 0.5) * 18, v: dir * (18 + Math.random() * 6), ph: Math.random() * 6 });
      }
      cx.strokeStyle = "#5d5aa8"; cx.lineWidth = 1.2; cx.lineCap = "round";
      for (let i = birds.length - 1; i >= 0; i--) {
        const b = birds[i]; b.x += b.v * dt; if (b.x < -60 || b.x > W + 60) { birds.splice(i, 1); continue; }
        const fl = Math.sin(t * 7 + b.ph) * 2.2;
        cx.beginPath(); cx.moveTo(b.x - 4, b.y - fl); cx.quadraticCurveTo(b.x - 2, b.y - 1, b.x, b.y); cx.quadraticCurveTo(b.x + 2, b.y - 1, b.x + 4, b.y - fl); cx.stroke();
      }
      // palmeras, que se mecen más con la música
      const sway = 1 + energy * 1.2;
      swayPalms(sway);
      // neblina rosa en el horizonte, que funde la ciudad y la base de las palmeras con el cielo
      const haze = cx.createLinearGradient(0, HZ - H * 0.12, 0, HZ + H * 0.18);
      haze.addColorStop(0, "rgba(255,200,215,0)"); haze.addColorStop(0.5, "rgba(255,205,215,.28)"); haze.addColorStop(1, "rgba(200,170,230,0)");
      cx.fillStyle = haze; cx.fillRect(0, HZ - H * 0.12, W, H * 0.3);
      // velo tornasolado: manchas grandes de cian, lila, rosa y melocotón que flotan despacio y mezclan los colores
      cx.globalCompositeOperation = "soft-light";
      for (const [bx, byy, br, col, sp] of IRIS) {
        const px = (bx + Math.sin(t * sp + br * 7) * 0.08) * W, py = (byy + Math.cos(t * sp * 0.8 + bx * 5) * 0.06) * H, rr = br * Math.max(W, H);
        const ig = cx.createRadialGradient(px, py, 0, px, py, rr);
        ig.addColorStop(0, col); ig.addColorStop(1, "rgba(0,0,0,0)");
        cx.fillStyle = ig; cx.fillRect(px - rr, py - rr, rr * 2, rr * 2);
      }
      // brillo holográfico: una banda diagonal de arcoíris pastel que cruza la escena despacio, como un reflejo
      cx.globalCompositeOperation = "screen";
      const sweep = ((t * 0.035) % 1.6) - 0.3, bx0 = sweep * W * 1.4 - W * 0.2;
      const hg = cx.createLinearGradient(bx0, 0, bx0 + W * 0.5, H);
      hg.addColorStop(0, "rgba(0,0,0,0)"); hg.addColorStop(0.35, "rgba(120,230,255,.12)"); hg.addColorStop(0.5, "rgba(255,170,230,.16)");
      hg.addColorStop(0.65, "rgba(255,230,170,.12)"); hg.addColorStop(1, "rgba(0,0,0,0)");
      cx.fillStyle = hg; cx.fillRect(0, 0, W, H);
      cx.globalCompositeOperation = "source-over";
    } catch (err) { console.warn("[Vice Sunset]", err); }
  }
  requestAnimationFrame(frame);

  // ---------- Globitos de ayuda del reproductor ----------
  // Cada globito recalcula media ventana al montarse: solo sale si el ratón se queda quieto medio segundo
  const PLAYER_BUTTON = '[data-testid="now-playing-bar"] button';
  let tooltipTimer = 0, replayingTooltip = false;
  on(window, "mouseout", (event) => {
    if (replayingTooltip) return;
    const entering = event.relatedTarget?.closest?.(PLAYER_BUTTON);
    const leaving = event.target?.closest?.(PLAYER_BUTTON);
    clearTimeout(tooltipTimer);
    if (!entering || entering === leaving) return;
    event.stopImmediatePropagation();
    const from = event.target;
    tooltipTimer = setTimeout(() => {
      if (!entering.matches(":hover") || !from.isConnected) return;
      replayingTooltip = true;
      from.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, composed: true, relatedTarget: entering }));
      replayingTooltip = false;
    }, 450);
  }, true);

  // ---------- Letras de Spicy Lyrics en neón ----------
  // Lo ya cantado en rosa neón con brillo, lo que falta en cian claro
  const TINT = [
    [/rgba\(255,\s*255,\s*255,\s*var\(--gradient-alpha\)\)/g, "rgba(255,140,198,var(--gradient-alpha))"],
    [/rgba\(255,\s*255,\s*255,\s*var\(--gradient-alpha-end\)\)/g, "rgba(170,236,255,var(--gradient-alpha-end))"],
    [/rgba\(255,\s*255,\s*255,\s*var\(--SLR_SungAlpha\)/g, "rgba(255,140,198,var(--SLR_SungAlpha)"],
    [/rgba\(255,\s*255,\s*255,\s*(calc\()?var\(--text-shadow-opacity\)/g, (m, c) => `rgba(255,79,160,${c || ""}var(--text-shadow-opacity)`],
  ];
  const splitSel = (s) => { const out = []; let depth = 0, cur = ""; for (const ch of s) { if (ch === "(") depth++; if (ch === ")") depth--; if (ch === "," && !depth) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out; };
  let tintEl = null, tintSig = "";
  function tintSpicy() {
    const rules = [];
    const walk = (list, wrap) => {
      for (const r of list) {
        if (r instanceof CSSMediaRule) walk(r.cssRules, `@media ${r.conditionText}`);
        else if (r instanceof CSSStyleRule && /SpicyLyrics/.test(r.selectorText)) {
          let body = r.style.cssText; const orig = body;
          for (const [re, to] of TINT) body = body.replace(re, to);
          if (body === orig) continue;
          const rule = `${splitSel(r.selectorText).map((s) => "html " + s.trim()).join(",")}{${body}}`;
          rules.push(wrap ? `${wrap}{${rule}}` : rule);
        }
      }
    };
    for (const sh of document.styleSheets) { if (sh.ownerNode === tintEl) continue; try { walk(sh.cssRules); } catch {} }
    const css = rules.join("\n");
    if (css === tintSig) return;
    tintSig = css;
    if (!tintEl) { tintEl = document.createElement("style"); tintEl.id = "vs-spicy-tint"; }
    tintEl.textContent = css;
    document.head.append(tintEl);
  }
  let tintTimer = 0;
  new MutationObserver(() => { clearTimeout(tintTimer); tintTimer = setTimeout(tintSpicy, 400); }).observe(document.head, { childList: true });
  tintSpicy();

  // ---------- Inicio: el saludo en neón sobre el atardecer ----------
  const lang = (document.documentElement.lang || navigator.language || "en").slice(0, 2);
  const T = lang === "es"
    ? { m: "Buenos días", t: "Buenas tardes", n: "Buenas noches", now: "Sonando", idle: "Nada sonando" }
    : { m: "Good morning", t: "Good afternoon", n: "Good evening", now: "Now playing", idle: "Nothing playing" };
  const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let hero = null;
  function renderHero() {
    const d = new Date(), h = d.getHours();
    hero.querySelector(".vs-hero-greet").textContent = h >= 5 && h < 12 ? T.m : h >= 12 && h < 20 ? T.t : T.n;
    hero.querySelector(".vs-hero-date").textContent = d.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
    const item = P.data?.item, meta = item?.metadata || {};
    const name = item?.name || meta.title;
    const artist = item?.artists?.map((a) => a.name).join(", ") || meta.artist_name || "";
    hero.querySelector(".vs-hero-now").innerHTML = name
      ? `<span>${T.now}</span>${escapeHtml(name)}<em>${escapeHtml(artist)}</em>`
      : `<span>${T.idle}</span>`;
    const img = meta.image_xlarge_url || meta.image_large_url || meta.image_url || "";
    const url = img.startsWith("spotify:image:") ? `https://i.scdn.co/image/${img.split(":").pop()}` : img;
    const cover = hero.querySelector(".vs-cover img");
    if (url && cover.getAttribute("src") !== url) cover.src = url;
    hero.classList.toggle("has-cover", !!url);
  }
  function ensureHero() {
    const home = document.querySelector('[data-testid="home-page"]');
    if (!home) { hero = null; return; }
    if (hero && home.contains(hero)) return;
    hero = document.createElement("div");
    hero.className = "vs-hero";
    hero.innerHTML = `<div class="vs-hero-text"><div class="vs-hero-date"></div><h1 class="vs-hero-greet"></h1><div class="vs-hero-now"></div></div>
<div class="vs-cover" data-ce-home><img alt="" crossorigin="anonymous"></div>`;
    home.prepend(hero);
    renderHero();
  }
  setInterval(() => { if (hero?.isConnected) renderHero(); }, 15000);
  // mientras Canvas Everywhere pone su vídeo en la portada grande, el difuminado de la portada se aparta (no pega
  // con el vídeo). Canvas Everywhere marca la portada con .ce-playing
  setInterval(() => {
    const box = document.querySelector('#main-view .main-entityHeader-imageContainer[data-ce-page]');
    root.classList.toggle("vs-ce-cover", !!box && box.classList.contains("ce-playing"));
  }, 700);
  on(P, "songchange", () => { if (hero?.isConnected) renderHero(); });

  // ---------- Playlists y álbumes: portada grande con su versión difuminada detrás ----------
  // El difuminado se pinta una sola vez en un lienzo (un filtro en vivo haría ir la app a tirones)
  const blurCache = new Map();
  function paintBlur(url) {
    if (blurCache.has(url)) return blurCache.get(url);
    const p = new Promise((ok) => {
      const img = new Image(); img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const BW = 800, BH = 420, c = document.createElement("canvas"); c.width = BW; c.height = BH;
          const x = c.getContext("2d"); x.filter = "blur(34px) saturate(1.4)";
          const s = Math.max(BW / img.width, BH / img.height) * 1.25;
          x.drawImage(img, (BW - img.width * s) / 2, (BH - img.height * s) / 2, img.width * s, img.height * s);
          // teñido de índigo: así una portada blanca no deja la cabecera en blanco chillón y el neón siempre se lee
          x.filter = "none"; x.globalCompositeOperation = "multiply"; x.fillStyle = "rgba(120,110,190,.55)"; x.fillRect(0, 0, BW, BH);
          x.globalCompositeOperation = "source-over"; x.fillStyle = "rgba(43,42,92,.25)"; x.fillRect(0, 0, BW, BH);
          ok(c.toDataURL("image/webp", 0.85));
        } catch { ok(""); }
      };
      img.onerror = () => ok(""); img.src = url;
    });
    blurCache.set(url, p); if (blurCache.size > 6) blurCache.delete(blurCache.keys().next().value);
    return p;
  }
  function coverUrl(header) {
    const img = header?.querySelector(".main-entityHeader-imageContainer img");
    let url = img && (img.currentSrc || img.src);
    if (url?.startsWith("spotify:image:")) url = "https://i.scdn.co/image/" + url.split(":").pop().replace(/^ab67616d0000(e1a3|1e02|4851)/, "ab67616d0000b273");
    return url && /^https:\/\/(i\.scdn\.co|mosaic\.scdn\.co|image-cdn)/.test(url) ? url : "";
  }
  function ensureBanner() {
    const header = document.querySelector('#main-view [data-testid="entity-header"]');
    const url = coverUrl(header);
    root.classList.toggle("vs-cover-big", !!url);
    // con Canvas Everywhere, el vídeo de la canción ocupa el sitio de la portada grande
    header?.querySelector(".main-entityHeader-imageContainer")?.toggleAttribute("data-ce-page", !!url);
    let banner = header?.querySelector(":scope > .vs-banner");
    if (!url) { banner?.remove(); return; }
    if (banner?.dataset.url === url) return;
    if (!banner) { banner = document.createElement("div"); banner.className = "vs-banner"; banner.innerHTML = "<img alt=''>"; header.append(banner); }
    banner.dataset.url = url;
    paintBlur(url).then((src) => { if (banner.dataset.url === url && src) { banner.querySelector("img").src = src; banner.classList.add("ready"); } });
  }

  // (marca en <html> si está abierta la página de Spicy Lyrics, para no usar ":has()" en el CSS; agrupado para no
  // trabajar en cada cambio de la página)
  let domQueued = false;
  new MutationObserver(() => {
    if (domQueued) return; domQueued = true;
    setTimeout(() => {
      domQueued = false;
      try { ensureHero(); ensureBanner(); root.classList.toggle("vs-spicy", !!document.getElementById("SpicyLyricsPage")); root.classList.toggle("vs-lyr", !!document.querySelector('.Root__cinema-view [style*="--lyrics-color"]')); } catch (err) { console.warn("[Vice Sunset]", err); }
    }, 60);
  }).observe(document.body, { childList: true, subtree: true });
  ensureHero();

  // ---------- Biblioteca escondida que sale al acercar el ratón al borde izquierdo ----------
  // La abre una franja fija del borde (no el panel, que se mueve y haría parpadear) y se cierra cuando el ratón lleva
  // un momento fuera de la franja y del panel
  let hoverLib = read("vicesunset:hoverlib", "1") !== "0";
  root.classList.toggle("vs-hover-lib", hoverLib);
  const libEdge = document.createElement("div");
  libEdge.className = "vs-lib-edge";
  document.body.append(libEdge);
  let libTimer = 0;
  const libCancel = () => { clearTimeout(libTimer); libTimer = 0; };
  const libOpen = () => { libCancel(); root.classList.add("vs-lib-open"); };
  // (al cerrarse suelta el foco que hubiera dentro, un álbum pulsado, para que no quede nada "atrapado" en el panel)
  const libClose = () => { if (!libTimer) libTimer = setTimeout(() => {
    libTimer = 0; root.classList.remove("vs-lib-open");
    const a = document.activeElement; if (a && a.closest?.("#Desktop_LeftSidebar_Id")) a.blur();
  }, 350); };
  on(libEdge, "mouseenter", libOpen);
  on(document, "mouseover", (e) => {
    if (!root.classList.contains("vs-lib-open")) return;
    if (e.target.closest?.("#Desktop_LeftSidebar_Id, .vs-lib-edge, [data-tippy-root], #context-menu")) libCancel();
    else libClose();
  }, { passive: true });
  on(root, "mouseleave", libClose);

  try {
    menuItem((document.documentElement.lang || navigator.language || "en").startsWith("es") ? "Vice Sunset: biblioteca escondida (sale al pasar el ratón)" : "Vice Sunset: hidden library (hover the edge to open it)", hoverLib, (it) => { hoverLib = !hoverLib; write("vicesunset:hoverlib", hoverLib ? "1" : "0"); root.classList.toggle("vs-hover-lib", hoverLib); it.setState(hoverLib); }, '<path d="M1.75 2h12.5v12H1.75zM6 2v12M8.9 8h3.6M11 6.2 12.7 8 11 9.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>').register();
  } catch {}
  window.__viceSunset = { tintSpicy, render: () => render(performance.now()), scale: (s) => { SCALE = s; resize(); paintPalms(); } };

  // ---------- El tema se aparta de las zonas que cambia una extensión ----------
  // Si en una zona que el tema decora aparece algo que no es de Spotify ni del tema (un elemento con clase o id
  // propios, un lienzo o una máscara que apunta a la página, como la onda de Waveform Playback Bar), se pone
  // .vs-yield-<zona> y el CSS del tema deja esa zona a la extensión. Si se quita la extensión, vuelve el tema
  const SPOTIFY_CLASS = /^(main-|view-|e-\d|encore-|os-|x-|playback-|progress-|hidden-visually|Root|react-|ce-)|^[A-Za-z0-9_-]{20}$/;
  const YIELD_ZONES = { progress: '[data-testid="now-playing-bar"] .playback-bar' };
  const takenByExtension = (zone) => {
    for (const el of zone.querySelectorAll("*")) {
      if (el.id && !el.id.startsWith("vs-")) return true;
      if ([...el.classList].some((c) => !SPOTIFY_CLASS.test(c) && !c.startsWith("vs-"))) return true;
      if (!el.classList.length && /^(canvas|svg|video|img)$/i.test(el.tagName)) return true;
      // (las máscaras del tema son imágenes "data:"; una que apunta a otra cosa la ha puesto una extensión)
      const mask = getComputedStyle(el).maskImage || "";
      if (mask.includes("url(") && !mask.includes("data:")) return true;
    }
    return false;
  };
  const checkYield = () => {
    for (const [name, sel] of Object.entries(YIELD_ZONES)) {
      const zone = document.querySelector(sel);
      if (zone) document.documentElement.classList.toggle(`vs-yield-${name}`, takenByExtension(zone));
    }
  };
  setInterval(checkYield, 2000); checkYield();

  // ---------- Barra de abajo con muchos botones de extensiones (ver el final de user.css) ----------
  // Cuenta en cuántas filas van los botones de la derecha (agrupados por su centro: el volumen no mide lo mismo que un
  // botón) y marca el nivel. Se recalcula al cambiar el tamaño de la ventana o al aparecer o quitarse botones
  const barRows = (box) => {
    const mids = [...box.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2).map((r) => r.top + r.height / 2).sort((a, b) => a - b);
    let n = 0, last = -1e9; for (const m of mids) { if (m - last > 14) n++; last = m; } return n;
  };
  function fitBar() {
    const box = document.querySelector(".main-nowPlayingBar-extraControls"); if (!box) return;
    const html = document.documentElement;
    html.classList.remove("vs-bar-tight", "vs-bar-tighter");
    if (barRows(box) <= 2) return;
    html.classList.add("vs-bar-tight");
    if (barRows(box) > 2) html.classList.add("vs-bar-tighter");
  }
  let barQueued = false, barBox = null;
  const fitBarSoon = () => { if (barQueued) return; barQueued = true; requestAnimationFrame(() => { barQueued = false; fitBar(); }); };
  new ResizeObserver(fitBarSoon).observe(document.body);
  let barObserver = null;
  setInterval(() => {
    const box = document.querySelector(".main-nowPlayingBar-extraControls");
    if (box && box !== barBox) { barBox = box; barObserver?.disconnect(); barObserver = new MutationObserver(fitBarSoon); barObserver.observe(box, { childList: true }); fitBarSoon(); }
  }, 2000);

  // ---------- Limpieza ----------
  // Si la capa del fondo deja de tener su estilo (que la fija a la ventana) es que se quitó el tema: se para todo y se
  // borra lo que el tema añadió, para no dejar el fondo suelto en la página
  function teardown() {
    if (!alive) return;
    alive = false;
    stops.forEach((stop) => { try { stop(); } catch {} });
    document.querySelectorAll(".vs-sky, .vs-palms, .vs-hero, .vs-banner, .vs-lib-edge, #vs-spicy-tint").forEach((el) => el.remove());
    document.querySelectorAll("[data-ce-page]").forEach((el) => el.removeAttribute("data-ce-page"));
    document.querySelectorAll('[class*="vs-"]').forEach((el) => [...el.classList].filter((c) => c.startsWith("vs-")).forEach((c) => el.classList.remove(c)));
    const rootStyle = document.documentElement.style;
    [...rootStyle].filter((p) => p.startsWith("--vs-")).forEach((p) => rootStyle.removeProperty(p));
    delete window.__viceSunset;
  }
  let styled = false, unstyled = 0;
  const guard = window.setInterval(() => {
    if (!alive) { clearInterval(guard); return; }
    if (getComputedStyle(sky).position === "fixed") { styled = true; unstyled = 0; }
    else if (styled && ++unstyled >= 3) { clearInterval(guard); teardown(); }
  }, 1000);
})();

// ---------- Contador anónimo de SrPictus ----------
// Una vez al día avisa de que este tema se está usando, con un número aleatorio generado en este ordenador. Nada
// más: ni IP guardada, ni cuenta, ni canciones. Sirve para saber cuántas personas lo usan. Se desactiva en el menú del
// perfil ("Anonymous usage stats") o con localStorage "srpictus:nocount" = "1"
(function srpictusCount(item, menu) {
  try {
    const ls = window.localStorage, day = new Date().toISOString().slice(0, 10), key = "srpictus:count:" + item;
    // (la opción del menú sale una sola vez aunque haya varios temas o extensiones: es la misma para todo)
    if (menu) (function addMenu() {
      if (window.__srpictusCountMenu) return;
      if (!window.Spicetify?.Menu?.Item) { window.setTimeout(addMenu, 1000); return; }
      window.__srpictusCountMenu = true;
      try { new Spicetify.Menu.Item((document.documentElement.lang || navigator.language || "en").startsWith("es") ? "Estadísticas de uso anónimas" : "Anonymous usage stats", ls.getItem("srpictus:nocount") !== "1", (it) => { const on = ls.getItem("srpictus:nocount") === "1"; ls.setItem("srpictus:nocount", on ? "0" : "1"); it.setState(on); }, '<path d="M1 9h3.5v6H1zM6.25 1h3.5v14h-3.5zM11.5 5.5H15V15h-3.5z"/>').register(); } catch {}
    })();
    if (ls.getItem("srpictus:nocount") === "1" || ls.getItem(key) === day) return;
    let uid = ls.getItem("srpictus:uid");
    if (!uid) { uid = crypto.randomUUID(); ls.setItem("srpictus:uid", uid); }
    fetch("https://srpictus-contador.davsevb19.workers.dev/p", { method: "POST", body: JSON.stringify({ i: item, u: uid }), keepalive: true })
      .then((r) => { if (r.ok) ls.setItem(key, day); }).catch(() => {});
  } catch {}
})("vice-sunset", true);

// ---------- Aviso de la estrella ----------
// Tras 3 días de uso pide, UNA sola vez, una estrella en GitHub. Se queda hasta que se cierra. Es el mismo para todos mis temas y
// extensiones: comparten la cuenta de días, así que quien use varios lo ve una vez en total. No envía nada.
(function srpictusStar(item, name, color, isTheme) {
  try {
    const ls = window.localStorage, DONE = "srpictus:star", DAYS = "srpictus:days";
    if (ls.getItem(DONE)) return;
    // Si hay varios instalados, el aviso habla del tema
    const shared = window.__srpictusStar, me = { item, name, color, isTheme };
    if (shared) { if (isTheme && !shared.who.isTheme) shared.who = me; return; }
    const state = window.__srpictusStar = { who: me }, born = Date.now();
    const timer = window.setInterval(() => {
      try {
        if (ls.getItem(DONE)) return window.clearInterval(timer);
        const today = new Date().toISOString().slice(0, 10), [n, last] = (ls.getItem(DAYS) || "0:").split(":");
        const days = (+n || 0) + (last === today ? 0 : 1);
        if (last !== today) ls.setItem(DAYS, days + ":" + today);
        // Nunca al arrancar, ni con Spotify tapado, ni encima de la pantalla completa o de una ventana abierta
        if (days <= 3 || Date.now() - born < 60000 || document.hidden || !document.hasFocus() || document.fullscreenElement) return;
        // (Spotify guarda ventanas escondidas en la página: solo cuentan las que se ven)
        if ([...document.querySelectorAll(".Root__cinema-view > *, #SpicyLyricsPage.Fullscreen, [role=dialog], .GenericModal")].some((e) => e.offsetWidth && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }))) return;
        window.clearInterval(timer);
        ls.setItem(DONE, today);
        show(state.who);
      } catch {}
    }, 5000);
  } catch {}

  function show(w) {
    const es = (document.documentElement.lang || navigator.language || "en").toLowerCase().startsWith("es");
    const T = es
      ? { t: `¿Te gusta ${w.name}?`, p: "Dale una estrella en GitHub: es gratis y me ayuda muchísimo.", b: "Dar estrella", x: "Cerrar" }
      : { t: `Enjoying ${w.name}?`, p: "Give it a star on GitHub: it's free and it helps me a lot.", b: "Give it a star", x: "Close" };
    const STAR = '<path d="M8 .7l2.25 4.7 5.05.7-3.68 3.6.9 5.2L8 12.4l-4.52 2.5.9-5.2L.7 6.1l5.05-.7z"/>';
    const host = document.createElement("div");
    host.id = "srpictus-star";
    // Va aislado: ni el tema le cambia el estilo ni él cambia nada del tema
    const bar = document.querySelector(".Root__now-playing-bar")?.getBoundingClientRect();
    const bottom = bar && bar.height && bar.top > innerHeight / 2 ? innerHeight - bar.top + 20 : 110;
    host.style.cssText = `all:initial;position:fixed;z-index:9990;left:50%;bottom:${Math.round(bottom)}px;transform:translateX(-50%)`;
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      .card{position:relative;display:flex;align-items:center;gap:26px;box-sizing:border-box;width:min(680px,calc(100vw - 32px));padding:18px 30px 18px 18px;border-radius:18px;color:#fff;background:${w.color};box-shadow:0 18px 60px rgba(0,0,0,.5);font-family:var(--encore-body-font-stack,sans-serif);font-synthesis:none;animation:in .55s cubic-bezier(.2,1.2,.3,1) both}
      .card.out{animation:out .3s ease-in forwards}
      img{flex:none;width:168px;height:168px;border-radius:10px;object-fit:cover}
      .t{margin:0 28px 8px 0;font:700 34px/1.12 var(--encore-title-font-stack,var(--encore-body-font-stack,sans-serif));text-wrap:balance}
      p{margin:0 0 18px;font-size:17px;line-height:1.4;text-wrap:pretty}
      a{display:inline-flex;align-items:center;gap:10px;padding:12px 24px 12px 18px;border-radius:99px;background:#ffd23f;color:#1c1500;font-size:18px;font-weight:700;line-height:1.2;text-decoration:none}
      a:hover{background:#ffdf70}
      a svg{width:24px;height:24px;fill:currentColor;animation:star .8s .5s cubic-bezier(.2,1.4,.4,1) both}
      button{position:absolute;top:10px;right:10px;width:36px;height:36px;padding:10px;border:0;border-radius:50%;background:none;color:inherit;cursor:pointer}
      button:hover{background:rgba(255,255,255,.16)}
      button svg{display:block;width:16px;height:16px;stroke:currentColor;stroke-width:2;stroke-linecap:round}
      a:focus-visible,button:focus-visible{outline:3px solid #fff;outline-offset:2px}
      @media (max-width:560px){img{width:96px;height:96px}.card{gap:16px}.t{font-size:25px}p{font-size:15px}}
      @keyframes in{from{opacity:0;transform:translateY(60px)}}
      @keyframes out{to{opacity:0;transform:translateY(40px)}}
      @keyframes star{from{transform:rotate(-216deg) scale(.2)}}
      @media (prefers-reduced-motion:reduce){.card,.card.out,a svg{animation-duration:.01s}}
    </style>
    <div class="card" role="region"><img alt=""><div><div class="t"></div><p></p><a target="_blank" rel="noopener noreferrer" href="https://github.com/SrPictus/Pic-studio"><svg viewBox="0 0 16 16" aria-hidden="true">${STAR}</svg><span></span></a></div><button type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg></button></div>`;
    const $ = (q) => root.querySelector(q), card = $(".card"), img = $("img");
    card.setAttribute("aria-label", T.t); $(".t").textContent = T.t; $("p").textContent = T.p; $("a span").textContent = T.b; $("button").setAttribute("aria-label", T.x);
    let closed = false;
    const close = () => { if (closed) return; closed = true; document.removeEventListener("fullscreenchange", full); card.classList.add("out"); window.setTimeout(() => host.remove(), 320); };
    // Solo se quita con la X (o al dar la estrella). En pantalla completa se esconde y luego vuelve
    const full = () => { host.style.display = document.fullscreenElement ? "none" : "block"; };
    document.addEventListener("fullscreenchange", full);
    $("button").onclick = close; $("a").addEventListener("click", () => window.setTimeout(close, 200));
    let put = false;
    const go = () => { if (!put) { put = true; full(); document.body.append(host); } };
    img.onload = go; img.onerror = () => { img.remove(); go(); };
    img.src = "https://cdn.jsdelivr.net/gh/SrPictus/Pic-studio@main/star/" + w.item + ".webp";
    window.setTimeout(go, 6000);
  }
})("vice-sunset", "Vice Sunset", "#7a2a78", true);

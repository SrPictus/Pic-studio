// Scene: Spotify como un collage scene de los 2000. Detrás, trozos rasgados de fotos de leopardo, cebra y purpurina
// teñidos con los colores del tema; encima, montones de pegatinas (logos e iconos de la época) que se mueven a saltos,
// como en stop-motion: unas 2 veces por segundo cada una gira un poco sobre sí misma a un lado o al otro (nunca más de
// 70°, nunca una vuelta). Con la música se mueven más; en pausa quedan casi quietas. Las imágenes van en assets/
(function scene() {
  // (la dirección de este archivo, para cargar las imágenes de su misma carpeta)
  const SRC = document.currentScript?.src || "";
  (function start() {
  if (!window.Spicetify?.Player?.addEventListener || !document.body) { setTimeout(start, 300); return; }
  const ASSETS = (/\/theme\.js/.test(SRC) ? SRC.replace(/theme\.js.*$/, "") : "https://cdn.jsdelivr.net/gh/SrPictus/Pic-studio@main/themes/scene/") + "assets/";
  const P = Spicetify.Player;
  const root = document.documentElement;
  const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let moving = read("scene:move", "1") !== "0";
  // Al quitar el tema en Marketplace se va su CSS pero este código sigue vivo hasta reiniciar Spotify: todo lo que
  // se repite pasa por aquí para poder pararlo y deshacerlo (ver "Limpieza" al final)
  let alive = true;
  const timers = [], observers = [], menuItems = [];
  const every = (fn, ms) => timers.push(setInterval(() => { if (alive) fn(); }, ms));
  const watch = (target, opts, fn) => { const o = new MutationObserver(() => { if (alive) fn(); }); o.observe(target, opts); observers.push(o); };

  // ---------- Colores del esquema (los pone Marketplace como --spice-sc-*) ----------
  let C = {};
  function readColors() {
    const cs = getComputedStyle(root);
    const hex = (n, d) => { const v = cs.getPropertyValue(n).trim(); return /^#[0-9a-f]{3,8}$/i.test(v) ? v : d; };
    C = { a: hex("--spice-sc-a", "#ff2fa8"), b: hex("--spice-sc-b", "#8cff2f"), deep: hex("--spice-sc-deep", "#1a0620"), light: hex("--spice-sc-light", "#ffd3ef"), white: "#ffffff" };
    return C.a + C.b + C.deep + C.light;
  }
  const rgbOf = (h) => { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map((c) => c + c).join(""); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (h1, h2, t) => { const a = rgbOf(h1), b = rgbOf(h2); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`; };
  const alpha = (h, a) => `rgba(${rgbOf(h).join(",")},${a})`;
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const R = (a, b) => a + rnd() * (b - a);

  // ---------- Las pegatinas ----------
  // [archivo, tratamiento, tamaño relativo]. Tratamiento: "" tal cual · "tint:x" toda del color x · "glitter:x" rellena
  // de purpurina de verdad teñida del color x. Colores: a (rosa), b (verde), light, deep, white
  const LIST = [
    ["monster.webp", "", 1.75], ["korn.svg", "tint:b", 1.15], ["linkinpark.svg", "tint:b", 1.05], ["mcr.svg", "tint:a", 1.7], ["paramore.svg", "tint:b", 1.75],
    ["juicy.svg", "tint:a", 1.8], ["victoria.png", "", 1.45], ["playboy.svg", "tint:deep", 1.6], ["myspace.svg", "tint:a", 1.6], ["msn.png", "", 0.95],
    ["limewire.svg", "", 0.9], ["winamp.svg", "", 1.6], ["roblox.svg", "", 1.65], ["spotify.svg", "", 0.75], ["creeper.svg", "", 0.8],
    ["plumbob.svg", "", 0.95], ["awesome.svg", "", 0.95],
    // memes y personajes OG
    ["troll.webp", "", 1.05], ["trolldeal.webp", "", 1.1], ["rage.webp", "", 0.95], ["troll2.webp", "", 0.95], ["nyan.webp", "", 1.05],
    ["gir.webp", "", 1.15], ["girdog.webp", "", 1.1], ["domo.webp", "", 1], ["grumpy.webp", "", 1.15], ["lolcat.webp", "", 1.2],
    ["lolcat2.webp", "", 1.1], ["hellokitty.webp", "", 1.05], ["hellokitty2.webp", "", 0.95], ["kittyballoon.webp", "", 1], ["kittyblue.webp", "", 0.95],
    ["kittyface.webp", "", 1], ["kittylogo.webp", "", 1.05], ["pikachu.webp", "", 0.95], ["spongebob.webp", "", 0.95], ["steve.webp", "", 0.9],
    ["pacghost.webp", "", 0.75], ["pacghost2.webp", "", 0.75], ["panda.webp", "", 0.9], ["smiley.webp", "", 0.75], ["miku.webp", "", 1.35],
    ["blingee.webp", "", 1.4], ["ghost.webp", "", 0.8],
    // cosas de la época
    ["ipod.webp", "", 0.95], ["ipodnano.webp", "", 0.7], ["dslite.webp", "", 0.95], ["gameboy.webp", "", 0.95], ["gbc.webp", "", 0.8],
    ["gbpink.webp", "", 0.7], ["gbmicro.webp", "", 0.85], ["cassette.webp", "", 0.95], ["vhs.webp", "", 1], ["cd.webp", "", 0.8],
    ["vinyl.webp", "", 0.8], ["tv.webp", "", 0.9], ["headphones.webp", "", 0.9], ["mic.webp", "", 0.85], ["guitar.webp", "", 1.35],
    ["converse.webp", "", 1.05], ["converseblue.webp", "", 1], ["skateboard.webp", "", 1.25], ["chain.webp", "", 0.95],
    // dulce y escalofriante
    ["skullbones.webp", "", 0.95], ["skullbones.webp", "dye:a", 0.9], ["skullcartoon.webp", "", 0.85], ["skullbones2.webp", "dye:b", 0.9], ["skullcute.webp", "", 0.8],
    ["sugarskull.webp", "", 0.9], ["zipheart.webp", "", 0.9], ["heart.webp", "glitter:a", 0.85], ["pinkheart.webp", "", 0.8], ["purpleheart.webp", "glitter:light", 0.8],
    ["hearts.webp", "", 0.85], ["stars.webp", "", 1], ["starsoutline.webp", "", 0.9], ["lightning.webp", "glitter:b", 0.85], ["diamond.webp", "", 0.8],
    ["crown.webp", "glitter:light", 0.85], ["bow.webp", "glitter:a", 0.85], ["butterfly.webp", "", 0.95], ["rainbow.webp", "", 1.1], ["rainbowflag.webp", "", 0.9],
    ["lollipop.webp", "", 0.8], ["lollipopheart.webp", "", 0.8], ["cherry.webp", "", 0.75], ["donut.webp", "", 0.75], ["gummyfrog.webp", "", 0.7],
    ["pacifier.webp", "", 0.7], ["teddy.webp", "", 0.95], ["teddy2.webp", "dye:a", 0.9], ["tongue.webp", "", 0.8], ["kiss.webp", "", 0.75],
    ["dice.webp", "", 0.65], ["frog.webp", "", 0.8], ["bat.webp", "dye:a", 0.8], ["blackcat.webp", "", 0.9],
    // textos con purpurina (la purpurina es la foto de verdad)
    ["txt:RAWR XD", "glitter:a", 1.5], ["txt:EMO", "glitter:b", 1.1], ["txt:xD", "glitter:light", 0.9], ["txt:<3", "glitter:a", 0.85],
    ["txt:dumb emo kid", "glitter:b", 1.7], ["txt:scene queen", "glitter:a", 1.6], ["txt:OMG!!", "glitter:light", 1.1],
    ["box:i drink glitter glue :)", "", 1.6], ["box:rawr means i love u", "", 1.6], ["box:add me on myspace", "", 1.5],
  ];
  const imgs = new Map(), tex = {};
  // carga una imagen; a los SVG se les pone tamaño (muchos solo traen viewBox y el navegador no sabría su proporción)
  async function load(file) {
    if (imgs.has(file)) return imgs.get(file);
    const p = (async () => {
      try {
        if (/^(txt|box):/.test(file)) return await textArt(file);
        let url = ASSETS + (file.includes("/") || /^(glitter|leopard|zebra)\./.test(file) ? file : "stickers/" + file);
        if (file.endsWith(".svg")) {
          let svg = await (await fetch(url)).text();
          const vb = svg.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
          if (vb) { const k = 512 / Math.max(+vb[1], +vb[2]); svg = svg.replace(/<svg\b([^>]*)>/i, (m, at) => `<svg${at.replace(/\s(width|height)\s*=\s*["'][^"']*["']/gi, "")} width="${+vb[1] * k}" height="${+vb[2] * k}">`); }
          url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        }
        // onload y no decode(): con Spotify minimizado decode() no termina nunca
        const img = new Image(); img.crossOrigin = "anonymous";
        await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
        return img;
      } catch { return null; }
    })();
    imgs.set(file, p);
    return p;
  }
  // Textos: "txt:" letras gordas (se rellenan de purpurina con el tratamiento glitter); "box:" cartelito blanco de chat
  async function textArt(file) {
    const box = file.startsWith("box:"), text = file.slice(4);
    const font = box ? '700 54px "Comic Sans MS", "Comic Neue", cursive' : '120px Bungee, Impact, sans-serif';
    if (!box) await document.fonts.load('120px Bungee').catch(() => {});
    const c = document.createElement("canvas"), x = c.getContext("2d"); x.font = font;
    const lines = box && text.length > 14 ? (() => { const w = text.split(" "), m = Math.ceil(w.length / 2); return [w.slice(0, m).join(" "), w.slice(m).join(" ")]; })() : [text];
    const lh = box ? 64 : 130, tw = Math.max(...lines.map((l) => x.measureText(l).width));
    const padX = box ? 34 : 6, padY = box ? 26 : 4;
    c.width = Math.ceil(tw + padX * 2); c.height = Math.ceil(lines.length * lh + padY * 2);
    x.font = font; x.textBaseline = "middle"; x.textAlign = "center";
    if (box) {
      x.fillStyle = "#fff"; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 18); x.fill();
      x.fillStyle = mix(C.deep, "#000", 0.2);
    } else x.fillStyle = "#fff";
    lines.forEach((l, i) => x.fillText(l, c.width / 2, padY + lh * (i + 0.5)));
    return c;
  }
  // la purpurina de la foto, en el color pedido (conserva los brillos de la foto)
  const glitterCache = new Map();
  function glitterOf(col) {
    if (glitterCache.has(col)) return glitterCache.get(col);
    const src = tex.glitter, c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
    const x = c.getContext("2d"); x.filter = "grayscale(1) contrast(1.35) brightness(1.15)"; x.drawImage(src, 0, 0); x.filter = "none";
    x.globalCompositeOperation = "color"; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = "soft-light"; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    glitterCache.set(col, c); return c;
  }
  // una foto teñida: lo claro toma el color, lo oscuro sigue oscuro (leopardo y cebra rosas o verdes)
  function tinted(img, col) {
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d");
    x.filter = "grayscale(1) contrast(1.25) brightness(1.2)"; x.drawImage(img, 0, 0); x.filter = "none";
    if (col) { x.globalCompositeOperation = "multiply"; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); }
    return c;
  }

  // Pegatina: la imagen (con su tratamiento), el borde blanco de pegatina recortada y una sombra. Se pinta una vez
  function makeSticker(img, treat, size) {
    const dpr = Math.min(2, devicePixelRatio || 1), k = size / Math.max(img.width, img.height);
    const w = img.width * k, h = img.height * k, pad = Math.round(size * 0.14), W = w + pad * 2, H = h + pad * 2;
    const pw = Math.ceil(W * dpr), ph = Math.ceil(H * dpr);
    const art = document.createElement("canvas"); art.width = pw; art.height = ph;
    const a = art.getContext("2d"); a.scale(dpr, dpr); a.drawImage(img, pad, pad, w, h);
    const [mode, cname] = treat.split(":"), col = C[cname] || cname;
    if (mode === "tint") { a.globalCompositeOperation = "source-in"; a.fillStyle = col; a.fillRect(0, 0, W, H); }
    // "dye": cambia el color pero conserva el dibujo (ojos, sombras): se pasa a gris, se tiñe y se recorta a su forma
    if (mode === "dye") {
      a.clearRect(0, 0, W, H); a.filter = "grayscale(1) brightness(1.15) contrast(1.1)"; a.drawImage(img, pad, pad, w, h); a.filter = "none";
      a.globalCompositeOperation = "color"; a.fillStyle = col; a.fillRect(0, 0, W, H);
      a.globalCompositeOperation = "destination-in"; a.drawImage(img, pad, pad, w, h);
    }
    if (mode === "glitter") {
      a.globalCompositeOperation = "source-in"; const gp = a.createPattern(glitterOf(col), "repeat"); gp.setTransform(new DOMMatrix().scale(0.32)); a.fillStyle = gp; a.fillRect(0, 0, W, H);
      // un poco del dibujo original encima, para que no se pierdan sus formas
      a.globalCompositeOperation = "source-atop"; a.globalAlpha = 0.28; a.filter = "grayscale(1)"; a.drawImage(img, pad, pad, w, h); a.filter = "none"; a.globalAlpha = 1;
    }
    a.globalCompositeOperation = "source-over";
    const sil = document.createElement("canvas"); sil.width = pw; sil.height = ph; const s = sil.getContext("2d");
    const bw = Math.max(2.5, size * 0.045) * dpr;
    for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2; s.drawImage(art, Math.cos(an) * bw, Math.sin(an) * bw); }
    s.globalCompositeOperation = "source-in"; s.fillStyle = "#fff"; s.fillRect(0, 0, pw, ph);
    const out = document.createElement("canvas"); out.width = pw; out.height = ph; const o = out.getContext("2d");
    o.shadowColor = "rgba(0,0,0,.5)"; o.shadowBlur = size * 0.06 * dpr; o.shadowOffsetY = size * 0.03 * dpr;
    o.drawImage(sil, 0, 0); o.shadowColor = "transparent"; o.drawImage(art, 0, 0);
    out.style.width = W + "px"; out.style.height = H + "px";
    return out;
  }

  // ---------- Capas ----------
  const base = document.createElement("canvas"); base.className = "sc-base"; document.body.prepend(base);
  const layer = document.createElement("div"); layer.className = "sc-stickers"; base.after(layer);
  let stickers = [];
  const deck = () => { const list = LIST.slice(); for (let i = list.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [list[i], list[j]] = [list[j], list[i]]; } return list; };
  // (las imágenes ya están cargadas cuando se llama: aquí todo es inmediato)
  const loaded = new Map();
  function addSticker(parent, item, size, left, top, unit = "px") {
    const img = loaded.get(item[0]); if (!img) return null;
    const el = makeSticker(img, item[1], size * item[2]); el.className = "sc-sticker"; el.dataset.f = item[0];
    const fw = parseFloat(el.style.width), fh = parseFloat(el.style.height);
    el.style.left = unit === "%" ? `calc(${left}% - ${fw / 2}px)` : left - fw / 2 + "px";
    el.style.top = unit === "%" ? `calc(${top}% - ${fh / 2}px)` : top - fh / 2 + "px";
    const s = { el, base: R(-14, 14), amp: R(18, 56) };
    pose(s); parent.append(el); stickers.push(s);
    return s;
  }
  // un trozo de papel rasgado: un rectángulo con los bordes en dientes irregulares
  function tornRect(w, h, jag) {
    const p = new Path2D(), pts = [];
    const edge = (x0, y0, x1, y1, nx, ny) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / 9)); for (let i = 0; i < n; i++) { const t = i / n, j = R(-jag, jag); pts.push([x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j]); } };
    edge(-w / 2, -h / 2, w / 2, -h / 2, 0, 1); edge(w / 2, -h / 2, w / 2, h / 2, 1, 0); edge(w / 2, h / 2, -w / 2, h / 2, 0, 1); edge(-w / 2, h / 2, -w / 2, -h / 2, 1, 0);
    pts.forEach(([a, b], i) => (i ? p.lineTo(a, b) : p.moveTo(a, b))); p.closePath();
    return p;
  }
  // el collage de fondo: trozos rasgados de las fotos (leopardo, cebra, purpurina) teñidas, que se solapan. Se pinta
  // una sola vez (y otra si cambia el tamaño de la ventana o el esquema de colores)
  function paintBase() {
    const S = 0.75, W = Math.max(1, Math.round(innerWidth * S)), H = Math.max(1, Math.round(innerHeight * S));
    base.width = W; base.height = H; const x = base.getContext("2d");
    seed = 17;
    x.fillStyle = C.deep; x.fillRect(0, 0, W, H);
    if (!tex.glitter) return;
    // (estampados pequeños: grandes se veían como franjas vacías)
    const fills = [
      [tinted(tex.leopard, C.a), 0.55], [tinted(tex.zebra, C.b), 0.3], [glitterOf(C.a), 0.5], [tex.leopard, 0.55], [tinted(tex.zebra, C.a), 0.3], [glitterOf(C.b), 0.5],
      ["checker", 0], [tinted(tex.leopard, C.b), 0.55], [glitterOf(C.light), 0.5], [tinted(tex.zebra, C.light), 0.3], [glitterOf(mix(C.deep, "#ffffff", 0.18)), 0.5],
    ];
    const cols = 6, rows = 4, cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r]);
    for (let i = 0; i < 10; i++) cells.push([rnd() * cols, rnd() * rows]);
    cells.forEach(([c, r], i) => {
      const [fill, sc] = fills[i % fills.length];
      const cx = (c + R(0.15, 0.85)) * (W / cols), cy = (r + R(0.15, 0.85)) * (H / rows);
      const pw = (W / cols) * R(1.2, 1.9), ph = (H / rows) * R(1.2, 1.9);
      const path = tornRect(pw, ph, 5);
      x.save(); x.translate(cx, cy); x.rotate(R(-0.4, 0.4));
      x.shadowColor = "rgba(0,0,0,.5)"; x.shadowBlur = 16; x.fillStyle = "#fff"; x.fill(path); x.shadowColor = "transparent";
      if (rnd() < 0.5) x.scale(0.985, 0.98); // (a veces queda un filito blanco de papel)
      x.clip(path);
      if (fill === "checker") {
        const s = 16; x.fillStyle = C.deep; x.fillRect(-pw / 2, -ph / 2, pw, ph); x.fillStyle = C.a;
        for (let i2 = 0; i2 * s < pw; i2++) for (let j = 0; j * s < ph; j++) if ((i2 + j) % 2) x.fillRect(-pw / 2 + i2 * s, -ph / 2 + j * s, s, s);
      } else {
        const pat = x.createPattern(fill, "repeat"); pat.setTransform(new DOMMatrix().scale(sc)); x.fillStyle = pat; x.fillRect(-pw / 2, -ph / 2, pw, ph);
      }
      x.restore();
    });
    // un velo oscuro muy suave para que lo de encima se lea un poco mejor
    x.fillStyle = alpha(C.deep, 0.12); x.fillRect(0, 0, W, H);
    // y encima, un montón de fotos y logos pegados que no se mueven, para que no quede ningún hueco
    if (!loaded.size) return;
    const d = deck(); let k = 0;
    const cw = 150, ch = 140;
    for (let r = 0; r * ch < innerHeight + ch; r++) for (let c = 0; c * cw < innerWidth + cw; c++) {
      const item = d[k++ % d.length], img = loaded.get(item[0]); if (!img) continue;
      const el = makeSticker(img, item[1], R(70, 140) * item[2]);
      const w = parseFloat(el.style.width) * S, h = parseFloat(el.style.height) * S;
      x.save(); x.translate((c + R(0.1, 0.9)) * cw * S, (r + R(0.1, 0.9)) * ch * S); x.rotate(R(-0.7, 0.7)); x.drawImage(el, -w / 2, -h / 2, w, h); x.restore();
    }
  }
  // pegatinas de fondo repartidas por toda la ventana, unas grandes y otras pequeñas
  function buildBack() {
    stickers = stickers.filter((s) => !layer.contains(s.el)); layer.textContent = "";
    seed = 29;
    const d = deck(); let k = 0;
    const cw = 200, ch = 190, cols = Math.ceil(innerWidth / cw), rows = Math.ceil(innerHeight / ch);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (rnd() < 0.08) continue;
      const size = rnd() < 0.2 ? R(170, 230) : R(90, 150);
      addSticker(layer, d[k++ % d.length], size, (c + R(0.15, 0.85)) * cw, (r + R(0.15, 0.85)) * ch);
    }
  }

  // ---------- Movimiento a saltos (2 por segundo) ----------
  function pose(s) {
    const ang = Math.max(-70, Math.min(70, s.base + (Math.random() * 2 - 1) * s.amp));
    const sc = Math.random() < 0.2 ? 1 + Math.random() * 0.12 : 1;
    s.el.style.transform = `rotate(${ang.toFixed(1)}deg) scale(${sc.toFixed(2)})`;
  }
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
  let energy = 0, lastBeat = -1;
  function tick() {
    if (document.hidden) return;
    try {
      const playing = P.isPlaying?.() ?? !P.data?.isPaused;
      let target = 0, beats = 0;
      if (playing) {
        const an = analysis(P.data?.item?.uri), pos = P.getProgress?.() ?? 0;
        if (an) {
          const i = before(an.segs, pos, (s) => s[0]);
          if (i >= 0) target = Math.min(1, Math.max(0, (an.segs[i][1] + 28) / 24));
          const b = before(an.beats, pos, (v) => v);
          if (b >= 0 && b !== lastBeat) { beats = lastBeat >= 0 ? Math.min(3, Math.max(0, b - lastBeat)) : 1; lastBeat = b; }
        } else target = 0.45;
      }
      energy += (target - energy) * 0.5;
      if (!moving || calm) return;
      // "loco con calma": con la música se mueve mucho, con cada golpe más; en pausa casi nada
      const p = playing ? Math.min(0.85, 0.2 + energy * 0.45 + beats * 0.08) : 0.03;
      stickers = stickers.filter((s) => s.el.isConnected);
      for (const s of stickers) if (Math.random() < p) pose(s);
    } catch (err) { console.warn("[Scene]", err); }
  }
  every(tick, 500);

  // ---------- Globitos de ayuda del reproductor ----------
  // Cada globito recalcula media ventana al montarse: solo sale si el ratón se queda quieto medio segundo
  const PLAYER_BUTTON = '[data-testid="now-playing-bar"] button';
  let tooltipTimer = 0, replayingTooltip = false;
  window.addEventListener("mouseout", (event) => {
    if (!alive || replayingTooltip) return;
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

  // ---------- Letras de Spicy Lyrics en los colores del tema ----------
  const splitSel = (s) => { const out = []; let depth = 0, cur = ""; for (const ch of s) { if (ch === "(") depth++; if (ch === ")") depth--; if (ch === "," && !depth) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out; };
  let tintEl = null, tintSig = "";
  function tintSpicy() {
    const A = rgbOf(C.a).join(","), Bc = mix(C.b, "#ffffff", 0.35).replace(/rgb\(|\)/g, "");
    const TINT = [
      [/rgba\(255,\s*255,\s*255,\s*var\(--gradient-alpha\)\)/g, `rgba(${A},var(--gradient-alpha))`],
      [/rgba\(255,\s*255,\s*255,\s*var\(--gradient-alpha-end\)\)/g, `rgba(${Bc},var(--gradient-alpha-end))`],
      [/rgba\(255,\s*255,\s*255,\s*var\(--SLR_SungAlpha\)/g, `rgba(${A},var(--SLR_SungAlpha)`],
      [/rgba\(255,\s*255,\s*255,\s*(calc\()?var\(--text-shadow-opacity\)/g, (m, c) => `rgba(${A},${c || ""}var(--text-shadow-opacity)`],
    ];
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
    if (!tintEl) { tintEl = document.createElement("style"); tintEl.id = "sc-spicy-tint"; }
    tintEl.textContent = css;
    document.head.append(tintEl);
  }
  let tintTimer = 0;
  watch(document.head, { childList: true }, () => { clearTimeout(tintTimer); tintTimer = setTimeout(() => { if (alive) tintSpicy(); }, 400); });

  // ---------- Inicio: el saludo con un montón de pegatinas alrededor ----------
  const lang = (document.documentElement.lang || navigator.language || "en").slice(0, 2);
  const T = lang === "es"
    ? { m: "Buenos días", t: "Buenas tardes", n: "Buenas noches", now: "Sonando", idle: "Nada sonando" }
    : { m: "Good morning", t: "Good afternoon", n: "Good evening", now: "Now playing", idle: "Nothing playing" };
  const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let hero = null;
  // sitios de las pegatinas del inicio (en % del saludo): por los bordes, entre el texto y la portada, sin tapar nada
  const HERO_SPOTS = [[3, 14, 70], [16, 88, 64], [36, 10, 56], [47, 90, 76], [60, 18, 60], [62, 78, 84], [96, 12, 66], [97, 86, 72], [80, 4, 52], [30, 96, 50]];
  function renderHero() {
    const d = new Date(), h = d.getHours();
    hero.querySelector(".sc-hero-greet").textContent = h >= 5 && h < 12 ? T.m : h >= 12 && h < 20 ? T.t : T.n;
    hero.querySelector(".sc-hero-date").textContent = d.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
    const item = P.data?.item, meta = item?.metadata || {};
    const name = item?.name || meta.title;
    const artist = item?.artists?.map((a) => a.name).join(", ") || meta.artist_name || "";
    hero.querySelector(".sc-hero-now").innerHTML = name
      ? `<span>${T.now}</span>${escapeHtml(name)}<em>${escapeHtml(artist)}</em>`
      : `<span>${T.idle}</span>`;
    const img = meta.image_xlarge_url || meta.image_large_url || meta.image_url || "";
    const url = img.startsWith("spotify:image:") ? `https://i.scdn.co/image/${img.split(":").pop()}` : img;
    const cover = hero.querySelector(".sc-cover img");
    if (url && cover.getAttribute("src") !== url) cover.src = url;
    hero.classList.toggle("has-cover", !!url);
  }
  function heroStickers() {
    const box = hero.querySelector(".sc-hero-stickers"); box.textContent = "";
    seed = 41; const d = deck();
    HERO_SPOTS.forEach(([x, y, s], i) => addSticker(box, d[i % d.length], s, x, y, "%"));
  }
  function ensureHero() {
    const home = document.querySelector('[data-testid="home-page"]');
    if (!home) { hero = null; return; }
    if (hero && home.contains(hero)) return;
    hero = document.createElement("div");
    hero.className = "sc-hero";
    hero.innerHTML = `<div class="sc-hero-stickers"></div><div class="sc-hero-text"><div class="sc-hero-date"></div><h1 class="sc-hero-greet"></h1><div class="sc-hero-now"></div></div>
<div class="sc-cover" data-ce-home><img alt="" crossorigin="anonymous"></div>`;
    home.prepend(hero);
    renderHero();
    if (ready) heroStickers();
  }
  every(() => { if (hero?.isConnected) renderHero(); }, 15000);
  every(() => {
    const box = document.querySelector('#main-view .main-entityHeader-imageContainer[data-ce-page]');
    root.classList.toggle("sc-ce-cover", !!box && box.classList.contains("ce-playing"));
  }, 700);
  P.addEventListener("songchange", () => { if (alive && hero?.isConnected) renderHero(); });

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
          const x = c.getContext("2d"); x.filter = "blur(34px) saturate(1.5)";
          const s = Math.max(BW / img.width, BH / img.height) * 1.25;
          x.drawImage(img, (BW - img.width * s) / 2, (BH - img.height * s) / 2, img.width * s, img.height * s);
          x.filter = "none"; x.globalCompositeOperation = "multiply"; x.fillStyle = alpha(mix(C.a, C.deep, 0.4), 0.55); x.fillRect(0, 0, BW, BH);
          x.globalCompositeOperation = "source-over"; x.fillStyle = alpha(C.deep, 0.3); x.fillRect(0, 0, BW, BH);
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
    root.classList.toggle("sc-cover-big", !!url);
    header?.querySelector(".main-entityHeader-imageContainer")?.toggleAttribute("data-ce-page", !!url);
    let banner = header?.querySelector(":scope > .sc-banner");
    if (!url) { banner?.remove(); return; }
    if (banner?.dataset.url === url) return;
    if (!banner) { banner = document.createElement("div"); banner.className = "sc-banner"; banner.innerHTML = "<img alt=''>"; header.append(banner); }
    banner.dataset.url = url;
    paintBlur(url).then((src) => { if (banner.dataset.url === url && src) { banner.querySelector("img").src = src; banner.classList.add("ready"); } });
  }

  // (marca en <html> si está abierta la página de Spicy Lyrics, para no usar ":has()" en el CSS; agrupado para no
  // trabajar en cada cambio de la página)
  let domQueued = false;
  watch(document.body, { childList: true, subtree: true }, () => {
    if (domQueued) return; domQueued = true;
    setTimeout(() => {
      domQueued = false;
      if (!alive) return;
      try { ensureHero(); ensureBanner(); root.classList.toggle("sc-spicy", !!document.getElementById("SpicyLyricsPage")); root.classList.toggle("sc-lyr", !!document.querySelector('.Root__cinema-view [style*="--lyrics-color"]')); } catch (err) { console.warn("[Scene]", err); }
    }, 60);
  });

  // ---------- Biblioteca escondida que sale al acercar el ratón al borde izquierdo ----------
  // La abre una franja fija del borde y se cierra cuando el ratón lleva un momento fuera; al cerrarse suelta el foco
  // que hubiera dentro (con :focus-within se quedaba abierta tras pulsar un álbum)
  let hoverLib = read("scene:hoverlib", "1") !== "0";
  root.classList.toggle("sc-hover-lib", hoverLib);
  const libEdge = document.createElement("div");
  libEdge.className = "sc-lib-edge";
  document.body.append(libEdge);
  let libTimer = 0;
  const libCancel = () => { clearTimeout(libTimer); libTimer = 0; };
  const libOpen = () => { libCancel(); root.classList.add("sc-lib-open"); };
  const libClose = () => { if (!libTimer) libTimer = setTimeout(() => {
    libTimer = 0; root.classList.remove("sc-lib-open");
    const a = document.activeElement; if (a && a.closest?.("#Desktop_LeftSidebar_Id")) a.blur();
  }, 350); };
  libEdge.addEventListener("mouseenter", libOpen);
  document.addEventListener("mouseover", (e) => {
    if (!alive || !root.classList.contains("sc-lib-open")) return;
    if (e.target.closest?.("#Desktop_LeftSidebar_Id, .sc-lib-edge, [data-tippy-root], #context-menu")) libCancel();
    else libClose();
  }, { passive: true });
  root.addEventListener("mouseleave", libClose);
  let libKeys = false;
  addEventListener("keydown", () => { libKeys = true; }, { capture: true, passive: true });
  addEventListener("pointerdown", () => { libKeys = false; }, { capture: true, passive: true });
  document.addEventListener("focusin", (e) => {
    if (!alive || !libKeys || !root.classList.contains("sc-hover-lib")) return;
    if (e.target.closest?.("#Desktop_LeftSidebar_Id")) libOpen(); else if (root.classList.contains("sc-lib-open")) libClose();
  });

  try {
    menuItems.push(
      new Spicetify.Menu.Item((document.documentElement.lang || navigator.language || "en").startsWith("es") ? "Scene: pegatinas que se mueven" : "Scene: moving stickers", moving, (it) => { moving = !moving; write("scene:move", moving ? "1" : "0"); it.setState(moving); }, '<path d="M15.1 8.4A7.1 7.1 0 1 1 8.4.9c.3 4.3 2.7 7 6.7 7.5ZM4.8 10.3c1.3 1.7 3.5 2.1 5.3 1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 5.4h1.7v2.2H4.5z"/>'),
      new Spicetify.Menu.Item((document.documentElement.lang || navigator.language || "en").startsWith("es") ? "Scene: biblioteca escondida (sale al pasar el ratón)" : "Scene: hidden library (hover the edge to open it)", hoverLib, (it) => { hoverLib = !hoverLib; write("scene:hoverlib", hoverLib ? "1" : "0"); root.classList.toggle("sc-hover-lib", hoverLib); it.setState(hoverLib); }, '<path d="M1.75 2h12.5v12H1.75zM6 2v12M8.9 8h3.6M11 6.2 12.7 8 11 9.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
    );
    menuItems.forEach((it) => it.register());
  } catch {}

  // ---------- Arranque ----------
  // Primero se cargan las imágenes (de la carpeta assets del tema) y luego se monta todo
  let ready = false, colorSig = readColors();
  function rebuildAll() {
    try { glitterCache.clear(); paintBase(); buildBack(); if (hero?.isConnected) heroStickers(); tintSpicy(); } catch (err) { console.warn("[Scene]", err); }
  }
  paintBase();
  (async () => {
    const [g, l, z] = await Promise.all(["glitter.jpg", "leopard.jpg", "zebra.jpg"].map(load));
    if (g && l && z) Object.assign(tex, { glitter: g, leopard: l, zebra: z });
    const files = [...new Set(LIST.map((i) => i[0]))];
    await Promise.all(files.map(async (f) => { const img = await load(f); if (img) loaded.set(f, img); }));
    if (!alive) return;
    ready = true; rebuildAll(); ensureHero();
  })();
  let resizeTimer = 0;
  addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (alive && ready) { paintBase(); buildBack(); } }, 300); });
  // si se cambia de esquema de colores en Marketplace, se repinta todo con los colores nuevos
  every(() => { const s = readColors(); if (s !== colorSig) { colorSig = s; if (ready) rebuildAll(); } }, 3000);
  // Lo bajado en la página (hasta 600px) para que el oscurecido del panel suba con la lista. Pasado eso no cambia
  // nada, así que no se repinta al seguir bajando
  let scrollY = -1;
  const setScroll = (y) => { if (!alive) return; y = Math.min(600, Math.max(0, Math.round(y))); if (y === scrollY) return; scrollY = y; document.getElementById("main-view")?.style.setProperty("--sc-scroll", y + "px"); };
  document.addEventListener("scroll", (e) => {
    const t = e.target; if (t instanceof Element && t.closest("#main-view")) setScroll(t.scrollTop);
  }, { capture: true, passive: true });
  Spicetify.Platform?.History?.listen?.(() => setTimeout(() => {
    const s = document.querySelector("#main-view .main-view-container__scroll-node-child")?.parentElement; setScroll(s ? s.scrollTop : 0);
  }, 300));
  window.__scene = { tick, rebuild: rebuildAll, stickers: () => stickers.length, loaded: () => loaded.size, assets: ASSETS, teardown };

  // ---------- El tema se aparta de las zonas que cambia una extensión ----------
  // Si en una zona que el tema decora aparece algo que no es de Spotify ni del tema (un elemento con clase o id
  // propios, un lienzo o una máscara que apunta a la página, como la onda de Waveform Playback Bar), se pone
  // .sc-yield-<zona> y el CSS del tema deja esa zona a la extensión. Si se quita la extensión, vuelve el tema
  const SPOTIFY_CLASS = /^(main-|view-|e-\d|encore-|os-|x-|playback-|progress-|hidden-visually|Root|react-|ce-)|^[A-Za-z0-9_-]{20}$/;
  const YIELD_ZONES = { progress: '[data-testid="now-playing-bar"] .playback-bar' };
  const takenByExtension = (zone) => {
    for (const el of zone.querySelectorAll("*")) {
      if (el.id && !el.id.startsWith("sc-")) return true;
      if ([...el.classList].some((c) => !SPOTIFY_CLASS.test(c) && !c.startsWith("sc-"))) return true;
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
      if (zone) document.documentElement.classList.toggle(`sc-yield-${name}`, takenByExtension(zone));
    }
  };
  every(checkYield, 2000); checkYield();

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
    html.classList.remove("sc-bar-tight", "sc-bar-tighter");
    if (barRows(box) <= 2) return;
    html.classList.add("sc-bar-tight");
    if (barRows(box) > 2) html.classList.add("sc-bar-tighter");
  }
  let barQueued = false, barBox = null;
  const fitBarSoon = () => { if (barQueued) return; barQueued = true; requestAnimationFrame(() => { barQueued = false; if (alive) fitBar(); }); };
  { const ro = new ResizeObserver(() => { if (alive) fitBarSoon(); }); ro.observe(document.body); observers.push(ro); }
  let barObserver = null;
  every(() => {
    const box = document.querySelector(".main-nowPlayingBar-extraControls");
    if (box && box !== barBox) { barBox = box; barObserver?.disconnect(); barObserver = new MutationObserver(() => { if (alive) fitBarSoon(); }); barObserver.observe(box, { childList: true }); observers.push(barObserver); fitBarSoon(); }
  }, 2000);

  // ---------- Limpieza al quitar el tema ----------
  // Marketplace quita el user.css pero no puede parar este código: si el fondo deja de tener su estilo (que lo fija a
  // la ventana) es que se quitó el tema, y se borra todo lo que el tema añadió para no dejar el fondo suelto en la página
  function teardown() {
    if (!alive) return;
    alive = false;
    timers.forEach(clearInterval); observers.forEach((o) => o.disconnect());
    clearTimeout(tintTimer); clearTimeout(libTimer); clearTimeout(resizeTimer); clearTimeout(tooltipTimer);
    menuItems.forEach((it) => { try { it.deregister(); } catch {} });
    document.querySelectorAll(".sc-base, .sc-stickers, .sc-hero, .sc-banner, .sc-lib-edge, #sc-spicy-tint").forEach((el) => el.remove());
    document.querySelectorAll("[data-ce-page]").forEach((el) => el.removeAttribute("data-ce-page"));
    [...root.classList].filter((c) => c.startsWith("sc-")).forEach((c) => root.classList.remove(c));
    document.getElementById("main-view")?.style.removeProperty("--sc-scroll");
    delete window.__scene;
  }
  let styled = false, unstyled = 0;
  const guard = setInterval(() => {
    if (!alive) { clearInterval(guard); return; }
    if (getComputedStyle(base).position === "fixed") { styled = true; unstyled = 0; }
    else if (styled && ++unstyled >= 3) { clearInterval(guard); teardown(); }
  }, 1000);
  })();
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
})("scene", true);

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
})("scene", "Scene", "#a30f68", true);

// Animated Covers — by SrPictus
// Pone la portada animada del álbum en su página y en el panel de la canción que suena.
// Spotify no abre el formato de Apple en un vídeo normal, pero sí en su lector de videollamadas (WebRTC): se le pasa por ahí,
// se convierte una vez a un formato que sí abre, en un proceso aparte, y se guarda. Sin descargar nada más.
(function animatedCovers() {
  if (!Spicetify?.Platform?.History || !Spicetify.Player || !Spicetify.Playbar?.Button) { setTimeout(animatedCovers, 300); return; }
  if (window.__animatedCovers) return;
  window.__animatedCovers = { quitar };
  let dead = false;

  const RELAY = "https://srpictus-portadas.davsevb19.workers.dev/portadas";
  const CACHE = "animated-covers-v1", KEY = "animated-covers:";
  const MAX_SAVED = 30, SAVED_DAYS = 30, NONE_DAYS = 7, KNOWN_DAYS = 30, MAX_KNOWN = 1000, DAILY_AHEAD = 150, DAILY_SEEN = 400;
  // Tras borrarlo todo no se vuelve a guardar nada hasta reiniciar Spotify: así se puede desinstalar sin dejar restos
  let wiped = false;
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d; } catch { return d; } },
    set: (k, v) => { if (wiped && k !== "on" && k !== "big" && k !== "cine") return; try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} },
  };
  let on = store.get("on", true);
  const T = (Spicetify.Locale?.getLocale?.() || document.documentElement.lang || navigator.language || "en").toLowerCase().startsWith("es")
    ? { on: "Portadas animadas: activadas", off: "Portadas animadas: apagadas", grow: "Ver la portada grande", shrink: "Cerrar la portada grande", back: "Volver a la portada", cine: "Animated Covers: pantalla completa con la portada", wipe: "Animated Covers: borrar las portadas guardadas", wiped: "Portadas guardadas borradas. No se guardará ninguna más hasta que reinicies Spotify.", wipeFail: "No se han podido borrar las portadas guardadas.", broken: "Animated Covers no funciona en esta versión de Spotify." }
    : { on: "Animated covers: on", off: "Animated covers: off", grow: "Show the cover bigger", shrink: "Close the big cover", back: "Back to the cover", cine: "Animated Covers: cover full screen", wipe: "Animated Covers: delete saved covers", wiped: "Saved covers deleted. No more will be saved until you restart Spotify.", wipeFail: "The saved covers couldn't be deleted.", broken: "Animated Covers doesn't work on this version of Spotify." };

  const style = document.createElement("style");
  style.textContent = `
    .pa-host { position: relative; }
    .pa-video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; pointer-events: none; transition: opacity .4s ease; }
    .pa-video.is-on { opacity: var(--pa-op, 1); }
    .pa-under { clip-path: inset(50%) !important; }
    /* Portada de la barra de abajo: botón para verla grande, justo encima */
    .pa-grow { position: absolute; top: 4px; right: 4px; width: 24px; height: 24px; padding: 4px; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .75); color: #fff; opacity: 0; cursor: pointer; z-index: 5; transition: opacity .15s ease; }
    .pa-grow svg { display: block; }
    .pa-grow:focus-visible, :hover > .pa-grow { opacity: 1; }
    .pa-big { position: fixed; z-index: 50; overflow: hidden; border-radius: 8px; box-shadow: 0 12px 40px rgba(0, 0, 0, .55); transform-origin: 0 100%; animation: pa-big .25s ease; }
    .pa-big img { display: block; width: 100%; height: 100%; object-fit: cover; }
    .pa-big .pa-grow { top: 8px; right: 8px; width: 32px; height: 32px; padding: 8px; }
    @keyframes pa-big { from { opacity: 0; transform: scale(.3); } }
    /* Pantalla completa propia: la portada, enorme, se deshace por los bordes en sus propios colores, que se mueven con ella */
    .pa-cine { --lado: 800px; position: fixed; inset: 0; z-index: 60; overflow: hidden; background: #1c1c1e; color: #fff; opacity: 0; transition: opacity .45s ease; user-select: none; }
    .pa-cine.is-open { opacity: 1; }
    .pa-cine, .pa-cine * { font-family: -apple-system, "SF Pro Display", "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif !important; letter-spacing: normal; text-transform: none; }
    .pa-cine-bg, .pa-cine-near { position: absolute; inset: 0; width: 100%; height: 100%; }
    .pa-cine-art, .pa-cine-near { mask-composite: intersect; }
    .pa-cine-near { mask-image: linear-gradient(90deg, transparent calc(50% - var(--lado) * .6), #000 calc(50% - var(--lado) * .42), #000 calc(50% + var(--lado) * .42), transparent calc(50% + var(--lado) * .6)), linear-gradient(#000 calc(var(--lado) * .8), transparent calc(var(--lado) * 1.12)); }
    .pa-cine-art { position: absolute; top: 0; left: calc(50% - var(--lado) / 2); width: var(--lado); height: var(--lado); mask-image: linear-gradient(90deg, transparent 1%, rgba(0, 0, 0, .5) 9%, #000 20%, #000 80%, rgba(0, 0, 0, .5) 91%, transparent 99%), linear-gradient(#000 60%, rgba(0, 0, 0, .55) 80%, transparent 97%); }
    .pa-cine-art img, .pa-cine-ghost { display: block; width: 100%; height: 100%; object-fit: cover; }
    .pa-cine-ghost { position: absolute; inset: 0; z-index: 2; transition: opacity .8s ease; }
    .pa-cine-veil { position: absolute; inset: 0; background: linear-gradient(rgba(0, 0, 0, .12), rgba(0, 0, 0, .12) 50%, rgba(0, 0, 0, .75) 100%); opacity: .5; transition: opacity 1.2s ease; }
    .pa-cine-mid { position: absolute; bottom: 4.2vh; left: 50%; width: clamp(320px, 34vw, 700px); margin-left: calc(clamp(320px, 34vw, 700px) / -2); transition: transform .7s cubic-bezier(.3, .9, .3, 1); }
    .pa-cine-name div { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 1.3; }
    .pa-cine-name div:first-child { font-size: clamp(18px, 2.5vh, 34px); font-weight: 600; }
    .pa-cine-name div:last-child { font-size: clamp(16px, 2.2vh, 30px); font-weight: 400; color: rgba(255, 255, 255, .66); }
    .pa-cine-ctl { transition: opacity .5s ease; }
    .pa-cine-bar { position: relative; height: 24px; cursor: pointer; touch-action: none; }
    .pa-cine-bar i { position: absolute; left: 0; right: 0; top: 9px; height: 6px; border-radius: 3px; background: rgba(255, 255, 255, .26); overflow: hidden; transition: transform .2s ease; }
    .pa-cine-bar:hover i, .pa-cine-bar.is-drag i { transform: scaleY(1.7); }
    .pa-cine-bar b { position: absolute; inset: 0; border-radius: 3px; background: rgba(255, 255, 255, .85); transform: translateX(calc(var(--v, 0) * 100% - 100%)); }
    .pa-cine-seek { margin-top: 1.2vh; }
    .pa-cine-time { display: flex; justify-content: space-between; font-size: 13px; font-weight: 500; color: rgba(255, 255, 255, .6); font-variant-numeric: tabular-nums; }
    .pa-cine-row { display: flex; align-items: center; justify-content: space-between; margin-top: 1vh; }
    .pa-cine button { display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: none; color: #fff; cursor: pointer; transition: background .2s ease, transform .15s ease, opacity .2s ease; }
    .pa-cine button:hover { background: rgba(255, 255, 255, .14); }
    .pa-cine button:active { transform: scale(.9); }
    .pa-cine button:focus-visible, .pa-cine-bar:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    .pa-cine button:disabled { opacity: .3; pointer-events: none; }
    .pa-cine button svg { display: block; fill: currentColor; }
    .pa-cine-row button { width: 60px; height: 60px; }
    .pa-cine-row button.is-side { width: 44px; height: 44px; opacity: .6; }
    .pa-cine-row button.is-side.is-active { opacity: 1; }
    /* Cristal: sin desenfoque en vivo, porque lo de detrás ya está desenfocado */
    .pa-cine-top, .pa-cine-row button.is-side.is-active { background: linear-gradient(160deg, rgba(255, 255, 255, .26), rgba(255, 255, 255, .1) 45%, rgba(255, 255, 255, .16)); box-shadow: inset 0 1px 1px rgba(255, 255, 255, .45), inset 0 -1px 1px rgba(255, 255, 255, .16), 0 8px 24px rgba(0, 0, 0, .16); }
    .pa-cine-vol { display: flex; align-items: center; gap: 12px; margin-top: 1vh; color: rgba(255, 255, 255, .7); }
    .pa-cine-vol .pa-cine-bar { flex: 1; }
    .pa-cine-vol svg { fill: currentColor; flex: none; }
    .pa-cine-top { position: absolute; top: 22px; right: 22px; display: flex; gap: 2px; padding: 4px; border-radius: 24px; }
    .pa-cine-top button { width: 40px; height: 40px; }
    .pa-cine-top button.is-active { background: rgba(255, 255, 255, .22); }
    /* Sin mover el ratón se van los controles y la portada baja al centro */
    .pa-cine.is-idle { cursor: none; }
    .pa-cine.is-idle .pa-cine-ctl { opacity: 0; pointer-events: none; }
    .pa-cine.is-idle .pa-cine-mid { transform: translateY(var(--baja, 0)); }
    /* La misma portada deshecha, dentro de la pantalla completa de Spicy Lyrics: a un lado, y la letra al otro */
    .pa-spicy { --lado: 800px; position: absolute; inset: 0; overflow: hidden; pointer-events: none; background: #1c1c1e; opacity: 0; transition: opacity .6s ease; }
    .pa-spicy.is-open { opacity: 1; }
    .pa-spicy.is-left .pa-cine-art { left: 0; mask-image: linear-gradient(90deg, #000 52%, rgba(0, 0, 0, .55) 76%, transparent 97%), linear-gradient(#000 62%, rgba(0, 0, 0, .55) 82%, transparent 99%); }
    .pa-spicy.is-left .pa-cine-near { mask-image: linear-gradient(90deg, #000 calc(var(--lado) * .8), transparent calc(var(--lado) * 1.2)); }
    .pa-spicy.is-right .pa-cine-art { left: calc(100% - var(--lado)); mask-image: linear-gradient(270deg, #000 52%, rgba(0, 0, 0, .55) 76%, transparent 97%), linear-gradient(#000 62%, rgba(0, 0, 0, .55) 82%, transparent 99%); }
    .pa-spicy.is-right .pa-cine-near { mask-image: linear-gradient(270deg, #000 calc(var(--lado) * .8), transparent calc(var(--lado) * 1.2)); }
    .pa-spicy.is-left .pa-cine-veil { background: linear-gradient(90deg, transparent 20%, rgba(0, 0, 0, .66) 52%), linear-gradient(transparent 48%, rgba(0, 0, 0, .78) 86%); }
    .pa-spicy.is-right .pa-cine-veil { background: linear-gradient(270deg, transparent 20%, rgba(0, 0, 0, .66) 52%), linear-gradient(transparent 48%, rgba(0, 0, 0, .78) 86%); }
    /* Sus controles, centrados bajo la portada. Son hermanos de nuestra capa: al quitarla vuelven solos a su sitio */
    #SpicyLyricsPage .pa-spicy:is(.is-left, .is-right) ~ .NowBar > .CenteredView { translate: var(--pa-x, 0px) 0 !important; }
    :root:fullscreen #SpicyLyricsPage .pa-spicy:is(.is-left, .is-right) ~ .NowBar .MediaContent .ViewControls { left: 0 !important; right: 0 !important; width: fit-content !important; margin-inline: auto !important; }
    .pa-spicy-ext { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; transition: opacity .6s ease; }
    .pa-spicy-ext.is-on { opacity: 1; }
    .pa-back { position: fixed; top: 22px; right: 22px; z-index: 70; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; color: #fff; cursor: pointer; opacity: 0; pointer-events: none; transition: opacity .3s ease; background: linear-gradient(160deg, rgba(255, 255, 255, .26), rgba(255, 255, 255, .1) 45%, rgba(255, 255, 255, .16)); box-shadow: inset 0 1px 1px rgba(255, 255, 255, .45), 0 8px 24px rgba(0, 0, 0, .16); }
    .pa-back.is-on, .pa-back:focus-visible { opacity: 1; pointer-events: auto; }
    .pa-back svg { display: block; fill: currentColor; }
    @media (max-height: 620px) { .pa-cine-vol { display: none; } }
    @media (prefers-reduced-motion: reduce) { .pa-cine-mid { transition: none; } }`;
  document.head.append(style);

  /* ---------- Conversión, fuera del hilo de Spotify ---------- */
  function workerCode() {
    // Quita del vídeo la espera por fotogramas desordenados: el lector los suelta según llegan y se ordenan aquí
    function patchSps(n) {
      const r = [], O = []; let p = 8;
      for (let i = 0, z = 0; i < n.length; i++) { if (z >= 2 && n[i] === 3) { z = 0; continue; } z = n[i] ? 0 : z + 1; r.push(n[i]); }
      const bit = () => { const b = (r[p >> 3] >> (7 - (p & 7))) & 1; p++; O.push(b); return b; };
      const u = (k) => { let v = 0; while (k--) v = v * 2 + bit(); return v; };
      const ue = () => { let z = 0; while (!bit()) if (++z > 31) throw new Error("sps"); return 2 ** z - 1 + u(z); };
      const put = (v) => { const b = (v + 1).toString(2); for (let i = 1; i < b.length; i++) O.push(0); for (const c of b) O.push(+c); };
      const profile = u(8); u(16); ue();
      if ([100, 110, 122, 244, 44, 83, 86, 118, 128].includes(profile)) {
        if (ue() === 3) u(1); ue(); ue(); u(1);
        if (u(1)) for (let i = 0; i < 8; i++) if (u(1)) { let l = 8, x = 8; for (let j = 0; j < (i < 6 ? 16 : 64); j++) { if (x) { const k = ue(); x = (l + (k & 1 ? (k + 1) / 2 : -k / 2) + 256) % 256; } l = x || l; } }
      }
      ue(); const poc = ue();
      if (poc === 0) ue(); else if (poc === 1) { u(1); ue(); ue(); for (let k = ue(); k--; ) ue(); }
      const refs = ue(); u(1); ue(); ue(); if (!u(1)) u(1); u(1); if (u(1)) { ue(); ue(); ue(); ue(); }
      const vui = bit(); O[O.length - 1] = 1;
      if (vui) {
        if (u(1) && u(8) === 255) u(32); if (u(1)) u(1); if (u(1)) { u(4); if (u(1)) u(24); } if (u(1)) { ue(); ue(); } if (u(1)) u(65);
        const hrd = () => { const c = ue(); u(8); for (let i = 0; i <= c; i++) { ue(); ue(); u(1); } u(20); };
        const a = u(1); if (a) hrd(); const b = u(1); if (b) hrd(); if (a || b) u(1); u(1);
      } else for (let i = 0; i < 8; i++) O.push(0);
      O.push(1, 1); put(0); put(0); put(16); put(16); put(0); put(Math.max(refs, 1)); O.push(1); while (O.length % 8) O.push(0);
      const out = [n[0]];
      for (let i = 0, z = 0; i < O.length; i += 8) { let v = 0; for (let k = 0; k < 8; k++) v = v * 2 + O[i + k]; if (z >= 2 && v <= 3) { out.push(3); z = 0; } out.push(v); z = v ? 0 : z + 1; }
      return new Uint8Array(out);
    }
    // Lee el MP4 de Apple según se descarga: cada fotograma queda listo en cuanto llegan sus bytes
    const film = { list: [], filled: 0, done: false, ms: 0, W: 0, H: 0, whole: false, get ready() { return this.done ? this.list.length : this.whole ? 0 : Math.min(this.filled, this.list.length - 1); } };
    const boxes = (u) => {
      const d = new DataView(u.buffer, u.byteOffset, u.byteLength), name = (o) => String.fromCharCode(u[o + 4], u[o + 5], u[o + 6], u[o + 7]);
      const kids = (a, b) => { const r = []; while (a + 8 <= b) { let n = d.getUint32(a), h = 8; if (n === 1) { n = Number(d.getBigUint64(a + 8)); h = 16; } if (n === 0) n = b - a; if (n < 8) break; r.push({ t: name(a), s: a, b: a + h, e: a + n }); a += n; } return r; };
      return { d, kids, find: (x, ...p) => p.reduce((n, k) => n && kids(n.b, n.e).find((c) => c.t === k), x) };
    };
    let scale = 1, size = 4, sets = [], defDur = 0, defLen = 0, dts = 0, first = null;
    function readMoov(u) {
      const { d, kids, find } = boxes(u), moov = kids(0, u.length)[0], mdia = find(moov, "trak", "mdia"), mdhd = find(mdia, "mdhd"), trex = find(moov, "mvex", "trex");
      scale = d.getUint32(mdhd.b + (u[mdhd.b] ? 20 : 12));
      const entry = find(mdia, "minf", "stbl", "stsd").b + 8;
      const c = kids(entry + 86, entry + d.getUint32(entry)).find((k) => k.t === "avcC"); let o = c.b + 5;
      for (let n = u[o++] & 31; n--; ) { const l = d.getUint16(o); sets.push(patchSps(u.slice(o + 2, o + 2 + l))); o += 2 + l; }
      for (let n = u[o++]; n--; ) { const l = d.getUint16(o); sets.push(u.slice(o + 2, o + 2 + l)); o += 2 + l; }
      size = (u[c.b + 4] & 3) + 1; if (trex) { defDur = d.getUint32(trex.b + 12); defLen = d.getUint32(trex.b + 16); }
      film.H = d.getUint16(entry + 34); film.W = d.getUint16(entry + 32);
    }
    // u: el fragmento (moof + mdat), aún sin rellenar del todo; at: en qué byte del archivo empieza
    function readMoof(u, len, at) {
      const { d, kids } = boxes(u), fresh = [];
      for (const tr of kids(8, len).filter((x) => x.t === "traf")) {
        const K = kids(tr.b, tr.e), h = K.find((x) => x.t === "tfhd"), f = d.getUint32(h.b); let p = h.b + 8, base = 0, dur = defDur, l0 = defLen;
        if (f & 1) { base = Number(d.getBigUint64(p)) - at; p += 8; } if (f & 2) p += 4; if (f & 8) { dur = d.getUint32(p); p += 4; } if (f & 16) l0 = d.getUint32(p);
        for (const r of K.filter((x) => x.t === "trun")) {
          const g = d.getUint32(r.b), n = d.getUint32(r.b + 4); let q = r.b + 8, a = base; if (g & 1) { a += d.getInt32(q); q += 4; } if (g & 4) q += 4;
          for (let i = 0; i < n; i++) { let x = dur, s = l0, k = 0; if (g & 256) { x = d.getUint32(q); q += 4; } if (g & 512) { s = d.getUint32(q); q += 4; } if (g & 1024) q += 4; if (g & 2048) { k = d.getInt32(q); q += 4; } fresh.push({ u, a, s, pts: dts + k }); a += s; dts += x; }
        }
      }
      const order = [...fresh].sort((a, b) => a.pts - b.pts); first ??= order[0].pts;
      order.forEach((x, i) => { x.n = film.list.length + i; x.ms = ((x.pts - first) * 1000) / scale; }); film.list.push(...fresh); film.ms = (dts * 1000) / scale;
    }
    function sample(x) {
      const { u, a, s } = x, N = []; x.u = null;
      for (let i = a; i < a + s; ) { let l = 0; for (let k = 0; k < size; k++) l = l * 256 + u[i + k]; i += size; const t = u[i] & 31; if (t === 5 && !N.length) N.push(...sets); if (t < 6) N.push(u.subarray(i, i + l)); i += l; }
      const z = new Uint8Array(N.reduce((x, b) => x + 4 + b.length, 0)); let w = 0; for (const b of N) { z[w + 3] = 1; z.set(b, w + 4); w += 4 + b.length; } return z.buffer;
    }
    async function load(url) {
      const stop = new AbortController(); let idle = setTimeout(() => stop.abort(), 12000);
      const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw new Error(r.status + " video");
      const rd = r.body.getReader(); let left = new Uint8Array(0), at = 0, frag = null, got = 0;
      for (;;) {
        const { value, done } = await rd.read(); if (done) break;
        clearTimeout(idle); idle = setTimeout(() => stop.abort(), 12000);
        let v = value; if (left.length) v = join([left, value]); left = v;
        for (;;) {
          if (frag) {
            const k = Math.min(frag.length - got, left.length); frag.set(left.subarray(0, k), got); got += k; at += k; left = left.subarray(k);
            while (film.filled < film.list.length && film.list[film.filled].a + film.list[film.filled].s <= got) film.filled++;
            if (got < frag.length) break; frag = null; continue;
          }
          if (left.length < 8) break;
          const { d } = boxes(left), n = d.getUint32(0), name = String.fromCharCode(...left.subarray(4, 8)); if (n < 8) throw new Error("unexpected mp4");
          if (left.length < n + (name === "moof" ? 8 : 0)) break;
          if (name === "moov") readMoov(left.slice(0, n));
          if (name === "moof") { frag = new Uint8Array(n + d.getUint32(n)); frag.set(left.subarray(0, n)); readMoof(frag, n, at); got = n; }
          at += n; left = left.subarray(n);
        }
        left = left.slice();
      }
      clearTimeout(idle); if (frag || !film.list.length) throw new Error("incomplete video"); film.done = true;
    }
    // Lo justo de WebM para guardar VP8
    const join = (L) => { const z = new Uint8Array(L.reduce((a, b) => a + b.length, 0)); let o = 0; for (const b of L) { z.set(b, o); o += b.length; } return z; };
    const num = (n) => { const r = []; do { r.unshift(n % 256); n = Math.floor(n / 256); } while (n); return r; }, text = (s) => [...s].map((c) => c.charCodeAt(0));
    const el = (id, ...body) => { const b = join(body), n = b.length; return join([num(id), [16 | (n >>> 24), (n >>> 16) & 255, (n >>> 8) & 255, n & 255], b]); };
    const head = (W, H, ms) => [
      el(0x1a45dfa3, el(0x4286, [1]), el(0x42f7, [1]), el(0x42f2, [4]), el(0x42f3, [8]), el(0x4282, text("webm")), el(0x4287, [2]), el(0x4285, [2])),
      join([el(0x1549a966, el(0x2ad7b1, num(1e6)), ...(ms ? [el(0x4489, new Uint8Array(new Float64Array([ms]).buffer).reverse())] : []), el(0x4d80, text("pa")), el(0x5741, text("pa"))),
        el(0x1654ae6b, el(0xae, el(0xd7, [1]), el(0x73c5, [1]), el(0x83, [1]), el(0x86, text("V_VP8")), el(0xe0, el(0xb0, num(W)), el(0xba, num(H)))))])];
    const cluster = (L) => { const t0 = L[0].ms; return el(0x1f43b675, el(0xe7, num(t0)), ...L.map((c) => el(0xa3, [0x81, (c.ms - t0) >> 8, (c.ms - t0) & 255, c.key ? 0x80 : 0], c.data))); };

    let sent = 0, out = 0, error = null; const stamp = new Map(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const fail = (e, net) => { error ||= e; postMessage({ error: String(e?.message || e), net }); };
    // Por la vía pasan fotogramas vacíos; justo antes del lector se cambian por los de Apple
    self.onrtctransform = ({ transformer: { readable, writable } }) => readable.pipeThrough(new TransformStream({ async transform(f, c) {
      const t0 = performance.now();
      while (sent >= film.ready && !film.done && !error) { if (performance.now() - t0 > 2000) fail("slow download", true); await wait(2); }
      if (error || sent >= film.list.length) return;
      stamp.set(f.getMetadata().rtpTimestamp, sent); f.data = sample(film.list[sent++]); c.enqueue(f);
    } })).pipeTo(writable).catch(() => {});
    const over = () => film.done && out >= film.list.length;
    async function feed(writable) {
      while (!film.W && !error) await wait(3);
      const w = writable.getWriter(), cv = new OffscreenCanvas(film.W, film.H), cx = cv.getContext("2d"); let n = 0, seen = -1, since = performance.now();
      while (!error && !over()) {
        if (out + sent !== seen || (sent === out && sent >= film.ready)) { seen = out + sent; since = performance.now(); } else if (performance.now() - since > 5000) return fail("the decoder doesn't answer");
        if (sent < film.ready && sent - out < 8) { cx.fillStyle = n & 1 ? "#000" : "#111"; cx.fillRect(0, 0, 8, 8); await w.write(new VideoFrame(cv, { timestamp: n++ * 16667 })); }
        await wait(3);
      }
    }
    async function drain(readable) {
      while (!film.W && !error) await wait(3);
      const rd = readable.getReader(), hold = new Map(), all = []; let next = 0, group = [], lastKey = -1e9, bad = null;
      const flush = () => { if (!group.length) return; const c = cluster(group); group = []; all.push(c); postMessage({ part: all.length === 1 ? join([head1[0], [0x18, 0x53, 0x80, 0x67, 1, 255, 255, 255, 255, 255, 255, 255], head1[1], c]) : c }); };
      const head1 = head(film.W, film.H), enc = new VideoEncoder({ error: (e) => (bad = e), output(c) {
        const data = new Uint8Array(c.byteLength), key = c.type === "key"; c.copyTo(data); if (key || (c.timestamp < 3e6 && group.length >= 10)) flush(); group.push({ data, key, ms: Math.round(c.timestamp / 1000) });
      } });
      enc.configure({ codec: "vp8", width: film.W, height: film.H, bitrate: 1800000, framerate: 30, latencyMode: "realtime" });
      const emit = (s, f) => { const v = new VideoFrame(f, { timestamp: Math.round(s.ms * 1000) }), key = s.ms - lastKey >= 1000; f.close(); if (key) lastKey = s.ms; enc.encode(v, { keyFrame: key }); v.close(); };
      while (!over()) {
        const { value: f, done } = await rd.read(); if (done || error) return; if (bad) throw bad;
        const i = stamp.get(f.metadata().rtpTimestamp) ?? out; out++; const s = film.list[i]; hold.set(s.n, [s, f]);
        // En su orden; si alguno se perdió, se salta
        while (hold.size && (hold.has(next) || hold.size > 5 || over())) { if (hold.has(next)) { emit(...hold.get(next)); hold.delete(next); } next++; }
        while (enc.encodeQueueSize > 3) await wait(1);
      }
      await enc.flush(); enc.close(); if (bad) throw bad; flush();
      const h = head(film.W, film.H, film.ms); postMessage({ out: join([h[0], el(0x18538067, h[1], ...all)]) });
    }
    self.onmessage = ({ data: m }) => {
      try { if (m.url) film.whole = m.whole, load(m.url).catch((e) => fail(e, true)); if (m.writable) feed(m.writable).catch(fail); if (m.readable) drain(m.readable).catch(fail); } catch (e) { fail(e); }
    };
  }

  const get = async (url, as) => { const r = await fetch(url); if (!r.ok) throw new Error(r.status + " " + new URL(url).host); return r[as](); };
  const DD = "https://aomediacodec.github.io/av1-rtp-spec/#dependency-descriptor-rtp-header-extension";
  let worked = false, broken = 0, gaveUp = false;
  function giveUp() {
    if (gaveUp) return; gaveUp = true;
    console.warn("[Animated Covers] this Spotify can't open the videos: nothing else will be tried until it restarts");
    if (!store.get("told", false)) { store.set("told", true); Spicetify.showNotification?.(T.broken, true); }
  }
  if (!["RTCRtpScriptTransform", "MediaStreamTrackGenerator", "MediaStreamTrackProcessor", "VideoEncoder", "OffscreenCanvas"].every((k) => k in window)) giveUp();
  async function convert(mp4, onPart, whole = false) {
    try { const r = await convertOnce(mp4, onPart, whole); worked = true; return r; }
    catch (e) { if (!e.net && !worked && ++broken >= 4) giveUp(); throw e; }
  }
  async function convertOnce(mp4, onPart, whole) {
    const src = URL.createObjectURL(new Blob(["(" + workerCode + ")()"], { type: "text/javascript" })), k = new Worker(src);
    const a = new RTCPeerConnection(), b = new RTCPeerConnection(), track = new MediaStreamTrackGenerator({ kind: "video" }); let limit;
    a.onicecandidate = (e) => b.addIceCandidate(e.candidate).catch(() => {}); b.onicecandidate = (e) => a.addIceCandidate(e.candidate).catch(() => {});
    try {
      return await new Promise((ok, no) => {
        limit = setTimeout(() => no(new Error("took too long")), 60000);
        k.onerror = (e) => no(new Error(e.message));
        k.onmessage = ({ data }) => { if (data.part) onPart(data); else if (data.out) ok(new Blob([data.out], { type: "video/webm" })); else if (data.error) no(Object.assign(new Error(data.error), { net: data.net })); };
        async function connect() {
          b.ontrack = ({ receiver, track: t }) => { try { receiver.transform = new RTCRtpScriptTransform(k); receiver.jitterBufferTarget = 0; const { readable } = new MediaStreamTrackProcessor({ track: t, maxBufferSize: 20 }); k.postMessage({ readable }, [readable]); } catch (e) { no(e); } };
          a.addTransceiver(track, { direction: "sendonly" });
          // Quien envía habla VP8; a quien recibe se le presenta esa misma vía como H.264
          let sdp = (await a.createOffer()).sdp; const pt = sdp.match(/rtpmap:(\d+) VP8/)[1];
          sdp = sdp.split("\r\n").filter((l) => { const m = l.match(/^a=(?:rtpmap|fmtp|rtcp-fb):(\d+)/); return !m || m[1] === pt; }).map((l) => l.replace(/^(m=video \d+ \S+) .*/, "$1 " + pt)).join("\r\n");
          if (!sdp.includes(DD)) sdp = sdp.replace("a=extmap:", "a=extmap:13 " + DD + "\r\na=extmap:");
          await a.setLocalDescription({ type: "offer", sdp });
          await b.setRemoteDescription({ type: "offer", sdp: sdp.replace("rtpmap:" + pt + " VP8/90000", "rtpmap:" + pt + " H264/90000\r\na=packetization:" + pt + " raw\r\na=fmtp:" + pt + " level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=64001f") });
          await b.setLocalDescription();
          await a.setRemoteDescription({ type: "answer", sdp: b.localDescription.sdp.replace(" H264/90000", " VP8/90000").split("\r\n").filter((l) => !/^a=(fmtp|packetization)/.test(l)).join("\r\n") });
          k.postMessage({ writable: track.writable }, [track.writable]);
        }
        // Descarga y conexión a la vez
        k.postMessage({ url: mp4, whole }); connect().catch(no);
      });
    } finally { clearTimeout(limit); k.terminate(); a.close(); b.close(); track.stop(); URL.revokeObjectURL(src); }
  }
  /* ---------- Preguntar dónde está el vídeo ---------- */
  // Lo ya preguntado se recuerda en este PC: { id: [dirección, o 0 si no tiene, hasta cuándo vale] }
  const known = new Map(Object.entries(store.get("known", {})));
  const recall = (id) => { const k = known.get(id); return k && k[1] > Date.now() ? k[0] : undefined; };
  let keepTimer = 0;
  function remember(id, mp4) {
    known.delete(id); known.set(id, [mp4, Date.now() + (mp4 ? KNOWN_DAYS : NONE_DAYS) * 864e5]);
    while (known.size > MAX_KNOWN) known.delete(known.keys().next().value);
    clearTimeout(keepTimer); keepTimer = setTimeout(() => store.set("known", Object.fromEntries(known)), 500);
  }
  // Si el buscador no responde se espera cada vez más. Y hay un tope de preguntas al día por persona,
  // con dos cupos: lo que se adelanta (la cola, el ratón encima) nunca le quita sitio a lo que se está viendo
  let fails = 0, restUntil = 0;
  // ¿Queda cupo para adelantar? Las preguntas de un solo álbum paran antes, y dejan sitio a las de grupo, que valen por 20
  const canAhead = (keep = 0) => { const u = store.get("used", null); return u?.[0] !== new Date().toISOString().slice(0, 10) || (u[1] || 0) < DAILY_AHEAD - keep; };
  async function ask(albums, ids, exact, ahead) {
    const day = new Date().toISOString().slice(0, 10), early = ahead || albums.every((a) => a.later), k = early ? 1 : 2, was = store.get("used", null), used = was?.[0] === day ? [day, was[1] || 0, was[2] || 0] : [day, 0, 0];
    if (Date.now() < restUntil || used[k] >= (early ? DAILY_AHEAD : DAILY_SEEN)) throw Object.assign(new Error("no more lookups for now"), { quiet: true });
    used[k]++; store.set("used", used);
    try {
      // Texto simple: así el navegador no manda una petición de permiso antes de cada pregunta
      const once = () => fetch(RELAY, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ a: albums.map((a) => [a.artist.slice(0, 250), a.name.slice(0, 250)]), ids: ids || undefined, x: exact ? 1 : undefined }), signal: AbortSignal.timeout(ids ? 25000 : 7000) });
      // Lo que se está viendo tiene una segunda oportunidad; lo que se adelanta de la cola, no
      const r = ahead ? await once() : await once().catch(() => new Promise((ok) => setTimeout(ok, 400)).then(once));
      if (!r.ok) throw new Error(r.status + " lookup");
      const { r: list } = await r.json(); fails = 0;
      albums.forEach((a, i) => { if (list[i] !== null) remember(a.id, list[i]); });
      return list;
    } catch (e) { if (!ahead) restUntil = Date.now() + Math.min(15000 * 4 ** fails++, 1800000); e.quiet = true; throw e; }
  }
  // Qué disco es en Apple. Lo busca cada PC, con el buscador público de Apple
  const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s*-\s*(single|ep)$/, "").replace(/&/g, "and").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const short = (s) => plain(s.replace(/\s*[([][^)\]]*[)\]]/g, "")) || plain(s);
  let appleRest = 0, appleFails = 0;
  async function appleIds({ name, artist, later }) {
    // Mientras Apple no responde bien, solo se busca lo que se está viendo
    if (Date.now() < appleRest + (later && appleFails ? 120000 : 0)) throw Object.assign(new Error("search is resting"), { quiet: true });
    const url = "https://itunes.apple.com/search?entity=album&limit=12&country=US&term=" + encodeURIComponent(artist + " " + name);
    const once = async () => { const r = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error(r.status + " search"); return r; };
    // Cuando Apple frena, pide esperar 2 segundos: se espera, se prueba una vez más y, si no, se descansa: 15 segundos, 30, 60 y como mucho 120.
    // El fallo es del buscador, no del álbum: por eso no cuenta como un intento fallido de esa portada
    const r = await once().catch(() => new Promise((ok) => setTimeout(ok, 2500)).then(once)).catch((e) => { appleRest = Date.now() + Math.min(15000 * 2 ** appleFails++, 120000); e.quiet = true; throw e; });
    appleFails = 0;
    const a = plain(artist), own = ((await r.json()).results || []).filter((x) => { const b = plain(x.artistName || ""); return a && b && (a === b || a.startsWith(b + " ") || b.startsWith(a + " ")); });
    // Primero el título idéntico; si no, el mismo álbum en otra edición. Nunca otro disco
    return [...new Set([...own.filter((x) => plain(x.collectionName) === plain(name)), ...own.filter((x) => short(x.collectionName) === short(name))].map((x) => x.collectionId))].slice(0, 3);
  }
  // Cada álbum se pregunta una vez, aunque se adelante la pregunta al pasar el ratón
  const asked = new Map(), missing = new Map(), waits = new Map();
  async function look(album) {
    // ¿Lo ha buscado ya alguien? Si no, se busca el disco y se le dice al buscador cuál es
    const [mp4] = Date.now() < missing.get(album.id) ? [null] : await ask([album]); if (mp4 !== null) return mp4;
    const ids = await appleIds(album); if (!ids.length) { remember(album.id, 0); return 0; }
    const [found] = await ask([album], ids); if (found === null) throw new Error("no answer from the album page");
    return found;
  }
  function findVideo(album) {
    const k = recall(album.id); if (k !== undefined) return Promise.resolve(k);
    if (!asked.has(album.id)) asked.set(album.id, look(album).finally(() => setTimeout(() => asked.delete(album.id), 1000)));
    return asked.get(album.id);
  }
  // La cola, en grupo: una sola pregunta para las 20 siguientes. De las que nadie ha buscado, solo se busca la próxima
  let asking = false, lastGroup = 0;
  function askQueue() {
    if (asking || gaveUp) return;
    const list = new Map(), next = nextAlbum(), unknown = (a) => a && !saved.has(a.id) && recall(a.id) === undefined && !asked.has(a.id);
    if (unknown(next) && Date.now() < missing.get(next.id) && !(waits.get(next.id) > Date.now()) && canAhead(40)) findVideo(next).catch((e) => waits.set(next.id, Date.now() + (e.quiet ? 60000 : 3600000)));
    if (Date.now() - lastGroup < 20000 || !canAhead()) return;
    for (let n = 0; n < 40 && list.size < 20; n++) {
      const a = nextAlbum(n); if (!unknown(a) || Date.now() < missing.get(a.id)) continue;
      if (!list.size && n > 3) return;
      list.set(a.id, a);
    }
    if (!list.size) return;
    const all = [...list.values()]; asking = true; lastGroup = Date.now();
    ask(all, null, false, true).then((r) => all.forEach((a, i) => { if (r[i] === null) missing.set(a.id, Date.now() + 6 * 3600000); }), () => { lastGroup = Date.now() + 60000; }).finally(() => { asking = false; });
  }

  /* ---------- Un vídeo por álbum: guardado, o convertido una sola vez ---------- */
  const media = new Map(), failed = new Map(), tries = new Map();
  let wanted = [], running = 0;
  const savedUrl = (id) => "https://animated-covers.local/" + id;
  // Qué vídeos hay en el disco y cuándo se vio cada uno por última vez, del más viejo al más nuevo
  const was = store.get("saved", {}), saved = new Map(Array.isArray(was) ? was.map((id) => [id, Date.now()]) : Object.entries(was));
  const seenNow = (id) => { saved.delete(id); saved.set(id, Date.now()); store.set("saved", Object.fromEntries(saved)); };
  async function tidy() {
    if (wiped || !(await caches.has(CACHE))) return;
    const cache = await caches.open(CACHE);
    for (const [id, last] of saved) if (saved.size > MAX_SAVED || Date.now() - last > SAVED_DAYS * 864e5) { saved.delete(id); await cache.delete(savedUrl(id)); }
    // Y cualquier vídeo suelto que no esté en la lista
    for (const k of await cache.keys()) if (!saved.has(k.url.split("/").pop())) await cache.delete(k);
    store.set("saved", Object.fromEntries(saved));
  }
  async function wipe() {
    wiped = true; saved.clear(); known.clear(); clearTimeout(keepTimer);
    await caches.delete(CACHE);
    for (const k of Object.keys(localStorage)) if (k.startsWith(KEY)) localStorage.removeItem(k);
  }
  // Los vídeos que ya no se ven se sueltan de la memoria; en el disco siguen
  function release() {
    for (const [id, m] of media) {
      if (!m.done || views.some((v) => v.media === m)) continue;
      if (m.parts.length) m.parts = [];
      if (m.url && !wanted.some((a) => a.id === id)) { URL.revokeObjectURL(m.url); media.delete(id); }
    }
  }
  async function build(m) {
    const { album } = m;
    const hit = await caches.match(savedUrl(album.id), { cacheName: CACHE });
    if (hit) seenNow(album.id);
    if (hit) return URL.createObjectURL(await hit.blob());
    const mp4 = await findVideo(album);
    if (!mp4) return null;
    const part = (p) => { m.parts.push(p); m.subs.forEach((f) => f()); if (m.parts.length === 1) sync(); };
    // La dirección viene deducida; si no era esa, se pide la exacta
    const blob = await convert(mp4, part).catch(async (e) => {
      if (m.parts.length) { m.parts = []; views.forEach((v) => v.media === m && drop(v)); return convert(mp4, part, true); }
      const ids = await appleIds(album), [exact] = ids.length ? await ask([album], ids, true) : []; if (!exact) throw e; return convert(exact, part, true);
    });
    if (!wiped) await caches.open(CACHE).then((c) => c.put(savedUrl(album.id), new Response(blob))).then(() => { seenNow(album.id); return tidy(); }).catch(() => {});
    if (wiped) await caches.delete(CACHE);
    return URL.createObjectURL(blob);
  }
  // La siguiente de la cola nunca hace esperar a lo que se está viendo. Por orden: la página abierta, la canción que suena y la siguiente
  function pump() {
    if (gaveUp) return;
    for (const a of wanted) {
      if (running >= (a.later ? 1 : 2)) return;
      if (media.has(a.id) || failed.get(a.id) > Date.now()) continue;
      const m = { album: a, parts: [], subs: new Set(), url: null, done: false };
      media.set(a.id, m); running++;
      build(m).then((url) => { m.url = url; m.done = true; m.subs.forEach((f) => f()); },
        // Sin red o con un fallo: se queda la portada normal y se reintenta más tarde
        (e) => { media.delete(a.id); const n = tries.get(a.id) || 0; if (!e.quiet && !e.net) tries.set(a.id, n + 1); failed.set(a.id, Date.now() + (e.quiet ? 5000 : Math.min(20000 * 4 ** n, 3600000))); if (!e.quiet) console.warn("[Animated Covers]", e.message); })
        .finally(() => { running--; sync(); });
    }
  }
  // Ya convertido: el archivo. Aún convirtiéndose: se van añadiendo los trozos según salen
  function attach(video, m) {
    if (m.url) { video.src = m.url; return () => {}; }
    const ms = new MediaSource(), src = URL.createObjectURL(ms); let sb, i = 0;
    const feed = () => {
      if (!sb || sb.updating || ms.readyState !== "open") return;
      const p = m.parts[i];
      if (p) { i++; sb.appendBuffer(p.part); } else if (m.done) ms.endOfStream();
    };
    ms.addEventListener("sourceopen", () => { if (sb) return; sb = ms.addSourceBuffer('video/webm; codecs="vp8"'); sb.addEventListener("updateend", feed); feed(); });
    m.subs.add(feed); video.src = src;
    return () => { m.subs.delete(feed); URL.revokeObjectURL(src); if (m.url && !m.subs.size) m.parts = []; };
  }

  /* ---------- Dónde se ve ---------- */
  // Vitral cambia la portada del álbum por una foto gigante que se desvanece en óvalo: ahí el vídeo ocupa su sitio
  const HERO = ".vt-hero:not(.vt-hero-wide) .vt-hero-img", OVAL = "radial-gradient(closest-side, rgb(0, 0, 0) 50%, rgba(0, 0, 0, 0.5) 78%, transparent)";
  const views = [{ box: ".main-entityHeader-imageContainer", hero: true }, { box: ".main-nowPlayingView-coverArtContainer" }, { box: ".pa-big" }, { box: ".main-nowPlayingWidget-coverArt" }, { full: true }, { spicy: true }];
  // Spicy Lyrics: su letra tiene pantalla propia, y pinta la portada como fondo de una caja en vez de con una imagen
  const spicyFull = () => document.querySelector("#SpicyLyricsPage.Fullscreen"), spicyButton = () => document.querySelector("#SpicyLyrics_FullscreenButton");
  // Pantalla completa de Spotify, en modo portada. Sus clases cambian con cada versión: se reconoce porque es la imagen
  // grande y cuadrada con la misma carátula que suena (el final de la dirección es igual en todos los tamaños)
  const artOf = (u) => u?.match(/([0-9a-f]{24})$/)?.[1];
  function fullCover() {
    const zone = document.querySelector(".Root__cinema-view"), art = zone && artOf(Spicetify.Player.data?.item?.metadata?.image_url); if (!art) return null;
    return [...zone.querySelectorAll("img")].find((i) => i.offsetWidth >= 200 && Math.abs(i.offsetWidth - i.offsetHeight) < 4 && artOf(i.currentSrc || i.src) === art) || null;
  }
  function pageAlbum() {
    const id = Spicetify.Platform.History.location.pathname.match(/\/album\/(\w{22})/)?.[1];
    const head = id && document.querySelector("#main-view .main-entityHeader-container");
    const name = head?.querySelector("h1")?.textContent.trim(), artist = head?.querySelector('a[href*="/artist/"]')?.textContent.trim();
    return name && artist ? { id, name, artist } : null;
  }
  function playingAlbum() {
    const i = Spicetify.Player.data?.item, id = i?.album?.uri?.split(":")[2], name = i?.album?.name || i?.metadata?.album_title;
    const artist = i?.metadata?.album_artist_name || i?.artists?.[0]?.name;
    return id && name && artist ? { id, name, artist } : null;
  }
  // La siguiente de la cola se prepara antes, para que al cambiar ya se mueva
  function nextAlbum(n = 0) {
    const d = Spicetify.Queue?.nextTracks?.[n]?.contextTrack?.metadata, id = d?.album_uri?.split(":")[2], artist = d?.album_artist_name || d?.artist_name;
    return id && d.album_title && artist ? { id, name: d.album_title, artist, later: true } : null;
  }
  // El álbum que hay bajo el ratón: se va buscando antes del clic
  let soon = null, hoverTimer = 0, hovered = null;
  function albumAt(el) {
    const own = el.closest?.('a[href*="/album/"]'), box = own?.closest('[role="row"], [data-encore-id="card"], .main-card-card') || el.closest?.('[data-encore-id="card"], .main-card-card');
    const link = own || box?.querySelector('a[href*="/album/"]'), id = link?.getAttribute("href").match(/\/album\/(\w{22})/)?.[1]; if (!id) return null;
    const same = [...(box || link.parentElement).querySelectorAll('a[href*="/album/' + id + '"]')], name = (same.map((a) => a.textContent.trim()).find(Boolean) || box?.querySelector('[data-encore-id="cardTitle"]')?.textContent || "").trim();
    const onArtist = /^\/artist\//.test(Spicetify.Platform.History.location.pathname) && document.querySelector(".main-entityHeader-title")?.textContent.trim();
    const artist = box?.querySelector('a[href*="/artist/"]')?.textContent.trim() || onArtist;
    return name && artist ? { id, name, artist, later: true } : null;
  }
  function onHover(e) {
    if (!on || gaveUp || e.pointerType === "touch") return;
    const album = albumAt(e.target); if (album?.id === hovered && e.type !== "pointerdown") return;
    clearTimeout(hoverTimer); hovered = album?.id || null; if (!album || (recall(album.id) === undefined && (waits.get(album.id) > Date.now() || !canAhead(40)))) return;
    hoverTimer = setTimeout(() => findVideo(album).then((mp4) => { if (mp4 && hovered === album.id) { soon = album; sync(); } }).catch((x) => { if (!x.quiet) waits.set(album.id, Date.now() + 3600000); }), e.type === "pointerdown" ? 0 : 220);
  }
  // ¿Hay un Canvas a la vista? En el panel de Spotify (es vertical) o el que pone Canvas Everywhere en la página
  function canvasPlaying() {
    if (document.querySelector(".ce-stage.is-on")) return true;
    return [...document.querySelectorAll("video:not(.pa-video):not(.ce-video)")].some((o) => !o.paused && o.videoHeight > o.videoWidth && o.offsetWidth && o.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  }
  function drop(v) {
    if (!v.video) return;
    v.free?.(); v.video.pause(); v.video.removeAttribute("src"); v.video.remove(); v.host?.classList.remove("pa-host"); v.under?.classList.remove("pa-under");
    v.video = v.host = v.media = v.free = v.under = null;
  }
  // La portada de ese sitio, solo si de verdad se ve: un tema puede haberla quitado o escondido
  function cover(v) {
    if (v.spicy && spicy) return spicy.img.complete && spicy.img.naturalWidth ? spicy.img : null;
    if (v.spicy) { if (document.querySelector("#SpicyLyricsPage video.AnimatedArtwork")) return null; const b = document.querySelector("#SpicyLyricsPage .NowBar .MediaBox > .MediaImageContainer"); return b?.offsetWidth && b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? b : null; }
    if (cine) return v.full && cine.img.complete && cine.img.naturalWidth ? cine.img : null;
    // En pantalla completa, la página y el panel quedan detrás: ahí no se mueve nada
    if (document.fullscreenElement && !v.full && v.box !== ".main-nowPlayingWidget-coverArt") return null;
    const seen = (img) => (img?.offsetWidth && img.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? img : null);
    if (v.full) return seen(fullCover());
    return seen(document.querySelector(v.box + " img")) || (v.hero ? seen(document.querySelector(HERO)) : null);
  }
  function show(v, album) {
    const img = cover(v), m = on && album && img ? media.get(album.id) : null;
    if (!m || !(m.url || m.parts.length)) return drop(v);
    const host = img.parentElement, big = img.matches(HERO);
    if (v.video && (v.media !== m || v.host !== host || !v.video.isConnected)) drop(v);
    if (!v.video) {
      const o = (v.video = document.createElement("video"));
      o.className = "pa-video"; o.muted = o.loop = o.playsInline = true; o.setAttribute("aria-hidden", "true");
      o.addEventListener("playing", () => { o.classList.add("is-on"); if (big) setTimeout(() => { if (v.video === o) (v.under = img).classList.add("pa-under"); }, 450); }, { once: true });
      v.host = host; v.media = m; v.free = attach(o, m);
      if (getComputedStyle(host).position === "static") host.classList.add("pa-host");
      if (big) img.after(o); else host.append(o);
    }
    // Los temas redondean o filtran la portada: el vídeo la imita. Con !important, porque hay extensiones que dan
    // estilo a cualquier vídeo del panel (Spicy Lyrics lo difumina por abajo, pensando en los Canvas)
    const c = getComputedStyle(img), put = (k, x) => { if (v.video.style.getPropertyValue(k) !== x) v.video.style.setProperty(k, x, "important"); };
    if (big) { put("mask-image", OVAL); put("--pa-op", c.opacity); } else for (const k of ["border-radius", "filter", "clip-path", "mask"]) put(k, c.getPropertyValue(k));
    // Y justo encima de la imagen, aunque algo la haya movido dentro de su caja
    if (img.offsetParent === host) { put("inset", "auto"); put("margin", "0px"); for (const [k, x] of [["left", img.offsetLeft], ["top", img.offsetTop], ["width", img.offsetWidth], ["height", img.offsetHeight]]) put(k, x + "px"); }
    if (document.hidden) v.video.pause(); else if (v.video.paused) v.video.play().catch(() => {});
  }
  /* ---------- Portada grande sobre la barra ---------- */
  const BIG = 320, arrow = (d) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  let bigOpen = store.get("big", false);
  const makeButton = (icon, text) => {
    const b = document.createElement("button");
    b.className = "pa-grow"; b.type = "button"; b.innerHTML = icon; b.setAttribute("aria-label", text);
    // Sin esto, el clic llegaría también a la portada de Spotify, que abre el panel
    for (const e of ["pointerdown", "mousedown"]) b.addEventListener(e, (x) => x.stopPropagation());
    b.addEventListener("click", (x) => { x.stopPropagation(); x.preventDefault(); bigOpen = !bigOpen; store.set("big", bigOpen); sync(); soonSync(); });
    return b;
  };
  const grow = makeButton(arrow("M2 10.5 8 4.5l6 6"), T.grow);
  const big = document.createElement("div"), bigImg = document.createElement("img");
  big.className = "pa-big"; bigImg.alt = ""; big.append(bigImg, makeButton(arrow("M2 5.5l6 6 6-6"), T.shrink));
  function syncBig() {
    const small = document.querySelector(".main-nowPlayingWidget-coverArt"), pic = small?.querySelector("img"), bar = document.querySelector(".main-nowPlayingBar-container");
    if (!on || !pic || !bar || document.fullscreenElement || spicyFull()) { big.remove(); grow.remove(); return; }
    if (grow.parentElement !== small) { if (getComputedStyle(small).position === "static") small.classList.add("pa-host"); small.append(grow); }
    grow.hidden = bigOpen;
    if (!bigOpen) { big.remove(); return; }
    const meta = Spicetify.Player.data?.item?.metadata || {}, art = (meta.image_xlarge_url || meta.image_large_url || "").replace("spotify:image:", "https://i.scdn.co/image/");
    const src = art.startsWith("https://") ? art : pic.src;
    if (bigImg.src !== src) bigImg.src = src;
    bigImg.style.filter = getComputedStyle(pic).filter;
    const s = small.getBoundingClientRect(), b = bar.getBoundingClientRect(), size = Math.min(BIG, innerWidth * 0.3, b.top - 80);
    Object.assign(big.style, { left: Math.max(8, s.left) + "px", top: b.top - size - 12 + "px", width: size + "px", height: size + "px" });
    if (!big.isConnected) document.body.append(big);
  }

  /* ---------- Pantalla completa propia ---------- */
  // Es una capa encima de la de Spotify, que sigue entera debajo: sus botones se pulsan desde aquí. Así no depende de sus
  // clases, que cambian con cada versión, ni toca lo que un tema haya puesto. Solo en modo portada y con canciones
  let cineOn = store.get("cine", true), cine = null;
  const testId = (id) => document.querySelector('.Root__now-playing-bar [data-testid="' + id + '"]');
  const SPOT = {
    shuffle: () => testId("control-button-skip-back")?.parentElement.querySelector("button:not([data-testid=control-button-skip-back])"),
    back: () => testId("control-button-skip-back"), play: () => testId("control-button-playpause"),
    next: () => testId("control-button-skip-forward"), repeat: () => testId("control-button-repeat"),
  };
  // Los de arriba a la derecha: portada, Canvas, artista, letra, más opciones y salir
  const topButtons = () => { const g = document.querySelector('.Root__cinema-view [role="radiogroup"]'); return g ? [...g.parentElement.querySelectorAll("button")] : []; };
  function cineWanted() {
    const item = Spicetify.Player.data?.item, zone = document.querySelector(".Root__cinema-view");
    if (!on || !cineOn || !document.fullscreenElement || !zone || spicyFull() || !/^spotify:(track|local):/.test(item?.uri || "")) return false;
    const mode = zone.querySelector('[role="radiogroup"] [role="radio"]');
    return mode ? mode.getAttribute("aria-checked") === "true" : !!fullCover();
  }
  // El botón de la letra abre la de Spicy Lyrics si la persona la tiene. Se reconoce porque lleva el mismo dibujo que el de la barra
  const isLyrics = (b) => { const a = b.querySelector("svg")?.innerHTML, z = testId("lyrics-button")?.querySelector("svg")?.innerHTML; return b.getAttribute("role") === "radio" && ((a && a === z) || /lyric|letra/i.test(b.ariaLabel || "")); };
  let back = null, backTimer = 0, cameFromCine = false;
  const backMove = () => { if (!back) return; back.classList.add("is-on"); clearTimeout(backTimer); backTimer = setTimeout(() => back?.classList.remove("is-on"), 1500); };
  function dropBack() { back?.remove(); back = null; clearTimeout(backTimer); document.removeEventListener("pointermove", backMove); }
  // Dentro de Spicy Lyrics, si se llegó desde aquí, un botón para volver a la portada
  function syncBack() {
    if (!spicyFull() || !cameFromCine || !on || !cineOn) { if (back) { dropBack(); cameFromCine = false; } return; }
    if (back) return;
    back = document.createElement("button"); back.type = "button"; back.className = "pa-back"; back.setAttribute("aria-label", T.back);
    back.innerHTML = topIcon || '<svg viewBox="0 0 16 16" width="18" height="18"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/></svg>';
    back.addEventListener("click", () => {
      dropBack(); cameFromCine = false; Spicetify.Platform.History.goBack();
      // Spicy Lyrics se cierra al cambiar de página y sale de la pantalla completa: se vuelve a entrar en cuanto termina
      let n = 0; const again = () => { if (dead || n++ > 40) return; if (document.fullscreenElement || document.querySelector("#SpicyLyricsPage")) return setTimeout(again, 50); testId("fullscreen-mode-button")?.click(); soonSync(); }; setTimeout(again, 50);
    });
    document.addEventListener("pointermove", backMove); document.body.append(back); backMove();
  }
  let topIcon = "";
  const clock = (ms) => { const n = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, x = String(n % 60).padStart(2, "0"); return h ? h + ":" + String(m).padStart(2, "0") + ":" + x : m + ":" + x; };
  const glyph = (d, n) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}"><path d="${d}"/></svg>`;
  const PLAY = glyph("M6.5 3.6v16.8c0 .9 1 1.5 1.8 1L21.6 13c.7-.5.7-1.5 0-2L8.3 2.6c-.8-.5-1.8.1-1.8 1z", 42), PAUSE = glyph("M6.2 3h2.6c.7 0 1.2.5 1.2 1.2v15.6c0 .7-.5 1.2-1.2 1.2H6.2c-.7 0-1.2-.5-1.2-1.2V4.200c0-.7.5-1.200 1.200-1.200zm9 0h2.600c.7 0 1.200.5 1.200 1.200v15.600c0 .7-.5 1.200-1.200 1.200h-2.600c-.7 0-1.200-.5-1.200-1.200V4.200c0-.7.5-1.200 1.200-1.200z", 42);
  const NEXT = "M1.500 6.200v11.600c0 .8.900 1.300 1.600.800l8.400-5.600v4.800c0 .8.900 1.300 1.600.800l8.700-5.800c.6-.4.6-1.200 0-1.600l-8.700-5.800c-.7-.5-1.600 0-1.600.800V11L3.100 5.400c-.7-.5-1.600 0-1.600.800z";
  const LOW = "M3 9.500v5c0 .4.300.800.800.800h3l4.200 3.900c.5.400 1.200.1 1.200-.6V5.400c0-.7-.7-1-1.200-.6L6.800 8.700h-3c-.5 0-.8.4-.8.800z", WAVES = "M15.300 8.300a.9.900 0 0 0-.4 1.200 5.600 5.600 0 0 1 0 5 .9.900 0 1 0 1.600.800 7.400 7.400 0 0 0 0-6.600.9.900 0 0 0-1.200-.4zm3-2.300a.9.900 0 0 0-.3 1.200 9.500 9.500 0 0 1 0 9.600.9.900 0 1 0 1.500.9 11.300 11.300 0 0 0 0-11.400.9.900 0 0 0-1.200-.3z";
  function openCine() {
    const el = document.createElement("div"); el.className = "pa-cine";
    el.innerHTML = `<canvas class="pa-cine-bg"></canvas><canvas class="pa-cine-near"></canvas><div class="pa-cine-art"><img alt=""></div><div class="pa-cine-veil"></div><div class="pa-cine-mid"><div class="pa-cine-name"><div></div><div></div></div>
      <div class="pa-cine-ctl"><div class="pa-cine-bar pa-cine-seek"><i><b></b></i></div><div class="pa-cine-time"><span></span><span></span></div>
      <div class="pa-cine-row"><button type="button" data-k="shuffle" class="is-side"></button><button type="button" data-k="back">${glyph(NEXT, 38).replace("<path", '<path transform="matrix(-1 0 0 1 24 0)"')}</button><button type="button" data-k="play"></button><button type="button" data-k="next">${glyph(NEXT, 38)}</button><button type="button" data-k="repeat" class="is-side"></button></div>
      <div class="pa-cine-vol">${glyph(LOW, 24)}<div class="pa-cine-bar"><i><b></b></i></div>${glyph(LOW + WAVES, 24)}</div></div></div><div class="pa-cine-top pa-cine-ctl"></div>`;
    const $ = (q) => el.querySelector(q), c = (cine = { el, img: $(".pa-cine-art img"), veil: $(".pa-cine-veil"), bg: $(".pa-cine-bg"), near: $(".pa-cine-near"), art: null, pic: null, idle: 0, timer: 0, frame: 0, last: 0, n: 0, fresh: 60, view: 4 });
    const [title, by] = $(".pa-cine-name").children, [now, left] = $(".pa-cine-time").children;
    // Los botones no se quedan con el teclado al pulsarlos: la barra espaciadora sigue siendo de Spotify
    el.addEventListener("mousedown", (e) => e.preventDefault());
    for (const b of el.querySelectorAll("[data-k]")) b.addEventListener("click", () => { SPOT[b.dataset.k]()?.click(); setTimeout(c.draw, 60); setTimeout(c.draw, 400); });
    const slider = (bar, set) => {
      let v = null; const at = (e) => { const r = bar.getBoundingClientRect(); v = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); bar.style.setProperty("--v", v); };
      bar.addEventListener("pointerdown", (e) => { if (e.button) return; bar.setPointerCapture(e.pointerId); bar.classList.add("is-drag"); at(e); });
      bar.addEventListener("pointermove", (e) => { if (v !== null) { at(e); if (bar !== seek) set(v); } });
      const end = (ok) => { if (v === null) return; const x = v; v = null; bar.classList.remove("is-drag"); if (ok) set(x); };
      bar.addEventListener("pointerup", () => end(true)); bar.addEventListener("pointercancel", () => end(false));
      return (x) => { if (v === null) bar.style.setProperty("--v", x); };
    };
    const seek = $(".pa-cine-seek"), length = () => Spicetify.Player.getDuration?.() || Spicetify.Player.data?.item?.duration?.milliseconds || 0;
    const setSeek = slider(seek, (x) => Spicetify.Player.seek(Math.round(x * length()))), setVol = slider($(".pa-cine-vol .pa-cine-bar"), (x) => Spicetify.Player.setVolume(x));
    const text = (n, x) => { if (n.textContent !== x) n.textContent = x; };
    c.draw = () => {
      if (cine !== c) return;
      c.side = 2 * Math.round(Math.min(innerHeight * 0.84, innerWidth) / 2); el.style.setProperty("--lado", c.side + "px");
      const item = Spicetify.Player.data?.item, m = item?.metadata || {}, playing = Spicetify.Player.isPlaying(), total = length(), t = Math.min(Spicetify.Player.getProgress(), total);
      text(title, m.title || item?.name || ""); text(by, (item?.artists || []).map((a) => a.name).join(", ") || m.artist_name || "");
      text(now, clock(t)); text(left, "-" + clock(total - t)); setSeek(total ? t / total : 0); setVol(Spicetify.Player.getVolume?.() ?? 1);
      el.classList.toggle("is-playing", playing);
      for (const b of el.querySelectorAll("[data-k]")) {
        const k = b.dataset.k, s = SPOT[k](); b.disabled = !s || s.disabled; if (s?.ariaLabel && b.ariaLabel !== s.ariaLabel) b.setAttribute("aria-label", s.ariaLabel);
        const icon = k === "play" ? (playing ? PAUSE : PLAY) : b.classList.contains("is-side") ? (s?.querySelector("svg")?.innerHTML || "") : null;
        if (icon !== null && b.icon !== icon) { b.icon = icon; b.innerHTML = k === "play" ? icon : `<svg viewBox="0 0 16 16" width="20" height="20">${icon}</svg>`; }
        if (k === "shuffle") b.classList.toggle("is-active", !!Spicetify.Player.getShuffle()); if (k === "repeat") b.classList.toggle("is-active", !!Spicetify.Player.getRepeat());
      }
      // Los de arriba se copian de los de Spotify, estén los que estén
      const own = topButtons(), sign = own.map((b) => b.ariaLabel + b.disabled + b.getAttribute("aria-checked")).join();
      if (c.sign !== sign) { c.sign = sign; $(".pa-cine-top").replaceChildren(...own.map((s) => {
        const b = document.createElement("button"), svg = s.querySelector("svg"); b.type = "button"; b.disabled = s.disabled && !(isLyrics(s) && spicyButton()); b.setAttribute("aria-label", s.ariaLabel || ""); b.classList.toggle("is-active", s.getAttribute("aria-checked") === "true");
        b.innerHTML = `<svg viewBox="${svg?.getAttribute("viewBox") || "0 0 16 16"}" width="18" height="18">${svg?.innerHTML || ""}</svg>`; if (s === own[0]) topIcon = b.innerHTML;
        b.addEventListener("click", () => {
          const spicy = isLyrics(s) && spicyButton();
          if (spicy) { cameFromCine = true; spicy.click(); setTimeout(() => { if (!spicyFull()) cameFromCine = false; }, 6000); } else ((s === own[own.length - 1] && testId("fullscreen-mode-button")) || s).click();
          soonSync();
        }); return b;
      })); }
      const art = (m.image_xlarge_url || m.image_large_url || m.image_url || "").replace("spotify:image:", "https://i.scdn.co/image/");
      if (art && c.art !== art) { c.art = art; paint(c, art); }
    };
    const wake = () => { el.classList.remove("is-idle"); clearTimeout(c.idle); c.idle = setTimeout(() => { if (Spicetify.Player.isPlaying() && !$(".is-drag") && ![...document.querySelectorAll("#context-menu, [data-tippy-root] [role=menu]")].some((m) => m.offsetWidth)) { el.style.setProperty("--baja", $(".pa-cine-mid > .pa-cine-ctl").offsetHeight / 2 + "px"); el.classList.add("is-idle"); } }, 3000); };
    let px = 0, py = 0;
    el.addEventListener("pointermove", (e) => { if (e.clientX === px && e.clientY === py) return; px = e.clientX; py = e.clientY; wake(); }); el.addEventListener("pointerdown", wake); document.addEventListener("keydown", wake, true);
    c.free = () => { cancelAnimationFrame(c.frame); document.removeEventListener("keydown", wake, true); clearTimeout(c.idle); clearInterval(c.timer); };
    document.body.append(el); c.draw(); melt(c); wake(); c.timer = setInterval(() => { try { c.draw(); } catch (e) { closeCine(); cineOn = false; console.warn("[Animated Covers]", e); } }, 250);
    el.offsetWidth; el.classList.add("is-open");
  }
  // Al cambiar de canción, lo que se veía se funde con la portada nueva
  function paint(c, art) {
    const pic = new Image(); pic.crossOrigin = "anonymous";
    const put = () => {
      if (c.dead || c.art !== art) return;
      const box = c.img.parentElement, now = views[c.view].video, was = now?.classList.contains("is-on") ? now : c.pic;
      if (was) {
        const g = document.createElement("canvas"); g.className = "pa-cine-ghost"; g.width = g.height = 486; g.getContext("2d").drawImage(was, 0, 0, 486, 486);
        box.append(g); g.offsetWidth; g.style.opacity = 0; setTimeout(() => g.remove(), 850);
      }
      c.pic = pic.naturalWidth ? pic : null; c.fresh = 60; c.img.src = art;
    };
    pic.onload = pic.onerror = put; pic.src = art;
  }
  // El fondo son los colores de la portada, no la portada: se reduce a 6 x 6 puntos, así que ya no queda ninguna forma, y con ellos
  // se pintan manchas grandes que giran despacio. Junto a la portada se usan esos mismos puntos en su sitio, para que el borde case.
  // Cada pasada tapa a medias la anterior: todo cambia suave
  const LOW_H = 90, EDGE = 24, tile = document.createElement("canvas"), dot = document.createElement("canvas"), step = document.createElement("canvas"), mini = document.createElement("canvas"), swirl = document.createElement("canvas"), PAD = 90;
  step.width = step.height = 48; mini.width = mini.height = 6;
  // Cada mancha: dónde está su centro, cuánto se pasea, su tamaño, los segundos que tarda en dar la vuelta y su punto de partida
  const BLOBS = [[0.18, 0.3, 0.16, 1.15, 46, 0], [0.85, 0.22, 0.14, 1.05, -38, 2.1], [0.62, 0.85, 0.2, 1.25, 54, 4], [0.36, 0.72, 0.18, 0.8, -31, 5.3], [0.95, 0.75, 0.16, 0.85, 42, 1.2]];
  function colours(c, W, H, secs) {
    const w = W * 2, h = H * 2, x = swirl.getContext("2d"); if (swirl.width !== w + PAD * 2) { swirl.width = w + PAD * 2; swirl.height = h + PAD * 2; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingQuality = "high"; x.drawImage(mini, 0, 0, swirl.width, swirl.height);
    for (const [cx, cy, walk, size, turn, from] of BLOBS) {
      const a = from + (secs / turn) * Math.PI * 2, r = (h * size) / 2;
      x.setTransform(1, 0, 0, 1, PAD + w * (cx + walk * Math.cos(a * 0.8)), PAD + h * (cy + walk * Math.sin(a * 1.1))); x.rotate(a);
      x.save(); x.beginPath(); x.ellipse(0, 0, r * 1.25, r, 0, 0, 7); x.clip(); x.drawImage(mini, -r * 1.4, -r * 1.4, r * 2.8, r * 2.8); x.restore();
    }
  }
  function melt(c) {
    if (c.dead) return;
    c.frame = requestAnimationFrame(() => melt(c));
    let v = views[c.view].video; if (!v?.classList.contains("is-on")) v = c.other?.() || null;
    const t = performance.now(), live = v && v.readyState > 1 && !v.paused, src = live ? v : c.pic;
    const playing = Spicetify.Player.isPlaying();
    if (t - c.last < 40 || !src || !(live || playing || c.fresh > 0)) return;
    if (playing) c.secs = (c.secs || 0) + Math.min(0.1, (t - c.last) / 1000);
    c.last = t; c.fresh--; if (live) c.fresh = 30;
    try {
      const H = LOW_H, W = Math.round((H * innerWidth) / innerHeight), side = (c.side / innerHeight) * H, x0 = c.place === "left" ? 0 : c.place === "right" ? W - side : (W - side) / 2;
      if (c.bg.width !== W * 2) { for (const k of [c.bg, c.near]) { k.width = W * 2; k.height = H * 2; } c.fresh = 60; c.n = 0; }
      if (tile.width !== (W + 2 * EDGE) * 2) { tile.width = (W + 2 * EDGE) * 2; tile.height = (H + 2 * EDGE) * 2; }
      const x = tile.getContext("2d"), y = step.getContext("2d"), z = mini.getContext("2d"), w0 = src.videoWidth || src.naturalWidth, h0 = src.videoHeight || src.naturalHeight, q = Math.min(w0, h0), cut = [(w0 - q) / 2, (h0 - q) / 2, q, q];
      y.imageSmoothingQuality = z.imageSmoothingQuality = x.imageSmoothingQuality = "high"; y.drawImage(src, ...cut, 0, 0, 48, 48); z.drawImage(step, 0, 0, 6, 6); colours(c, W, H, c.secs || 0);
      for (let i = -Math.ceil((x0 + EDGE) / side), to = Math.ceil((W - x0 - side + EDGE) / side); i <= to; i++) for (let j = -1; j <= 1; j++) {
        x.setTransform(i % 2 ? -2 : 2, 0, 0, j ? -2 : 2, 2 * (EDGE + x0 + (i + (i % 2 ? 1 : 0)) * side), 2 * (EDGE + (j + (j ? 1 : 0)) * side));
        x.drawImage(mini, 0, 0, side, side);
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      // Un vídeo ajeno (el Canvas de la canción) se copia; el nuestro ya está puesto encima de la imagen
      if (c.ext) { const show = live && v !== views[c.view].video; if (show) c.ext.getContext("2d").drawImage(v, ...cut, 0, 0, c.ext.width, c.ext.height); c.ext.classList.toggle("is-on", !!show); }
      const a = c.bg.getContext("2d"), b = c.near.getContext("2d"), first = !c.n++;
      a.globalAlpha = first ? 1 : 0.18; a.filter = "blur(26px) saturate(1.7)"; a.drawImage(swirl, -PAD, -PAD);
      b.globalAlpha = first ? 1 : 0.45; b.filter = "blur(12px) saturate(1.35)"; b.drawImage(tile, -2 * EDGE, -2 * EDGE);
      // Con colores claros detrás de las letras se oscurece más, para que se lean
      if (c.n % 24 === 1) try {
        if (c.floor) centre(c);
        dot.width = dot.height = 8; const d = dot.getContext("2d", { willReadFrequently: true }); if (c.floor) d.drawImage(c.bg, 0, 0, 8, 8); else d.drawImage(c.bg, W * 0.6, H * 1.4, W * 0.8, H * 0.6, 0, 0, 8, 8);
        const p = d.getImageData(0, 0, 8, 8).data, mean = (ok) => { let s = 0, n = 0; for (let i = 0; i < 64; i++) if (ok(i % 8, i >> 3)) { s += 0.2126 * p[i * 4] + 0.7152 * p[i * 4 + 1] + 0.0722 * p[i * 4 + 2]; n++; } return s / n; };
        // Con la letra a un lado manda lo más claro de los dos sitios donde hay texto: detrás de la letra y debajo del título
        const flip = c.place === "right", light = c.floor ? Math.max(mean((x) => (flip ? x < 4 : x > 3)), mean((x, y) => y > 5 && (flip ? x > 4 : x < 3))) : mean(() => true);
        c.veil.style.opacity = Math.min(1, Math.max(c.floor || 0.3, light / (c.floor ? 130 : 170))).toFixed(2);
      } catch { c.veil.style.opacity = 0.7; }
    } catch (e) { cancelAnimationFrame(c.frame); console.warn("[Animated Covers]", e.message); }
  }
  // En la pantalla completa de Spicy Lyrics. Su diseño para los Canvas ya deja el título y los controles abajo, a un lado:
  // se le pide ese mismo, y nuestra capa va detrás de sus letras y delante de sus fondos. Al salir queda como estaba
  let spicy = null;
  function syncSpicy() {
    const page = on && cineOn ? spicyFull() : null, bar = page?.classList.contains("NowBarStatus__Open") && !page.classList.contains("CompactMode") && !page.classList.contains("ForcedCompactMode") ? page.querySelector(".ContentBox > .NowBar") : null;
    const meta = Spicetify.Player.data?.item?.metadata || {}, art = (meta.image_xlarge_url || meta.image_large_url || meta.image_url || "").replace("spotify:image:", "https://i.scdn.co/image/");
    if (!bar || !art || (spicy && spicy.page !== page)) closeSpicy(); if (!bar || !art) return;
    if (!spicy) {
      const el = document.createElement("div"); el.className = "pa-spicy";
      el.innerHTML = '<canvas class="pa-cine-bg"></canvas><canvas class="pa-cine-near"></canvas><div class="pa-cine-art"><img alt=""><canvas class="pa-spicy-ext" width="720" height="720"></canvas></div><div class="pa-cine-veil"></div>';
      const $ = (q) => el.querySelector(q), c = (spicy = { el, page, img: $("img"), veil: $(".pa-cine-veil"), bg: $(".pa-cine-bg"), near: $(".pa-cine-near"), ext: $(".pa-spicy-ext"), art: null, pic: null, frame: 0, last: 0, n: 0, fresh: 60, view: 5, floor: 0.55 });
      // El Canvas que pone Spicy solo se usa si el álbum no tiene portada animada
      c.other = () => { const a = playingAlbum(); return a && recall(a.id) === 0 ? page.querySelector(".CanvasStage .CanvasLayer.Current video") : null; };
      bar.before(el); melt(c); el.offsetWidth; el.classList.add("is-open");
    }
    const c = spicy, box = bar.parentElement;
    if (c.el.nextElementSibling !== bar) bar.before(c.el);
    c.place = box.classList.contains("LyricsHidden") ? "center" : page.classList.contains("NowBarSide__Left") ? "left" : "right";
    const side = 2 * Math.round((c.place === "center" ? Math.min(innerHeight * 0.84, innerWidth) : Math.min(innerHeight, innerWidth * 0.58)) / 2);
    if (c.side !== side || c.was !== c.place) { c.side = side; c.was = c.place; c.fresh = 60; c.n = 0; c.el.style.setProperty("--lado", side + "px"); for (const p of ["left", "right"]) c.el.classList.toggle("is-" + p, c.place === p); }
    if (!page.classList.contains("CanvasImmersive")) { page.classList.add("CanvasImmersive"); c.dock = true; const m = bar.querySelector(".Header > .MediaBox"); if (m) bar.style.setProperty("--CanvasSquareTop", Math.round(m.getBoundingClientRect().top - bar.getBoundingClientRect().top) + "px"); }
    centre(c); if (c.art !== art) { c.art = art; paint(c, art); }
  }
  // El bloque de los controles se lleva al centro de la parte de la portada que se ve entera (la otra ya se está deshaciendo)
  function centre(c) {
    const bar = c.el.nextElementSibling, view = bar?.querySelector(":scope > .CenteredView"); if (!view || !c.place || c.place === "center") return;
    const r = view.getBoundingClientRect(), all = c.el.getBoundingClientRect(), now = parseFloat(getComputedStyle(view).translate) || 0, mid = c.side * 0.45;
    const x = Math.round((c.place === "left" ? all.left + mid : all.right - mid) - (r.left + r.width / 2 - now));
    if (r.width && Math.abs(x - (c.x ?? 1e9)) > 1) { c.x = x; bar.style.setProperty("--pa-x", x + "px"); }
  }
  function closeSpicy() {
    const c = spicy; if (!c) return; spicy = null; c.dead = true; cancelAnimationFrame(c.frame); c.el.nextElementSibling?.style.removeProperty("--pa-x"); c.el.remove();
    if (c.dock && !c.page.querySelector(".CanvasStage .CanvasLayer.Current")) c.page.classList.remove("CanvasImmersive");
  }
  function closeCine() { if (!cine) return; cine.dead = true; cine.free(); cine.el.remove(); cine = null; }
  function syncCine() { if (!cineWanted()) closeCine(); else if (!cine) openCine(); else cine.draw(); }

  function sync() {
    if (dead) return;
    try {
      syncBig(); syncCine(); syncSpicy(); syncBack();
      const page = pageAlbum(), playing = playingAlbum();
      // Nunca dos vídeos de lo mismo a la vez: si el Canvas de este álbum ya se mueve, su portada se queda quieta
      const quiet = page && page.id === playing?.id && canvasPlaying(), albums = [quiet ? null : page, playing, playing, playing, playing, playing];
      // Solo se convierte lo que tiene dónde verse
      const seen = views.map(cover), side = seen[1] || seen[2] || seen[3] || seen[4] || seen[5];
      wanted = on ? [seen[0] && albums[0], side && playing, soon, side && (recall(nextAlbum()?.id) !== undefined || saved.has(nextAlbum()?.id)) && nextAlbum()].filter(Boolean) : [];
      pump();
      if (on && side) askQueue();
      views.forEach((v, i) => show(v, albums[i]));
      release();
    } catch (e) { views.forEach(drop); big.remove(); grow.remove(); closeCine(); closeSpicy(); dropBack(); console.warn("[Animated Covers]", e); }
  }

  const ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x=".75" y="5.25" width="10" height="10" rx="1.5"/><path d="M3.6 3h7.9A1.5 1.5 0 0 1 13 4.5v7.9M6.2.75h7.3a1.75 1.75 0 0 1 1.75 1.75v7.3"/><path d="M4.4 7.9v4.7l3.7-2.35z" fill="currentColor" stroke="none"/></svg>';
  const label = () => (on ? T.on : T.off);
  const button = new Spicetify.Playbar.Button(label(), ICON, () => { on = !on; store.set("on", on); button.active = on; button.label = label(); sync(); }, false, on);

  // Al cambiar de página se mira varias veces seguidas, para no esperar al repaso de cada segundo
  const soonSync = () => [30, 120, 250, 400, 600, 800].forEach((t) => setTimeout(sync, t));
  // En el menú del perfil, junto a las opciones de las demás extensiones
  let wipeItem = null, cineItem = null;
  try {
    cineItem = new Spicetify.Menu.Item(T.cine, cineOn, (self) => { cineOn = !cineOn; store.set("cine", cineOn); self.setState(cineOn); sync(); });
    cineItem.register();
  } catch {}
  try {
    wipeItem = new Spicetify.Menu.Item(T.wipe, false, () => wipe().then(() => Spicetify.showNotification?.(T.wiped), () => Spicetify.showNotification?.(T.wipeFail, true)),
      '<path d="M2 4h12M6 4V1.75h4V4M3.5 4l.75 10.25h7.5L12.5 4M6.5 7v4.5M9.5 7v4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>');
    wipeItem.register();
  } catch {}
  Spicetify.Platform.History.listen(soonSync);
  Spicetify.Player.addEventListener("songchange", soonSync);
  const onPlay = () => cine && sync();
  Spicetify.Player.addEventListener("onplaypause", onPlay);
  document.addEventListener("pointerover", onHover, { passive: true }); document.addEventListener("pointerdown", onHover, { passive: true });
  document.addEventListener("visibilitychange", sync); document.addEventListener("fullscreenchange", soonSync);
  // Al volver internet se reintenta todo ya
  const onOnline = () => { fails = restUntil = appleRest = appleFails = lastGroup = 0; failed.clear(); sync(); };
  addEventListener("online", onOnline);
  addEventListener("resize", sync);
  const timer = setInterval(sync, 1000);
  function quitar() { dead = true; removeEventListener("online", onOnline); clearInterval(timer); clearTimeout(hoverTimer); clearTimeout(keepTimer); document.removeEventListener("pointerover", onHover); document.removeEventListener("pointerdown", onHover); closeCine(); closeSpicy(); dropBack(); Spicetify.Player.removeEventListener?.("onplaypause", onPlay); views.forEach(drop); big.remove(); grow.remove(); style.remove(); try { cineItem?.deregister(); } catch {} button.deregister?.(); try { wipeItem?.deregister(); } catch {} button.element?.remove(); delete window.__animatedCovers; }
  sync();
  tidy().catch(() => {});
})();

// ---------- Contador anónimo de SrPictus ----------
// Una vez al día avisa de que esta extensión se está usando, con un número aleatorio generado en este ordenador. Nada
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
})("animated-covers", true);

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
})("animated-covers", "Animated Covers", "#26324f", false);

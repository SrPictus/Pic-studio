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
  const MAX_SAVED = 30, SAVED_DAYS = 30, NONE_DAYS = 7, KNOWN_DAYS = 30, MAX_KNOWN = 1000, DAILY = 150;
  // Tras borrarlo todo no se vuelve a guardar nada hasta reiniciar Spotify: así se puede desinstalar sin dejar restos
  let wiped = false;
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d; } catch { return d; } },
    set: (k, v) => { if (wiped && k !== "on" && k !== "big") return; try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} },
  };
  let on = store.get("on", true);
  const T = (Spicetify.Locale?.getLocale?.() || document.documentElement.lang || navigator.language || "en").toLowerCase().startsWith("es")
    ? { on: "Portadas animadas: activadas", off: "Portadas animadas: apagadas", grow: "Ver la portada grande", shrink: "Cerrar la portada grande", wipe: "Animated Covers: borrar las portadas guardadas", wiped: "Portadas guardadas borradas. No se guardará ninguna más hasta que reinicies Spotify.", wipeFail: "No se han podido borrar las portadas guardadas.", broken: "Animated Covers no funciona en esta versión de Spotify." }
    : { on: "Animated covers: on", off: "Animated covers: off", grow: "Show the cover bigger", shrink: "Close the big cover", wipe: "Animated Covers: delete saved covers", wiped: "Saved covers deleted. No more will be saved until you restart Spotify.", wipeFail: "The saved covers couldn't be deleted.", broken: "Animated Covers doesn't work on this version of Spotify." };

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
    @keyframes pa-big { from { opacity: 0; transform: scale(.3); } }`;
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
  // Si el buscador no responde se espera cada vez más. Y hay un tope de preguntas al día por persona
  let fails = 0, restUntil = 0;
  async function ask(albums, ids, exact, ahead) {
    const day = new Date().toISOString().slice(0, 10), used = store.get("used", null), n = used?.[0] === day ? used[1] : 0;
    if (Date.now() < restUntil || n >= DAILY) throw Object.assign(new Error("no more lookups for now"), { quiet: true });
    store.set("used", [day, n + 1]);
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
  const asked = new Map(), missing = new Map();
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
    if (unknown(next) && Date.now() < missing.get(next.id) && !(failed.get(next.id) > Date.now())) findVideo(next).catch(() => failed.set(next.id, Date.now() + 60000));
    if (Date.now() - lastGroup < 20000) return;
    for (let n = 0; n < 40 && list.size < 20; n++) {
      const a = nextAlbum(n); if (!unknown(a) || Date.now() < missing.get(a.id)) continue;
      if (!list.size && n > 3) return;
      list.set(a.id, a);
    }
    if (!list.size) return;
    const all = [...list.values()]; asking = true; lastGroup = Date.now();
    ask(all, null, false, true).then((r) => all.forEach((a, i) => { if (r[i] === null) missing.set(a.id, Date.now() + 900000); }), () => { lastGroup = Date.now() + 60000; }).finally(() => { asking = false; });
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
  const views = [{ box: ".main-entityHeader-imageContainer", hero: true }, { box: ".main-nowPlayingView-coverArtContainer" }, { box: ".pa-big" }, { box: ".main-nowPlayingWidget-coverArt" }];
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
    clearTimeout(hoverTimer); hovered = album?.id || null; if (!album) return;
    hoverTimer = setTimeout(() => findVideo(album).then((mp4) => { if (mp4 && hovered === album.id) { soon = album; sync(); } }).catch(() => {}), e.type === "pointerdown" ? 0 : 120);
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
    const seen = (img) => (img?.offsetWidth && img.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? img : null);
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
    if (!on || !pic || !bar) { big.remove(); grow.remove(); return; }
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

  function sync() {
    if (dead) return;
    try {
      syncBig();
      const page = pageAlbum(), playing = playingAlbum();
      // Nunca dos vídeos de lo mismo a la vez: si el Canvas de este álbum ya se mueve, su portada se queda quieta
      const quiet = page && page.id === playing?.id && canvasPlaying(), albums = [quiet ? null : page, playing, playing, playing];
      // Solo se convierte lo que tiene dónde verse
      const seen = views.map(cover), side = seen[1] || seen[2] || seen[3];
      wanted = on ? [seen[0] && albums[0], side && playing, soon, side && (recall(nextAlbum()?.id) !== undefined || saved.has(nextAlbum()?.id)) && nextAlbum()].filter(Boolean) : [];
      pump();
      if (on && side) askQueue();
      views.forEach((v, i) => show(v, albums[i]));
      release();
    } catch (e) { views.forEach(drop); big.remove(); grow.remove(); console.warn("[Animated Covers]", e); }
  }

  const ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x=".75" y="5.25" width="10" height="10" rx="1.5"/><path d="M3.6 3h7.9A1.5 1.5 0 0 1 13 4.5v7.9M6.2.75h7.3a1.75 1.75 0 0 1 1.75 1.75v7.3"/><path d="M4.4 7.9v4.7l3.7-2.35z" fill="currentColor" stroke="none"/></svg>';
  const label = () => (on ? T.on : T.off);
  const button = new Spicetify.Playbar.Button(label(), ICON, () => { on = !on; store.set("on", on); button.active = on; button.label = label(); sync(); }, false, on);

  // Al cambiar de página se mira varias veces seguidas, para no esperar al repaso de cada segundo
  const soonSync = () => [30, 120, 250, 400, 600, 800].forEach((t) => setTimeout(sync, t));
  // En el menú del perfil, junto a las opciones de las demás extensiones
  let wipeItem = null;
  try {
    wipeItem = new Spicetify.Menu.Item(T.wipe, false, () => wipe().then(() => Spicetify.showNotification?.(T.wiped), () => Spicetify.showNotification?.(T.wipeFail, true)),
      '<path d="M2 4h12M6 4V1.75h4V4M3.5 4l.75 10.25h7.5L12.5 4M6.5 7v4.5M9.5 7v4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>');
    wipeItem.register();
  } catch {}
  Spicetify.Platform.History.listen(soonSync);
  Spicetify.Player.addEventListener("songchange", soonSync);
  document.addEventListener("pointerover", onHover, { passive: true }); document.addEventListener("pointerdown", onHover, { passive: true });
  document.addEventListener("visibilitychange", sync);
  // Al volver internet se reintenta todo ya
  const onOnline = () => { fails = restUntil = appleRest = appleFails = lastGroup = 0; failed.clear(); sync(); };
  addEventListener("online", onOnline);
  addEventListener("resize", sync);
  const timer = setInterval(sync, 1000);
  function quitar() { dead = true; removeEventListener("online", onOnline); clearInterval(timer); clearTimeout(hoverTimer); clearTimeout(keepTimer); document.removeEventListener("pointerover", onHover); document.removeEventListener("pointerdown", onHover); views.forEach(drop); big.remove(); grow.remove(); style.remove(); button.deregister?.(); try { wipeItem?.deregister(); } catch {} button.element?.remove(); delete window.__animatedCovers; }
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

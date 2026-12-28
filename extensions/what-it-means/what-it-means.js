// Lyrics Meaning (formerly What It Means) — by SrPictus
// Lo que significa cada verso, en la letra de Spotify y en Spicy Lyrics: los versos que tienen nota se marcan y al
// hacer clic se abre un panel al costado de la letra (sin taparla) con todas las notas de la canción y de qué trata.
// Las notas vienen de Genius a través de un intermediario propio (Cloudflare Worker) que guarda el token en secreto.
(function whatItMeans() {
  if (!window.Spicetify?.Player?.addEventListener || !document.body) return setTimeout(whatItMeans, 400);

  const WORKER = "https://genius-notas.davsevb19.workers.dev/song";
  // Idioma: el que la persona elija en el panel (se recuerda); si no eligió, el de Spotify.
  // Las notas se traducen a ese idioma con el traductor de Google, desde el propio Spotify
  const LANGS = { "": "Original", es: "Español", en: "English", pt: "Português", fr: "Français", it: "Italiano", de: "Deutsch" };
  const PREF = "what-it-means:lang";
  const spotifyLang = (Spicetify.Locale?.getLocale?.() || navigator.language || "en").slice(0, 2).toLowerCase();
  const savedLang = localStorage.getItem(PREF);
  let lang = savedLang !== null ? savedLang : spotifyLang !== "en" && LANGS[spotifyLang] ? spotifyLang : "";
  const TEXTS = {
    es: { notes: (n) => (n === 1 ? "1 nota" : `${n} notas`), noNotes: "sin notas", errorShort: "sin conexión", none: "Esta letra todavía no tiene notas", noSong: "Esta canción no tiene notas en Genius", error: "No se pudieron traer las notas",
      about: "De qué trata", inLyrics: "En la letra", producers: "Producción", writers: "Composición", jump: "Ir al verso", source: "Notas de Genius", more: "Leer más", less: "Leer menos",
      verified: "Verificada por el artista", close: "Cerrar", translating: "Traduciendo…", translated: "Traducido con Google", original: "Ver original", showTr: "Ver traducción",
      trFail: "No se pudo traducir", langLabel: "Idioma de las notas",
      rel: { samples: "Samplea", sampled_in: "Sampleada en", interpolates: "Interpola", interpolated_by: "Interpolada en", cover_of: "Versión de", covered_by: "Versionada por", remix_of: "Remix de", remixed_by: "Remixes", live_version_of: "En vivo de" } },
    en: { notes: (n) => (n === 1 ? "1 note" : `${n} notes`), noNotes: "no notes", errorShort: "offline", none: "These lyrics have no notes yet", noSong: "This song has no notes on Genius", error: "Couldn't load the notes",
      about: "What it's about", inLyrics: "In the lyrics", producers: "Produced by", writers: "Written by", jump: "Go to line", source: "Notes from Genius", more: "Read more", less: "Read less",
      verified: "Verified by the artist", close: "Close", translating: "Translating…", translated: "Translated by Google", original: "Show original", showTr: "Show translation",
      trFail: "Couldn't translate", langLabel: "Notes language",
      rel: { samples: "Samples", sampled_in: "Sampled in", interpolates: "Interpolates", interpolated_by: "Interpolated by", cover_of: "Cover of", covered_by: "Covered by", remix_of: "Remix of", remixed_by: "Remixed by", live_version_of: "Live version of" } },
  };
  const texts = () => TEXTS[lang] || TEXTS[spotifyLang] || TEXTS.en;
  let T = texts();

  // ---------- Estilos: colores del tema que haya puesto (el acento es el de sus botones) ----------
  const style = document.createElement("style");
  style.id = "what-it-means-style";
  style.textContent = `
:root { --el-acc: var(--spice-rgb-button, 255, 255, 100); }
/* el icono de la barra, centrado como los de Spotify (si no, queda en línea con el texto y sube 2-3 px) */
button[aria-label="Lyrics Meaning"] > span { display: flex !important; }
button[aria-label="Lyrics Meaning"] svg { display: block; }
.el-line { cursor: pointer; }
.el-line > :first-child { text-decoration: underline dotted rgba(var(--el-acc), 0.8); text-decoration-thickness: 2px; text-underline-offset: 0.22em; }
.el-line:hover > :first-child, .el-line.el-sel > :first-child { text-decoration-style: solid; }
/* Spicy Lyrics anima sus palabras una a una y no heredan el subrayado: un puntito al final del verso */
.el-line.el-spicy > :first-child { text-decoration: none; }
.el-line.el-spicy::after { content: ""; display: inline-block; flex: none; align-self: center; width: 0.36em; height: 0.36em; margin-left: 0.35em; border-radius: 50%;
  background: rgb(var(--el-acc)); box-shadow: 0 0 10px 2px rgba(var(--el-acc), 0.85); vertical-align: middle; transition: transform 0.15s; }
.el-line.el-spicy:hover::after, .el-line.el-spicy.el-sel::after { transform: scale(1.45); }

.el-chip { all: unset; box-sizing: border-box; display: inline-flex; width: fit-content; align-self: flex-start; align-items: center; gap: 10px; margin: 12px 0 20px !important;
  padding: 9px 10px 9px 16px; border-radius: 999px; background: rgb(var(--el-acc)); color: var(--spice-button-text, #000);
  box-shadow: 0 6px 22px rgba(var(--el-acc), 0.45); font-family: var(--encore-body-font-stack, inherit); font-size: 15px; font-weight: 800; line-height: 1.2;
  letter-spacing: 0; text-transform: none; cursor: pointer; transition: transform 0.15s, box-shadow 0.15s;
  animation: el-pop 0.45s cubic-bezier(0.3, 1.5, 0.5, 1), el-glow 2.2s ease-in-out 0.5s 3; }
.el-chip:hover { transform: scale(1.05); box-shadow: 0 8px 30px rgba(var(--el-acc), 0.7); }
.el-chip span { padding: 4px 10px; border-radius: 999px; background: rgba(255, 255, 255, 0.35); font-size: 13px; font-weight: 700; }
@keyframes el-pop { from { opacity: 0; transform: scale(0.7); } }
@keyframes el-glow { 50% { box-shadow: 0 6px 34px 6px rgba(var(--el-acc), 0.75); } }
.el-chip.el-chip-spicy { position: absolute; top: 20px; left: 20px; z-index: 50; margin: 0 !important; }
.el-host.el-open .el-chip { display: none; }

.el-host { --el-w: clamp(280px, 30%, 400px); }
.el-host.el-open .el-roomy { padding-right: calc(var(--el-w) + 40px) !important; box-sizing: border-box; }
.el-panel { position: absolute; top: 16px; right: 16px; bottom: 16px; width: var(--el-w); z-index: 60; display: flex; flex-direction: column; box-sizing: border-box; overflow: hidden;
  border-radius: 18px; background: rgba(var(--spice-rgb-main-elevated, 30, 30, 30), 0.88); color: var(--spice-text, #fff); box-shadow: 0 14px 40px rgba(0, 0, 0, 0.25);
  font-family: var(--encore-body-font-stack, inherit); font-size: 14px; font-weight: 400; line-height: 1.5; letter-spacing: 0; text-transform: none; text-align: left; animation: el-in 0.2s ease-out; }
@keyframes el-in { from { opacity: 0; transform: translateX(14px); } }
.el-panel * { box-sizing: border-box; }
.el-panel [hidden] { display: none !important; }
.el-head { display: flex; align-items: center; gap: 8px; padding: 14px 12px 8px 18px; }
.el-head b { flex: 1; font-size: 15px; font-weight: 800; }
.el-lang { padding: 4px 8px; border: 0; border-radius: 999px; background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.1); color: var(--spice-text, #fff); font: inherit; font-size: 12px; cursor: pointer; }
.el-lang option { background: var(--spice-main-elevated, #242424); color: var(--spice-text, #fff); }
.el-x { all: unset; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; cursor: pointer; font-size: 18px; line-height: 1; color: var(--spice-subtext, #b3b3b3); }
.el-x:hover { background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.1); color: var(--spice-text, #fff); }
.el-scroll { flex: 1; overflow-y: auto; padding: 4px 18px 18px; scrollbar-width: thin; scrollbar-color: rgba(var(--spice-rgb-text, 255, 255, 255), 0.25) transparent; }
.el-song h3 { margin: 2px 0 0; font-size: 18px; font-weight: 800; line-height: 1.25; }
.el-meta { margin: 2px 0 10px; font-size: 12px; color: var(--spice-subtext, #b3b3b3); }
.el-text { white-space: pre-line; color: var(--spice-subtext, #b3b3b3); }
.el-clamp { display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden; }
.el-link { all: unset; cursor: pointer; font-size: 12px; font-weight: 700; color: var(--spice-text, #fff); }
.el-link:hover { text-decoration: underline; }
.el-credits { margin-top: 10px; font-size: 12px; color: var(--spice-subtext, #b3b3b3); }
.el-credits div { margin-top: 3px; }
.el-credits b { color: var(--spice-text, #fff); font-weight: 600; }
.el-sep { margin: 20px 0 8px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--spice-subtext, #b3b3b3); }
.el-msg { margin: 8px 0; color: var(--spice-subtext, #b3b3b3); }
.el-note { position: relative; margin: 0 -8px 6px; padding: 10px 10px 10px 16px; border-radius: 12px; cursor: pointer; transition: background 0.15s; }
.el-note:hover { background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.05); }
.el-note::before { content: ""; position: absolute; left: 4px; top: 12px; bottom: 12px; width: 3px; border-radius: 3px; background: rgba(var(--el-acc), 0.35); }
.el-note.el-on { background: rgba(var(--el-acc), 0.13); }
.el-note.el-on::before { background: rgb(var(--el-acc)); }
.el-q { margin: 0 0 3px; font-weight: 700; white-space: pre-line; color: var(--spice-text, #fff); }
.el-qtr { margin: -1px 0 5px; font-weight: 600; font-style: italic; white-space: pre-line; color: rgb(var(--el-acc)); }
.el-note:not(.el-on) .el-text { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.el-row { display: none; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 8px; font-size: 12px; color: var(--spice-subtext, #b3b3b3); }
.el-note.el-on .el-row { display: flex; }
.el-row button { all: unset; cursor: pointer; padding: 4px 11px; border-radius: 999px; background: rgb(var(--el-acc)); color: var(--spice-button-text, #000); font-weight: 700; }
.el-row button:hover { filter: brightness(1.1); }
.el-badge { color: rgb(var(--el-acc)); }
.el-foot { display: flex; flex-wrap: wrap; gap: 4px 10px; padding: 10px 18px 14px; font-size: 11px; color: var(--spice-subtext, #b3b3b3); }
.el-foot a, .el-foot button { all: unset; cursor: pointer; text-decoration: underline; }
`;
  document.head.append(style);

  // ---------- Datos ----------
  const cache = new Map(); // uri -> promesa con lo que devuelve el Worker
  let current = null; // { uri, data }

  function songInfo() {
    const it = Spicetify.Player.data?.item;
    if (!it?.uri || !/^spotify:track:/.test(it.uri)) return null;
    return { uri: it.uri, title: it.name || it.metadata?.title || "", artist: (it.artists || []).map((a) => a.name).join(", ") || it.metadata?.artist_name || "" };
  }
  // Spotify añade cosas al título que en Genius no están: 'I Knew It - From "Toy Story 5"', '(feat. X)', '- Remastered 2011'
  const cleanTitle = (t) => t.replace(/\s+-\s+.*$/, "").replace(/\s*[\(\[](feat|ft|with|from|con|remaster|live|en vivo|version|versión|edit|mix)\b[^\)\]]*[\)\]]/gi, "").trim() || t;
  const ask = (title, artist) => fetch(`${WORKER}?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist)}`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
  // Lo que ya se trajo se guarda en este ordenador: una canción repetida no vuelve a preguntar.
  // Con notas, 7 días; sin notas o sin encontrar, 1 hora (puede ser nueva y las notas llegan después). Máximo 60 canciones
  const SONGS = "what-it-means:songs", SONG_MAX = 60;
  let songs = (() => { try { return JSON.parse(localStorage.getItem(SONGS)) || {}; } catch { return {}; } })();
  const songTtl = (d) => (notesOf(d).length ? 7 * 86400000 : 3600000);
  function keepSong(uri, d) {
    if (d.error) return;
    songs[uri] = { t: Date.now(), d };
    const keys = Object.keys(songs).sort((a, b) => songs[a].t - songs[b].t);
    while (keys.length > SONG_MAX) delete songs[keys.shift()];
    for (let tries = 0; tries < 4; tries++) {
      try { localStorage.setItem(SONGS, JSON.stringify(songs)); return; }
      catch { const ks = Object.keys(songs).sort((a, b) => songs[a].t - songs[b].t); ks.slice(0, Math.ceil(ks.length / 2)).forEach((k) => delete songs[k]); }
    }
  }
  function fetchSong(s) {
    const kept = songs[s.uri];
    if (kept && Date.now() - kept.t < songTtl(kept.d)) return Promise.resolve(kept.d);
    if (!cache.has(s.uri)) {
      const t = cleanTitle(s.title);
      const p = ask(t, s.artist)
        .then((d) => (!d.found && t !== s.title ? ask(s.title, s.artist) : d)) // por si el título completo sí era el bueno
        .then((d) => { keepSong(s.uri, d); return d; })
        .catch((e) => ({ error: String(e.message || e) }))
        .finally(() => cache.delete(s.uri));
      cache.set(s.uri, p);
    }
    return cache.get(s.uri);
  }

  // Nadie gasta nada hasta que pulsa el botón. Desde ahí queda "encendido": mientras tenga la letra abierta, las
  // siguientes canciones se cargan solas. Al cerrar el panel con la × se apaga otra vez
  let active = false;
  function load() {
    sel = -1;
    const s = songInfo();
    // al abrir Spotify aún no sabe qué suena: se vuelve a mirar en un momento
    if (!s && !Spicetify.Player.data?.item && (load.tries = (load.tries || 0) + 1) < 30) { setTimeout(load, 2000); return; }
    current = s ? { ...s, data: null, times: null, asked: false } : null;
    scan();
  }
  // trae las notas de la canción actual (solo una vez por canción)
  async function request() {
    const c = current; if (!c || c.asked) return;
    c.asked = true;
    // los tiempos de cada línea (la letra sincronizada de Spotify), para "Ir al verso"
    lyricTimes(c.uri).then((t) => { if (current === c) { c.times = t; refreshJump(); } });
    const data = await fetchSong(c);
    if (current !== c) return; // ya cambió de canción
    c.data = data;
    scan();
  }

  // ---------- Traducción (Google, desde aquí) y memoria local ----------
  // Se guarda por canción e idioma en este Spotify: como mucho 200 canciones y 30 días; lo más viejo se borra solo
  const STORE = "what-it-means:tr", MAX_SONGS = 200, MAX_AGE = 30 * 86400000;
  let store = (() => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } })();
  function prune() {
    const now = Date.now();
    for (const k of Object.keys(store)) if (now - store[k].t > MAX_AGE) delete store[k];
    const keys = Object.keys(store).sort((a, b) => store[a].t - store[b].t);
    while (keys.length > MAX_SONGS) delete store[keys.shift()];
  }
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      prune();
      try { localStorage.setItem(STORE, JSON.stringify(store)); }
      catch { const keys = Object.keys(store).sort((a, b) => store[a].t - store[b].t); keys.slice(0, keys.length / 2).forEach((k) => delete store[k]); try { localStorage.setItem(STORE, JSON.stringify(store)); } catch {} }
    }, 500);
  }
  prune();

  // ---------- Tiempos de la letra (para saltar a un verso) ----------
  async function lyricTimes(uri) {
    try {
      const id = uri.split(":")[2];
      const r = await Spicetify.CosmosAsync.get(`https://spclient.wg.spotify.com/color-lyrics/v2/track/${id}?format=json&vocalRemoval=false&market=from_token`);
      if (r?.lyrics?.syncType !== "LINE_SYNCED" && r?.lyrics?.syncType !== "SYLLABLE_SYNCED") return [];
      return (r.lyrics.lines || []).map((l) => ({ t: +l.startTimeMs, ln: norm(l.words) })).filter((l) => l.ln.length >= 3);
    } catch { return []; }
  }
  // cuándo suena la primera línea de la nota i (o -1)
  function timeOf(i) {
    const lines = current?.times; if (!lines?.length || !parts[i]) return -1;
    for (const p of parts[i]) { const hit = lines.find((l) => sameLine(l.ln, p)); if (hit) return hit.t; }
    return -1;
  }
  function refreshJump() {
    panel?.querySelectorAll(".el-note").forEach((n) => { const b = n.querySelector("[data-jump]"); if (b) b.hidden = timeOf(+n.dataset.i) < 0; });
  }

  // traduce un texto (en trozos, por si es largo); null si ya está en ese idioma
  async function gtranslate(text, to) {
    const chunks = []; let cur = "";
    for (const p of text.split(/(\n+)/)) { if ((cur + p).length > 1500 && cur) { chunks.push(cur); cur = ""; } cur += p; }
    if (cur) chunks.push(cur);
    let out = "", src = "";
    for (const c of chunks) {
      if (!c.trim()) { out += c; continue; }
      const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${to}&dt=t&q=${encodeURIComponent(c)}`);
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      src = src || j[2];
      out += (j[0] || []).map((x) => x[0]).join("");
    }
    return src && src.slice(0, 2) === to ? null : out;
  }
  // Nombres que no se traducen ("stupid song" no es "canción estúpida"): la canción, el álbum, los artistas y los
  // créditos se cambian por ⟦0⟧, ⟦1⟧… antes de mandar el texto a Google y se devuelven tal cual después
  function names(d) {
    const out = new Set();
    const add = (s) => String(s || "").split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\(|\)|—)\s*/i).concat(String(s || "")).forEach((x) => { x = x.trim(); if (x.length >= 3) out.add(x); });
    add(d.title); add(d.album); add(d.artist);
    [...(d.producers || []), ...(d.writers || []), ...Object.values(d.relationships || {}).flat()].forEach(add);
    return [...out].sort((a, b) => b.length - a.length);
  }
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function shield(text, d) {
    const kept = [];
    let q = text;
    for (const n of names(d)) {
      q = q.replace(new RegExp(`(?<![\\p{L}\\p{N}])${reEsc(n)}(?![\\p{L}\\p{N}])`, "giu"), (m) => { kept.push(m); return `⟦${kept.length - 1}⟧`; });
    }
    return { q, back: (s) => s && s.replace(/⟦\s*(\d+)\s*⟧/g, (m, i) => kept[+i] ?? m) };
  }
  const pending = new Map();
  // texto de una nota ("n3") o de "De qué trata" ("about") de la canción actual, en el idioma elegido
  function translated(key, text) {
    const d = current?.data; if (!lang || !d?.id || !text) return Promise.resolve(null);
    const sk = `${d.id}:${lang}`, entry = store[sk];
    if (entry && key in entry.v) { entry.t = Date.now(); save(); return Promise.resolve(entry.v[key]); }
    const pk = sk + ":" + key;
    if (!pending.has(pk)) {
      // en la letra misma sí se traduce todo (si el verso dice "stupid song", en español es "canción estúpida")
      const { q, back } = key[0] === "f" ? { q: text, back: (x) => x } : shield(text, d);
      pending.set(pk, gtranslate(q, lang).then(back).then((tr) => {
        (store[sk] ||= { t: 0, v: {} }).v[key] = tr; store[sk].t = Date.now(); save(); return tr;
      }).finally(() => pending.delete(pk)));
    }
    return pending.get(pk);
  }

  // ---------- Emparejar los trozos de las notas con las líneas de la letra ----------
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘`´]/g, "'")
    .replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/'/g, "").replace(/\s+/g, " ").trim();
  const words = (s) => new Set(s.split(" ").filter(Boolean));
  function sameLine(ln, part) {
    if (ln === part) return true;
    // sin espacios: Spicy Lyrics parte palabras en sílabas o letras ("a round", "m i n d")
    const cl = ln.replace(/ /g, ""), cp = part.replace(/ /g, "");
    if (cl === cp || (cp.includes(cl) && cl.length >= Math.min(12, cp.length * 0.5)) || (cl.includes(cp) && cp.length >= cl.length * 0.6)) return true;
    if (part.includes(ln) && ln.length >= Math.min(14, part.length * 0.5)) return true;
    if (ln.includes(part) && part.length >= ln.length * 0.6) return true;
    const a = words(ln), b = words(part); if (a.size < 3 || b.size < 3) return false;
    let both = 0; a.forEach((w) => b.has(w) && both++);
    return both / Math.max(a.size, b.size) >= 0.75;
  }
  let parts = [];
  function prepare(notes) { parts = notes.map((n) => n.fragment.split(/\n+/).map(norm).filter((p) => p.length >= 3)); }

  // Letra de Spotify: <div dir="auto"> con un único hijo (el texto), todas seguidas dentro del mismo bloque.
  // (Spotify no les pone nombre fijo y sus clases cambian con cada versión: se reconocen por esa forma)
  function lyricBlocks() {
    const blocks = new Set();
    for (const t of document.querySelectorAll('div[dir="auto"] > div:only-child')) {
      const line = t.parentElement, block = line.parentElement;
      if (!block || blocks.has(block) || block.childElementCount < 4) continue;
      const kids = [...block.children].slice(0, 6);
      if (kids.every((k) => k.matches('div[dir="auto"]') && k.childElementCount <= 2)) blocks.add(block);
    }
    return [...blocks];
  }
  let blocks = [];
  // Spicy Lyrics: cada .line lleva sus palabras (.word), palabras por sílabas (.word-group) o alargadas (.letterGroup).
  // Solo pinta las líneas que se ven (las crea y las quita al avanzar): el MutationObserver las vuelve a mirar
  const spicyLines = () => [...document.querySelectorAll("#SpicyLyricsPage .LyricsContainer .line")];
  function lineText(el) {
    if (!el.classList.contains("line")) return (el.firstElementChild || el).textContent || "";
    return [...el.children].filter((c) => /\b(word|word-group|letterGroup)\b/.test(c.className)).map((c) => c.textContent).join(" ");
  }
  const notesOf = (d) => (d?.found ? d.notes || [] : []);

  function scan() {
    try {
      const notes = notesOf(current?.data);
      if (notes !== scan.lastNotes) { prepare(notes); scan.lastNotes = notes; }
      blocks = lyricBlocks();
      for (const el of [...blocks.flatMap((b) => [...b.children]), ...spicyLines()]) {
        if (!el.matches('div[dir="auto"], .line')) continue;
        if (el.classList.contains("line")) el.classList.add("el-spicy");
        const ln = norm(lineText(el));
        let idx = -1;
        if (ln.length >= 3) for (let i = 0; i < parts.length && idx < 0; i++) if (parts[i].some((p) => sameLine(ln, p))) idx = i;
        if (idx >= 0) { el.classList.add("el-line"); el.dataset.elNote = idx; el.classList.toggle("el-sel", idx === sel); }
        else if (el.classList.contains("el-line")) { el.classList.remove("el-line", "el-sel"); delete el.dataset.elNote; }
      }
      ui();
    } catch (e) { console.warn("[Lyrics Meaning]", e); }
  }

  // ---------- Dónde va: la página de Spicy Lyrics o la letra de Spotify ----------
  function host() {
    const box = document.querySelector("#SpicyLyricsPage .ContentBox");
    if (box) return { el: box, spicy: true, room: box.querySelector(".LyricsContainer") };
    // la letra grande (la del panel derecho es pequeña y no lleva nada)
    const block = blocks.filter((b) => b.closest("#main-view")).sort((a, b) => b.childElementCount - a.childElementCount)[0];
    const main = document.getElementById("main-view");
    return block?.parentElement && main ? { el: main, spicy: false, room: block, block } : null;
  }

  let panel = null, wantOpen = false, sel = -1;
  function ui() {
    let h = host(); const d = current?.data;
    // sin la letra abierta: si se pidió desde el botón de la barra, el panel va al costado de la página que se vea
    if (!h && wantOpen) { const main = document.getElementById("main-view"); if (main) h = { el: main, floating: true }; }
    document.querySelectorAll(".el-host").forEach((x) => x !== h?.el && x.classList.remove("el-host", "el-open"));
    document.querySelectorAll(".el-roomy").forEach((x) => x !== h?.room && x.classList.remove("el-roomy"));
    if (!h) { document.querySelector(".el-chip")?.remove(); panel?.remove(); panel = null; playbarSync(); return; }
    h.el.classList.add("el-host");
    if (!h.spicy && getComputedStyle(h.el).position === "static") h.el.style.position = "relative";
    h.room?.classList.add("el-roomy");
    if (active && current && !current.asked) request(); // encendido: la canción nueva se carga sola
    if (h.floating) document.querySelector(".el-chip")?.remove(); else chip(h, d);
    const key = `${current?.uri}|${lang}|${d ? "1" : "0"}`;
    if (wantOpen && current) { if (!panel || panel.parentElement !== h.el || panel.dataset.key !== key) render(h, key); }
    else { panel?.remove(); panel = null; }
    h.el.classList.toggle("el-open", !!panel);
    playbarSync();
  }

  // Botón en la barra del reproductor: abre y cierra el panel desde cualquier página, sin abrir la letra
  // (ocupa todo el cuadro de 16, como los iconos de Spotify a su lado; con trazo de 1.5 como el de Mix Clips)
  const ICON = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M2.75.75h10.5a2 2 0 0 1 2 2v8.75a2 2 0 0 1-2 2H8.5l-3.5 1.75V13.5H2.75a2 2 0 0 1-2-2V2.75a2 2 0 0 1 2-2z"/><path d="M4.25 5.25h7.5M4.25 9h5"/></svg>`;
  let pbtn = null;
  function playbarSync() { if (pbtn) pbtn.active = !!panel; }
  (function addPlaybarButton(tries = 0) {
    if (!Spicetify.Playbar?.Button) { if (tries < 30) setTimeout(() => addPlaybarButton(tries + 1), 500); return; }
    try {
      pbtn = new Spicetify.Playbar.Button("Lyrics Meaning", ICON, () => safe(() => {
        if (panel) { wantOpen = false; active = false; select(-1); }
        else { active = true; wantOpen = true; request(); }
        ui();
      }), false, false);
      pbtn.register();
      pbtn.element?.setAttribute("aria-label", "Lyrics Meaning");
    } catch (e) { console.warn("[Lyrics Meaning]", e); }
  })();

  // botón para abrir el panel, encima de la letra
  function chip(h, d) {
    let c = document.querySelector(".el-chip");
    if (!current) { c?.remove(); return; }
    // sin pulsar aún: solo el nombre (no se ha preguntado nada); luego, cuántas notas tiene
    const n = notesOf(d).length;
    const info = !current.asked ? "" : !d ? "…" : d.error ? T.errorShort : n ? T.notes(n) : T.noNotes;
    const label = `Lyrics Meaning${info ? `<span>${info}</span>` : ""}`;
    const placed = h.spicy ? c?.parentElement === h.el : c?.nextElementSibling === h.block;
    if (!c || !placed) {
      c?.remove();
      c = document.createElement("button"); c.className = "el-chip" + (h.spicy ? " el-chip-spicy" : ""); c.type = "button";
      c.addEventListener("click", (e) => { e.stopPropagation(); active = true; wantOpen = true; request(); safe(ui); });
      if (h.spicy) h.el.append(c); else h.block.parentElement.insertBefore(c, h.block);
    }
    if (c.dataset.label !== label) { c.innerHTML = label; c.dataset.label = label; }
  }

  // un fallo nuestro nunca puede romper la página: se avisa en la consola y se quita el panel
  const safe = (fn) => { try { fn(); } catch (e) { console.warn("[Lyrics Meaning]", e); try { panel?.remove(); panel = null; } catch {} } };

  // ---------- Panel ----------
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let originals = {}, trs = {}, showOriginal = false;
  function render(h, key) {
    panel?.remove();
    const d = current.data, notes = notesOf(d);
    originals = {}; trs = {};
    let body;
    if (!d) body = `<p class="el-msg">…</p>`;
    else if (d.error) body = `<p class="el-msg">${T.error}</p>`;
    else if (!d.found) body = `<p class="el-msg">${T.noSong}</p>`;
    else {
      const list = (k, arr) => (arr?.length ? `<div>${k}: <b>${arr.slice(0, 4).map(esc).join(", ")}</b></div>` : "");
      const rel = Object.entries(d.relationships || {}).filter(([k]) => T.rel[k] && /^(samples|interpolates|cover_of|remix_of|live_version_of)$/.test(k)).map(([k, v]) => list(T.rel[k], v.slice(0, 2))).join("");
      if (d.about) originals.about = d.about;
      notes.forEach((n, i) => { originals["f" + i] = n.fragment; originals["n" + i] = n.text; });
      body = `<div class="el-song"><h3>${esc(d.title)}</h3><p class="el-meta">${esc(d.artist)}${d.album ? " · " + esc(d.album) : ""}${d.released ? " · " + esc(d.released) : ""}</p>
        ${d.about ? `<div class="el-text el-clamp" data-key="about"></div><button class="el-link el-more" type="button" hidden>${T.more}</button>` : ""}
        <div class="el-credits">${list(T.producers, d.producers)}${list(T.writers, d.writers)}${rel}</div></div>
        <div class="el-sep">${T.inLyrics}${notes.length ? " · " + T.notes(notes.length) : ""}</div>
        ${notes.length ? notes.map((n, i) => `<div class="el-note" data-i="${i}"><p class="el-q">${esc(n.fragment)}</p><p class="el-qtr" data-key="f${i}" data-only-tr hidden></p><div class="el-text" data-key="n${i}"></div>
          <div class="el-row"><button type="button" data-jump${timeOf(i) < 0 ? " hidden" : ""}>▶ ${T.jump}</button>${n.verified ? `<span class="el-badge">✓ ${T.verified}</span>` : ""}</div></div>`).join("")
          : `<p class="el-msg">${T.none}</p>`}`;
    }
    panel = document.createElement("aside");
    panel.className = "el-panel"; panel.dataset.key = key;
    panel.innerHTML = `<div class="el-head"><b>Lyrics Meaning</b>
        <select class="el-lang" title="${T.langLabel}">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === lang ? " selected" : ""}>${v}</option>`).join("")}</select>
        <button class="el-x" type="button" title="${T.close}">×</button></div>
      <div class="el-scroll">${body}</div>
      <div class="el-foot">${d?.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener">${T.source} ↗</a>` : ""}<span class="el-trinfo"></span></div>`;
    h.el.append(panel);
    panel.querySelectorAll("[data-key]").forEach(paintText);
    fitMore();

    // dentro del panel los clics son nuestros (que no lleguen a la letra)
    panel.addEventListener("click", (e) => {
      e.stopPropagation();
      const t = e.target;
      if (t.closest(".el-x")) { wantOpen = false; active = false; select(-1); ui(); return; }
      if (t.closest(".el-more")) { const a = panel.querySelector('[data-key="about"]'); const cut = a.classList.toggle("el-clamp"); t.textContent = cut ? T.more : T.less; return; }
      if (t.closest(".el-trtoggle")) { showOriginal = !showOriginal; panel.querySelectorAll("[data-key]").forEach(paintText); trInfo("done"); fitMore(); return; }
      const note = t.closest(".el-note"); if (!note) return;
      const i = +note.dataset.i;
      if (t.closest("[data-jump]")) {
        const t0 = timeOf(i);
        if (t0 >= 0) { Spicetify.Player.seek(Math.max(0, t0 - 300)); if (!Spicetify.Player.isPlaying()) Spicetify.Player.play(); }
        return;
      }
      select(i === sel ? -1 : i);
    });
    panel.querySelector(".el-lang").addEventListener("change", (e) => { lang = e.target.value; localStorage.setItem(PREF, lang); T = texts(); showOriginal = false; ui(); });
    if (sel >= 0) select(sel, true);
    translateAll();
  }
  function paintText(el) {
    const k = el.dataset.key;
    // el trozo de letra: el original siempre está arriba; debajo solo va su traducción (si la hay)
    if (el.hasAttribute("data-only-tr")) { let tr = !showOriginal && trs[k] && trs[k].split("\n").map((x) => x.trim()).join("\n"); if (tr && !/[.!?]\s*$/.test(originals[k])) tr = tr.replace(/\.(?=\s*(\n|$))/g, ""); el.textContent = tr || ""; el.hidden = !tr || tr.trim() === originals[k].trim(); return; }
    el.textContent = (!showOriginal && trs[k]) || originals[k] || "";
  }
  function fitMore() {
    const a = panel?.querySelector('[data-key="about"]'), more = panel?.querySelector(".el-more");
    if (!a || !more) return;
    a.classList.add("el-clamp"); more.textContent = T.more;
    more.hidden = a.scrollHeight <= a.clientHeight + 4;
  }
  function trInfo(state) {
    const box = panel?.querySelector(".el-trinfo"); if (!box) return;
    if (state === "busy") box.textContent = "· " + T.translating;
    else if (state === "fail") box.textContent = "· " + T.trFail;
    else if (state === "done" && Object.keys(trs).length) box.innerHTML = `· ${T.translated} · <button class="el-trtoggle" type="button">${showOriginal ? T.showTr : T.original}</button>`;
    else box.textContent = "";
  }
  // traduce lo que hay en el panel, empezando por la nota elegida
  async function translateAll() {
    const box = panel;
    if (!lang || !current?.data?.found) return;
    const keys = Object.keys(originals);
    if (sel >= 0) keys.sort((a, b) => (b === "n" + sel) - (a === "n" + sel));
    trInfo("busy");
    let failed = false;
    for (const k of keys) {
      try {
        const r = await translated(k, originals[k]);
        if (panel !== box) return;
        if (r) { trs[k] = r; const el = panel.querySelector(`[data-key="${k}"]`); if (el) paintText(el); if (k === "about") fitMore(); }
      } catch { failed = true; }
    }
    if (panel === box) trInfo(failed && !Object.keys(trs).length ? "fail" : "done");
  }
  // marca una nota en el panel (y su verso en la letra)
  function select(i, scroll) {
    sel = i;
    document.querySelectorAll(".el-line").forEach((l) => l.classList.toggle("el-sel", +l.dataset.elNote === i));
    if (!panel) return;
    panel.querySelectorAll(".el-note").forEach((n) => n.classList.toggle("el-on", +n.dataset.i === i));
    const card = panel.querySelector(`.el-note[data-i="${i}"]`);
    if (card && scroll) {
      const sc = panel.querySelector(".el-scroll");
      sc.scrollTo({ top: Math.max(0, card.offsetTop - sc.offsetTop - 60), behavior: "smooth" });
    }
  }

  // ---------- Clics en la letra ----------
  document.addEventListener("click", (e) => {
    const line = e.target.closest?.(".el-line");
    if (!line || e.target.closest(".el-panel")) return;
    e.stopPropagation(); e.preventDefault();
    wantOpen = true; sel = +line.dataset.elNote;
    safe(() => { ui(); select(sel, true); });
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && panel) { wantOpen = false; active = false; select(-1); ui(); } });

  // ---------- Cuándo mirar ----------
  let scanTimer = 0;
  new MutationObserver(() => { clearTimeout(scanTimer); scanTimer = setTimeout(scan, 250); })
    .observe(document.body, { childList: true, subtree: true });
  Spicetify.Player.addEventListener("songchange", load);
  load();
  window.__whatItMeans = { current: () => current, scan };
})();

// ---------- Contador anónimo de SrPictus ----------
// Una vez al día avisa de que este extensión se está usando, con un número aleatorio generado en este ordenador. Nada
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
})("what-it-means", true);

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
})("what-it-means", "Lyrics Meaning", "#0f4a2a", false);

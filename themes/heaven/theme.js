// Heaven: el cielo de François Lemoyne detrás de Spotify, el hueco del inicio y la aureola del botón de reproducir
(function heaven() {
  if (!window.Spicetify?.Player?.addEventListener || !document.body) { window.setTimeout(heaven, 300); return; }
  window.__heaven?.teardown();

  // ---------- Al quitar el tema ----------
  // Marketplace quita el user.css pero no puede parar este código, que sigue vivo hasta reiniciar Spotify. Todo lo que
  // se repite o escucha pasa por estas versiones, que se callan cuando se quita el tema (ver "Limpieza" al final)
  let alive = true;
  const stops = [];
  const setInterval = (fn, ms) => { const id = window.setInterval(() => { if (alive) fn(); }, ms); stops.push(() => clearInterval(id)); return id; };
  const setTimeout = (fn, ms) => window.setTimeout(() => { if (alive) fn(); }, ms);
  const requestAnimationFrame = (fn) => (alive ? window.requestAnimationFrame(fn) : 0);
  const MutationObserver = class extends window.MutationObserver { constructor(cb) { super((...a) => { if (alive) cb(...a); }); stops.push(() => this.disconnect()); } };
  const ResizeObserver = class extends window.ResizeObserver { constructor(cb) { super((...a) => { if (alive) cb(...a); }); stops.push(() => this.disconnect()); } };
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); stops.push(() => target.removeEventListener(type, fn, opts)); };
  const P = Spicetify.Player, html = document.documentElement;
  const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const ES = (html.lang || navigator.language || "en").startsWith("es");

  // ---------- El cuadro ----------
  // Aparece al cargar (con onload, que también funciona con Spotify minimizado)
  const ASSETS = "https://cdn.jsdelivr.net/gh/SrPictus/Pic-studio@main/themes/heaven/assets/";
  const bg = document.createElement("div");
  bg.className = "hvn-bg";
  bg.setAttribute("aria-hidden", "true");
  bg.innerHTML = '<img alt=""><div class="hvn-glow"></div><div class="hvn-veil"></div>';
  document.body.prepend(bg);
  const sky = bg.querySelector("img"), glow = bg.querySelector(".hvn-glow");
  sky.onload = () => bg.classList.add("hvn-on");
  sky.onerror = () => console.warn("[Heaven] no se pudo cargar el cuadro");
  sky.src = `${ASSETS}heaven.webp`;

  // El cuadro se centra en el panel principal y se funde justo donde empiezan los paneles de los lados
  function place() {
    const r = document.getElementById("main-view")?.getBoundingClientRect();
    if (!r?.width) return;
    bg.style.setProperty("--hvn-cx", Math.round(r.left + r.width / 2) + "px");
    bg.style.setProperty("--hvn-l", Math.round(r.left) + "px");
    bg.style.setProperty("--hvn-r", Math.round(innerWidth - r.right) + "px");
  }
  let watched = null;
  const sizes = new ResizeObserver(place);
  sizes.observe(document.body);

  // ---------- La música ----------
  // Un resplandor que late con los golpes y el volumen (análisis de audio de Spotify). Solo se mueve en el inicio, con
  // la ventana a la vista y la música sonando
  const cache = new Map();
  function analysis(uri) {
    if (!uri || typeof Spicetify.getAudioData !== "function") return null;
    if (!cache.has(uri)) {
      cache.set(uri, null);
      if (cache.size > 4) cache.delete(cache.keys().next().value);
      Promise.resolve(Spicetify.getAudioData(uri)).then((d) => {
        if (d?.segments?.length) cache.set(uri, { beats: (d.beats || []).map((b) => b.start * 1000), segs: d.segments.map((s) => [s.start * 1000, s.loudness_max]) });
      }).catch(() => {});
    }
    return cache.get(uri);
  }
  const before = (list, v, f) => { let lo = 0, hi = list.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (f(list[m]) <= v) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  let pulse = read("heaven:pulse", "1") !== "0", home = false, energy = 0, beat = 0, lastBeat = -1, last = 0, shown = -1;
  function frame(now) {
    if (document.hidden || !home || !pulse) { if (shown) { shown = 0; glow.style.opacity = "0"; } window.setTimeout(() => requestAnimationFrame(frame), 400); return; }
    requestAnimationFrame(frame);
    if (now - last < 33) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    let target = 0;
    if (P.data && P.isPlaying?.()) {
      const an = analysis(P.data?.item?.uri), pos = P.getProgress?.() ?? 0;
      if (an) {
        const i = before(an.segs, pos, (s) => s[0]);
        if (i >= 0) target = Math.min(1, Math.max(0, (an.segs[i][1] + 28) / 24));
        const b = before(an.beats, pos, (x) => x);
        if (b >= 0 && b !== lastBeat) { lastBeat = b; beat = 1; }
      } else target = 0.35 + 0.15 * Math.sin(now / 600);
    }
    energy += (target - energy) * Math.min(1, dt * 5);
    beat *= Math.exp(-dt * 4);
    const o = Math.round((energy * 0.35 + beat * energy * 0.6) * 100) / 100;
    if (o !== shown) { shown = o; glow.style.opacity = String(o); }
  }
  requestAnimationFrame(frame);

  // ---------- Inicio, biblioteca y botones ----------
  // Un hueco arriba del todo para que se vea el cuadro
  function ensureHero() {
    const page = document.querySelector('[data-testid="home-page"]');
    home = !!page;
    html.classList.toggle("hvn-list", /^\/(playlist|album|artist|collection|show|episode)\b/.test(Spicetify.Platform?.History?.location?.pathname || ""));
    bg.classList.toggle("hvn-home", home);
    html.classList.toggle("hvn-ad", home && (document.querySelector('[data-testid="home-ads-container"]')?.offsetHeight || 0) > 100);
    if (!page || page.querySelector(".hvn-hero")) return;
    const hero = document.createElement("div");
    hero.className = "hvn-hero";
    hero.setAttribute("aria-hidden", "true");
    page.prepend(hero);
  }
  const ACCENT = ".encore-internal-color-text-bright-accent";
  function markLibrary() {
    document.querySelectorAll('#Desktop_LeftSidebar_Id [data-encore-id="listRow"]').forEach((row) => {
      row.classList.toggle("hvn-now", !!row.querySelector('[data-encore-id="listRowTitle"]')?.matches(ACCENT));
    });
    document.querySelectorAll(".view-homeShortcutsGrid-shortcut").forEach((el) => el.classList.toggle("hvn-now", !!el.querySelector(ACCENT) || !!el.querySelector(".view-homeShortcutsGrid-equaliserImage")));
  }
  // Los botones principales sin texto (reproducir) son de oro y redondos; los que llevan texto, dorados con su forma
  function markButtons() {
    document.querySelectorAll('[data-encore-id="buttonPrimary"]').forEach((b) => {
      const text = !!b.textContent.trim();
      b.classList.toggle("hvn-txt", text); b.classList.toggle("hvn-sun", !text);
    });
  }
  // Carpetas y listas sin portada: Spotify les pone un cuadro oscuro con un icono
  function markBlank() {
    document.querySelectorAll('#Desktop_LeftSidebar_Id [data-encore-id="listRow"] svg').forEach((svg) => {
      const box = svg.parentElement; if (!box || box.offsetWidth < 40 || box.offsetWidth !== box.offsetHeight || box.querySelector("img") || box.closest("button")) return;
      box.classList.add("hvn-blank");
    });
  }
  // La aureola flota solo con la música sonando (y si no se apagó "latir con la música")
  const markPlaying = () => html.classList.toggle("hvn-playing", pulse && !!P.data && !!P.isPlaying?.());
  on(P, "onplaypause", () => setTimeout(markPlaying, 50));
  function refresh() {
    try {
      const main = document.getElementById("main-view");
      if (main && main !== watched) { watched = main; sizes.observe(main); }
      ensureHero(); markLibrary(); markButtons(); markBlank(); markPlaying(); place();
    } catch (err) { console.warn("[Heaven]", err); }
  }
  // Letra en grande: marca en <html> si está abierta, para que el CSS deje ver el tema detrás
  let lyrQueued = false;
  const markLyrics = () => { lyrQueued = false; if (!alive) return; const open = !!document.querySelector('.Root__cinema-view [style*="--lyrics-color"]'); if (html.classList.contains("hvn-lyr") !== open) html.classList.toggle("hvn-lyr", open); };
  new MutationObserver(() => { if (!lyrQueued) { lyrQueued = true; setTimeout(markLyrics, 60); } }).observe(document.body, { childList: true, subtree: true });
  markLyrics();

  let queued = false;
  const refreshSoon = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; refresh(); }, 80); };
  new MutationObserver(refreshSoon).observe(document.body, { childList: true, subtree: true });
  on(P, "songchange", () => setTimeout(refresh, 400));
  setInterval(() => { markLibrary(); markBlank(); }, 3000);

  // Al bajar, el cuadro y la foto del artista se aclaran y las cabeceras fijas se vuelven opacas
  on(document, "scroll", (e) => {
    const t = e.target;
    if (t?.closest?.(".main-yourLibraryX-libraryItemContainer")) { html.classList.toggle("hvn-lib-down", t.scrollTop > 6); return; }
    if (!t?.closest?.("#main-view") || t.scrollHeight <= t.clientHeight + 50) return;
    const down = t.scrollTop > innerHeight * 0.25;
    if (down !== html.classList.contains("hvn-down")) html.classList.toggle("hvn-down", down);
  }, { capture: true, passive: true });
  Spicetify.Platform?.History?.listen?.(() => { if (alive) { html.classList.remove("hvn-down"); refreshSoon(); } });

  // ---------- Opciones del menú del perfil ----------
  let color = read("heaven:color", "0") === "1";
  html.classList.toggle("hvn-color", color);
  const option = (name, state, fn, icon) => { try { const it = new Spicetify.Menu.Item(name, state, fn, icon); it.register(); stops.push(() => it.deregister()); } catch {} };
  option(ES ? "Heaven: portadas en su color" : "Heaven: covers in full color", color, (it) => { color = !color; write("heaven:color", color ? "1" : "0"); html.classList.toggle("hvn-color", color); it.setState(color); }, '<path d="M8 1.2c2.2 2.9 4.9 5.6 4.9 8.7a4.9 5 0 0 1-9.8 0C3.1 6.8 5.8 4.1 8 1.2Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>');
  option(ES ? "Heaven: moverse con la música" : "Heaven: move with the music", pulse, (it) => { pulse = !pulse; write("heaven:pulse", pulse ? "1" : "0"); markPlaying(); it.setState(pulse); }, '<path d="M.9 8.7h2.7L5.9 2l4 12 2.2-5.3h3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>');

  // Cada globito de ayuda del reproductor recalcula media ventana: solo sale si el ratón se queda quieto medio segundo
  const PLAYER_BUTTON = '[data-testid="now-playing-bar"] button';
  let tooltipTimer = 0, replaying = false;
  on(window, "mouseout", (event) => {
    if (replaying) return;
    const entering = event.relatedTarget?.closest?.(PLAYER_BUTTON), leaving = event.target?.closest?.(PLAYER_BUTTON);
    clearTimeout(tooltipTimer);
    if (!entering || entering === leaving) return;
    event.stopImmediatePropagation();
    const from = event.target;
    tooltipTimer = setTimeout(() => {
      if (!entering.matches(":hover") || !from.isConnected) return;
      replaying = true;
      from.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, composed: true, relatedTarget: entering }));
      replaying = false;
    }, 450);
  }, true);

  // ---------- Barra de abajo con muchos botones de extensiones (ver el final de user.css) ----------
  const barRows = (box) => {
    const mids = [...box.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2).map((r) => r.top + r.height / 2).sort((a, b) => a - b);
    let n = 0, prev = -1e9; for (const m of mids) { if (m - prev > 14) n++; prev = m; } return n;
  };
  function fitBar() {
    const box = document.querySelector(".main-nowPlayingBar-extraControls"); if (!box) return;
    html.classList.remove("hvn-bar-tight", "hvn-bar-tighter");
    if (barRows(box) <= 2) return;
    html.classList.add("hvn-bar-tight");
    if (barRows(box) > 2) html.classList.add("hvn-bar-tighter");
  }
  let barQueued = false, barBox = null, barObserver = null;
  const fitBarSoon = () => { if (barQueued) return; barQueued = true; requestAnimationFrame(() => { barQueued = false; fitBar(); }); };
  new ResizeObserver(fitBarSoon).observe(document.body);

  // ---------- El tema se aparta de las zonas que cambia una extensión ----------
  const SPOTIFY_CLASS = /^(main-|view-|e-\d|encore-|os-|x-|playback-|progress-|hidden-visually|Root|react-|ce-)|^[A-Za-z0-9_-]{20}$/;
  const YIELD_ZONES = { progress: '[data-testid="now-playing-bar"] .playback-bar' };
  const takenByExtension = (zone) => {
    for (const el of zone.querySelectorAll("*")) {
      if (el.id && !el.id.startsWith("hvn-")) return true;
      if ([...el.classList].some((c) => !SPOTIFY_CLASS.test(c) && !c.startsWith("hvn-"))) return true;
      if (!el.classList.length && /^(canvas|svg|video|img)$/i.test(el.tagName)) return true;
      const mask = getComputedStyle(el).maskImage || "";
      if (mask.includes("url(") && !mask.includes("data:")) return true;
    }
    return false;
  };
  const checkBar = () => {
    for (const [name, sel] of Object.entries(YIELD_ZONES)) {
      const zone = document.querySelector(sel);
      if (zone) html.classList.toggle(`hvn-yield-${name}`, takenByExtension(zone));
    }
    const box = document.querySelector(".main-nowPlayingBar-extraControls");
    if (box && box !== barBox) { barBox = box; barObserver?.disconnect(); barObserver = new MutationObserver(fitBarSoon); barObserver.observe(box, { childList: true }); fitBarSoon(); }
  };
  setInterval(checkBar, 2000);
  checkBar(); refresh(); place();

  // ---------- Limpieza ----------
  // Si la capa del fondo deja de tener su estilo (que la fija a la ventana) es que se quitó el tema: se para todo y se
  // borra lo que el tema añadió
  function teardown() {
    if (!alive) return;
    alive = false;
    stops.forEach((stop) => { try { stop(); } catch {} });
    clearTimeout(tooltipTimer); clearInterval(guard);
    bg.remove();
    document.querySelectorAll(".hvn-hero").forEach((el) => el.remove());
    [html, ...document.querySelectorAll(".hvn-now, .hvn-sun, .hvn-txt, .hvn-blank")].forEach((el) => [...el.classList].filter((c) => c.startsWith("hvn-")).forEach((c) => el.classList.remove(c)));
    delete window.__heaven;
  }
  let styled = getComputedStyle(bg).position === "fixed", unstyled = 0;
  const guard = window.setInterval(() => {
    if (getComputedStyle(bg).position === "fixed") { styled = true; unstyled = 0; }
    else if (styled && ++unstyled >= 3) teardown();
  }, 1000);
  window.__heaven = { teardown };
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
})("heaven", true);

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
})("heaven", "Heaven", "#6b4710", true);

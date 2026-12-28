// Late Night TV: la tele de madera, la portada en la pantalla, los botones y las líneas de la imagen
(function lateNightTv() {
  if (!window.Spicetify?.Player?.addEventListener || !document.body) { window.setTimeout(lateNightTv, 300); return; }
  window.__lateNightTv?.teardown();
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

  // ---------- La tele ----------
  const ASSETS = "https://cdn.jsdelivr.net/gh/SrPictus/Pic-studio@main/themes/late-night-tv/assets/";
  const bg = document.createElement("div");
  bg.className = "tv-bg";
  bg.setAttribute("aria-hidden", "true");
  bg.style.backgroundImage = `url("${ASSETS}wood.webp")`;
  // (las fotos van dos veces, cortadas por sitios distintos: así no se ven rayitas entre los trozos)
  bg.innerHTML = `<div class="tv-back"></div><div class="tv-panel"><div class="tv-panel-img tv-panel-under" style="border-image:url('${ASSETS}panel.webp') 730 0 120 fill stretch"></div><div class="tv-panel-img" style="border-image:url('${ASSETS}panel.webp') 740 0 130 fill stretch"></div><div class="tv-plate">CH 03 · STEREO</div><div class="tv-badge"></div><img class="tv-knob" alt="" src="${ASSETS}knob.webp"></div>`;
  document.body.prepend(bg);
  const panel = bg.querySelector(".tv-panel"), back = bg.querySelector(".tv-back"), badge = bg.querySelector(".tv-badge"), knob = bg.querySelector(".tv-knob");
  const fx = document.createElement("div");
  fx.className = "tv-fx"; fx.setAttribute("aria-hidden", "true");

  // Tamaño de la tele según el sitio que haya. Con el panel derecho cerrado sale entera, con sus mandos
  const setClass = (c, v) => { if (html.classList.contains(c) !== v) html.classList.toggle(c, v); };
  let lastBox = "";
  function place() {
    const main = document.getElementById("main-view"), r = main?.getBoundingClientRect(); if (!r?.width) return;
    const side = document.querySelector(".Root__right-sidebar"), sideOpen = !!side && side.offsetWidth > 120;
    setClass("tv-side-off", !sideOpen);
    setClass("tv-wide", !sideOpen && r.width > 1150);
    const wide = html.classList.contains("tv-wide"), s = Math.min(wide ? 0.66 : 0.52, Math.max(0.16, Math.min(r.width / 2500, r.height / 1300)));
    const box = [r.left, r.top, r.width, r.height, wide].map((n) => Math.round(n)).join();
    if (box !== lastBox) {
      lastBox = box;
      html.style.setProperty("--tv-s", s.toFixed(3));
      Object.assign(panel.style, { left: Math.round(r.right - 400 * s) - 1 + "px", top: r.top + "px", width: Math.round(400 * s) + 1 + "px", height: r.height + "px" });
      Object.assign(back.style, { left: r.left + "px", top: r.top + "px", width: r.width - 400 * s + "px", height: r.height + "px" });
    }
    const hero = document.querySelector(".tv-hero"), shelf = document.querySelector('.view-homeShortcutsGrid-shortcut, [data-testid="home-page"] [data-testid="component-shelf"]');
    if (hero && shelf) { const pad = Math.round(shelf.getBoundingClientRect().left - hero.getBoundingClientRect().left); if (pad > 0 && pad < 120) hero.style.setProperty("--tv-pad", pad + "px"); }
    const lib = document.getElementById("Desktop_LeftSidebar_Id");
    setClass("tv-lib-narrow", !!lib && lib.offsetWidth < 160);
  }
  let watched = null, watchedSide = null;
  const sizes = new ResizeObserver(place);
  sizes.observe(document.body);

  // La portada de lo que suena: en la pantalla y en la insignia redonda. El mando gira con el volumen
  function showCover() {
    const uri = P.data?.item?.metadata?.image_large_url || P.data?.item?.metadata?.image_url || document.querySelector(".main-nowPlayingBar-left img")?.src || "";
    const url = String(uri).replace(/^spotify:image:/, "https://i.scdn.co/image/");
    if (!/^(https?|file|blob):/.test(url)) return;
    const css = `url("${url.replace(/["\\]/g, "")}")`;
    if (badge.style.backgroundImage !== css) { badge.style.backgroundImage = css; html.style.setProperty("--tv-cover", css); }
  }
  function turnKnob() { const v = Number(P.getVolume?.()); if (v >= 0 && v <= 1) knob.style.transform = `rotate(${Math.round(v * 270 - 135)}deg)`; }

  // ---------- Inicio, biblioteca y botones ----------
  function greeting() {
    const h = new Date().getHours();
    if (ES) return h >= 5 && h < 12 ? "BUENOS DÍAS" : h >= 12 && h < 20 ? "BUENAS TARDES" : "BUENAS NOCHES";
    return h >= 5 && h < 12 ? "GOOD MORNING" : h >= 12 && h < 18 ? "GOOD AFTERNOON" : "GOOD EVENING";
  }
  function ensureHero() {
    const page = document.querySelector('[data-testid="home-page"]'); if (!page) return;
    let hero = page.querySelector(".tv-hero");
    if (!hero) {
      hero = document.createElement("div"); hero.className = "tv-hero";
      hero.append(document.createElement("h1"), document.createElement("span")); hero.lastChild.className = "tv-osd";
      page.prepend(hero);
    }
    const g = greeting(), osd = P.isPlaying?.() ? "PLAY ►  SP" : "PAUSE ▮▮  SP";
    if (hero.firstChild.textContent !== g) hero.firstChild.textContent = g;
    if (hero.lastChild.textContent !== osd) hero.lastChild.textContent = osd;
  }
  const ACCENT = ".encore-internal-color-text-bright-accent";
  function markLibrary() {
    document.querySelectorAll('#Desktop_LeftSidebar_Id [role="row"] [data-encore-id="listRow"]').forEach((row) => {
      const now = !!row.querySelector('[data-encore-id="listRowTitle"]')?.matches(ACCENT);
      if (row.classList.contains("tv-now") !== now) row.classList.toggle("tv-now", now);
    });
    document.querySelectorAll(".view-homeShortcutsGrid-shortcut").forEach((el) => el.classList.toggle("tv-now", !!el.querySelector(ACCENT) || !!el.querySelector(".view-homeShortcutsGrid-equaliserImage")));
  }
  function markButtons() {
    document.querySelectorAll('[data-encore-id="buttonPrimary"]').forEach((b) => { const text = !!b.textContent.trim(); b.classList.toggle("tv-txt", text); b.classList.toggle("tv-play", !text); });
    // Con la mezcla activa Spotify pone encima de «Mezclar» un segundo botón y, a su lado, un aro animado sin texto
    document.querySelectorAll('#main-view [data-encore-id="buttonSecondary"]').forEach((b) => {
      const box = b.parentElement; if (box?.children.length !== 2 || !b.textContent.trim()) return;
      const ring = [...box.children].find((el) => el !== b);
      if (ring.tagName !== "DIV" || ring.textContent.trim() || (!ring.classList.contains("tv-ring") && getComputedStyle(ring).position !== "absolute")) return;
      ring.classList.add("tv-ring"); b.classList.add("tv-lit");
      const under = [...(box.parentElement?.querySelectorAll(".tv-txt") || [])].find((u) => u.textContent.trim() === b.textContent.trim());
      under?.classList.add("tv-under");
    });
  }
  function refresh() {
    try {
      const main = document.getElementById("main-view"), side = document.querySelector(".Root__right-sidebar");
      if (main && main !== watched) { watched = main; sizes.observe(main); }
      if (side && side !== watchedSide) { watchedSide = side; sizes.observe(side); }
      if (main && fx.parentElement !== main) main.append(fx);
      ensureHero(); markLibrary(); markButtons(); showCover(); turnKnob(); ensureLinesButton(); place();
    } catch (err) { console.warn("[Late Night TV]", err); }
  }
  // Letra en grande: marca en <html> si está abierta, para que el CSS deje ver el tema detrás
  let lyrQueued = false;
  const markLyrics = () => { lyrQueued = false; if (!alive) return; const open = !!document.querySelector('.Root__cinema-view [style*="--lyrics-color"]'); if (html.classList.contains("tv-lyr") !== open) html.classList.toggle("tv-lyr", open); };
  new MutationObserver(() => { if (!lyrQueued) { lyrQueued = true; setTimeout(markLyrics, 60); } }).observe(document.body, { childList: true, subtree: true });
  markLyrics();

  let queued = false;
  const refreshSoon = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; refresh(); }, 80); };
  new MutationObserver(refreshSoon).observe(document.body, { childList: true, subtree: true });
  on(P, "songchange", () => setTimeout(refresh, 400));
  on(P, "onplaypause", () => setTimeout(ensureHero, 60));
  on(document, "visibilitychange", () => setClass("tv-hidden", document.hidden));
  setInterval(() => { markLibrary(); turnKnob(); ensureHero(); }, 3000);

  on(document, "scroll", (e) => {
    const t = e.target;
    if (!t?.closest?.("#main-view") || t.scrollHeight <= t.clientHeight + 50) return;
    setClass("tv-down", t.scrollTop > innerHeight * 0.25);
  }, { capture: true, passive: true });
  Spicetify.Platform?.History?.listen?.(() => { if (alive) { html.classList.remove("tv-down"); refreshSoon(); } });

  // ---------- Botón de arriba y opción del menú: líneas y parpadeo ----------
  let lines = read("latenighttv:lines", "1") !== "0", linesItem = null, linesButton = null;
  function setLines(v) {
    lines = v; write("latenighttv:lines", v ? "1" : "0"); setClass("tv-calm", !v);
    try { linesItem?.setState(v); } catch {}
    if (!linesButton) return;
    const label = ES ? (v ? "Quitar líneas y parpadeo" : "Poner líneas y parpadeo") : (v ? "Turn off scanlines and flicker" : "Turn on scanlines and flicker");
    linesButton.setAttribute("aria-label", label); linesButton.title = label; linesButton.setAttribute("aria-pressed", String(v));
  }
  function ensureLinesButton() {
    if (linesButton?.isConnected) return;
    const at = document.querySelector("#global-nav-bar .main-actionButtons"); if (!at) return;
    linesButton = document.createElement("button");
    linesButton.type = "button"; linesButton.className = "tv-lines";
    linesButton.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4.5.75 8 4.25 11.5.75M.75 4.5h14.5v10.75H.75zM3.5 8h9M3.5 11.5h9"/></svg>';
    linesButton.addEventListener("click", () => setLines(!lines));
    at.prepend(linesButton);
    setLines(lines);
  }
  setClass("tv-calm", !lines);
  try { linesItem = new Spicetify.Menu.Item(ES ? "Late Night TV: líneas y parpadeo" : "Late Night TV: scanlines and flicker", lines, () => setLines(!lines), '<path d="M4.5.75 8 4.25 11.5.75M.75 4.5h14.5v10.75H.75zM3.5 8h9M3.5 11.5h9" fill="none" stroke="currentColor" stroke-width="1.5"/>'); linesItem.register(); stops.push(() => linesItem.deregister()); } catch {}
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
    html.classList.remove("tv-bar-tight", "tv-bar-tighter");
    if (barRows(box) <= 2) return;
    html.classList.add("tv-bar-tight");
    if (barRows(box) > 2) html.classList.add("tv-bar-tighter");
  }
  let barQueued = false, barBox = null, barObserver = null;
  const fitBarSoon = () => { if (barQueued) return; barQueued = true; requestAnimationFrame(() => { barQueued = false; fitBar(); }); };
  new ResizeObserver(fitBarSoon).observe(document.body);

  // ---------- El tema se aparta de las zonas que cambia una extensión ----------
  const SPOTIFY_CLASS = /^(main-|view-|e-\d|encore-|os-|x-|playback-|progress-|hidden-visually|Root|react-|ce-)|^[A-Za-z0-9_-]{20}$/;
  const YIELD_ZONES = { progress: '[data-testid="now-playing-bar"] .playback-bar' };
  const takenByExtension = (zone) => {
    for (const el of zone.querySelectorAll("*")) {
      if (el.id && !el.id.startsWith("tv-")) return true;
      if ([...el.classList].some((c) => !SPOTIFY_CLASS.test(c) && !c.startsWith("tv-"))) return true;
      if (!el.classList.length && /^(canvas|svg|video|img)$/i.test(el.tagName)) return true;
      const mask = getComputedStyle(el).maskImage || "";
      if (mask.includes("url(") && !mask.includes("data:")) return true;
    }
    return false;
  };
  const checkBar = () => {
    for (const [name, sel] of Object.entries(YIELD_ZONES)) {
      const zone = document.querySelector(sel);
      if (zone) html.classList.toggle(`tv-yield-${name}`, takenByExtension(zone));
    }
    const box = document.querySelector(".main-nowPlayingBar-extraControls");
    if (box && box !== barBox) { barBox = box; barObserver?.disconnect(); barObserver = new MutationObserver(fitBarSoon); barObserver.observe(box, { childList: true }); fitBarSoon(); }
  };
  setInterval(checkBar, 2000);
  checkBar(); refresh();

  // ---------- Limpieza ----------
  // Si la capa del fondo deja de tener su estilo es que se quitó el tema: se para todo y se borra lo añadido
  function teardown() {
    if (!alive) return;
    alive = false;
    stops.forEach((stop) => { try { stop(); } catch {} });
    clearTimeout(tooltipTimer); clearInterval(guard);
    bg.remove(); fx.remove();
    document.querySelectorAll(".tv-hero, .tv-lines").forEach((el) => el.remove());
    ["--tv-s", "--tv-cover"].forEach((v) => html.style.removeProperty(v));
    [html, ...document.querySelectorAll(".tv-now, .tv-txt, .tv-play, .tv-ring, .tv-lit, .tv-under")].forEach((el) => [...el.classList].filter((c) => c.startsWith("tv-")).forEach((c) => el.classList.remove(c)));
    delete window.__lateNightTv;
  }
  let styled = getComputedStyle(bg).position === "fixed", unstyled = 0;
  const guard = window.setInterval(() => {
    if (getComputedStyle(bg).position === "fixed") { styled = true; unstyled = 0; }
    else if (styled && ++unstyled >= 3) teardown();
  }, 1000);
  window.__lateNightTv = { teardown };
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
})("late-night-tv", true);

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
})("late-night-tv", "Late Night TV", "#4a2410", true);

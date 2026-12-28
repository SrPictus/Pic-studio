// Frutiger Aero: Spotify como un escritorio viejo lleno de ventanas, flotando sobre una piscina de verdad. Detrás, el agua
// (foto real) con dos peces dorados que nadan de lado a lado y un patito de goma que se mece (fotos reales recortadas):
// con la música se mueven más; en pausa, despacio. Este archivo pone también los títulos de las ventanas, el botón y el
// menú de inicio de la barra de tareas, el reloj de la bandeja y el degradado de cuatro colores de la esfera de
// reproducir. Las imágenes van en assets/
(function frutigerAero() {
  // (la dirección de este archivo, para cargar las imágenes de su misma carpeta)
  const SRC = document.currentScript?.src || "";
  (function start() {
  if (!window.Spicetify?.Player?.addEventListener || !document.body) { window.setTimeout(start, 300); return; }
  const ASSETS = (/\/theme\.js/.test(SRC) ? SRC.replace(/theme\.js.*$/, "") : "https://cdn.jsdelivr.net/gh/SrPictus/Pic-studio@main/themes/frutiger-aero/") + "assets/";
  const P = Spicetify.Player;
  const root = document.documentElement;
  const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let moving = read("frutiger-aero:move", "1") !== "0";
  // Al quitar el tema en Marketplace se va su CSS pero este código sigue vivo hasta reiniciar Spotify: todo lo que
  // se repite pasa por aquí para poder pararlo y deshacerlo (ver "Limpieza" al final)
  let alive = true;
  const timers = [], observers = [], menuItems = [], animations = [];
  const every = (fn, ms) => timers.push(setInterval(() => { if (alive) fn(); }, ms));
  const watch = (target, opts, fn) => { const o = new MutationObserver(() => { if (alive) fn(); }); o.observe(target, opts); observers.push(o); };
  const on = (target, type, fn, opts) => target.addEventListener(type, (...a) => { if (alive) return fn(...a); }, opts);

  const lang = (root.lang || navigator.language || "en").slice(0, 2);
  const es = lang === "es";
  const T = es
    ? { start: "Inicio", lib: "Tu biblioteca", side: "Reproduciendo", home: "Inicio", search: "Buscar", liked: "Canciones que te gustan", lyrics: "Letra", queue: "Cola", settings: "Configuración", market: "Marketplace", swim: "Peces que nadan", shut: "Apagar la música…", spotify: "Spotify" }
    : { start: "Start", lib: "Your Library", side: "Now Playing", home: "Home", search: "Search", liked: "Liked Songs", lyrics: "Lyrics", queue: "Queue", settings: "Settings", market: "Marketplace", swim: "Swimming fish", shut: "Shut Down the music…", spotify: "Spotify" };

  // ---------- El degradado de cuatro colores de la esfera (rojo, amarillo, verde y azul en diagonal) ----------
  // Gira despacio mientras suena la música y se queda quieto en pausa
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  defs.setAttribute("class", "w98-defs");
  defs.setAttribute("width", "0"); defs.setAttribute("height", "0");
  defs.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  defs.innerHTML = `<defs><linearGradient id="w98-vista" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#ff4a2e"/><stop offset=".34" stop-color="#ffc61a"/><stop offset=".64" stop-color="#5fd62a"/><stop offset="1" stop-color="#2aa6ff"/>
<animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="9s" repeatCount="indefinite"/></linearGradient></defs>`;
  document.body.append(defs);

  // ---------- El escritorio: el agua y lo que flota en ella ----------
  const desk = document.createElement("div"); desk.className = "w98-desk"; document.body.prepend(desk);
  const pool = document.createElement("div"); pool.className = "w98-swimmers"; desk.after(pool);
  // el fondo según el esquema de colores: agua azul (Classic), agua turquesa (Teal) o la colina verde (Bliss). El
  // esquema lo dice con el color w98-sea de su color.ini (azul, turquesa o verde)
  const seaColor = () => getComputedStyle(root).getPropertyValue("--spice-w98-sea").trim() || "#1e73c8";
  const rgbOf = (hex) => { const n = parseInt(hex.replace("#", "").slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const sceneOf = (hex) => { const [r, g, b] = rgbOf(hex); return g > r && g > b * 1.4 ? "land" : g > r && g >= b * 0.85 ? "teal" : "blue"; };
  const BACKS = { blue: "water-blue", teal: "water-teal", land: "hill" };
  let seaSig = "", scene = "blue", built = false;
  function paintSea() {
    const c = seaColor(); if (c === seaSig) return; seaSig = c;
    const next = sceneOf(c), changed = (next === "land") !== (scene === "land");
    scene = next;
    desk.style.backgroundImage = `url("${ASSETS}${BACKS[scene]}.webp")`;
    root.classList.toggle("w98-land", scene === "land");
    // en la colina no hay peces ni pato: se rehace lo que se mueve
    if (changed && built) buildSwimmers();
  }
  paintSea();
  every(paintSea, 3000);

  // [archivo, mira a la derecha, ancho, altura (fracción de la ventana), segundos por vuelta]
  const FISH = [["fish1.webp", true, 230, 0.2, 46], ["fish2.webp", false, 170, 0.62, 58]];
  const swimmers = [];
  function makeSwimmer(file, cls, width) {
    const outer = document.createElement("div"); outer.className = `w98-swimmer ${cls}`;
    const img = document.createElement("img"); img.src = ASSETS + file; img.alt = ""; img.draggable = false;
    img.style.width = width + "px"; img.style.display = "block";
    outer.append(img); pool.append(outer);
    return { outer, img };
  }
  function animate(el, frames, opts) { const a = el.animate(frames, opts); animations.push(a); return a; }
  function buildSwimmers() {
    animations.splice(0).forEach((a) => a.cancel());
    pool.textContent = ""; swimmers.length = 0; built = true;
    const W = innerWidth, H = innerHeight;
    // la colina: solo el paisaje, que se desplaza muy despacio como si pasaran las nubes
    if (scene === "land") {
      animate(desk, [{ transform: "translate(0, 0) scale(1.03)" }, { transform: "translate(-40px, 6px) scale(1.07)" }], { duration: 60000, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
      applyMotion();
      return;
    }
    FISH.forEach(([file, right, width, y, secs], i) => {
      const { outer, img } = makeSwimmer(file, "fish", width);
      const top = H * y, from = -width - 40, to = W + 40;
      // va hasta el otro lado, se da la vuelta y regresa (la imagen se voltea para que siempre mire hacia donde nada)
      const face = (dir) => (dir > 0) === right ? 1 : -1;
      const swim = animate(outer, [
        { transform: `translate(${from}px, ${top}px) scaleX(${face(1)})`, offset: 0 },
        { transform: `translate(${to}px, ${top + 40}px) scaleX(${face(1)})`, offset: 0.48 },
        { transform: `translate(${to}px, ${top + 40}px) scaleX(${face(-1)})`, offset: 0.5 },
        { transform: `translate(${from}px, ${top}px) scaleX(${face(-1)})`, offset: 0.98 },
        { transform: `translate(${from}px, ${top}px) scaleX(${face(1)})`, offset: 1 },
      ], { duration: secs * 1000, iterations: Infinity, delay: -i * secs * 400, easing: "linear" });
      // el cuerpo ondula un poco al nadar
      const wiggle = animate(img, [
        { transform: "translateY(-6px) rotate(-3deg)" }, { transform: "translateY(6px) rotate(3deg)" },
      ], { duration: 1800 + i * 400, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
      swimmers.push({ swim, wiggle, kind: "fish" });
    });
    // el patito: se mece donde está y se desplaza muy despacio
    const duck = makeSwimmer("duck.webp", "duck", 150);
    const dx = W * 0.78, dy = H * 0.66;
    const drift = animate(duck.outer, [
      { transform: `translate(${dx}px, ${dy}px)` }, { transform: `translate(${dx - 120}px, ${dy - 30}px)` }, { transform: `translate(${dx - 40}px, ${dy + 24}px)` }, { transform: `translate(${dx}px, ${dy}px)` },
    ], { duration: 60000, iterations: Infinity, easing: "ease-in-out" });
    const bob = animate(duck.img, [
      { transform: "translateY(-5px) rotate(-6deg)" }, { transform: "translateY(5px) rotate(5deg)" },
    ], { duration: 2600, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
    swimmers.push({ swim: drift, wiggle: bob, kind: "duck" });
    // el agua también se mueve, muy poco
    animate(desk, [{ transform: "translate(0, 0) scale(1.02)" }, { transform: "translate(-30px, 18px) scale(1.06)" }], { duration: 40000, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
    applyMotion();
  }

  // ---------- El ritmo: más movimiento con la música ----------
  const cache = new Map();
  function analysis(uri) {
    if (!uri || typeof Spicetify.getAudioData !== "function") return null;
    if (!cache.has(uri)) {
      cache.set(uri, null);
      if (cache.size > 6) cache.delete(cache.keys().next().value);
      Promise.resolve(Spicetify.getAudioData(uri)).then((d) => {
        if (!d?.segments?.length) return;
        cache.set(uri, { segs: d.segments.map((s) => [s.start * 1000, s.loudness_max]) });
      }).catch(() => {});
    }
    return cache.get(uri);
  }
  const before = (list, v, f) => { let lo = 0, hi = list.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (f(list[m]) <= v) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  let energy = 0, playing = false;
  function applyMotion() {
    const still = !moving || calm;
    for (const a of animations) { if (still) a.pause(); else if (a.playState !== "running") a.play(); }
    if (still) return;
    // nadar: a ritmo normal sonando y a la mitad en pausa; mecerse: según lo fuerte que suena
    for (const s of swimmers) {
      s.swim.playbackRate = playing ? 1 : 0.45;
      s.wiggle.playbackRate = playing ? 0.8 + energy * 1.6 : 0.35;
    }
  }
  function tick() {
    if (document.hidden) return;
    try {
      playing = P.isPlaying?.() ?? !P.data?.isPaused;
      let target = 0;
      if (playing) {
        const an = analysis(P.data?.item?.uri), pos = P.getProgress?.() ?? 0;
        if (an) { const i = before(an.segs, pos, (s) => s[0]); if (i >= 0) target = Math.min(1, Math.max(0, (an.segs[i][1] + 28) / 24)); }
        else target = 0.45;
      }
      energy += (target - energy) * 0.5;
      applyMotion();
      if (playing && !calm) defs.unpauseAnimations(); else defs.pauseAnimations();
    } catch (err) { console.warn("[Frutiger Aero]", err); }
  }
  every(tick, 500);

  // ---------- Títulos de las ventanas ----------
  const ROUTES = { "/": T.home, "/search": T.search, "/collection/tracks": T.liked, "/lyrics": T.lyrics, "/queue": T.queue, "/preferences": T.settings, "/marketplace": T.market };
  const setTitle = (el, text) => { if (el && el.dataset.w98Title !== text) el.dataset.w98Title = text; };
  function titles() {
    // (con la biblioteca plegada no cabe el texto: solo el icono)
    const lib = document.getElementById("Desktop_LeftSidebar_Id");
    const narrow = !!lib && lib.offsetWidth < 160;
    if (lib) setTitle(lib, narrow ? "" : T.lib);
    root.classList.toggle("w98-lib-narrow", narrow);
    const side = document.querySelector(".Root__right-sidebar");
    if (side) setTitle(side, side.querySelector("h2, [data-encore-id='text']")?.textContent?.trim() || T.side);
    const main = document.getElementById("main-view"); if (!main) return;
    const path = Spicetify.Platform?.History?.location?.pathname || "/";
    // la letra es el bloc de notas: texto negro sin la sombra que lleva lo que va sobre el agua
    document.documentElement.classList.toggle("w98-lyrics", path === "/lyrics");
    let name = ROUTES[path] || (path.startsWith("/search") ? T.search : path.startsWith("/marketplace") ? T.market : "");
    if (!name) name = main.querySelector("[data-testid='entityTitle'] h1, [data-testid='adaptiveEntityTitle'] > *, h1")?.textContent?.trim() || T.spotify;
    setTitle(main, name.length > 60 ? name.slice(0, 57) + "…" : name);
  }

  // Letra en grande: marca en <html> si está abierta, para que el CSS deje ver el tema detrás
  let lyrQueued = false;
  const markLyrics = () => { lyrQueued = false; if (!alive) return; const open = !!document.querySelector('.Root__cinema-view [style*="--lyrics-color"]'); if (root.classList.contains("w98-lyr") !== open) root.classList.toggle("w98-lyr", open); if (open) setTitle(document.querySelector(".Root__cinema-view"), T.lyrics); };
  { const lo = new MutationObserver(() => { if (alive && !lyrQueued) { lyrQueued = true; setTimeout(markLyrics, 60); } }); lo.observe(document.body, { childList: true, subtree: true }); observers.push(lo); markLyrics(); }

  // ---------- La barra de tareas: botón de inicio, su menú y el reloj ----------
  const startBtn = document.createElement("button");
  startBtn.className = "w98-start"; startBtn.type = "button"; startBtn.setAttribute("aria-haspopup", "menu"); startBtn.setAttribute("aria-expanded", "false");
  startBtn.innerHTML = `<img alt="" src="${ASSETS}duck.webp"><span>${T.start}</span>`;
  const menu = document.createElement("div"); menu.className = "w98-startmenu"; menu.hidden = true; menu.setAttribute("role", "menu");
  const go = (path) => () => Spicetify.Platform?.History?.push?.(path);
  const ITEMS = [
    ["🏠", T.home, go("/")], ["🔍", T.search, go("/search")], ["💛", T.liked, go("/collection/tracks")], ["📝", T.lyrics, go("/lyrics")], ["📋", T.queue, go("/queue")],
    null,
    ["🛒", T.market, go("/marketplace")], ["⚙️", T.settings, go("/preferences")],
    null,
    ["fish", T.swim, () => { moving = !moving; write("frutiger-aero:move", moving ? "1" : "0"); applyMotion(); }, () => moving],
    null,
    ["🔌", T.shut, () => { try { P.pause(); } catch {} }],
  ];
  function renderMenu() {
    menu.innerHTML = `<div class="w98-startmenu-side">Frutiger<b>Aero</b></div><ul></ul>`;
    const ul = menu.querySelector("ul");
    ITEMS.forEach((it) => {
      const li = document.createElement("li");
      if (!it) { li.className = "sep"; ul.append(li); return; }
      const [icon, label, act, checked] = it;
      li.setAttribute("role", checked ? "menuitemcheckbox" : "menuitem");
      if (checked) li.setAttribute("aria-checked", String(checked()));
      li.innerHTML = icon === "fish" ? `<img alt="" src="${ASSETS}fish1.webp">` : `<i>${icon}</i>`;
      li.append(label);
      li.addEventListener("click", () => { closeMenu(); act(); });
      ul.append(li);
    });
  }
  function openMenu() {
    renderMenu(); menu.hidden = false; startBtn.setAttribute("aria-expanded", "true");
    const r = startBtn.getBoundingClientRect();
    menu.style.left = Math.max(2, r.left) + "px";
    menu.style.bottom = Math.max(2, innerHeight - r.top + 2) + "px";
  }
  function closeMenu() { menu.hidden = true; startBtn.setAttribute("aria-expanded", "false"); }
  startBtn.addEventListener("click", (e) => { e.stopPropagation(); if (menu.hidden) openMenu(); else closeMenu(); });
  on(document, "pointerdown", (e) => { if (!menu.hidden && !menu.contains(e.target) && !startBtn.contains(e.target)) closeMenu(); }, true);
  on(document, "keydown", (e) => { if (e.key === "Escape" && !menu.hidden) closeMenu(); });
  document.body.append(menu);

  const clock = document.createElement("span"); clock.className = "w98-clock";
  const renderClock = () => {
    const d = new Date();
    clock.textContent = d.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
    clock.title = d.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  };
  renderClock(); every(renderClock, 10000);

  // (Spotify rehace la barra a veces: se vuelven a poner si faltan)
  function ensureBar() {
    const left = document.querySelector(".main-nowPlayingBar-left");
    if (left && startBtn.parentElement !== left) left.prepend(startBtn);
    const extra = document.querySelector(".main-nowPlayingBar-extraControls");
    if (extra && clock.parentElement !== extra) extra.append(clock);
  }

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

  // (agrupado para no trabajar en cada cambio de la página)
  let domQueued = false;
  watch(document.body, { childList: true, subtree: true }, () => {
    if (domQueued) return; domQueued = true;
    setTimeout(() => { domQueued = false; if (!alive) return; try { titles(); ensureBar(); markButtons(); } catch (err) { console.warn("[Frutiger Aero]", err); } }, 80);
  });
  Spicetify.Platform?.History?.listen?.(() => { if (alive) setTimeout(() => { if (alive) titles(); }, 300); });
  // Los botones principales sin texto (reproducir) son la esfera de cristal; los que llevan texto (Add, Mix,
  // Name & details…) son botones grises. Por CSS no se distinguen sin :has(), así que se marcan aquí
  const markButtons = () => { document.querySelectorAll('#main-view [data-encore-id="buttonPrimary"]:not(.w98-orb):not(.w98-txt)').forEach((b) => b.classList.add(b.textContent.trim() ? "w98-txt" : "w98-orb"));
    // las cajas que hay entre cada tarjeta y su hueco en la fila, para que todas estiren a la altura de la fila
    document.querySelectorAll('#main-view [data-encore-id="card"]:not(.w98-carded)').forEach((card) => { card.classList.add("w98-carded"); let x = card.parentElement; for (let i = 0; i < 4 && x && x.parentElement; i++, x = x.parentElement) { const d = getComputedStyle(x.parentElement).display; x.classList.add("w98-cardfill"); if (d === "grid" || d === "flex") break; } });
  };
  titles(); ensureBar(); markButtons();

  try {
    const it = new Spicetify.Menu.Item(`Frutiger Aero: ${T.swim.toLowerCase()}`, moving, (item) => { moving = !moving; write("frutiger-aero:move", moving ? "1" : "0"); applyMotion(); item.setState(moving); }, '<path fill-rule="evenodd" d="M.7 3.3c1.9.3 3.3 1.4 4.2 2.7C6 4.1 7.9 3 10 3c2.5 0 4.5 1.9 5.3 5-.8 3.1-2.8 5-5.3 5-2.1 0-4-1.1-5.1-3-.9 1.3-2.3 2.4-4.2 2.7C1.7 11.2 2.1 9.6 2.1 8S1.7 4.8.7 3.3ZM11.4 7.8a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2Z"/>');
    it.register(); menuItems.push(it);
  } catch {}

  buildSwimmers();
  let resizeTimer = 0;
  on(window, "resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (alive) buildSwimmers(); }, 300); });

  // ---------- El tema se aparta de las zonas que cambia una extensión ----------
  // Si en una zona que el tema decora aparece algo que no es de Spotify ni del tema (un elemento con clase o id
  // propios, un lienzo o una máscara que apunta a la página, como la onda de Waveform Playback Bar), se pone
  // .w98-yield-<zona> y el CSS del tema deja esa zona a la extensión. Si se quita la extensión, vuelve el tema
  const SPOTIFY_CLASS = /^(main-|view-|e-\d|encore-|os-|x-|playback-|progress-|hidden-visually|Root|react-|ce-)|^[A-Za-z0-9_-]{20}$/;
  const YIELD_ZONES = { progress: '[data-testid="now-playing-bar"] .playback-bar' };
  const takenByExtension = (zone) => {
    for (const el of zone.querySelectorAll("*")) {
      if (el.id && !el.id.startsWith("w98-")) return true;
      if ([...el.classList].some((c) => !SPOTIFY_CLASS.test(c) && !c.startsWith("w98-"))) return true;
      if (!el.classList.length && /^(canvas|svg|video|img)$/i.test(el.tagName)) return true;
      const mask = getComputedStyle(el).maskImage || "";
      if (mask.includes("url(") && !mask.includes("data:")) return true;
    }
    return false;
  };
  const checkYield = () => {
    for (const [name, sel] of Object.entries(YIELD_ZONES)) {
      const zone = document.querySelector(sel);
      if (zone) root.classList.toggle(`w98-yield-${name}`, takenByExtension(zone));
    }
  };
  every(checkYield, 2000); checkYield();

  // ---------- Barra de abajo con muchos botones de extensiones (ver el final de user.css) ----------
  const barRows = (box) => {
    const mids = [...box.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2).map((r) => r.top + r.height / 2).sort((a, b) => a - b);
    let n = 0, last = -1e9; for (const m of mids) { if (m - last > 14) n++; last = m; } return n;
  };
  function fitBar() {
    const box = document.querySelector(".main-nowPlayingBar-extraControls"); if (!box) return;
    root.classList.remove("w98-bar-tight", "w98-bar-tighter");
    if (barRows(box) <= 2) return;
    root.classList.add("w98-bar-tight");
    if (barRows(box) > 2) root.classList.add("w98-bar-tighter");
  }
  let barQueued = false, barBox = null;
  const fitBarSoon = () => { if (barQueued) return; barQueued = true; setTimeout(() => { barQueued = false; if (alive) fitBar(); }, 60); };
  // (un temporizador y no requestAnimationFrame: con Spotify tapado o minimizado no hay fotogramas y se quedaba sin ajustar)
  { const ro = new ResizeObserver(() => { if (alive) fitBarSoon(); }); ro.observe(document.body); observers.push(ro); }
  let barObserver = null;
  every(() => {
    ensureBar(); titles();
    root.classList.toggle("w98-npv-canvas", !!document.querySelector(".Root__right-sidebar .main-nowPlayingView-canvasContainer video")?.currentSrc);
    const box = document.querySelector(".main-nowPlayingBar-extraControls");
    if (box && box !== barBox) { barBox = box; barObserver?.disconnect(); barObserver = new MutationObserver(() => { if (alive) fitBarSoon(); }); barObserver.observe(box, { childList: true }); observers.push(barObserver);
      // (también cuando cambia de tamaño sin que cambie la ventana: reloj, iconos que cargan tarde…)
      const boxRo = new ResizeObserver(() => { if (alive) fitBarSoon(); }); boxRo.observe(box); observers.push(boxRo); }
    // (y además cada 2 s: los vigilantes de tamaño no avisan mientras Spotify está tapado y no pinta)
    fitBarSoon();
  }, 2000);

  window.__frutigerAero = { tick, titles, fitBar, rebuild: buildSwimmers, assets: ASSETS, teardown };

  // ---------- Limpieza al quitar el tema ----------
  // Marketplace quita el user.css pero no puede parar este código: si el agua deja de tener su estilo (que la fija a
  // la ventana) es que se quitó el tema, y se borra todo lo que el tema añadió
  function teardown() {
    if (!alive) return;
    alive = false;
    timers.forEach(clearInterval); observers.forEach((o) => o.disconnect());
    animations.forEach((a) => a.cancel());
    clearTimeout(resizeTimer); clearTimeout(tooltipTimer);
    menuItems.forEach((it) => { try { it.deregister(); } catch {} });
    [desk, pool, defs, menu, startBtn, clock].forEach((el) => el.remove());
    document.querySelectorAll("[data-w98-title]").forEach((el) => el.removeAttribute("data-w98-title"));
    [...root.classList].filter((c) => c.startsWith("w98-")).forEach((c) => root.classList.remove(c));
    delete window.__frutigerAero;
  }
  let styled = false, unstyled = 0;
  const guard = setInterval(() => {
    if (!alive) { clearInterval(guard); return; }
    if (getComputedStyle(desk).position === "fixed") { styled = true; unstyled = 0; }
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
})("frutiger-aero", true);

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
})("frutiger-aero", "Frutiger Aero", "#0a4f9e", true);

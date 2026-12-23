// Canvas Everywhere: lleva el Canvas de la canción que suena al inicio y a su álbum o playlist, con su nombre.
// Funciona con cualquier tema y usa su tipografía; con Vitral además ocupa el lugar de su foto.
// Spotify solo sabe reproducir sus Canvas por su propio reproductor, así que se comparte ese video
(function canvasEverywhere() {
  if (!Spicetify?.Platform?.History || !Spicetify.Player?.data) {
    setTimeout(canvasEverywhere, 300);
    return;
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const HOME_ROUTE = /^\/(intl-[a-z-]+\/?)?$/i;
  const PAGE_ROUTE = /\/(album|playlist)\/([^/?]+)/;
  const SYNC_MS = 1000;

  const style = document.createElement("style");
  style.textContent = `
    /* En la mitad derecha, fundiéndose con la página hacia abajo y hacia el título */
    .ce-stage {
      position: absolute;
      top: 0;
      right: 0;
      width: 56%;
      height: 100%;
      opacity: 0;
      pointer-events: none;
      z-index: -1;
      transition: opacity 0.8s ease;
    }
    .ce-stage.is-on { opacity: 1; }
    .ce-video {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center;
      /* También hacia arriba: sin bordes rectos, también donde la cabecera no llega al borde del panel */
      -webkit-mask-image: linear-gradient(180deg, transparent, #000 18%, #000 55%, transparent), linear-gradient(90deg, transparent, #000 45%);
      -webkit-mask-composite: source-in;
      mask-composite: intersect;
    }
    /* En Vitral el video llega al borde del panel: arriba no hace falta fundirlo */
    .vt-home-hero .ce-video,
    .vt-hero .ce-video {
      -webkit-mask-image: linear-gradient(180deg, #000 55%, transparent), linear-gradient(90deg, transparent, #000 45%);
    }

    /* Sobre un video de cualquier color: siempre claro y con sombra. La letra es la de títulos del tema */
    .ce-caption {
      position: absolute;
      right: clamp(16px, 3%, 44px);
      bottom: 26%;
      max-width: 60%;
      color: #fff;
      text-align: right;
      text-shadow: 0 2px 14px rgba(0, 0, 0, 0.85);
    }
    .ce-eq {
      display: inline-flex;
      align-items: flex-end;
      gap: 3px;
      height: 11px;
      margin-bottom: 4px;
    }
    .ce-eq i {
      width: 3px;
      height: 100%;
      border-radius: 2px;
      background: currentColor;
      transform-origin: bottom;
      animation: ce-eq 1s steps(8) infinite alternate;
    }
    .ce-eq i:nth-child(2) { animation-delay: -0.35s; }
    .ce-eq i:nth-child(3) { animation-delay: -0.7s; }
    .ce-eq i:nth-child(4) { animation-delay: -0.15s; }
    @keyframes ce-eq {
      from { transform: scaleY(0.25); }
      to { transform: scaleY(1); }
    }
    .ce-title {
      display: -webkit-box;
      overflow: hidden;
      font-family: var(--encore-title-font-stack, inherit);
      font-size: clamp(14px, 1.15vw, 19px);
      line-height: 1.2;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 1;
    }
    .ce-artist {
      display: block;
      margin-top: 2px;
      overflow: hidden;
      font-size: clamp(11px, 0.8vw, 13px);
      font-weight: 600;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    /* Cabecera de álbumes y playlists con cualquier tema */
    .ce-host {
      position: relative;
      isolation: isolate;
    }
    /* Spotify pinta su color en una capa propia: el video va encima de ella y debajo del título */
    .ce-host > .ce-stage { width: 70%; z-index: 0; }
    .ce-host > .main-entityHeader-contentWrapper { position: relative; z-index: 1; }
    /* La cabecera ya tiene su título, y el nombre de la canción está en el reproductor */
    .ce-host .ce-caption { display: none; }

    /* Inicio con cualquier tema: una franja arriba, que solo existe mientras hay Canvas */
    .ce-banner {
      position: relative;
      isolation: isolate;
      height: clamp(200px, 32vh, 320px);
      margin-bottom: 16px;
    }
    /* Empieza por detrás de los filtros de arriba y se funde ahí, para que no quede ningún borde recto */
    .ce-banner > .ce-stage {
      top: -68px;
      height: calc(100% + 68px);
    }
    .ce-banner .ce-video {
      -webkit-mask-image: linear-gradient(180deg, transparent, #000 34%, #000 62%, transparent), linear-gradient(90deg, transparent, #000 45%);
    }
    /* (sin ":has()": con él cada movimiento del ratón obligaba a revisar la página y todo iba a tirones) */
    html.ce-banner-on #main-view :is(.jTuahgNncRCCfJfiJwQi, .main-home-filterChipsContainer),
    html.ce-banner-on #main-view :is(.jTuahgNncRCCfJfiJwQi, .main-home-filterChipsContainer) > * {
      background: none !important;
    }
    .ce-banner .ce-caption { bottom: 14%; }

    /* Temas que reservan un sitio para el video (atributo data-ce-home en el inicio, data-ce-page en álbumes y
       playlists): lo llena entero, sin fundidos ni texto, y el tema decide cómo se ve. Mientras suena, el sitio
       lleva la clase ce-playing para que el tema aparte lo que hubiera debajo */
    [data-ce-home] > .ce-stage,
    [data-ce-page] > .ce-stage { inset: 0; width: 100%; height: 100%; z-index: 1; border-radius: inherit; overflow: hidden; }
    [data-ce-home] .ce-video,
    [data-ce-page] .ce-video { -webkit-mask-image: none; mask-image: none; border-radius: inherit; }
    [data-ce-home] .ce-caption,
    [data-ce-page] .ce-caption { display: none; }

    /* Vitral: ocupa el sitio de su foto, que se aparta mientras suena el video */
    .vt-home-hero > .ce-stage { height: 470px; }
    .vt-home-hero .ce-title,
    .vt-hero .ce-title { text-transform: uppercase; }
    .vt-home-cover,
    .vt-hero-img,
    .vt-hero-ghost { transition: opacity 0.8s ease; }
    .vt-home-hero.ce-playing > .vt-home-cover,
    .vt-hero.ce-playing > .vt-hero-img,
    .vt-hero.ce-playing > .vt-hero-ghost { opacity: 0 !important; }
    .vt-hero > .ce-stage { z-index: 0; }
    /* Mientras suena el video, el título ocupa su mitad y la página queda dividida en dos. El tamaño lo pone fitTitle */
    html.ce-page-playing .vt-has-hero #main-view .main-entityHeader-title h1,
    html.ce-page-playing.vt-has-hero #main-view .main-entityHeader-title h1 {
      max-width: 43% !important;
      overflow-wrap: break-word;
    }
  `;
  document.head.append(style);

  function createStage() {
    const stage = document.createElement("div");
    stage.className = "ce-stage";
    stage.setAttribute("aria-hidden", "true");
    const video = document.createElement("video");
    video.className = "ce-video";
    video.muted = video.playsInline = true;
    video.addEventListener("playing", () => { stage.classList.add("is-on"); stage.parentElement?.classList.add("ce-playing"); });
    const caption = document.createElement("div");
    caption.className = "ce-caption";
    const eq = document.createElement("div");
    eq.className = "ce-eq";
    for (let i = 0; i < 4; i++) eq.append(document.createElement("i"));
    const title = document.createElement("div");
    title.className = "ce-title";
    const artist = document.createElement("span");
    artist.className = "ce-artist";
    caption.append(eq, title, artist);
    stage.append(video, caption);
    return { stage, video, title, artist };
  }

  const home = createStage();
  const page = createStage();
  const banner = document.createElement("div");
  banner.className = "ce-banner";
  const streams = new WeakMap();
  let liveTrack = null;
  let liveStream = null;
  let liveUri = null;

  // El Canvas es vertical: así no se confunde con un videoclip en el panel
  function findCanvasStream() {
    const uri = Spicetify.Player.data?.item?.uri;
    if (uri !== liveUri) {
      liveUri = uri;
      liveTrack = liveStream = null;
    }
    for (const source of document.querySelectorAll("video:not(.ce-video)")) {
      if (source.paused || source.readyState < 2 || source.videoHeight <= source.videoWidth) continue;
      if (!streams.has(source)) streams.set(source, source.captureStream());
      // Cada video nuevo añade una pista a la captura y la anterior deja de dar imagen
      const track = streams.get(source).getVideoTracks().at(-1);
      if (!track) return null;
      if (track !== liveTrack) {
        liveTrack = track;
        liveStream = new MediaStream([track]);
      }
      return liveStream;
    }
    // Spotify puede quitar su video un momento: en la misma canción se mantiene el que había
    return liveTrack?.readyState === "live" ? liveStream : null;
  }

  function setCaption(view) {
    const item = Spicetify.Player.data?.item;
    const name = item?.name ?? "";
    const artists = item?.artists?.map((artist) => artist.name).join(", ") || item?.metadata?.artist_name || "";
    if (view.title.textContent !== name) view.title.textContent = name;
    if (view.artist.textContent !== artists) view.artist.textContent = artists;
  }

  // Sin lugar donde verse, o con la ventana minimizada, se suelta el video y no gasta tarjeta gráfica
  function show(view, host, stream) {
    const { stage, video } = view;
    if (!host || !stream || document.hidden) {
      stage.parentElement?.classList.remove("ce-playing");
      stage.classList.remove("is-on");
      video.srcObject = null;
      stage.remove();
      return;
    }
    if (stage.parentElement !== host) { stage.parentElement?.classList.remove("ce-playing"); host.append(stage); }
    setCaption(view);
    if (video.srcObject !== stream) {
      stage.classList.remove("is-on");
      host.classList.remove("ce-playing");
      video.srcObject = stream;
    }
    if (video.paused) video.play().catch(() => {});
    host.classList.toggle("ce-playing", stage.classList.contains("is-on"));
  }

  const idOf = (uri) => uri?.split(":").pop();

  // Álbumes y playlists no tienen Canvas propio: sirve el de la canción que suena si es de esa página
  function isPlayingFrom(pageId) {
    const data = Spicetify.Player.data;
    const trackId = idOf(data?.item?.uri);
    if (!trackId) return false;
    if (idOf(data.context?.uri) === pageId || idOf(data.item.album?.uri) === pageId) return true;
    return !!document.querySelector(`#main-view [data-testid="tracklist-row"] a[href*="/track/${trackId}"]`);
  }

  // ¿Lo ha puesto un tema? Spotify usa clases propias (main-, view-, encore-…) o de 20 letras al azar; las que no
  // son así (nv-hero, vt-home-hero…) son de un tema que ha montado su propia cabecera. Con esas, la extensión no
  // mete nada encima ni empuja nada: se aparta, salvo que el tema le haya reservado un sitio
  const SPOTIFY_CLASS = /^(main-|view-|e-\d|encore-|os-|x-|playlist-|search-|contentSpacing|Root|react-|ce-)|^[A-Za-z0-9_-]{20}$/;
  const isThemeNode = (el) => el.classList.length > 0 && [...el.classList].some((c) => !SPOTIFY_CLASS.test(c));
  const themeTookOver = (parent) => !!parent && [...parent.children].some((el) => el !== banner && !el.classList.contains("ce-stage") && isThemeNode(el));

  function homeHost(path, stream) {
    const onHome = HOME_ROUTE.test(path);
    const vitral = onHome ? document.querySelector(".vt-home-hero") || document.querySelector("#main-view [data-ce-home]") : null;
    let homePage = onHome && !vitral && stream && !document.hidden ? document.querySelector('#main-view [data-testid="home-page"]') : null;
    if (themeTookOver(homePage)) homePage = null;
    document.documentElement.classList.toggle("ce-banner-on", !!homePage);
    if (!homePage) {
      banner.remove();
      return vitral;
    }
    if (homePage.firstElementChild !== banner) homePage.prepend(banner);
    return banner;
  }

  function pageHost(path) {
    const pageId = path.match(PAGE_ROUTE)?.[2];
    const header = document.querySelector('#main-view [data-testid="entity-header"], #main-view .main-entityHeader-container');
    const vitral = document.querySelector("#vitral-backdrop");
    const themed = document.querySelector("#main-view [data-ce-page]");
    // un tema que ha montado su propia cabecera y no ha reservado sitio: no se toca
    const untouchable = !vitral && !themed && themeTookOver(header);
    header?.classList.toggle("ce-host", !!pageId && !vitral && !themed && !untouchable);
    if (!pageId || untouchable || !isPlayingFrom(pageId)) return null;
    return vitral ? document.querySelector("#main-view .vt-hero:not(.vt-hero-wide)") : themed || header;
  }

  // Con Vitral el título crece hasta llenar su mitad, pero nunca pasa de dos líneas: los títulos largos
  // se quedan más pequeños en vez de montarse sobre los datos y los botones de debajo
  const TITLE_LINES = 2;
  const TITLE_MAX_PX = 150;
  let fitKey = null;
  let fitted = null;

  // Spotify pone su propio tamaño en línea en el título: se guarda para devolvérselo
  function restoreTitle() {
    if (!fitted) return;
    fitted.el.style.removeProperty("font-size");
    if (fitted.inline) fitted.el.style.fontSize = fitted.inline;
    fitted = null;
  }

  function fitTitle() {
    const h1 = document.querySelector("#main-view .main-entityHeader-title h1");
    const on = !!(h1 && page.stage.classList.contains("is-on") && page.stage.closest(".vt-hero"));
    if (fitted && fitted.el !== h1) fitted = null;
    if (!on) {
      restoreTitle();
      fitKey = null;
      return;
    }
    const main = document.querySelector("#main-view");
    const key = `${h1.textContent}|${main.clientWidth}`;
    if (key === fitKey) return;
    fitKey = key;
    restoreTitle();
    fitted = { el: h1, inline: h1.style.fontSize };
    const base = parseFloat(getComputedStyle(h1).fontSize);
    const fits = (size) => {
      h1.style.setProperty("font-size", `${size}px`, "important");
      const line = parseFloat(getComputedStyle(h1).lineHeight) || size * 1.1;
      return h1.scrollHeight <= line * TITLE_LINES + 4 && h1.scrollWidth <= h1.clientWidth + 2;
    };
    let low = base;
    let high = Math.max(base, Math.min(TITLE_MAX_PX, main.clientWidth * 0.08));
    if (!fits(low)) {
      // Ni a su tamaño normal cabe en dos líneas: se deja como lo pone el tema
      restoreTitle();
      return;
    }
    for (let i = 0; i < 7 && high - low > 1; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid;
      else high = mid;
    }
    h1.style.setProperty("font-size", `${Math.floor(low)}px`, "important");
  }

  // Un fallo de la extensión nunca debe romper la página: si algo sale mal, se quita el video y ya
  function sync() {
    try {
      const path = Spicetify.Platform.History.location.pathname;
      const stream = findCanvasStream();
      show(home, homeHost(path, stream), stream);
      show(page, pageHost(path), stream);
      document.documentElement.classList.toggle("ce-page-playing", page.stage.classList.contains("is-on"));
      fitTitle();
    } catch (err) {
      for (const view of [home, page]) { view.stage.parentElement?.classList.remove("ce-playing"); view.stage.remove(); view.video.srcObject = null; }
      banner.remove();
      console.warn("[Canvas Everywhere]", err);
    }
  }

  Spicetify.Platform.History.listen(sync);
  Spicetify.Player.addEventListener("songchange", sync);
  document.addEventListener("visibilitychange", sync);
  setInterval(sync, SYNC_MS);
  sync();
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
})("canvas-everywhere", true);
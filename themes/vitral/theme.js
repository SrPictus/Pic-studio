// Vitral: la identidad de SrPictus sobre Spotify. Cada carátula se vuelve luz azul
(function vitral() {
  const root = document.documentElement;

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
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Las fuentes no bloquean el arranque: entran cuando ya se pintó la interfaz
  const fonts = document.createElement("link");
  fonts.rel = "stylesheet";
  fonts.media = "print";
  fonts.href = "https://fonts.googleapis.com/css2?family=Anton&family=Onest:wght@400..700&display=swap";
  fonts.onload = () => (fonts.media = "all");
  document.head.append(fonts);

  // Capas del fondo: siempre el color de la paleta, sin cambiar con la canción
  const backdrop = document.createElement("div");
  backdrop.id = "vitral-backdrop";
  ["vt-aurora vt-aurora-a", "vt-scanlines"].forEach((name) => {
    const layer = document.createElement("div");
    layer.className = name;
    backdrop.append(layer);
  });
  document.body.prepend(backdrop);

  // Con Spotify en segundo plano la aurora descansa: nadie la mira y libera la tarjeta gráfica
  const syncFocus = () => root.classList.toggle("vt-away", !document.hasFocus());
  on(window, "focus", syncFocus);
  on(window, "blur", syncFocus);
  syncFocus();

  // Cada globito de ayuda del reproductor recalcula media ventana al montarse: pasar el ratón por
  // encima traba toda la app. Ahora solo sale si el ratón se queda quieto medio segundo.
  // React detecta "entrar" con el mouseout del elemento anterior: se retiene ese y se repite luego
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

  // El ratón solo anota dónde está; los ojos lo persiguen cuadro a cuadro (ver face.follow)
  let pointerX = 0, pointerY = 0;
  if (!calm) {
    on(window, "pointermove", (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (root.classList.contains("vt-playing")) face.follow();
    }, { passive: true });
  }

  // La cara del botón de pausa: dos ojos que miran al cursor, se estiran y parpadean
  const face = (() => {
    const el = document.createElement("span");
    el.className = "vt-face";
    const eyes = [-1, 1].map((side) => {
      const eye = document.createElement("span");
      const lid = document.createElement("b");
      eye.append(lid);
      el.append(eye);
      return { side, eye, lid };
    });

    let button = null;
    let x = 0, y = 0, wide = 0, idle = 0;
    // Adónde quieren mirar, y si el bucle que los acerca está en marcha
    let tx = 0, ty = 0, tw = 0, frame = 0, last = 0, resting = false;
    let centerX = 0, centerY = 0, measuredAt = -Infinity;

    function attach() {
      if (!button?.isConnected) {
        button = document.querySelector('[data-testid="control-button-playpause"]');
        measuredAt = -Infinity;
      }
      if (!button) return false;
      if (el.parentElement !== button) button.prepend(el);
      return true;
    }

    // Medir obliga a recalcular la página: el botón casi no se mueve, así que basta cada 3 s
    function measure(now) {
      if (now - measuredAt < 3000) return;
      measuredAt = now;
      const box = button.getBoundingClientRect();
      centerX = box.left + box.width / 2;
      centerY = box.top + box.height / 2;
    }

    function render() {
      el.style.transform = `translate(${(x * 2.5).toFixed(2)}px, ${(y * 2.5).toFixed(2)}px)`;
      for (const { side, eye } of eyes) {
        // El ojo del lado hacia donde mira se ve un poco más grande, como una cara girando
        const near = 1 + x * side * 0.14;
        const scaleX = (1 + Math.abs(x) * 0.28 + wide * 0.16) * near;
        const scaleY = (1 + wide * 0.42 + Math.abs(y) * 0.24) * near;
        eye.style.transform = `translate(${(x * 4.5).toFixed(2)}px, ${(y * 4).toFixed(2)}px) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      }
    }

    function blink() {
      // Spotify puede rehacer el botón: aquí se recoloca aunque el ratón no se mueva
      attach();
      if (el.isConnected && root.classList.contains("vt-playing") && document.visibilityState === "visible") {
        const twice = Math.random() < 0.2;
        const closed = { transform: "scaleY(0.08)" };
        const open = { transform: "scaleY(1)" };
        eyes.forEach(({ lid }) => lid.animate(twice ? [open, closed, open, closed, open] : [open, closed, open], { duration: twice ? 320 : 150, easing: "ease-in-out" }));
      }
      setTimeout(blink, 2400 + Math.random() * 4200);
    }

    // Cada cuadro los ojos recorren una parte fija del camino que les falta, según el tiempo pasado.
    // Así se mueven igual de suaves con el ratón rápido o lento, aunque algún cuadro llegue tarde
    function follow() {
      resting = false;
      clearTimeout(idle);
      // Si dejas de mover el ratón un rato, vuelve a mirar al frente
      idle = setTimeout(() => {
        resting = true;
        wake();
      }, 5000);
      wake();
    }

    function wake() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    }

    function step(now) {
      frame = 0;
      if (!attach()) return;
      measure(now);
      if (resting) {
        tx = ty = tw = 0;
      } else {
        const dx = pointerX - centerX;
        const dy = pointerY - centerY;
        const distance = Math.hypot(dx, dy) || 1;
        const reach = Math.min(distance / 150, 1);
        tx = (dx / distance) * reach;
        ty = (dy / distance) * reach;
        tw = Math.max(0, 1 - distance / 240);
      }
      // La hora del cuadro es la de cuando empezó, y puede ser anterior a la que anotó wake() desde el evento del
      // ratón: con lag sale un dt negativo, k pasa a ser enorme y negativo y los ojos se disparan. Nunca bajo cero
      const dt = Math.max(0, Math.min(64, now - last));
      last = Math.max(last, now);
      const k = 1 - Math.exp(-dt / 55);
      // (y por si acaso, nunca más allá de su recorrido: un tirón jamás los agranda)
      x = Math.max(-1, Math.min(1, x + (tx - x) * k));
      y = Math.max(-1, Math.min(1, y + (ty - y) * k));
      wide = Math.max(0, Math.min(1, wide + (tw - wide) * k));
      render();
      // Cuando ya llegaron, el bucle se para hasta el siguiente movimiento
      if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(tw - wide) > 0.003) frame = requestAnimationFrame(step);
    }

    return {
      attach,
      startBlinking: blink,
      follow,
    };
  })();

  // Las paletas claras usan menos sombra: el fondo, las fotos y el brillo se suavizan desde el CSS
  const syncLightPalette = () => {
    const main = getComputedStyle(root).getPropertyValue("--vt-main").trim();
    root.classList.toggle("vt-light", parseInt(main.slice(1, 3), 16) > 128);
  };
  syncLightPalette();
  setInterval(syncLightPalette, 2000);

  function imageUrl(image) {
    return image?.startsWith("spotify:image:") ? `https://i.scdn.co/image/${image.split(":").pop()}` : image;
  }

  function animate(selector, keyframes, options) {
    if (!calm) document.querySelector(selector)?.animate(keyframes, options);
  }

  // Foto gigante de playlists y álbumes: entra grande y se desvanece hacia la página
  const HERO_ROUTE = /\/(playlist|album|artist)\//;
  const hero = document.createElement("div");
  hero.className = "vt-hero";
  const heroGhost = document.createElement("span");
  heroGhost.className = "vt-hero-ghost";
  const heroImg = document.createElement("canvas");
  heroImg.className = "vt-hero-img";
  hero.append(heroGhost, heroImg);
  for (let i = 0; i < 4; i++) hero.append(document.createElement("i"));

  let heroSource = null;
  let heroToken = 0;

  // Foto, desenfoque y desvanecido quedan pintados una vez por página en una imagen fija:
  // al hacer scroll el navegador solo la mueve, sin filtros ni máscaras en vivo
  function paintHero(img, wide) {
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const width = wide ? img.naturalWidth : side;
    const height = wide ? img.naturalHeight : side;
    heroImg.width = width;
    heroImg.height = height;
    const ctx = heroImg.getContext("2d");
    ctx.drawImage(img, (img.naturalWidth - width) / 2, (img.naturalHeight - height) / 2, width, height, 0, 0, width, height);
    ctx.globalCompositeOperation = "destination-in";
    if (wide) {
      const fade = ctx.createLinearGradient(0, 0, 0, height);
      fade.addColorStop(0.4, "#000");
      fade.addColorStop(0.72, "rgba(0, 0, 0, 0.45)");
      fade.addColorStop(1, "transparent");
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, width, height);
    } else {
      fadeOval(ctx, width, height);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
  }

  // Se desvanece en óvalo, como el avatar del portafolio
  function fadeOval(ctx, width, height) {
    // Centrado y llegando a cero justo en el borde: así nunca queda una línea recta
    ctx.translate(width / 2, height / 2);
    ctx.scale(1, height / width);
    const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, width / 2);
    fade.addColorStop(0.5, "#000");
    fade.addColorStop(0.78, "rgba(0, 0, 0, 0.5)");
    fade.addColorStop(1, "transparent");
    ctx.fillStyle = fade;
    ctx.fillRect(-width, -height, width * 2, height * 2);
  }

  // Inicio: saludo, buscador y la carátula que suena, en vez de la portada de anuncios
  const homeHero = document.createElement("div");
  homeHero.className = "vt-home-hero";
  const homeCover = document.createElement("canvas");
  homeCover.className = "vt-home-cover";
  const homeGreeting = document.createElement("div");
  homeGreeting.className = "vt-home-greeting";
  homeHero.append(homeCover, homeGreeting);
  for (let i = 0; i < 4; i++) homeHero.append(document.createElement("i"));

  let homeCoverUrl = null;
  let homeToken = 0;
  let userName = "";

  async function paintHomeCover() {
    const metadata = Spicetify.Player.data?.item?.metadata;
    const url = imageUrl(metadata?.image_xlarge_url ?? metadata?.image_large_url ?? metadata?.image_url);
    if (!url || url === homeCoverUrl) return;
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      return;
    }
    homeCoverUrl = url;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    homeCover.width = homeCover.height = side;
    const ctx = homeCover.getContext("2d");
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, side, side);
    ctx.globalCompositeOperation = "destination-in";
    fadeOval(ctx, side, side);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    if (!calm) homeCover.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
  }

  // El saludo lo da Spotify ya traducido a tu idioma; el inglés solo es el último recurso
  function greetingText() {
    const native = document.querySelector(".view-homeShortcutsGrid-shortcuts")?.getAttribute("aria-label");
    const hour = new Date().getHours();
    const fallback = hour < 6 || hour >= 19 ? "Good evening" : hour < 12 ? "Good morning" : "Good afternoon";
    const hello = native?.replace(/[¡!！¿?。]/g, "").trim() || fallback;
    return userName ? `${hello}, ${userName}` : hello;
  }

  // Las secciones se reconocen por su enlace, que no cambia con el idioma
  function markShelves() {
    // Spotify a veces rehace el inicio al terminar de cargar: la cabecera vuelve a su sitio
    const page = document.querySelector('#main-view [data-testid="home-page"]');
    if (page && isHomeRoute() && homeHero.parentElement !== page) {
      page.prepend(homeHero);
      placeHomeSearch();
    }
    // Recientes era "/recents"; ahora Spotify lo da como la sección "Volver a escuchar"
    let recents = false;
    document.querySelectorAll("#main-view .main-gridContainer-homepageContent > section").forEach((shelf) => {
      const href = shelf.querySelector("h2 a")?.getAttribute("href") ?? "";
      const isRecents = !recents && (href.endsWith("/recents") || href.endsWith("/section/0JQ5DAIiKWzVFULQfUm85X"));
      recents ||= isRecents;
      shelf.classList.toggle("vt-shelf-recents", isRecents);
      shelf.classList.toggle("vt-shelf-lists", href.endsWith("/section/0JQ5DAnM3wGh0gz1MXnu4d"));
    });
    // Sin ninguna sección de recientes se quedan los accesos de Spotify, para no perder lo tuyo
    root.classList.toggle("vt-no-recents", !!page && !recents);
    if (homeHero.isConnected) homeGreeting.textContent = greetingText();
  }

  function isHomeRoute() {
    return /^\/(intl-[a-z-]+\/?)?$/i.test(Spicetify.Platform.History.location.pathname);
  }

  // El atajo real del buscador según el sistema
  if (/mac/i.test(navigator.platform)) root.style.setProperty("--vt-search-key", '"⌘ K"');

  // El buscador se coloca bajo el saludo; al bajar por la página vuelve a la barra superior
  function placeHomeSearch() {
    if (!homeHero.isConnected) return;
    const box = homeHero.getBoundingClientRect();
    const scrolled = document.querySelector("#main-view [data-overlayscrollbars-viewport]")?.scrollTop ?? 0;
    const startX = Math.round(box.left + 40);
    const startY = Math.round(box.top + scrolled + 170);
    const width = Math.round(Math.min(620, innerWidth * 0.52));
    // Destino: el hueco reservado en la barra superior, a la derecha de la casita
    const slot = document.querySelector(".oxFroaXCJTMXfoZDaaf1, .main-globalNav-searchContainer")?.getBoundingClientRect();
    const dockX = (slot?.left ?? 0) + 64;
    const dockY = (slot?.top ?? 8) + 0;
    root.style.setProperty("--vt-search-x", `${startX}px`);
    root.style.setProperty("--vt-search-y", `${startY}px`);
    root.style.setProperty("--vt-search-w", `${width}px`);
    root.style.setProperty("--vt-dock-x", `${Math.round(dockX - startX)}px`);
    root.style.setProperty("--vt-dock-y", `${Math.round(dockY - startY)}px`);
    root.style.setProperty("--vt-dock-scale", (474 / width).toFixed(3));
  }

  // Al entrar o salir del inicio el buscador vuela de un sitio al otro en vez de saltar:
  // se mide dónde estaba y dónde queda, y la tarjeta gráfica anima la diferencia
  function flySearch(change) {
    const box = document.querySelector(".UmbvWivEpyn9EExmm6oQ, .main-globalNav-searchInputSection");
    if (calm || !box) {
      change();
      return;
    }
    const from = box.getBoundingClientRect();
    change();
    const to = box.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const motion = { duration: 460, easing: "cubic-bezier(.22,1,.36,1)" };
    box.animate([
      { translate: `${from.left - to.left}px ${from.top - to.top}px`, scale: `${from.width / to.width}` },
      { translate: "0px 0px", scale: "1" },
    ], motion);
    const entering = root.classList.contains("vt-home-search");
    document.querySelector(":is(.oxFroaXCJTMXfoZDaaf1, .main-globalNav-searchContainer) > button")?.animate(
      [{ opacity: entering ? 1 : 0 }, { opacity: entering ? 0 : 1 }],
      motion,
    );
  }

  async function syncHome() {
    const token = ++homeToken;
    // Las letras de Spotify ocultan la página sin cambiar de ruta: el buscador del inicio se va con ella
    const mainWidth = document.querySelector("#main-view")?.getBoundingClientRect().width ?? 1;
    if (!isHomeRoute() || !mainWidth) {
      if (root.classList.contains("vt-home-search")) flySearch(() => root.classList.remove("vt-home-search"));
      homeHero.remove();
      return;
    }
    for (let tries = 0; tries < 40; tries++) {
      const page = document.querySelector('#main-view [data-testid="home-page"]');
      if (page) {
        homeGreeting.textContent = greetingText();
        if (homeHero.parentElement !== page) page.prepend(homeHero);
        const enter = () => {
          placeHomeSearch();
          root.classList.add("vt-home-search");
        };
        if (root.classList.contains("vt-home-search")) enter();
        else flySearch(enter);
        markShelves();
        // Spotify monta las secciones poco a poco
        [400, 1200, 3000, 6000, 12000].forEach((delay) => setTimeout(() => {
          if (token === homeToken) markShelves();
        }, delay));
        paintHomeCover();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 80));
      if (token !== homeToken) return;
    }
  }

  on(window, "resize", placeHomeSearch, { passive: true });

  function clearHero() {
    root.classList.remove("vt-has-hero");
    hero.remove();
    heroSource = null;
  }

  // De la versión más grande a la original: no todas las portadas existen en todos los tamaños
  function heroCandidates(raw) {
    const url = imageUrl(raw);
    const large = url
      .replace("ab67616d00001e02", "ab67616d0000b273")
      .replace(/ab67706c0000(d72c|da84)/, "ab67706c0000bebb")
      .replace("mosaic.scdn.co/300/", "mosaic.scdn.co/640/");
    return large === url ? [url] : [large, url];
  }

  // Spotify pone capas oscuras distintas según la página: quita las que corten la foto
  function clearSeams() {
    const main = document.querySelector("#main-view");
    const header = main?.querySelector('[data-testid="entity-header"]');
    if (!header) return;
    const box = header.getBoundingClientRect();
    for (const y of [box.y + 90, box.bottom + 30]) {
      for (const node of document.elementsFromPoint(box.x + box.width * 0.6, y)) {
        if (!node.closest(".main-view-container") || node.closest('[role="row"], button, a')) continue;
        const style = getComputedStyle(node);
        const painted = style.backgroundImage !== "none" || style.backgroundColor !== "rgba(0, 0, 0, 0)";
        if (painted && node.getBoundingClientRect().width > box.width * 0.8) node.classList.add("vt-clear");
      }
    }
  }

  // De dónde sale la foto: la cabecera ancha del artista o la portada de la lista o el álbum
  function heroSourceNow() {
    const banner = document.querySelector('#main-view [data-testid="background-image"]');
    const url = banner?.style.backgroundImage.match(/url\("?(.*?)"?\)/)?.[1];
    if (url) return { raw: url, wide: true };
    return { raw: document.querySelector("#main-view img.main-entityHeader-image")?.getAttribute("src"), wide: false };
  }

  // Se busca la cabecera en cada cuadro: el diseño del tema entra en el mismo momento en que
  // Spotify pinta la página, sin dejar ver su diseño ni ocultar nada mientras carga
  const HERO_SEARCH_MS = 4000;
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

  async function loadHeroImage(raw) {
    for (const candidate of heroCandidates(raw)) {
      const img = new Image();
      img.src = candidate;
      try {
        await img.decode();
        return img;
      } catch {}
    }
    return null;
  }

  async function syncHero() {
    const token = ++heroToken;
    const path = Spicetify.Platform.History.location.pathname;
    if (!HERO_ROUTE.test(path)) {
      clearHero();
      return;
    }
    // Espera a que la página nueva tenga su imagen, sin confundirla con la anterior
    const started = performance.now();
    while (performance.now() - started < HERO_SEARCH_MS) {
      await nextFrame();
      if (token !== heroToken) return;
      const { raw, wide } = heroSourceNow();
      const content = document.querySelector("#main-view .main-view-container__scroll-node-child");
      if (!raw || !content || (raw === heroSource && hero.parentElement === content)) continue;

      // El diseño del tema se pone en cuanto Spotify muestra la cabecera, sin esperar a la foto:
      // así la página aparece ya con su forma final y la foto entra después con un fundido
      heroSource = raw;
      heroImg.width = heroImg.height = 0;
      heroGhost.textContent = document.querySelector("#main-view h1")?.textContent ?? "";
      hero.classList.toggle("vt-hero-wide", wide);
      root.classList.add("vt-has-hero");
      // Dentro del contenido: sube exactamente con la página, sin código en cada cuadro
      content.prepend(hero);
      clearSeams();
      setTimeout(clearSeams, 500);

      // Primero la portada pequeña que Spotify ya pone en la página, que llega antes;
      // la versión grande la sustituye en cuanto termina de descargar
      const shown = wide ? null : document.querySelector("#main-view img.main-entityHeader-image");
      const quick = !shown ? null : shown.complete && shown.naturalWidth ? Promise.resolve(shown) : new Promise((resolve) => {
        shown.addEventListener("load", () => resolve(shown), { once: true });
        shown.addEventListener("error", () => resolve(null), { once: true });
      });
      const sharper = loadHeroImage(raw);
      let loaded = quick ? await Promise.race([quick, sharper]) : await sharper;
      if (!loaded) loaded = await sharper;
      if (token !== heroToken || !loaded) return;
      paintHero(loaded, wide);
      if (!calm) {
        heroImg.animate([{ opacity: 0, transform: "scale(1.09)" }, { opacity: 1, transform: "none" }], { duration: 900, easing: "cubic-bezier(.22,1,.36,1)" });
      }
      if (loaded === shown) {
        sharper.then((big) => {
          if (big && token === heroToken && big.naturalWidth > loaded.naturalWidth) paintHero(big, wide);
        });
      }
      return;
    }
    if (!heroSource) clearHero();
  }

  // Los títulos de la lista solo se oscurecen cuando quedan pegados arriba, para no cortar la foto
  let listHead = null;
  function syncListHead() {
    if (!listHead?.isConnected) {
      listHead = null;
      let node = document.querySelector('#main-view [role="row"][aria-rowindex="1"]');
      for (let i = 0; node && i < 4; node = node.parentElement, i++) {
        if (getComputedStyle(node).position === "sticky") {
          listHead = node;
          break;
        }
      }
    }
    if (!listHead) {
      root.classList.remove("vt-list-stuck");
      return;
    }
    const stickAt = parseFloat(getComputedStyle(listHead).top) || 0;
    const parentTop = listHead.parentElement.getBoundingClientRect().top;
    const stuck = parentTop < document.querySelector("#main-view").getBoundingClientRect().top + stickAt;
    listHead.classList.toggle("vt-stuck", stuck);
    // Con los títulos pegados, la barra superior va sólida: las filas no asoman entre ambos
    root.classList.toggle("vt-list-stuck", stuck);
  }

  let scrollPending = false;
  on(document, "scroll", (event) => {
    if (scrollPending || !event.target?.matches?.("#main-view [data-overlayscrollbars-viewport]")) return;
    scrollPending = true;
    setTimeout(() => {
      scrollPending = false;
      syncListHead();
      if (homeHero.isConnected) markShelves();
    }, 80);
  }, { capture: true, passive: true });

  (function whenReady() {
    if (!Spicetify?.Player?.origin || !Spicetify.Player.data || !Spicetify.Platform?.History) {
      setTimeout(whenReady, 200);
      return;
    }

    // La barra lateral necesita la biblioteca en modo lista: se aplica desde el próximo arranque
    try {
      const storage = Spicetify.Platform.LocalStorageAPI;
      if (storage?.getItem("left-sidebar-state") !== 0) storage?.setItem("left-sidebar-state", 0);
    } catch {}

    const syncPlaying = () => {
      root.classList.toggle("vt-playing", Spicetify.Player.isPlaying());
      if (!calm) face.attach();
    };
    if (!calm) {
      root.classList.add("vt-has-face");
      setTimeout(face.startBlinking, 600);
    }
    on(Spicetify.Player, "onplaypause", syncPlaying);
    on(Spicetify.Player, "songchange", () => {
      syncPlaying();
      if (homeHero.isConnected) paintHomeCover();
      animate(".main-nowPlayingBar-left", [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "none" },
      ], { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" });
    });

  // Letra en grande: marca en <html> si está abierta, para que el CSS deje ver el tema detrás
  let lyrQueued = false;
  const markLyrics = () => { lyrQueued = false; if (!alive) return; const open = !!document.querySelector('.Root__cinema-view [style*="--lyrics-color"]'); if (root.classList.contains("vt-lyr") !== open) root.classList.toggle("vt-lyr", open); };
  new MutationObserver(() => { if (!lyrQueued) { lyrQueued = true; setTimeout(markLyrics, 60); } }).observe(document.body, { childList: true, subtree: true });
  markLyrics();

    const syncRoute = () => {
      root.classList.toggle("vt-home", isHomeRoute());
      syncHome();
    };
    Promise.resolve(Spicetify.Platform.UserAPI?.getUser?.()).then((user) => {
      userName = user?.displayName ?? "";
      if (homeHero.isConnected) homeGreeting.textContent = greetingText();
    }).catch(() => {});
    syncRoute();

    const mainView = document.querySelector("#main-view");
    if (mainView) {
      let mainShown = mainView.getBoundingClientRect().width > 0;
      // La página vuelve deslizándose: el buscador se coloca cuando ya está quieta
      const whenSettled = (done) => {
        let last = null, still = 0, frames = 0;
        const step = () => {
          if (!mainShown) return;
          const left = mainView.getBoundingClientRect().left;
          still = left === last ? still + 1 : 0;
          last = left;
          if (still >= 5 || ++frames > 120) done();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      new ResizeObserver(([entry]) => {
        const shown = entry.contentRect.width > 0;
        if (shown === mainShown) return;
        mainShown = shown;
        if (shown) whenSettled(syncHome);
        else syncHome();
      }).observe(mainView);
    }

    // Spotify puede redibujar el inicio sin cambiar de ruta: si se lleva el saludo, se reconstruye
    // para que el buscador no se quede flotando sobre las listas
    setInterval(() => {
      if (!document.hidden && root.classList.contains("vt-home-search") && !homeHero.isConnected) syncHome();
    }, 2000);

    // Cambio de página: entra rápido y nunca retrasa la carga
    Spicetify.Platform.History.listen(() => { if (!alive) return;
      syncRoute();
      animate(".main-view-container__scroll-node", [
        { opacity: 0.35, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ], { duration: 170, easing: "ease-out" });
      syncHero();
    });

    // Spotify cambia su interfaz con las actualizaciones. Si una pieza que el tema necesita deja de
    // aparecer, se avisa una sola vez por versión de Spotify, en lugar de dejar la página rota sin explicación
    const HEALTH_KEY = "vitral:health-warned";
    const spotifyVersion = Spicetify.Platform?.version ?? "";
    let warned = {};
    try {
      warned = JSON.parse(localStorage.getItem(HEALTH_KEY) || "{}");
    } catch {}
    if (warned.version !== spotifyVersion) warned = { version: spotifyVersion };
    const routeSince = { path: null, at: 0 };
    const healthChecks = [
      {
        id: "home",
        what: "the home page sections",
        applies: () => isHomeRoute(),
        healthy: () => !document.querySelector('#main-view [data-testid="home-page"]') || (homeHero.isConnected && !root.classList.contains("vt-no-recents")),
      },
      {
        id: "header",
        what: "the album and playlist header",
        applies: () => /\/(album|playlist)\//.test(Spicetify.Platform.History.location.pathname),
        healthy: () => !!document.querySelector('#main-view [data-testid="entity-header"], #main-view .main-entityHeader-container'),
      },
    ];
    setInterval(() => {
      if (document.hidden) return;
      const path = Spicetify.Platform.History.location.pathname;
      if (path !== routeSince.path) Object.assign(routeSince, { path, at: Date.now() });
      // Se espera a que la página termine de cargar
      if (Date.now() - routeSince.at < 6000) return;
      for (const check of healthChecks) {
        if (warned[check.id] || !check.applies() || check.healthy()) continue;
        warned[check.id] = true;
        try {
          localStorage.setItem(HEALTH_KEY, JSON.stringify(warned));
        } catch {}
        console.warn(`[Vitral] Spotify ${spotifyVersion} changed ${check.what}; some styling may look off.`);
        Spicetify.showNotification?.(`Vitral: Spotify changed ${check.what}. If something looks off, please report it on GitHub.`, false, 7000);
      }
    }, 3000);

    syncPlaying();
    syncHero();
  })();

  // ---------- El tema se aparta de las zonas que cambia una extensión ----------
  // Si en una zona que el tema decora aparece algo que no es de Spotify ni del tema (un elemento con clase o id
  // propios, un lienzo o una máscara que apunta a la página, como la onda de Waveform Playback Bar), se pone
  // .vt-yield-<zona> y el CSS del tema deja esa zona a la extensión. Si se quita la extensión, vuelve el tema
  const SPOTIFY_CLASS = /^(main-|view-|e-\d|encore-|os-|x-|playback-|progress-|hidden-visually|Root|react-|ce-)|^[A-Za-z0-9_-]{20}$/;
  const YIELD_ZONES = { progress: '[data-testid="now-playing-bar"] .playback-bar' };
  const takenByExtension = (zone) => {
    for (const el of zone.querySelectorAll("*")) {
      if (el.id && !el.id.startsWith("vt-")) return true;
      if ([...el.classList].some((c) => !SPOTIFY_CLASS.test(c) && !c.startsWith("vt-"))) return true;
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
      if (zone) document.documentElement.classList.toggle(`vt-yield-${name}`, takenByExtension(zone));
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
    html.classList.remove("vt-bar-tight", "vt-bar-tighter");
    if (barRows(box) <= 2) return;
    html.classList.add("vt-bar-tight");
    if (barRows(box) > 2) html.classList.add("vt-bar-tighter");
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
    [fonts, backdrop, hero, homeHero].forEach((el) => el.remove());
    document.querySelectorAll(".vt-face").forEach((el) => el.remove());
    document.querySelectorAll("[data-ce-page]").forEach((el) => el.removeAttribute("data-ce-page"));
    document.querySelectorAll('[class*="vt-"]').forEach((el) => [...el.classList].filter((c) => c.startsWith("vt-")).forEach((c) => el.classList.remove(c)));
    const rootStyle = document.documentElement.style;
    [...rootStyle].filter((p) => p.startsWith("--vt-")).forEach((p) => rootStyle.removeProperty(p));
    delete window.__vitral;
  }
  let styled = false, unstyled = 0;
  const guard = window.setInterval(() => {
    if (!alive) { clearInterval(guard); return; }
    if (getComputedStyle(backdrop).position === "fixed") { styled = true; unstyled = 0; }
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
})("vitral", true);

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
})("vitral", "Vitral", "#14286b", true);

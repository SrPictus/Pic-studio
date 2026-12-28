// Remolino: el cielo de La noche estrellada detrás de Spotify, que gira con la música; el pueblo en el inicio y la
// portada pintada al óleo
(function remolino() {
  if (!window.Spicetify?.Player?.addEventListener || !document.body) { window.setTimeout(remolino, 300); return; }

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
  const NS = "http://www.w3.org/2000/svg";

  // ---------- Modo del fondo ----------
  // "pintado": el cielo hecho con código (pinceladas que fluyen). "cuadro": el cuadro original, con las pinceladas
  // moviéndose un poco. Se cambia desde el menú del perfil
  const PAINTING = "https://cdn.jsdelivr.net/gh/SrPictus/Pic-studio@main/themes/starry-night/assets/starry-night.jpg";
  const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  let mode = read("remolino:mode", "cuadro");

  // ---------- El cielo (WebGL) ----------
  const canvas = document.createElement("canvas");
  canvas.className = "nv-sky";
  document.body.prepend(canvas);
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false });

  const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime, uFlow, uEnergy, uBeat, uMode, uImgOk; uniform sampler2D uImg; uniform vec2 uImgScale;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
// Remolino alrededor de c: velocidad tangente que se apaga lejos del centro
vec2 vortex(vec2 p, vec2 c, float r, float s){ vec2 d = p - c; float k = exp(-dot(d,d)/(r*r)); return s * k * vec2(-d.y, d.x) / (length(d) + .02); }
// El campo de pinceladas: viento hacia la derecha que ondula, el gran remolino doble del centro y remolinos pequeños
vec2 flow(vec2 p){
  float a = uRes.x / uRes.y;
  vec2 v = vec2(1., .35 * sin(p.x * 5.2 + p.y * 2.1 + uFlow * .15));
  float sp = 1. + uEnergy * 1.2;
  v += vortex(p, vec2(.42*a, .62), .17, 3.2*sp);
  v += vortex(p, vec2(.62*a, .54), .13, -2.6*sp);
  v += vortex(p, vec2(.18*a, .8), .1, 1.8*sp);
  v += vortex(p, vec2(.86*a, .72), .12, 2.0*sp);
  v += vortex(p, vec2(.28*a, .38), .11, -1.6*sp);
  return normalize(v);
}
// Estrellas: núcleo amarillo con anillos de halo hechos de pinceladas
const int NST = 9;
vec3 star(int i){
  if(i==0) return vec3(.08,.86,.035); if(i==1) return vec3(.3,.9,.03); if(i==2) return vec3(.52,.84,.028);
  if(i==3) return vec3(.7,.9,.03); if(i==4) return vec3(.15,.6,.026); if(i==5) return vec3(.5,.36,.024);
  if(i==6) return vec3(.78,.42,.03); if(i==7) return vec3(.36,.7,.022); return vec3(.95,.62,.026);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; float a = uRes.x / uRes.y; vec2 p = vec2(uv.x * a, uv.y);
  // Pinceladas: se sigue el campo hacia delante y atrás sumando ruido (así el ruido se estira en trazos), con un
  // núcleo que se desplaza con el tiempo para que los trazos parezcan correr por su camino
  float acc = 0., wsum = 0.; vec2 q = p, r = p; float L = .006;
  for(int k = 0; k < 12; k++){
    float t = float(k) / 12.;
    float w = .6 + .4 * sin(6.2832 * (t * 1.5 - uFlow * .35));
    q += flow(q) * L; r -= flow(r) * L;
    acc += (vn(q * 120.) + vn(r * 120.)) * w; wsum += 2. * w;
  }
  // Más contraste y tonos escalonados: así parecen trazos de pintura gruesa y no humo
  float stroke = clamp((acc / wsum - .5) * 2.6 + .5, 0., 1.);
  stroke = floor(stroke * 5.) / 4.;
  // Otra capa de trazos con otra escala para mezclar colores (verdes, amarillos) como en el cuadro
  float tint = vn(p * 9. + vec2(uFlow * .05, 0.));
  vec3 col;
  if (uMode > .5 && uImgOk > .5) {
    // El cuadro: se lee un poco movido a lo largo de las pinceladas, que así "respiran"
    vec2 iuv = (uv - .5) * uImgScale + .5; iuv.y = 1. - iuv.y;
    vec2 f = flow(p);
    vec3 c0 = texture2D(uImg, iuv).rgb;
    vec3 c1 = texture2D(uImg, iuv + vec2(f.x, -f.y) * (.004 + .004 * sin(uTime * .6 + p.x * 3.))).rgb;
    col = mix(c0, c1, .6) * (.9 + .2 * (stroke - .5));
    float lum = dot(col, vec3(.3,.59,.11));
    // Las estrellas del cuadro titilan cada una a su ritmo y laten con los golpes
    float tw = .55 + .45 * sin(uTime * 2.3 + vn(p * 14.) * 40.);
    col += vec3(1., .85, .4) * smoothstep(.62, .9, lum) * (.12 + .2 * uEnergy + .55 * uBeat) * tw;
  } else {
    // El cielo pintado: azules de abajo arriba, remolinos más claros y la textura de pincel
    vec3 deep = vec3(.03,.07,.2), mid = vec3(.1,.22,.5), light = vec3(.3,.5,.78), pale = vec3(.72,.84,.92);
    col = mix(mid, deep, smoothstep(.2, 1., uv.y));
    float sw = 0.;
    sw += exp(-pow(length(p - vec2(.42*a,.62)) - .1, 2.) / .004);
    sw += .8 * exp(-pow(length(p - vec2(.62*a,.54)) - .07, 2.) / .003);
    sw += .5 * exp(-pow(length(p - vec2(.86*a,.72)) - .06, 2.) / .003);
    sw += .35 * smoothstep(.0, .7, sin(p.y * 22. + sin(p.x * 6. + uFlow * .1) * 2.)) * smoothstep(.2,.5,uv.y);
    col = mix(col, light, clamp(sw, 0., 1.) * .75);
    col = mix(col, pale, smoothstep(.65, 1., sw * stroke * 1.6));
    // Toques de verde azulado y de amarillo sueltos por el cielo
    col = mix(col, vec3(.25,.48,.5), smoothstep(.62, .8, tint) * stroke * .55);
    col = mix(col, vec3(.85,.8,.45), smoothstep(.78, .92, tint) * stroke * sw * .6);
    col *= .66 + .62 * stroke;
    // Luna (arriba a la derecha) y estrellas con anillos
    vec2 mc = vec2(.9 * a, .86); float md = length(p - mc);
    float ring = .5 + .5 * sin(md * 120. - uFlow * .6);
    col = mix(col, vec3(.95,.78,.3), smoothstep(.05, .035, md));
    col = mix(col, vec3(.06,.12,.3), smoothstep(.045, .03, length(p - mc - vec2(.018,.012))) * .9);
    col += vec3(.85,.78,.35) * exp(-md * 14.) * ring * stroke * .9;
    for(int i = 0; i < NST; i++){
      vec3 s = star(i); vec2 sc = vec2(s.x * a, s.y); float d = length(p - sc);
      float pulse = 1. + .9 * uBeat + .4 * uEnergy;
      float rad = s.z * (1. + .25 * uBeat);
      // Anillos de halo hechos de pinceladas: amarillo, blanco y verde claro alternando
      float rr = step(.5, fract(d / (rad * .38) - uFlow * .12));
      float halo = smoothstep(rad * 2.6, rad * .4, d);
      vec3 hc = mix(vec3(.95,.86,.32), vec3(.72,.88,.7), rr);
      col = mix(col, hc * (.75 + .45 * stroke), halo * (.55 + .3 * stroke) * min(1., pulse));
      col = mix(col, vec3(1.,.97,.75), smoothstep(rad * .55, rad * .3, d));
      col += vec3(1.,.85,.4) * exp(-d / (rad * 2.)) * .25 * uBeat;
    }
  }
  // Viñeta suave
  col *= .82 + .18 * smoothstep(1.2, .3, length(uv - vec2(.5, .55)));
  gl_FragColor = vec4(col, 1.);
}`;

  let prog = null, U = {}, imgOk = false, imgScale = [1, 1], imgAspect = 921 / 729;
  function compile(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("[Remolino]", gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  if (gl) {
    const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (vs && fs) {
      prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      for (const n of ["uRes", "uTime", "uFlow", "uEnergy", "uBeat", "uMode", "uImgOk", "uImg", "uImgScale"]) U[n] = gl.getUniformLocation(prog, n);
      // El cuadro como textura (se pide solo si hace falta)
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([10, 22, 51, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(U.uImg, 0);
      var loadPainting = () => {
        if (loadPainting.done) return; loadPainting.done = true;
        const img = new Image(); img.crossOrigin = "anonymous";
        img.onload = () => {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          imgAspect = img.width / img.height; imgOk = true; resize();
        };
        img.onerror = () => console.warn("[Remolino] no se pudo cargar el cuadro; queda el cielo pintado");
        img.src = PAINTING;
      };
    }
  }

  // Se dibuja a media resolución (las pinceladas no necesitan más) y a 30 cuadros por segundo
  const SCALE = 0.5;
  function resize() {
    const w = Math.max(1, Math.round(innerWidth * SCALE)), hgt = Math.max(1, Math.round(innerHeight * SCALE));
    if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; }
    // "cover": el cuadro llena la pantalla recortando lo que sobre
    const sa = innerWidth / innerHeight;
    imgScale = sa > imgAspect ? [1, imgAspect / sa] : [sa / imgAspect, 1];
  }
  on(window, "resize", resize); resize();

  // ---------- La música ----------
  // Volumen y golpes de la canción (análisis de audio de Spotify). Sin análisis, un pulso tranquilo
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
  let energy = 0, beat = 0, lastBeat = -1, flowT = 0, t0 = performance.now(), lastFrame = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    if (!prog || document.hidden || now - lastFrame < 33) return;
    const dt = Math.min(0.1, (now - (lastFrame || now)) / 1000); lastFrame = now;
    const playing = P.isPlaying?.() ?? !P.data?.isPaused;
    playingNow = playing;
    let target = 0;
    if (playing) {
      const an = analysis(P.data?.item?.uri);
      const pos = P.getProgress?.() ?? 0;
      if (an) {
        const i = before(an.segs, pos, (s) => s[0]);
        if (i >= 0) target = Math.min(1, Math.max(0, (an.segs[i][1] + 28) / 24));
        const b = before(an.beats, pos, (x) => x);
        if (b >= 0 && b !== lastBeat) { lastBeat = b; beat = 1; }
      } else target = 0.35 + 0.15 * Math.sin(now / 600);
    }
    energy += (target - energy) * Math.min(1, dt * 6);
    beat *= Math.exp(-dt * 5);
    // Las pinceladas corren más deprisa con la música fuerte; en pausa, casi quietas
    flowT += dt * (playing ? 0.5 + energy * 1.6 : 0.12);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, (now - t0) / 1000);
    gl.uniform1f(U.uFlow, flowT);
    gl.uniform1f(U.uEnergy, energy);
    gl.uniform1f(U.uBeat, beat);
    gl.uniform1f(U.uMode, mode === "cuadro" ? 1 : 0);
    gl.uniform1f(U.uImgOk, imgOk ? 1 : 0);
    gl.uniform2f(U.uImgScale, imgScale[0], imgScale[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function setMode(m) {
    mode = m === "cuadro" ? "cuadro" : "pintado"; write("remolino:mode", mode);
    if (mode === "cuadro" && typeof loadPainting === "function") loadPainting();
    document.documentElement.dataset.nvMode = mode;
  }
  setMode(mode);
  try {
    menuItem((document.documentElement.lang || navigator.language || "en").startsWith("es") ? "Starry Night: cielo pintado / cuadro" : "Starry Night: painted sky / original painting", false, () => setMode(mode === "cuadro" ? "pintado" : "cuadro"), '<path fill-rule="evenodd" d="M.75.75h14.5v14.5H.75zM2.25 2.25v11.5h11.5V2.25zM3.250 12.750 6.500 8l2.200 2.700L10.300 9l2.450 3.750zM10.600 4a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400z"/>').register();
  } catch {}

  // ---------- Portada al óleo ----------
  // Un filtro SVG: deforma la imagen con ruido (trazos), la engorda un poco, reduce los tonos como pintura y le pone
  // relieve de lienzo con una luz lateral
  const defs = document.createElementNS(NS, "svg");
  defs.setAttribute("width", "0"); defs.setAttribute("height", "0"); defs.style.position = "absolute";
  defs.innerHTML = `
<filter id="nv-oil" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.045 0.09" numOctaves="2" seed="7" result="t"/>
  <feDisplacementMap in="SourceGraphic" in2="t" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feMorphology in="d" operator="dilate" radius="0.8" result="m"/>
  <feComponentTransfer in="m" result="p">
    <feFuncR type="discrete" tableValues="0 .1 .2 .3 .4 .5 .6 .7 .8 .9 1"/>
    <feFuncG type="discrete" tableValues="0 .1 .2 .3 .4 .5 .6 .7 .8 .9 1"/>
    <feFuncB type="discrete" tableValues="0 .1 .2 .3 .4 .5 .6 .7 .8 .9 1"/>
  </feComponentTransfer>
  <feTurbulence type="fractalNoise" baseFrequency="0.6 0.15" numOctaves="2" seed="2" result="c"/>
  <feDiffuseLighting in="c" surfaceScale="1.6" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="55"/></feDiffuseLighting>
  <feComposite in="p" in2="l" operator="arithmetic" k1=".42" k2=".72" k3="0" k4="0" result="o"/>
  <feComposite in="o" in2="SourceGraphic" operator="in"/>
</filter>
<filter id="nv-sketch" x="-15%" y="-15%" width="130%" height="130%">
  <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="3" result="n1"/>
  <feDisplacementMap in="SourceGraphic" in2="n1" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="a"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="1" seed="9" result="n2"/>
  <feDisplacementMap in="SourceGraphic" in2="n2" scale="3.2" xChannelSelector="G" yChannelSelector="R" result="b0"/>
  <feOffset in="b0" dx="0.8" dy="-0.6" result="b1"/>
  <feComponentTransfer in="b1" result="b"><feFuncA type="linear" slope="0.45"/></feComponentTransfer>
  <feMerge><feMergeNode in="b"/><feMergeNode in="a"/></feMerge>
</filter>`;
  document.body.append(defs);

  // Cada globito de ayuda del reproductor recalcula media ventana al montarse: pasar el ratón por encima traba toda
  // la app. Solo sale si el ratón se queda quieto medio segundo (React detecta "entrar" con el mouseout del elemento
  // anterior: se retiene ese y se repite luego). Lo mismo que en Vitral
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

  // ---------- Pinceladas: texturas que se pintan una vez en un lienzo y el CSS usa como máscara o fondo ----------
  let bs = 5; const br = () => ((bs = (bs * 16807) % 2147483647) / 2147483647);
  function brushTex(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"); x.lineCap = "round"; x.lineJoin = "round"; draw(x, w, h);
    return `url(${c.toDataURL()})`;
  }
  const rr = (x, l, t, w, h, r) => { x.beginPath(); x.roundRect(l, t, w, h, r); };
  const TEX = {
    // Un trazo largo con bordes y puntas deshilachadas (barras de progreso y volumen)
    bar: brushTex(320, 32, (x, w, h) => {
      x.strokeStyle = "#fff";
      for (let i = 0; i < 60; i++) {
        const y = h / 2 + (br() - 0.5) * h * 0.46;
        x.globalAlpha = 0.5 + br() * 0.5; x.lineWidth = 2 + br() * 6;
        x.beginPath(); x.moveTo(4 + br() * 14, y); x.bezierCurveTo(w * 0.3, y + (br() - 0.5) * 5, w * 0.7, y + (br() - 0.5) * 5, w - 4 - br() * 14, y + (br() - 0.5) * 4); x.stroke();
      }
    }),
    // Vetas de pincel dentro del color (claras y oscuras)
    streaks: brushTex(160, 16, (x, w, h) => {
      for (let i = 0; i < 26; i++) {
        x.strokeStyle = br() > 0.5 ? "rgba(255,250,220,.45)" : "rgba(20,30,70,.35)"; x.lineWidth = 0.6 + br() * 1.4;
        const y = br() * h, s = br() * w; x.beginPath(); x.moveTo(s, y); x.lineTo(s + 20 + br() * 60, y + (br() - 0.5) * 2); x.stroke();
      }
    }),
    // Un toque redondo de pintura (botón de play y tirador de las barras)
    dab: brushTex(128, 128, (x) => {
      x.fillStyle = x.strokeStyle = "#fff";
      x.beginPath(); x.arc(64, 64, 44, 0, 6.2832); x.fill();
      for (let i = 0; i < 150; i++) {
        const a = br() * 6.2832, r = 30 + br() * 26, l = 0.25 + br() * 0.35;
        x.lineWidth = 5 + br() * 7; x.globalAlpha = 0.6 + br() * 0.4;
        x.beginPath(); x.arc(64, 64, r, a, a + l); x.stroke();
      }
    }),
    // Una pastilla pintada (filtros)
    pill: brushTex(220, 64, (x, w, h) => {
      x.fillStyle = x.strokeStyle = "#fff";
      rr(x, 10, 10, w - 20, h - 20, 22); x.fill();
      for (let i = 0; i < 70; i++) {
        x.lineWidth = 3 + br() * 6; x.globalAlpha = 0.55 + br() * 0.45;
        const o = (br() - 0.5) * 6; rr(x, 9 + o, 9 + o * 0.6, w - 18 - o * 2, h - 18 - o * 1.2, 22);
        x.setLineDash([10 + br() * 40, 6 + br() * 20]); x.lineDashOffset = br() * 100; x.stroke();
      }
    }),
    // Un contorno pintado a mano en amarillo, crema y azul (botones como Seguir)
    outline: brushTex(220, 64, (x, w, h) => {
      // (solo azules: el amarillo de los bordes no casaba con el cielo)
      const cols = ["rgba(158,195,230,.9)", "rgba(91,134,201,.85)", "rgba(200,222,245,.6)", "rgba(43,76,155,.85)"];
      for (let i = 0; i < 16; i++) {
        x.strokeStyle = cols[i % 4]; x.lineWidth = 1.6 + br() * 2.4;
        const o = (br() - 0.5) * 5; rr(x, 7 + o, 7 + o * 0.5, w - 14 - o * 2, h - 14 - o, 24);
        x.setLineDash([30 + br() * 80, 4 + br() * 18]); x.lineDashOffset = br() * 200; x.stroke();
      }
    }),
    // El borde de los paneles: varias pasadas de pincel en amarillo y azul (se estira con border-image)
    // Pinceladas gruesas y cortas puestas una al lado de otra siguiendo el borde, como los trazos de empaste del
    // cuadro: cada una con su color (cobalto, celeste, azul noche, algo de turquesa) y un brillo claro encima que le
    // da relieve. Se usa con border-image (corte 70) en modo "round", así los trazos se repiten sin estirarse
    frame: brushTex(240, 240, (x, w, h) => {
      const d = 34, r = 34, step = 6;
      const cols = ["#2b4c9b", "#3d66b8", "#5b86c9", "#1d3a7a", "#24508a", "#4a8aa8", "#2b4c9b", "#86aee0"];
      // puntos a lo largo del rectángulo redondeado (centro de la franja del borde) con su dirección
      const pts = [];
      const seg = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0); for (let s = 0; s < L; s += step) pts.push([x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L, Math.atan2(y1 - y0, x1 - x0)]); };
      const arc = (cx, cy, a0) => { for (let a = 0; a < Math.PI / 2; a += step / r) pts.push([cx + Math.cos(a0 + a) * r, cy + Math.sin(a0 + a) * r, a0 + a + Math.PI / 2]); };
      seg(d + r, d, w - d - r, d); arc(w - d - r, d + r, -Math.PI / 2);
      seg(w - d, d + r, w - d, h - d - r); arc(w - d - r, h - d - r, 0);
      seg(w - d - r, h - d, d + r, h - d); arc(d + r, h - d - r, Math.PI / 2);
      seg(d, h - d - r, d, d + r); arc(d + r, d + r, Math.PI);
      const dab = (px, py, a, len, wid, col) => {
        const dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2, bend = (br() - 0.5) * 6;
        x.strokeStyle = col; x.lineWidth = wid;
        x.beginPath(); x.moveTo(px - dx, py - dy); x.quadraticCurveTo(px - Math.sin(a) * bend, py + Math.cos(a) * bend, px + dx, py + dy); x.stroke();
      };
      // capa de fondo oscura y luego dos pasadas de trazos de color con su brillo
      x.globalAlpha = 0.85;
      for (const [px, py, a] of pts) dab(px + (br() - 0.5) * 6, py + (br() - 0.5) * 6, a + (br() - 0.5) * 0.4, 22, 18, "#132a5c");
      for (let pass = 0; pass < 2; pass++) {
        for (const [px, py, a] of pts) {
          if (br() < 0.35) continue;
          // trazos de largo, grosor, inclinación y sitio muy distintos, para que no se vea un patrón
          const nx = -Math.sin(a), ny = Math.cos(a), o = (br() - 0.5) * 18, aa = a + (br() - 0.5) * 1.1;
          const len = 10 + br() * 30, wid = 6 + br() * 12, col = cols[(br() * cols.length) | 0];
          const qx = px + Math.cos(a) * (br() - 0.5) * 8 + nx * o, qy = py + Math.sin(a) * (br() - 0.5) * 8 + ny * o;
          x.globalAlpha = 0.75 + br() * 0.25; dab(qx, qy, aa, len, wid, col);
          // brillo del empaste, solo en algunos trazos y tenue
          if (br() < 0.3) { x.globalAlpha = 0.22 + br() * 0.15; dab(qx - 1.5, qy - 2, aa, len * 0.6, 2, "rgba(220,235,255,.9)"); }
        }
      }
      x.globalAlpha = 1;
    }),
    // Borde de portadas y botones: un rectángulo hecho de trazos cortos y gruesos en azul cobalto, celeste, amarillo
    // estrella y algo de verde ciprés, como el contorno que Van Gogh pinta alrededor de las cosas (border-image)
    rim: brushTex(120, 120, (x) => {
      const cols = ["#2b4c9b", "#5b86c9", "#f2c94c", "#9ec3e6", "#1d3a7a", "#e8b23a", "#3f6f5a"];
      for (let i = 0; i < 34; i++) {
        x.strokeStyle = cols[i % cols.length]; x.globalAlpha = 0.75 + br() * 0.25; x.lineWidth = 3 + br() * 6;
        const o = (br() - 0.5) * 9; rr(x, 12 + o, 12 + o * 0.6, 96 - o * 2, 96 - o * 1.2, 10);
        x.setLineDash([6 + br() * 16, 4 + br() * 12]); x.lineDashOffset = br() * 100; x.stroke();
      }
    }),
    // Máscara de bordes pintados para las portadas: un rectángulo blanco cuyo borde está hecho de pinceladas cortas
    // que salen y entran, con algún mordisco, como una mancha de pintura puesta sobre el lienzo
    edge: brushTex(240, 240, (x, w, h) => {
      x.fillStyle = x.strokeStyle = "#fff";
      rr(x, 16, 16, w - 32, h - 32, 14); x.fill();
      // pinceladas a lo largo de los cuatro lados, un poco por fuera y por dentro
      const side = (x0, y0, x1, y1, nx, ny) => {
        for (let i = 0; i < 26; i++) {
          const t = br(), px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t, o = (br() - 0.3) * 12, l = 14 + br() * 26;
          const dx = (x1 - x0) / Math.hypot(x1 - x0, y1 - y0), dy = (y1 - y0) / Math.hypot(x1 - x0, y1 - y0);
          x.globalAlpha = 0.7 + br() * 0.3; x.lineWidth = 5 + br() * 9;
          x.beginPath(); x.moveTo(px + nx * o - dx * l / 2, py + ny * o - dy * l / 2); x.lineTo(px + nx * o + dx * l / 2, py + ny * o + dy * l / 2); x.stroke();
        }
      };
      side(18, 16, w - 18, 16, 0, -1); side(18, h - 16, w - 18, h - 16, 0, 1);
      side(16, 18, 16, h - 18, -1, 0); side(w - 16, 18, w - 16, h - 18, 1, 0);
      // mordiscos: pinceladas que borran un poco del borde
      x.globalCompositeOperation = "destination-out"; x.globalAlpha = 1;
      for (let i = 0; i < 22; i++) {
        const s = (br() * 4) | 0, t = 20 + br() * (w - 40), d = 10 + br() * 5;
        const [px, py] = [[t, d], [t, h - d], [d, t], [w - d, t]][s];
        x.lineWidth = 3 + br() * 4; x.beginPath();
        if (s < 2) { x.moveTo(px - 8, py); x.lineTo(px + 8, py + (br() - 0.5) * 3); } else { x.moveTo(px, py - 8); x.lineTo(px + (br() - 0.5) * 3, py + 8); }
        x.stroke();
      }
      x.globalCompositeOperation = "source-over";
    }),
    // Veladura: pinceladas anchas y transparentes en azules (fondo de los paneles, se repite como mosaico)
    glaze: brushTex(360, 360, (x, w, h) => {
      const cols = ["30,58,120", "45,80,150", "20,40,95", "70,110,170", "16,30,70", "55,95,120"];
      for (let i = 0; i < 260; i++) {
        const px = br() * w, py = br() * h, a = (br() - 0.5) * 1.2 + Math.sin(py / 60) * 0.6, l = 30 + br() * 70;
        x.strokeStyle = `rgba(${cols[(br() * cols.length) | 0]},${0.18 + br() * 0.3})`; x.lineWidth = 6 + br() * 14;
        for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) {
          x.beginPath(); x.moveTo(px + dx - Math.cos(a) * l / 2, py + dy - Math.sin(a) * l / 2);
          x.quadraticCurveTo(px + dx + Math.sin(a) * 8, py + dy - Math.cos(a) * 8, px + dx + Math.cos(a) * l / 2, py + dy + Math.sin(a) * l / 2); x.stroke();
        }
      }
      // algún toque claro de celeste y de amarillo, muy suave
      for (let i = 0; i < 26; i++) {
        const px = br() * w, py = br() * h, a = br() * 3.14;
        x.strokeStyle = i % 4 ? "rgba(158,195,230,.14)" : "rgba(242,201,76,.1)"; x.lineWidth = 3 + br() * 4;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 28, py + Math.sin(a) * 28); x.stroke();
      }
    }),
    // Subrayado de pincel amarillo (títulos de tarjetas y de la canción)
    swash: brushTex(240, 24, (x, w, h) => {
      for (let i = 0; i < 18; i++) {
        x.strokeStyle = i % 3 ? "rgba(242,201,76,.75)" : "rgba(232,178,58,.7)"; x.lineWidth = 2 + br() * 4;
        const y = h / 2 + (br() - 0.5) * 8;
        x.beginPath(); x.moveTo(6 + br() * 20, y + 2); x.quadraticCurveTo(w / 2, y - 4 + br() * 3, w - 6 - br() * 20, y + (br() - 0.5) * 3); x.stroke();
      }
    }),
  };
  for (const [k, v] of Object.entries(TEX)) document.documentElement.style.setProperty(`--nv-brush-${k}`, v);

  // ---------- Cielo vivo: luciérnagas de pintura, estrellas fugaces y la estela del pincel ----------
  // Un lienzo transparente encima de todo que no recibe clics
  const fx = document.createElement("canvas");
  fx.className = "nv-fx";
  document.body.append(fx);
  const cx = fx.getContext("2d");
  let fxOn = read("remolino:fx", "1") !== "0", trailOn = read("remolino:trail", "1") !== "0";
  const fxResize = () => { fx.width = innerWidth; fx.height = innerHeight; };
  on(window, "resize", fxResize); fxResize();
  const COL = { star: [242, 201, 76], cream: [255, 243, 176], swirl: [158, 195, 230], green: [175, 214, 170], ochre: [224, 154, 46] };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const lerpC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t].map(Math.round);
  const flyCols = [COL.star, COL.cream, COL.star, COL.green, COL.swirl];
  // Cada luciérnaga es un punto de luz con halo; se pinta una vez por color y luego solo se copia
  const glow = new Map();
  const glowOf = (c) => {
    if (glow.has(c)) return glow.get(c);
    const g = document.createElement("canvas"); g.width = g.height = 48;
    const x = g.getContext("2d"), rg = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    rg.addColorStop(0, "rgba(255,255,240,1)"); rg.addColorStop(0.12, rgba(c, 0.95)); rg.addColorStop(0.35, rgba(c, 0.28)); rg.addColorStop(1, rgba(c, 0));
    x.fillStyle = rg; x.fillRect(0, 0, 48, 48); glow.set(c, g); return g;
  };
  const flies = Array.from({ length: 28 }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, ph: Math.random() * 6.28, f: 0.6 + Math.random() * 1.4, s: 1.6 + Math.random() * 2, c: flyCols[(Math.random() * flyCols.length) | 0] }));
  const meteors = [], trail = [], splats = [];
  let nextMeteor = performance.now() + 5000, meteorCool = 0, fxLast = 0, playingNow = false;
  // Solo movimientos reales del ratón: algunas extensiones lanzan eventos falsos con otras coordenadas y la estela
  // saltaba entre los dos sitios (el abanico). Un salto enorme o una pausa empiezan un trazo nuevo sin unirlo
  on(window, "mousemove", (e) => {
    if (!trailOn || !fxOn || !e.isTrusted) return;
    const t = performance.now(), last = trail[trail.length - 1];
    const brk = !last || t - last.t > 90 || Math.hypot(e.clientX - last.x, e.clientY - last.y) > 220;
    trail.push({ x: e.clientX, y: e.clientY, t, brk });
  }, { passive: true });
  on(window, "mousedown", (e) => {
    if (!trailOn || !fxOn) return;
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * 6.2832, sp = 50 + Math.random() * 140;
      splats.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: performance.now(), c: [COL.star, COL.cream, COL.swirl][i % 3], r: 2 + Math.random() * 2.5 });
    }
  }, { passive: true });

  function launchMeteor(now) {
    // Cae en diagonal desde la parte alta, hacia la derecha o hacia la izquierda
    const right = Math.random() < 0.5, ang = 0.32 + Math.random() * 0.3, sp = 900 + Math.random() * 500;
    meteors.push({
      x: right ? Math.random() * innerWidth * 0.6 : innerWidth * (0.4 + Math.random() * 0.6), y: Math.random() * innerHeight * 0.3,
      vx: Math.cos(ang) * sp * (right ? 1 : -1), vy: Math.sin(ang) * sp, t0: now, life: 800 + Math.random() * 500,
    });
  }
  function stroke(x0, y0, x1, y1, w, style) { cx.lineWidth = w; cx.strokeStyle = style; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); }

  function fxFrame(now) {
    requestAnimationFrame(fxFrame);
    if (document.hidden) return;
    const busy = trail.length || splats.length || meteors.length;
    // Con la estela o una estrella fugaz en pantalla va a 60 cuadros; si no, a 30
    if (!busy && now - fxLast < 33) return;
    const dt = Math.min(0.05, (now - (fxLast || now)) / 1000); fxLast = now;
    cx.clearRect(0, 0, fx.width, fx.height);
    if (!fxOn) { trail.length = splats.length = meteors.length = 0; return; }
    const T = now / 1000;
    cx.lineCap = "round";
    // Luciérnagas: trazos cortos que se dejan llevar por el viento del cuadro y se encienden con la música
    cx.globalCompositeOperation = "lighter";
    const spd = (playingNow ? 16 : 7) * (1 + energy * 1.8);
    for (const f of flies) {
      const a = Math.sin(f.x * 0.0035 + T * 0.15 + f.ph) * 1.6 + Math.cos(f.y * 0.004 - T * 0.1) * 1.2;
      const vx = Math.cos(a) * spd * f.f, vy = Math.sin(a) * spd * f.f * 0.6 - 3;
      f.x += vx * dt; f.y += vy * dt;
      if (f.x < -20) f.x = innerWidth + 10; if (f.x > innerWidth + 20) f.x = -10;
      if (f.y < -20) f.y = innerHeight + 10; if (f.y > innerHeight + 20) f.y = -10;
      const fl = 0.5 + 0.5 * Math.sin(T * f.f * 2 + f.ph);
      const al = Math.min(0.85, (0.12 + 0.55 * fl * fl) * (1 + beat * 0.9 + energy * 0.3));
      const R = f.s * (5 + 2 * beat);
      cx.globalAlpha = al; cx.drawImage(glowOf(f.c), f.x - R, f.y - R, R * 2, R * 2);
      cx.globalAlpha = 1;
    }
    // Estrellas fugaces: de vez en cuando, y alguna más en los golpes fuertes
    if (now > nextMeteor) { launchMeteor(now); nextMeteor = now + (playingNow ? 7000 + Math.random() * 11000 : 20000 + Math.random() * 20000); }
    if (playingNow && beat > 0.95 && energy > 0.72 && now > meteorCool && Math.random() < 0.2) { launchMeteor(now); meteorCool = now + 5000; }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i], e = (now - m.t0) / 1000, p = (now - m.t0) / m.life;
      if (p >= 1) { meteors.splice(i, 1); continue; }
      const hx = m.x + m.vx * e, hy = m.y + m.vy * e, len = Math.hypot(m.vx, m.vy);
      const ux = m.vx / len, uy = m.vy / len, al = Math.sin(p * Math.PI);
      for (const [off, w, c] of [[-2.2, 1.2, COL.swirl], [0, 2.6, COL.cream], [2, 1.4, COL.star]]) {
        const ox = -uy * off, oy = ux * off, L = 150 + off * 12;
        const g = cx.createLinearGradient(hx, hy, hx - ux * L, hy - uy * L);
        g.addColorStop(0, rgba(c, 0.95 * al)); g.addColorStop(1, rgba(c, 0));
        stroke(hx + ox, hy + oy, hx - ux * L + ox, hy - uy * L + oy, w, g);
      }
      cx.fillStyle = rgba(COL.cream, 0.35 * al); cx.beginPath(); cx.arc(hx, hy, 7, 0, 6.2832); cx.fill();
      cx.fillStyle = rgba([255, 255, 240], al); cx.beginPath(); cx.arc(hx, hy, 2.4, 0, 6.2832); cx.fill();
    }
    // La estela del pincel: un trazo que adelgaza y pasa del amarillo al azul, con cerdas a los lados
    cx.globalCompositeOperation = "source-over";
    const LIFE = 520;
    while (trail.length && now - trail[0].t > LIFE) trail.shift();
    if (trail.length > 60) trail.splice(0, trail.length - 60);
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1], b = trail[i], age = Math.min(1, (now - b.t) / LIFE);
      if (b.brk) continue;
      const w = 13 * Math.pow(1 - age, 1.3) + 0.6, al = (1 - age) * 0.75;
      const c = lerpC(COL.star, COL.swirl, age);
      stroke(a.x, a.y, b.x, b.y, w, rgba(c, al));
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
      for (const s of [-0.42, 0.42]) stroke(a.x + nx * w * s, a.y + ny * w * s, b.x + nx * w * s, b.y + ny * w * s, w * 0.22, rgba(s < 0 ? COL.ochre : COL.cream, al * 0.8));
    }
    // Salpicaduras al hacer clic
    for (let i = splats.length - 1; i >= 0; i--) {
      const s = splats[i], p = (now - s.t) / 600;
      if (p >= 1) { splats.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.9; s.vy *= 0.9;
      cx.fillStyle = rgba(s.c, 0.8 * (1 - p)); cx.beginPath(); cx.ellipse(s.x, s.y, s.r * (1 - p * 0.5) * 1.6, s.r * (1 - p * 0.5), Math.atan2(s.vy, s.vx), 0, 6.2832); cx.fill();
    }
  }

  // ---------- Letras de Spicy Lyrics en los colores del cuadro ----------
  // Spicy Lyrics pinta las palabras en blanco; aquí se copian solo esas reglas cambiando el blanco por el amarillo de
  // las estrellas (lo ya cantado), el azul claro (lo que falta) y un brillo dorado
  const TINT = [
    [/rgba\(255,\s*255,\s*255,\s*var\(--gradient-alpha\)\)/g, "rgba(255,226,140,var(--gradient-alpha))"],
    [/rgba\(255,\s*255,\s*255,\s*var\(--gradient-alpha-end\)\)/g, "rgba(196,216,244,var(--gradient-alpha-end))"],
    [/rgba\(255,\s*255,\s*255,\s*var\(--SLR_SungAlpha\)/g, "rgba(255,226,140,var(--SLR_SungAlpha)"],
    [/rgba\(255,\s*255,\s*255,\s*(calc\()?var\(--text-shadow-opacity\)/g, (m, c) => `rgba(255,200,95,${c || ""}var(--text-shadow-opacity)`],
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
    if (!tintEl) { tintEl = document.createElement("style"); tintEl.id = "nv-spicy-tint"; }
    tintEl.textContent = css;
    document.head.append(tintEl);
  }
  let tintTimer = 0;
  new MutationObserver(() => { clearTimeout(tintTimer); tintTimer = setTimeout(tintSpicy, 400); }).observe(document.head, { childList: true });
  tintSpicy();

  // ---------- Inicio: el saludo en el cielo y el pueblo ----------
  const lang = (document.documentElement.lang || navigator.language || "en").slice(0, 2);
  const T = lang === "es"
    ? { m: "Buenos días", t: "Buenas tardes", n: "Buenas noches", now: "Sonando", idle: "Nada sonando" }
    : { m: "Good morning", t: "Good afternoon", n: "Good evening", now: "Now playing", idle: "Nothing playing" };

  // El pueblo dormido pintado a pinceladas, como en el cuadro: colinas de trazos cortos azul verdoso, casitas bajas con
  // tejados turquesa y contorno azul oscuro, ventanas amarillas, la iglesia de aguja fina y el ciprés como llamas.
  // Se pinta una vez en un lienzo y se reutiliza
  let villageUrl = "";
  function paintVillage() {
    const W = 1200, H = 220, S = 2, GROUND = 205;
    const c = document.createElement("canvas"); c.width = W * S; c.height = H * S;
    const x = c.getContext("2d"); x.scale(S, S); x.lineCap = "round"; x.lineJoin = "round";
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = (a) => a[(rnd() * a.length) | 0];
    // Una pincelada: un trazo corto y algo curvo
    const dab = (x0, y0, ang, len, w, col, al = 0.9) => {
      const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len, bend = (rnd() - 0.5) * len * 0.35;
      x.globalAlpha = al; x.strokeStyle = col; x.lineWidth = w;
      x.beginPath(); x.moveTo(x0 - dx / 2, y0 - dy / 2);
      x.quadraticCurveTo(x0 - Math.sin(ang) * bend, y0 + Math.cos(ang) * bend, x0 + dx / 2, y0 + dy / 2); x.stroke();
    };
    // Rellena una forma con pinceladas que siguen una dirección (dir(px, py) da el ángulo)
    const fillStrokes = (path, box, n, cols, dir, len, w) => {
      x.save(); x.clip(path);
      x.globalAlpha = 1; x.fillStyle = cols[0]; x.fill(path);
      for (let i = 0; i < n; i++) {
        const px = box[0] + rnd() * box[2], py = box[1] + rnd() * box[3];
        dab(px, py, dir(px, py) + (rnd() - 0.5) * 0.35, len[0] + rnd() * (len[1] - len[0]), w[0] + rnd() * (w[1] - w[0]), pick(cols), 0.75 + rnd() * 0.25);
      }
      x.restore();
    };
    // Contorno a mano: varias pasadas temblorosas
    const outline = (pts, col, w) => {
      for (let p = 0; p < 2; p++) {
        x.globalAlpha = 0.75; x.strokeStyle = col; x.lineWidth = w * (p ? 0.6 : 1);
        x.beginPath();
        pts.forEach(([px, py], i) => { const jx = px + (rnd() - 0.5) * 1.6, jy = py + (rnd() - 0.5) * 1.6; i ? x.lineTo(jx, jy) : x.moveTo(jx, jy); });
        x.stroke();
      }
    };
    const hillY = (px, amp, base, ph) => base - Math.sin(px / 170 + ph) * amp - Math.sin(px / 61 + ph * 2) * amp * 0.25;
    // Colinas del fondo
    const far = new Path2D(); far.moveTo(0, H);
    for (let px = 0; px <= W; px += 10) far.lineTo(px, hillY(px, 14, GROUND - 62, 0.6));
    far.lineTo(W, H); far.closePath();
    fillStrokes(far, [0, GROUND - 90, W, 100], 1500, ["#1d3a5a", "#2b5072", "#3a6684", "#244a5e", "#3f6f6c", "#1a3049"],
      (px) => Math.atan(Math.cos(px / 170 + 0.6) * 14 / 170 * -1) , [12, 26], [3, 5.5]);
    // Casas y la iglesia
    const houses = [], wins = [];
    for (let px = 210; px < W - 10;) {
      const base = hillY(px, 6, GROUND - 22, 2) + 4;
      if (px > 650 && px < 730 && !houses.some((h) => h.church)) {
        houses.push({ church: true, px, base }); px += 52; continue;
      }
      const w = 26 + rnd() * 34, hh = 16 + rnd() * 18, roof = 8 + rnd() * 8;
      houses.push({ px, base, w, hh, roof });
      px += w + 1 + rnd() * 5;
    }
    for (const h of houses) {
      if (h.church) {
        const { px, base } = h, w = 44;
        const body = new Path2D(`M${px} ${base} V${base - 40} L${px + w / 2} ${base - 58} L${px + w} ${base - 40} V${base} Z`);
        fillStrokes(body, [px - 4, base - 62, w + 8, 66], 120, ["#2c4a66", "#3b5f7d", "#23405a", "#4a7088"], () => Math.PI / 2, [6, 12], [2.4, 4]);
        const spire = new Path2D(`M${px + 15} ${base - 52} L${px + 22} ${base - 150} L${px + 29} ${base - 52} Z`);
        fillStrokes(spire, [px + 12, base - 152, 20, 102], 90, ["#1d3550", "#2a4867", "#16293f", "#34597a"], () => Math.PI / 2, [8, 16], [1.6, 3]);
        outline([[px, base], [px, base - 40], [px + w / 2, base - 58], [px + w, base - 40], [px + w, base]], "#0f2038", 2);
        outline([[px + 15, base - 52], [px + 22, base - 150], [px + 29, base - 52]], "#0f2038", 1.6);
        wins.push([px + 22, base - 24, 4, 7]);
        continue;
      }
      const { px, base, w, hh, roof } = h, top = base - hh;
      const wall = new Path2D(`M${px} ${base} V${top} H${px + w} V${base} Z`);
      fillStrokes(wall, [px, top, w, hh], (w * hh) / 18, ["#2f5470", "#3d6982", "#4b778a", "#26465f", "#5a8296"], () => Math.PI / 2, [5, 10], [2.2, 3.6]);
      const roofP = new Path2D(`M${px - 3} ${top} L${px + w / 2} ${top - roof} L${px + w + 3} ${top} Z`);
      const sl = Math.atan2(roof, w / 2);
      fillStrokes(roofP, [px - 3, top - roof, w + 6, roof], (w * roof) / 10, ["#2e6470", "#3f7d80", "#5a9490", "#24505c"], (qx) => (qx < px + w / 2 ? -sl : sl), [6, 12], [2, 3.4]);
      outline([[px, base], [px, top], [px - 3, top], [px + w / 2, top - roof], [px + w + 3, top], [px + w, top], [px + w, base]], "#0f2038", 1.8);
      const nwin = rnd() > 0.25 ? 1 + (rnd() > 0.55) : 0;
      for (let k = 0; k < nwin; k++) wins.push([px + 6 + k * (w / 2) + rnd() * 3, top + 5 + rnd() * 4, 5, 6]);
    }
    // Ventanas encendidas: toques amarillos con un halo cálido
    for (const [wx, wy, ww, wh] of wins) {
      x.save(); x.shadowColor = "rgba(242,201,76,.9)"; x.shadowBlur = 8;
      for (let k = 0; k < 4; k++) dab(wx + ww / 2 + (rnd() - 0.5) * 2, wy + wh / 2 + (rnd() - 0.5) * 2, Math.PI / 2 + (rnd() - 0.5) * 0.6, wh, 2.4 + rnd() * 1.6, pick(["#f2c94c", "#ffdc6e", "#e9a93a", "#fff0a8"]), 0.95);
      x.restore();
    }
    // Colinas de delante, más oscuras, con trazos ondulados
    const near = new Path2D(); near.moveTo(0, H);
    for (let px = 0; px <= W; px += 10) near.lineTo(px, hillY(px, 7, GROUND - 6, 3.1));
    near.lineTo(W, H); near.closePath();
    fillStrokes(near, [0, GROUND - 20, W, 40], 900, ["#13263c", "#1b3550", "#22405a", "#2a4a3e", "#183044"], () => (rnd() - 0.5) * 0.4, [12, 24], [3, 5]);
    // El ciprés: muchas pinceladas largas y curvas que suben como llamas, oscuras con brillos verdes y ocres
    const CX = 92, BASEW = 150, TOP = 4;
    const half = (t) => BASEW / 2 * Math.pow(1 - t, 0.75) * (0.85 + 0.15 * Math.sin(t * 19));
    const cypCols = ["#0f1f17", "#16291d", "#1f3626", "#2a4430", "#33361f", "#1a2a2a"], cypLight = ["#4e6b38", "#6c7f3e", "#8a7a3a", "#3f5c4a"];
    for (let i = 0; i < 520; i++) {
      const t = Math.pow(rnd(), 1.25) * 0.97, y0 = H - t * (H - TOP), hw = half(t);
      const xo = CX + (rnd() * 2 - 1) * hw * 0.95 + Math.sin(t * 9 + i) * 3;
      const len = 14 + rnd() * 30 * (1 - t * 0.5), lean = (CX - xo) / (hw + 1) * 0.35 + Math.sin(y0 / 23) * 0.25;
      dab(xo, y0 - len / 2, -Math.PI / 2 + lean, len, (2.4 + rnd() * 4) * (1 - t * 0.55), i % 9 === 0 ? pick(cypLight) : pick(cypCols), 0.8 + rnd() * 0.2);
    }
    x.globalAlpha = 1;
    return c.toDataURL("image/webp", 0.92);
  }
  // El pueblo de verdad: la franja de abajo del propio cuadro (colinas, pueblo, iglesia y ciprés), recortada una vez.
  // Si el cuadro no carga, queda el pueblo pintado por código
  let villagePromise = null;
  function cropVillage() {
    villagePromise ||= new Promise((ok, fail) => {
      const img = new Image(); img.crossOrigin = "anonymous";
      img.onload = () => {
        const y0 = Math.round(img.height * 0.5), h = img.height - y0;
        const c = document.createElement("canvas"); c.width = img.width; c.height = h;
        c.getContext("2d").drawImage(img, 0, y0, img.width, h, 0, 0, img.width, h);
        ok(c.toDataURL("image/webp", 0.9));
      };
      img.onerror = fail; img.src = PAINTING;
    }).catch(() => { try { return paintVillage(); } catch { return ""; } });
    return villagePromise;
  }
  function village() {
    cropVillage().then((url) => { const el = hero?.querySelector(".nv-village"); if (el && url) el.src = url; });
    return `<img class="nv-village" alt="" aria-hidden="true">`;
  }

  let hero = null;
  function renderHero() {
    const d = new Date(), h = d.getHours();
    hero.querySelector(".nv-hero-greet").textContent = h >= 5 && h < 12 ? T.m : h >= 12 && h < 20 ? T.t : T.n;
    hero.querySelector(".nv-hero-date").textContent = d.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
    const item = P.data?.item, meta = item?.metadata || {};
    const name = item?.name || meta.title;
    const artist = item?.artists?.map((a) => a.name).join(", ") || meta.artist_name || "";
    hero.querySelector(".nv-hero-now").innerHTML = name
      ? `<span>${T.now}</span>${escapeHtml(name)}<em>${escapeHtml(artist)}</em>`
      : `<span>${T.idle}</span>`;
    const img = meta.image_xlarge_url || meta.image_large_url || meta.image_url || "";
    const url = img.startsWith("spotify:image:") ? `https://i.scdn.co/image/${img.split(":").pop()}` : img;
    const frame = hero.querySelector(".nv-frame img");
    if (url && frame.dataset.cover !== url) { frame.dataset.cover = url; oilPaint(url).then((src) => { if (frame.dataset.cover === url) frame.src = src; }); }
    hero.classList.toggle("has-cover", !!url);
  }
  // La portada al óleo se pinta una sola vez en un lienzo (con el filtro SVG) y se guarda como imagen: con el filtro
  // en vivo el navegador lo recalculaba en cada cuadro al mover el ratón y toda la app iba a tirones
  const oilCache = new Map();
  function oilPaint(url) {
    if (oilCache.has(url)) return oilCache.get(url);
    const p = new Promise((ok) => {
      const img = new Image(); img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const c = document.createElement("canvas"); c.width = c.height = 320;
          const x = c.getContext("2d"); x.filter = "url(#nv-oil)"; x.drawImage(img, 0, 0, 320, 320);
          ok(c.toDataURL("image/webp", 0.9));
        } catch { ok(url); }
      };
      img.onerror = () => ok(url); img.src = url;
    });
    oilCache.set(url, p); if (oilCache.size > 8) oilCache.delete(oilCache.keys().next().value);
    return p;
  }
  const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function ensureHero() {
    const home = document.querySelector('[data-testid="home-page"]');
    if (!home) { hero = null; return; }
    if (hero && home.contains(hero)) return;
    hero = document.createElement("div");
    hero.className = "nv-hero";
    hero.innerHTML = `<div class="nv-hero-text"><div class="nv-hero-date"></div><h1 class="nv-hero-greet"></h1><div class="nv-hero-now"></div></div>
<div class="nv-frame" data-ce-home><img alt="" crossorigin="anonymous"></div>${village()}`;
    home.prepend(hero);
    renderHero();
  }
  setInterval(() => { if (hero?.isConnected) renderHero(); }, 15000);
  on(P, "songchange", () => { if (hero?.isConnected) renderHero(); });

  // ---------- Playlists y álbumes: la portada como parte de la página ----------
  // Dos modos (menú del perfil, "Starry Night: portada de las listas"):
  //  · "fondo": la portada mucho más grande y nítida, y la misma portada muy difuminada detrás de toda la cabecera,
  //    fundiéndose con el cuadro
  //  · "lado": la portada grande se queda fija a la derecha mientras bajas por la lista de canciones
  // Los difuminados se pintan una sola vez en un lienzo (sin filtros en vivo, que hacían ir la app a tirones)
  let coverMode = read("remolino:portada", "fondo");
  const blurCache = new Map();
  function paintBlur(url) {
    if (blurCache.has(url)) return blurCache.get(url);
    const p = new Promise((ok) => {
      const img = new Image(); img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const W = 800, H = 420, c = document.createElement("canvas"); c.width = W; c.height = H;
          const x = c.getContext("2d"); x.filter = "blur(34px) saturate(1.35)";
          const s = Math.max(W / img.width, H / img.height) * 1.25;
          x.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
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
    // Spotify da "spotify:image:<id>"; se pasa a la dirección real y, si es de álbum, a la versión grande (640 px)
    if (url?.startsWith("spotify:image:")) url = "https://i.scdn.co/image/" + url.split(":").pop().replace(/^ab67616d0000(e1a3|1e02|4851)/, "ab67616d0000b273");
    return url && /^https:\/\/(i\.scdn\.co|mosaic\.scdn\.co|image-cdn)/.test(url) ? url : "";
  }
  function ensureBanner() {
    const main = document.getElementById("main-view");
    const header = document.querySelector('#main-view [data-testid="entity-header"]');
    const url = coverUrl(header);
    const root = document.documentElement;
    root.classList.toggle("nv-cover-fondo", !!url && coverMode === "fondo");
    root.classList.toggle("nv-cover-lado", !!url && coverMode === "lado");
    // con Canvas Everywhere, el video de la canción ocupa el sitio de la portada grande (modo fondo)
    const coverBox = header?.querySelector(".main-entityHeader-imageContainer");
    if (coverBox) coverBox.toggleAttribute("data-ce-page", !!url && coverMode === "fondo");
    // modo fondo: la portada difuminada detrás de la cabecera
    let banner = header?.querySelector(":scope > .nv-banner");
    if (!url || coverMode !== "fondo") banner?.remove();
    else if (banner?.dataset.url !== url) {
      if (!banner) { banner = document.createElement("div"); banner.className = "nv-banner"; banner.innerHTML = "<img alt=''>"; header.append(banner); }
      banner.dataset.url = url;
      paintBlur(url).then((src) => { if (banner.dataset.url === url && src) { banner.querySelector("img").src = src; banner.classList.add("ready"); } });
    }
    // modo lado: la portada fija a la derecha del panel central
    let side = main?.querySelector(":scope > .nv-side-cover");
    if (!url || coverMode !== "lado") side?.remove();
    else if (side?.dataset.url !== url) {
      if (!side) { side = document.createElement("div"); side.className = "nv-side-cover"; side.innerHTML = "<img alt=''><div class='nv-side-glow'></div>"; main.append(side); }
      side.dataset.url = url;
      side.querySelector("img").src = url;
      paintBlur(url).then((src) => { if (side.dataset.url === url && src) side.querySelector(".nv-side-glow").style.backgroundImage = `url(${src})`; });
    }
  }
  function setCoverMode(m) { coverMode = m === "lado" ? "lado" : "fondo"; write("remolino:portada", coverMode); ensureBanner(); }
  // (también marca en <html> si está abierta la página de Spicy Lyrics, para no usar ":has()" en el CSS)
  let domQueued = false;
  new MutationObserver(() => {
    if (domQueued) return; domQueued = true;
    setTimeout(() => { domQueued = false; ensureHero(); ensureBanner(); document.documentElement.classList.toggle("nv-spicy", !!document.getElementById("SpicyLyricsPage")); document.documentElement.classList.toggle("nv-lyr", !!document.querySelector('.Root__cinema-view [style*="--lyrics-color"]')); }, 60);
  }).observe(document.body, { childList: true, subtree: true });
  ensureHero();
  requestAnimationFrame(frame);
  requestAnimationFrame(fxFrame);
  // Biblioteca escondida que sale al pasar el ratón por el borde izquierdo (encendida por defecto)
  let hoverLib = read("remolino:hoverlib", "1") !== "0";
  document.documentElement.classList.toggle("nv-hover-lib", hoverLib);
  // Se abre al entrar en una franja fija del borde (no en el panel, que se mueve y haría parpadear) y se cierra solo
  // cuando el ratón lleva un momento fuera de la franja y del panel
  const libEdge = document.createElement("div");
  libEdge.className = "nv-lib-edge";
  document.body.append(libEdge);
  let libTimer = 0;
  const libCancel = () => { clearTimeout(libTimer); libTimer = 0; };
  const libOpen = () => { libCancel(); document.documentElement.classList.add("nv-lib-open"); };
  // (si ya hay un cierre en marcha no se reinicia, así se cierra aunque el ratón siga moviéndose fuera)
  // Al cerrarse suelta el foco que hubiera dentro (un álbum pulsado), para que no quede nada "atrapado" en el panel
  const libClose = () => { if (!libTimer) libTimer = setTimeout(() => {
    libTimer = 0; document.documentElement.classList.remove("nv-lib-open");
    const a = document.activeElement; if (a && a.closest?.("#Desktop_LeftSidebar_Id")) a.blur();
  }, 350); };
  on(libEdge, "mouseenter", libOpen);
  // Con el teclado (Tab) también se abre, y se cierra al salir del panel con el foco
  let libKeys = false;
  on(window, "keydown", () => { libKeys = true; }, { capture: true, passive: true });
  on(window, "pointerdown", () => { libKeys = false; }, { capture: true, passive: true });
  on(document, "focusin", (e) => {
    if (!libKeys || !document.documentElement.classList.contains("nv-hover-lib")) return;
    if (e.target.closest?.("#Desktop_LeftSidebar_Id")) libOpen(); else if (document.documentElement.classList.contains("nv-lib-open")) libClose();
  });
  on(document, "mouseover", (e) => {
    if (!document.documentElement.classList.contains("nv-lib-open")) return;
    if (e.target.closest?.("#Desktop_LeftSidebar_Id, .nv-lib-edge, [data-tippy-root], #context-menu")) libCancel();
    else libClose();
  }, { passive: true });
  on(document.documentElement, "mouseleave", libClose);
  // Desde el menú del perfil se pueden apagar las luciérnagas y estrellas fugaces, o solo la estela del cursor
  try {
    menuItem((document.documentElement.lang || navigator.language || "en").startsWith("es") ? "Starry Night: luciérnagas y estrellas fugaces" : "Starry Night: fireflies and shooting stars", fxOn, (it) => { fxOn = !fxOn; write("remolino:fx", fxOn ? "1" : "0"); it.setState(fxOn); }, '<path d="M6 2.2c.7 4 1.9 5.2 5.9 5.9-4 .7-5.2 1.9-5.9 5.9C5.3 10 4.1 8.8.1 8.1 4.1 7.4 5.3 6.2 6 2.2ZM12.7.3c.3 1.9.9 2.5 2.8 2.8-1.9.3-2.5.9-2.8 2.8-.3-1.9-.9-2.5-2.8-2.8 1.9-.3 2.5-.9 2.8-2.8ZM12.9 10.5c.25 1.5.7 2 2.2 2.2-1.5.25-2 .7-2.2 2.2-.25-1.5-.7-2-2.2-2.2 1.5-.25 2-.7 2.2-2.2Z"/>').register();
    menuItem((document.documentElement.lang || navigator.language || "en").startsWith("es") ? "Starry Night: estela del pincel" : "Starry Night: paintbrush trail", trailOn, (it) => { trailOn = !trailOn; write("remolino:trail", trailOn ? "1" : "0"); it.setState(trailOn); }, '<path d="M15.3.7c-.7-.7-1.7-.4-2.4.2L6.2 7.3l2.5 2.5 6.4-6.7c.6-.7.9-1.7.2-2.4ZM5 8.5c-1.7.1-2.7 1.3-2.9 2.9-.1 1.1-.6 1.9-1.6 2.4 2.7 1.9 7.1 1.3 7-2.8Z"/>').register();
    menuItem((document.documentElement.lang || navigator.language || "en").startsWith("es") ? "Starry Night: biblioteca escondida (sale al pasar el ratón)" : "Starry Night: hidden library (hover the edge to open it)", hoverLib, (it) => { hoverLib = !hoverLib; write("remolino:hoverlib", hoverLib ? "1" : "0"); document.documentElement.classList.toggle("nv-hover-lib", hoverLib); it.setState(hoverLib); }, '<path d="M1.75 2h12.5v12H1.75zM6 2v12M8.9 8h3.6M11 6.2 12.7 8 11 9.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>').register();
    menuItem((document.documentElement.lang || navigator.language || "en").startsWith("es") ? "Starry Night: portada de las listas (fondo / al lado)" : "Starry Night: playlist cover (background / beside the title)", false, () => setCoverMode(coverMode === "fondo" ? "lado" : "fondo"), '<path d="M.75 3.250h6.500v9.500H.75zM9 3.750h6.250v1.500H9zM9 7.250h6.250v1.500H9zM9 10.750h4.250v1.500H9z"/>').register();
  } catch {}
  window.__remolino = { setMode, get mode() { return mode; }, meteor: () => launchMeteor(performance.now()), tintSpicy, setCoverMode };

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
    html.classList.remove("nv-bar-tight", "nv-bar-tighter");
    if (barRows(box) <= 2) return;
    html.classList.add("nv-bar-tight");
    if (barRows(box) > 2) html.classList.add("nv-bar-tighter");
  }
  let barQueued = false, barBox = null;
  const fitBarSoon = () => { if (barQueued) return; barQueued = true; requestAnimationFrame(() => { barQueued = false; fitBar(); }); };
  new ResizeObserver(fitBarSoon).observe(document.body);
  let barObserver = null;
  setInterval(() => {
    const box = document.querySelector(".main-nowPlayingBar-extraControls");
    if (box && box !== barBox) { barBox = box; barObserver?.disconnect(); barObserver = new MutationObserver(fitBarSoon); barObserver.observe(box, { childList: true }); fitBarSoon(); }
  }, 2000);

  // ---------- El tema se aparta de las zonas que cambia una extensión ----------
  // Si en una zona que el tema decora aparece algo que no es de Spotify ni del tema (un elemento con clase o id
  // propios, un lienzo o una máscara que apunta a la página, como la onda de Waveform Playback Bar), se pone
  // .nv-yield-<zona> y el CSS del tema deja esa zona a la extensión. Si se quita la extensión, vuelve el tema
  const SPOTIFY_CLASS = /^(main-|view-|e-\d|encore-|os-|x-|playback-|progress-|hidden-visually|Root|react-|ce-)|^[A-Za-z0-9_-]{20}$/;
  const YIELD_ZONES = { progress: '[data-testid="now-playing-bar"] .playback-bar' };
  const takenByExtension = (zone) => {
    for (const el of zone.querySelectorAll("*")) {
      if (el.id && !el.id.startsWith("nv-")) return true;
      if ([...el.classList].some((c) => !SPOTIFY_CLASS.test(c) && !c.startsWith("nv-"))) return true;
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
      if (zone) document.documentElement.classList.toggle(`nv-yield-${name}`, takenByExtension(zone));
    }
  };
  setInterval(checkYield, 2000); checkYield();

  // ---------- Limpieza ----------
  // Si la capa del fondo deja de tener su estilo (que la fija a la ventana) es que se quitó el tema: se para todo y se
  // borra lo que el tema añadió, para no dejar el fondo suelto en la página
  function teardown() {
    if (!alive) return;
    alive = false;
    stops.forEach((stop) => { try { stop(); } catch {} });
    [canvas, fx, defs].forEach((el) => el.remove());
    document.querySelectorAll(".nv-hero, .nv-banner, .nv-side-cover, .nv-lib-edge, #nv-spicy-tint").forEach((el) => el.remove());
    delete document.documentElement.dataset.nvMode;
    document.querySelectorAll("[data-ce-page]").forEach((el) => el.removeAttribute("data-ce-page"));
    document.querySelectorAll('[class*="nv-"]').forEach((el) => [...el.classList].filter((c) => c.startsWith("nv-")).forEach((c) => el.classList.remove(c)));
    const rootStyle = document.documentElement.style;
    [...rootStyle].filter((p) => p.startsWith("--nv-")).forEach((p) => rootStyle.removeProperty(p));
    delete window.__remolino;
  }
  let styled = false, unstyled = 0;
  const guard = window.setInterval(() => {
    if (!alive) { clearInterval(guard); return; }
    if (getComputedStyle(canvas).position === "fixed") { styled = true; unstyled = 0; }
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
})("starry-night", true);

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
})("starry-night", "Starry Night", "#17356e", true);

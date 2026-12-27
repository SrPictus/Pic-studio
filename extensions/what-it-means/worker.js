// Lyrics Meaning: intermediario entre la extensión de Spotify y la API de Genius.
// El token de Genius vive como secreto de Cloudflare (GENIUS_TOKEN): no está en este código ni en GitHub.
//
// Solo hace una cosa:  GET /song?title=...&artist=...
// y devuelve en un JSON pequeño la ficha de la canción (de qué trata, créditos, samples) y sus notas por verso.
// Las respuestas se guardan 7 días: si mucha gente escucha la misma canción, a Genius se le pregunta una vez.

const API = "https://api.genius.com";
const ORIGINS = ["https://xpui.app.spotify.com"]; // solo la app de Spotify
const CACHE_DAYS = 7;
const LIMIT_PER_MIN = 30; // peticiones por minuto y por persona (aproximado)

const hits = new Map(); // ip -> [minuto, cuenta]   (es por instancia del Worker: frena abusos, no es exacto)

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Vary": "Origin",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const reply = (data, status = 200, extra = {}) =>
      new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", ...extra } });

    const url = new URL(request.url);
    if (request.method !== "GET" || url.pathname !== "/song") return reply({ error: "not found" }, 404);
    if (origin && !ORIGINS.includes(origin)) return reply({ error: "forbidden" }, 403);
    if (!env.GENIUS_TOKEN) return reply({ error: "falta el secreto GENIUS_TOKEN" }, 500);

    const title = (url.searchParams.get("title") || "").slice(0, 200).trim();
    const artist = (url.searchParams.get("artist") || "").slice(0, 200).trim();
    if (!title) return reply({ error: "falta title" }, 400);

    // límite por persona
    const ip = request.headers.get("CF-Connecting-IP") || "?";
    const minute = Math.floor(Date.now() / 60000);
    const h = hits.get(ip);
    if (h && h[0] === minute) { if (++h[1] > LIMIT_PER_MIN) return reply({ error: "demasiadas peticiones" }, 429); }
    else hits.set(ip, [minute, 1]);
    if (hits.size > 5000) hits.clear();

    // caché: misma canción, misma respuesta
    const key = new Request(`https://cache.genius-notas/song?t=${encodeURIComponent(norm(title))}&a=${encodeURIComponent(norm(artist))}`);
    const cached = await caches.default.match(key);
    if (cached) {
      const r = new Response(cached.body, cached);
      Object.entries(cors).forEach(([k, v]) => r.headers.set(k, v));
      r.headers.set("X-Cache", "HIT");
      return r;
    }

    let data;
    try { data = await lookup(title, artist, env.GENIUS_TOKEN); }
    catch (e) { return reply({ error: "genius no respondió", detail: String(e.message || e).slice(0, 200) }, 502); }

    const res = reply(data, 200, { "Cache-Control": `public, max-age=${CACHE_DAYS * 86400}` });
    ctx.waitUntil(caches.default.put(key, res.clone()));
    return res;
  },
};

async function genius(path, token) {
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${token}`, "User-Agent": "genius-notas" } });
  if (!r.ok) throw new Error(`Genius ${r.status}`);
  return (await r.json()).response;
}

// "Bobo (feat. X) - Remastered 2011" -> "bobo"
function norm(s) {
  return String(s).toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\s*[\(\[][^\)\]]*[\)\]]/g, "")
    .replace(/\s+-\s+.*(remaster|version|live|edit|mix|en vivo).*$/i, "")
    .replace(/[^a-z0-9Ѐ-ӿ぀-ヿ一-鿿 ]+/g, " ")
    .replace(/\s+/g, " ").trim();
}

async function lookup(title, artist, token) {
  // 1. buscar y quedarse con el resultado cuyo título y artista se parezcan de verdad
  const q = `${norm(title)} ${norm(artist.split(",")[0])}`.trim();
  const found = (await genius(`/search?q=${encodeURIComponent(q)}`, token)).hits
    .filter((x) => x.type === "song").map((x) => x.result);
  const t = norm(title), a = norm(artist.split(",")[0]);
  const score = (s) => {
    const st = norm(s.title), sa = norm(s.primary_artist?.name || "") + " " + norm(s.artist_names || "");
    return (st === t ? 3 : st.includes(t) || t.includes(st) ? 2 : 0) + (a && sa.includes(a) ? 2 : 0);
  };
  const best = found.map((s) => [score(s), s]).sort((x, y) => y[0] - x[0])[0];
  if (!best || best[0] < 3) return { found: false };
  const id = best[1].id;

  // 2. la ficha y las notas, a la vez
  const [songRes, notes] = await Promise.all([
    genius(`/songs/${id}?text_format=plain`, token),
    referents(id, token),
  ]);
  const s = songRes.song;
  const about = s.description?.plain?.trim();
  const names = (list) => (list || []).map((x) => x.name);
  const rel = {};
  for (const r of s.song_relationships || []) {
    if (r.songs?.length) rel[r.relationship_type] = r.songs.slice(0, 8).map((x) => `${x.title} — ${x.primary_artist?.name}`);
  }
  return {
    found: true,
    id,
    url: s.url,
    title: s.title,
    artist: s.artist_names || s.primary_artist?.name,
    album: s.album?.name || null,
    released: s.release_date_for_display || null,
    about: about && about !== "?" ? about : null,
    producers: names(s.producer_artists),
    writers: names(s.writer_artists),
    relationships: rel, // samples, sampled_in, interpolates, cover_of, remix_of...
    notes,
  };
}

// notas por verso: el trozo de letra al que se refieren y su explicación (la más votada)
async function referents(id, token) {
  const out = [];
  for (let page = 1; page <= 3; page++) {
    const list = (await genius(`/referents?song_id=${id}&text_format=plain&per_page=50&page=${page}`, token)).referents || [];
    for (const r of list) {
      const best = (r.annotations || []).sort((x, y) => (y.votes_total || 0) - (x.votes_total || 0))[0];
      const text = best?.body?.plain?.trim();
      if (!r.fragment || !text) continue;
      out.push({ fragment: r.fragment, text, votes: best.votes_total || 0, verified: !!best.verified, url: best.share_url || best.url || null });
    }
    if (list.length < 50) break;
  }
  return out;
}

// Zero-key Tier-1 discovery endpoint inspired by api-anything
// Combines Google Maps (courts, indoor/outdoor, clubs), OpenStreetMap (Nominatim + OSRM routing),
// and National Weather Service / Open-Meteo (court weather & playability).

const MAPS_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

const DISCOVER_RATE_WINDOW_MS = 60 * 1000;
const DISCOVER_MAX_PER_IP = 60;

function checkDiscoverRateLimit(req) {
  if (!globalThis.__acetrackDiscoverRates) {
    globalThis.__acetrackDiscoverRates = new Map();
  }
  const store = globalThis.__acetrackDiscoverRates;
  const ip =
    (req.headers?.["x-forwarded-for"] || "").toString().split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  const now = Date.now();
  const entry = store.get(ip);
  if (!entry || now - entry.windowStart > DISCOVER_RATE_WINDOW_MS) {
    store.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= DISCOVER_MAX_PER_IP) return false;
  entry.count += 1;
  return true;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET" && req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  if (!checkDiscoverRateLimit(req)) {
    res.statusCode = 429;
    res.end(JSON.stringify({ courts: [], error: "Rate limit exceeded" }));
    return;
  }

  try {
    const url = new URL(req.url || "/api/discover", "https://acetrack.local");
    const params = req.method === "GET" ? Object.fromEntries(url.searchParams.entries()) : await readJsonBody(req);
    const action = String(params.action || "courts");

    if (action === "courts") {
      const lat = toFiniteNumber(params.lat);
      const lng = toFiniteNumber(params.lng);
      const radiusKm = clampNumber(toFiniteNumber(params.radiusKm) ?? 15, 1, 50);
      const city = sanitizeMapsText(params.city || "");
      const kind = String(params.kind || "all"); // all | outdoor | indoor | clubs
      const spanMeters = Math.round(radiusKm * 1000);

      let rawCourts = [];
      if (kind === "indoor") {
        rawCourts = await searchGoogleMapsCourts({
          query: city ? `indoor tennis courts in ${city}` : "indoor tennis courts",
          lat,
          lng,
          spanMeters,
          forcedEnv: "indoor"
        });
      } else if (kind === "outdoor") {
        rawCourts = await searchGoogleMapsCourts({
          query: city ? `outdoor tennis courts in ${city}` : "outdoor tennis courts",
          lat,
          lng,
          spanMeters,
          forcedEnv: "outdoor"
        });
      } else if (kind === "clubs") {
        rawCourts = await searchGoogleMapsCourts({
          query: city ? `tennis club in ${city}` : "tennis club",
          lat,
          lng,
          spanMeters
        });
      } else {
        const [generalCourts, indoorCourts] = await Promise.all([
          searchGoogleMapsCourts({
            query: city ? `tennis courts in ${city}` : "tennis courts",
            lat,
            lng,
            spanMeters
          }).catch(() => []),
          searchGoogleMapsCourts({
            query: city ? `indoor tennis courts in ${city}` : "indoor tennis courts",
            lat,
            lng,
            spanMeters,
            forcedEnv: "indoor"
          }).catch(() => [])
        ]);
        rawCourts = dedupeByPlace([...generalCourts, ...indoorCourts]);
      }

      const resolvedOrigin =
        lat !== undefined && lng !== undefined
          ? { latitude: lat, longitude: lng }
          : rawCourts.length > 0
            ? { latitude: rawCourts[0].lat, longitude: rawCourts[0].lng }
            : undefined;

      const withDistance = rawCourts
        .map((court) => {
          const distanceKm = resolvedOrigin
            ? getDistanceKm(resolvedOrigin.latitude, resolvedOrigin.longitude, court.lat, court.lng)
            : 0;
          return {
            ...court,
            distanceKm,
            distance: `${distanceKm.toFixed(distanceKm < 10 ? 1 : 0)} km`
          };
        })
        .filter((court) => (lat !== undefined && lng !== undefined ? court.distanceKm <= radiusKm * 1.4 : true))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 24);

      res.statusCode = 200;
      res.end(JSON.stringify({ courts: withDistance, origin: resolvedOrigin, source: "google-maps" }));
      return;
    }

    if (action === "context") {
      const lat = toFiniteNumber(params.lat);
      const lng = toFiniteNumber(params.lng);
      if (lat === undefined || lng === undefined) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "lat and lng are required" }));
        return;
      }

      const [area, weather] = await Promise.all([
        reverseGeocodeOsm(lat, lng).catch(() => undefined),
        fetchCourtWeather(lat, lng).catch(() => undefined)
      ]);

      res.statusCode = 200;
      res.end(JSON.stringify({ area, weather }));
      return;
    }

    if (action === "directions") {
      const fromLat = toFiniteNumber(params.fromLat);
      const fromLng = toFiniteNumber(params.fromLng);
      const toLat = toFiniteNumber(params.toLat);
      const toLng = toFiniteNumber(params.toLng);
      if (fromLat === undefined || fromLng === undefined || toLat === undefined || toLng === undefined) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "fromLat, fromLng, toLat, toLng are required" }));
        return;
      }

      const [walk, drive] = await Promise.all([
        fetchOsrmRoute("foot", fromLat, fromLng, toLat, toLng).catch(() => undefined),
        fetchOsrmRoute("car", fromLat, fromLng, toLat, toLng).catch(() => undefined)
      ]);

      res.statusCode = 200;
      res.end(JSON.stringify({ walk, drive }));
      return;
    }

    res.statusCode = 400;
    res.end(JSON.stringify({ error: "Unknown action" }));
  } catch (error) {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        courts: [],
        error: error instanceof Error ? error.message : "Discovery unavailable"
      })
    );
  }
}

async function searchGoogleMapsCourts({ query, lat, lng, spanMeters, forcedEnv }) {
  const safeQuery = sanitizeMapsText(query) || "tennis courts";
  const hasCoords = lat !== undefined && lng !== undefined;
  const areaPart = hasCoords
    ? `!4m8!1m3!1d${Math.max(1000, Math.min(50000, spanMeters))}!2d${lng}!3d${lat}!3m2!1i1024!2i768!4f13.1`
    : "";

  const pb = `!1s${encodeURIComponent(safeQuery)}${areaPart}!7i20!8i0!10b1!12m58!1m5!18b1!30b1!31m1!1b1!34e1!2m4!5m1!6e2!20e3!39b1!6m29!32i1!49b1!63m0!66b1!85b1!114b1!149b1!206b1!209b1!212b1!215b1!216b1!222b1!223b1!234b1!235b1!239b1!246b1!253b1!260b1!262b1!266b1!270b1!271b1!273b1!281b1!294b1!302i300!303i100!10b1!12b1!13b1!14b1!16b1!17m1!3e1!20m3!5e2!6b1!14b1!46m1!1b0!96b1!97m1!2b1!99b1!19m4!2m3!1i360!2i120!4i8!20m57!2m2!1i203!2i100!3m2!2i4!5b1!6m6!1m2!1i86!2i86!1m2!1i408!2i240!7m33!1m3!1e1!2b0!3e3!1m3!1e2!2b1!3e2!1m3!1e2!2b0!3e3!1m3!1e8!2b0!3e3!1m3!1e10!2b0!3e3!1m3!1e10!2b1!3e2!1m3!1e10!2b0!3e4!1m3!1e9!2b1!3e2!2b1!9b0!15m8!1m7!1m2!1m1!1e2!2m2!1i195!2i195!3i20!22m5!1sxibfaoTYN-GS8L0P1vzKsA4!7e81!14m1!3sxibfaoTYN-GS8L0P1vzKsA4!15i9937!24m107!1m25!13m9!2b1!3b1!4b1!6i1!8b1!9b1!14b1!20b1!25b1!18m14!3b1!4b1!5b1!6b1!13b1!14b1!17b1!21b1!22b1!32b1!33m1!1b1!34b1!36e2!10m1!8e3!11m1!3e1!17b1!20m2!1e3!1e6!24b1!25b1!26b1!27b1!29b1!30m1!2b1!36b1!37b1!39m3!2m2!2i1!3i1!43b1!52b1!54m1!1b1!55b1!56m1!1b1!61m2!1m1!1e1!65m5!3m4!1m3!1m2!1i224!2i298!72m22!1m8!2b1!5b1!7b1!12m4!1b1!2b1!4m1!1e1!4b1!8m10!1m6!4m1!1e1!4m1!1e3!4m1!1e4!3sother_user_google_review_posts__and__hotel_and_vr_partner_review_posts!6m1!1e1!9b1!89b1!90m2!1m1!1e2!98m3!1b1!2b1!3b1!103b1!113b1!114m3!1b1!2m1!1b1!117b1!122m1!1b1!126b1!127b1!128m1!1b1!26m4!2m3!1i80!2i92!4i8!30m28!1m6!1m2!1i0!2i0!2m2!1i530!2i768!1m6!1m2!1i974!2i0!2m2!1i1024!2i768!1m6!1m2!1i0!2i0!2m2!1i1024!2i20!1m6!1m2!1i0!2i748!2m2!1i1024!2i768!34m19!2b1!3b1!4b1!6b1!8m6!1b1!3b1!4b1!5b1!6b1!7b1!9b1!12b1!14b1!20b1!23b1!25b1!26b1!31b1!37m1!1e81!42b1!49m10!3b1!6m2!1b1!2b1!7m2!1e3!2b1!8b1!9b1!10e2!50m3!2e2!3m1!3b1!61b1!67m5!7b1!10b1!14b1!15m1!1b0!69i800!77b1`;
  const targetUrl = `https://www.google.com/search?tbm=map&authuser=0&hl=en&gl=us&q=${encodeURIComponent(safeQuery)}&pb=${pb}`;

  const response = await fetchWithTimeout(targetUrl, {
    headers: {
      accept: "*/*",
      "accept-language": "en-US,en;q=0.9",
      "user-agent": MAPS_UA,
      referer: "https://www.google.com/"
    }
  });

  if (!response.ok) return [];
  const rawText = await response.text();
  const cleanJson = rawText.replace(/^\)\]\}'\n?/, "");
  const parsed = JSON.parse(cleanJson);
  const rows = Array.isArray(parsed?.[64]) ? parsed[64] : [];

  const seen = new Set();
  const courts = [];
  for (const row of rows) {
    const p = row?.[1];
    if (!p) continue;
    const name = typeof p[11] === "string" ? p[11].trim() : "";
    const courtLat = typeof p[9]?.[2] === "number" ? p[9][2] : undefined;
    const courtLng = typeof p[9]?.[3] === "number" ? p[9][3] : undefined;
    if (!name || courtLat === undefined || courtLng === undefined) continue;

    const placeId = typeof p[78] === "string" && p[78] ? p[78] : `gm-${courtLat.toFixed(5)}-${courtLng.toFixed(5)}`;
    if (seen.has(placeId)) continue;
    seen.add(placeId);

    const category = typeof p[13]?.[0] === "string" ? p[13][0] : undefined;
    const rating = typeof p[4]?.[7] === "number" ? p[4][7] : undefined;
    const reviews = typeof p[4]?.[8] === "number" ? p[4][8] : undefined;
    const address = typeof p[18] === "string" ? p[18] : undefined;
    const openNow = typeof p[203]?.[1]?.[4]?.[0] === "string" ? p[203][1][4][0] : undefined;
    const phone = typeof p[178]?.[0]?.[0] === "string" ? p[178][0][0] : undefined;
    const website = typeof p[7]?.[0] === "string" ? p[7][0] : undefined;
    const neighborhood = typeof p[14] === "string" ? p[14] : undefined;
    const summary = typeof p[88]?.[0] === "string" ? p[88][0] : undefined;
    const environment = inferEnvironment({ name, category, summary, forcedEnv });
    const quality = inferQuality(rating, reviews);

    const details = [category, openNow, neighborhood].filter(Boolean).join(" · ") || undefined;
    courts.push({
      id: placeId,
      name,
      lat: courtLat,
      lng: courtLng,
      address,
      category,
      rating,
      reviews,
      openNow,
      phone,
      website,
      details,
      environment,
      quality,
      source: "google-maps"
    });
  }

  return courts;
}

function inferEnvironment({ name, category, summary, forcedEnv }) {
  const hay = `${name || ""} ${category || ""} ${summary || ""}`.toLowerCase();
  if (/\bindoor\b|\bbubble\b|\bdome\b|\bathletic club\b|\bsportsplex\b|\bracquet club\b/.test(hay)) {
    return "indoor";
  }
  if (/\bpark\b|\boutdoor\b|\bpublic\b|\bplayground\b|\brecreation\b/.test(hay)) {
    return "outdoor";
  }
  if (forcedEnv) return forcedEnv;
  if (/\bclub\b|\bacademy\b|\bcentre\b|\bcenter\b/.test(hay)) {
    return "both";
  }
  return "outdoor";
}

function inferQuality(rating, reviews) {
  if (typeof rating === "number") {
    if (rating >= 4.5 && (reviews ?? 0) >= 15) return { tier: "top", label: "Top Rated" };
    if (rating >= 4.1) return { tier: "good", label: "Great Courts" };
    if (rating >= 3.5) return { tier: "fair", label: "Solid Spot" };
    return { tier: "fair", label: "Mixed Reviews" };
  }
  return { tier: "new", label: "Community Spot" };
}

function dedupeByPlace(courts) {
  const seen = new Map();
  for (const court of courts) {
    const key = court.id || `${court.name.toLowerCase()}-${court.lat.toFixed(4)}-${court.lng.toFixed(4)}`;
    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, court);
    } else if (court.environment === "indoor" && existing.environment !== "indoor") {
      seen.set(key, { ...existing, environment: existing.environment === "outdoor" ? "both" : "indoor" });
    }
  }
  return [...seen.values()];
}

async function reverseGeocodeOsm(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&format=json`;
  const response = await fetchWithTimeout(url, {
    headers: {
      accept: "application/json",
      "user-agent": "AceTrackTennisApp/1.0 (https://acetrack-skln.vercel.app)"
    }
  });
  if (!response.ok) return undefined;
  const data = await response.json();
  const addr = data?.address || {};
  const neighborhood = addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || addr.park;
  const city = addr.city || addr.town || addr.village || addr.municipality || addr.county;
  const region = addr.state || addr.region;
  const label = [neighborhood, city].filter(Boolean).join(", ") || [city, region].filter(Boolean).join(", ");
  return {
    label: label || data?.display_name?.split(",").slice(0, 2).join(",").trim() || "Nearby area",
    city: city || "",
    neighborhood: neighborhood || "",
    countryCode: addr.country_code || ""
  };
}

async function fetchCourtWeather(lat, lng) {
  const openMeteoUrl = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&current=temperature_2m,precipitation_probability,weather_code,wind_speed_10m&hourly=precipitation_probability&forecast_days=1&timezone=auto`;
  const response = await fetchWithTimeout(openMeteoUrl, { headers: { accept: "application/json" } });
  if (response.ok) {
    const data = await response.json();
    const cur = data?.current || {};
    const tempC = typeof cur.temperature_2m === "number" ? Math.round(cur.temperature_2m) : undefined;
    const windKmh = typeof cur.wind_speed_10m === "number" ? Math.round(cur.wind_speed_10m) : 0;
    const precipChance =
      typeof cur.precipitation_probability === "number"
        ? Math.round(cur.precipitation_probability)
        : Array.isArray(data?.hourly?.precipitation_probability) && typeof data.hourly.precipitation_probability[0] === "number"
          ? Math.round(data.hourly.precipitation_probability[0])
          : 0;
    const code = typeof cur.weather_code === "number" ? cur.weather_code : 0;
    const condition = describeWmoCode(code);
    const playability = getPlayability(tempC ?? 18, windKmh, precipChance, code);

    return {
      tempC,
      tempF: tempC !== undefined ? Math.round((tempC * 9) / 5 + 32) : undefined,
      windKmh,
      precipChance,
      condition,
      playability
    };
  }

  const nwsUrl = `https://forecast.weather.gov/MapClick.php?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&FcstType=json`;
  const nwsRes = await fetchWithTimeout(nwsUrl, {
    headers: { "user-agent": MAPS_UA, accept: "application/json" }
  });
  if (!nwsRes.ok) return undefined;
  const nws = await nwsRes.json();
  const tempF = Number(nws?.currentobservation?.Temp);
  const tempC = Number.isFinite(tempF) ? Math.round(((tempF - 32) * 5) / 9) : undefined;
  const windMph = Number(nws?.currentobservation?.Winds);
  const windKmh = Number.isFinite(windMph) ? Math.round(windMph * 1.609) : 0;
  const precipChance = Number(nws?.data?.pop?.[0]) || 0;
  const condition = String(nws?.currentobservation?.Weather || nws?.data?.weather?.[0] || "Clear");

  return {
    tempC,
    tempF: Number.isFinite(tempF) ? Math.round(tempF) : undefined,
    windKmh,
    precipChance,
    condition,
    playability: getPlayability(tempC ?? 18, windKmh, precipChance, 0)
  };
}

async function fetchOsrmRoute(profile, fromLat, fromLng, toLat, toLng) {
  const service = profile === "foot" ? "routed-foot" : "routed-car";
  const url = `https://routing.openstreetmap.de/${service}/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=false`;
  const response = await fetchWithTimeout(url, {
    headers: { "user-agent": "AceTrackTennisApp/1.0" }
  });
  if (!response.ok) return undefined;
  const data = await response.json();
  const route = data?.routes?.[0];
  if (!route) return undefined;
  return {
    distanceKm: Math.round((route.distance / 1000) * 10) / 10,
    minutes: Math.max(1, Math.round(route.duration / 60))
  };
}

function getPlayability(tempC, windKmh, precipChance, wmoCode) {
  if (wmoCode >= 51 || precipChance >= 55) {
    return { status: "rain", label: "Rain risk · Try indoor courts" };
  }
  if (windKmh >= 28) {
    return { status: "wind", label: "Windy · Tough toss & lobs" };
  }
  if (tempC <= 4) {
    return { status: "cold", label: "Cold · Layer up or go indoor" };
  }
  if (tempC >= 33) {
    return { status: "hot", label: "Hot · Hydrate & shade breaks" };
  }
  return { status: "ideal", label: "Ideal for outdoor tennis" };
}

function describeWmoCode(code) {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Foggy";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  if (code >= 95) return "Thunderstorm";
  return "Cloudy";
}

function sanitizeMapsText(value) {
  return String(value || "")
    .replace(/!/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function toFiniteNumber(value) {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getDistanceKm(latA, lngA, latB, lngB) {
  const earthRadiusKm = 6371;
  const dLat = ((latB - latA) * Math.PI) / 180;
  const dLng = ((lngB - lngA) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((latA * Math.PI) / 180) * Math.cos((latB * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  const raw = await new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 32_000) req.destroy();
    });
    req.on("end", () => resolve(body));
    req.on("error", () => resolve("{}"));
  });
  return JSON.parse(String(raw || "{}"));
}

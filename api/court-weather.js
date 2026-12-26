// Serverless Court Weather endpoint for AceTrack Phase 2 (Open-Meteo, free, no API key)
// CC BY 4.0 attribution: https://open-meteo.com/
// Cached for 15 minutes per rounded coordinate grid (~1.1 km). Defaults to Toronto.

const TORONTO = { lat: 43.6532, lng: -79.3832, label: "Toronto" };
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const TIMEOUT_MS = 6000;

/** @type {Map<string, { expiresAt: number; payload: Record<string, unknown> }>} */
const cache = new Map();

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");

  if (req.method !== "GET") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  try {
    const url = new URL(req.url || "/api/court-weather", "https://acetrack.local");
    const rawLatStr = url.searchParams.get("lat");
    const rawLngStr = url.searchParams.get("lng");
    const rawLat = rawLatStr !== null && rawLatStr.trim() !== "" ? Number(rawLatStr) : NaN;
    const rawLng = rawLngStr !== null && rawLngStr.trim() !== "" ? Number(rawLngStr) : NaN;
    const hasCoords =
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLng) &&
      rawLat >= -90 &&
      rawLat <= 90 &&
      rawLng >= -180 &&
      rawLng <= 180;

    const lat = hasCoords ? rawLat : TORONTO.lat;
    const lng = hasCoords ? rawLng : TORONTO.lng;
    const fallbackLocation = !hasCoords || url.searchParams.get("fallback") === "1";
    const locationLabel = fallbackLocation ? TORONTO.label : "Your area";

    const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    const now = Date.now();
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ...cached.payload,
          locationLabel,
          isFallbackLocation: fallbackLocation,
          cached: true
        })
      );
      return;
    }

    const endpoint =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat.toFixed(4))}` +
      `&longitude=${encodeURIComponent(lng.toFixed(4))}` +
      `&current=temperature_2m,precipitation_probability,weather_code,wind_speed_10m,wind_direction_10m` +
      `&hourly=precipitation_probability&forecast_days=1&timezone=auto`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      signal: controller.signal
    }).finally(() => clearTimeout(timer));

    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const data = await response.json();
    const current = data?.current || {};
    const tempC = typeof current.temperature_2m === "number" ? Math.round(current.temperature_2m) : null;
    const tempF = tempC !== null ? Math.round((tempC * 9) / 5 + 32) : null;
    const windKmh = typeof current.wind_speed_10m === "number" ? Math.round(current.wind_speed_10m) : 0;
    const windDirDeg = typeof current.wind_direction_10m === "number" ? Math.round(current.wind_direction_10m) : 0;
    const windCompass = degreesToCompass(windDirDeg);
    const weatherCode = typeof current.weather_code === "number" ? current.weather_code : 0;

    const precipNext3h = computeNext3HourPrecip(data, current);
    const playability = classifyPlayability({ weatherCode, windKmh, precipNext3h });

    const payload = {
      available: true,
      updatedAt: new Date(now).toISOString(),
      locationLabel,
      isFallbackLocation: fallbackLocation,
      latitude: Number(lat.toFixed(2)),
      longitude: Number(lng.toFixed(2)),
      tempC,
      tempF,
      windKmh,
      windDirDeg,
      windCompass,
      precipNext3h,
      condition: describeWeatherCode(weatherCode),
      playability,
      attribution: {
        label: "Open-Meteo (CC BY 4.0)",
        url: "https://open-meteo.com/"
      }
    };

    cache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, payload });

    res.statusCode = 200;
    res.end(JSON.stringify({ ...payload, cached: false }));
  } catch (error) {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        available: false,
        error: error instanceof Error ? error.message : "Weather unavailable",
        attribution: {
          label: "Open-Meteo (CC BY 4.0)",
          url: "https://open-meteo.com/"
        }
      })
    );
  }
}

function computeNext3HourPrecip(data, current) {
  const times = Array.isArray(data?.hourly?.time) ? data.hourly.time : [];
  const probs = Array.isArray(data?.hourly?.precipitation_probability)
    ? data.hourly.precipitation_probability
    : [];

  let startIdx = 0;
  if (typeof current?.time === "string" && times.length > 0) {
    const hourPrefix = current.time.slice(0, 13);
    const found = times.findIndex((t) => typeof t === "string" && t.startsWith(hourPrefix));
    if (found >= 0) startIdx = found;
  }

  const windowValues = probs
    .slice(startIdx, startIdx + 3)
    .filter((v) => typeof v === "number" && Number.isFinite(v));

  if (windowValues.length > 0) {
    return Math.round(Math.max(...windowValues));
  }
  if (typeof current?.precipitation_probability === "number") {
    return Math.round(current.precipitation_probability);
  }
  return 0;
}

function degreesToCompass(deg) {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 45) % 8];
}

function describeWeatherCode(code) {
  if (code === 0) return "Clear";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code >= 45 && code <= 48) return "Foggy";
  if (code >= 51 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Showers";
  if (code >= 85 && code <= 86) return "Snow showers";
  if (code >= 95) return "Thunderstorm";
  return "Cloudy";
}

function classifyPlayability({ weatherCode, windKmh, precipNext3h }) {
  if (weatherCode >= 51 || precipNext3h >= 40) {
    return {
      status: "rain",
      label: "Rain risk",
      detail: precipNext3h >= 40 ? `${precipNext3h}% rain chance in next 3h` : "Wet conditions outside"
    };
  }
  if (windKmh >= 24) {
    return {
      status: "windy",
      label: "Windy",
      detail: `${windKmh} km/h gusts affect toss & lobs`
    };
  }
  return {
    status: "good",
    label: "Good",
    detail: "Good conditions for outdoor play"
  };
}

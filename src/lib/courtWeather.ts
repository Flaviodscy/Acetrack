export type CourtWeatherStatus = "good" | "windy" | "rain";

export type CourtWeatherData = {
  available: boolean;
  cached?: boolean;
  updatedAt?: string;
  locationLabel?: string;
  isFallbackLocation?: boolean;
  latitude?: number;
  longitude?: number;
  tempC?: number | null;
  tempF?: number | null;
  windKmh?: number;
  windDirDeg?: number;
  windCompass?: string;
  precipNext3h?: number;
  condition?: string;
  playability?: {
    status: CourtWeatherStatus;
    label: string;
    detail: string;
  };
  attribution?: {
    label: string;
    url: string;
  };
  error?: string;
};

export const TORONTO_COORDS = {
  latitude: 43.6532,
  longitude: -79.3832,
  label: "Toronto"
};

const CACHE_KEY = "acetrack:court-weather:v1";
const CLIENT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function readClientCache(): CourtWeatherData | undefined {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { savedAt: number; data: CourtWeatherData };
    if (!parsed?.data?.available) return undefined;
    if (Date.now() - parsed.savedAt > CLIENT_CACHE_TTL_MS) return undefined;
    return parsed.data;
  } catch {
    return undefined;
  }
}

function writeClientCache(data: CourtWeatherData) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export async function getLocationOrToronto(timeoutMs = 3500): Promise<{
  latitude: number;
  longitude: number;
  isFallback: boolean;
}> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return { latitude: TORONTO_COORDS.latitude, longitude: TORONTO_COORDS.longitude, isFallback: true };
  }

  return new Promise((resolve) => {
    let settled = false;
    const done = (result: { latitude: number; longitude: number; isFallback: boolean }) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const timer = typeof window !== "undefined"
      ? window.setTimeout(() => {
          done({ latitude: TORONTO_COORDS.latitude, longitude: TORONTO_COORDS.longitude, isFallback: true });
        }, timeoutMs)
      : undefined;

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (timer !== undefined) window.clearTimeout(timer);
          done({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            isFallback: false
          });
        },
        () => {
          if (timer !== undefined) window.clearTimeout(timer);
          done({ latitude: TORONTO_COORDS.latitude, longitude: TORONTO_COORDS.longitude, isFallback: true });
        },
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: CLIENT_CACHE_TTL_MS }
      );
    } catch {
      if (timer !== undefined) window.clearTimeout(timer);
      done({ latitude: TORONTO_COORDS.latitude, longitude: TORONTO_COORDS.longitude, isFallback: true });
    }
  });
}

export async function fetchCourtWeather(options: { force?: boolean } = {}): Promise<CourtWeatherData | undefined> {
  if (!options.force) {
    const cached = readClientCache();
    if (cached) return cached;
  }

  const loc = await getLocationOrToronto();
  const params = new URLSearchParams({
    lat: loc.latitude.toFixed(4),
    lng: loc.longitude.toFixed(4)
  });
  if (loc.isFallback) params.set("fallback", "1");

  const controller = new AbortController();
  const timer = typeof window !== "undefined" ? window.setTimeout(() => controller.abort(), 7000) : undefined;

  try {
    const response = await fetch(`/api/court-weather?${params.toString()}`, {
      signal: controller.signal
    });
    const contentType = response.headers.get("content-type") || "";
    if (!response.ok || !contentType.includes("application/json")) {
      return readClientCache();
    }
    const data = (await response.json()) as CourtWeatherData;
    if (data.available) {
      writeClientCache(data);
    }
    return data;
  } catch {
    return readClientCache();
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

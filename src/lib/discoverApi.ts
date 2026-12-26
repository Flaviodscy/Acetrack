export type CourtKind = "all" | "indoor" | "outdoor" | "clubs";

export type DiscoveredCourt = {
  address?: string;
  category?: string;
  details?: string;
  distance: string;
  distanceKm: number;
  environment?: "indoor" | "outdoor" | "both";
  id: string;
  lat: number;
  lng: number;
  name: string;
  openNow?: string;
  phone?: string;
  quality?: {
    label: string;
    tier: "top" | "good" | "fair" | "new";
  };
  rating?: number;
  reviews?: number;
  source?: "google-maps" | "openstreetmap";
  website?: string;
};

export type CourtVoteRecord = {
  dislikes: number;
  likes: number;
  userVote?: "like" | "dislike";
};

const COURT_VOTES_KEY = "acetrack:court-votes:v1";

export function loadCourtVotes(): Record<string, CourtVoteRecord> {
  try {
    const raw = localStorage.getItem(COURT_VOTES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CourtVoteRecord>) : {};
  } catch {
    return {};
  }
}

export function applyCourtVote(
  current: Record<string, CourtVoteRecord>,
  courtId: string,
  vote: "like" | "dislike"
): Record<string, CourtVoteRecord> {
  const prev = current[courtId] ?? { likes: 0, dislikes: 0 };
  let likes = prev.likes;
  let dislikes = prev.dislikes;
  let nextVote: "like" | "dislike" | undefined = vote;

  if (prev.userVote === vote) {
    nextVote = undefined;
    if (vote === "like") likes = Math.max(0, likes - 1);
    else dislikes = Math.max(0, dislikes - 1);
  } else {
    if (prev.userVote === "like") likes = Math.max(0, likes - 1);
    if (prev.userVote === "dislike") dislikes = Math.max(0, dislikes - 1);
    if (vote === "like") likes += 1;
    else dislikes += 1;
  }

  const next = { ...current, [courtId]: { likes, dislikes, userVote: nextVote } };
  try {
    localStorage.setItem(COURT_VOTES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export type LocationContext = {
  area?: {
    city: string;
    countryCode: string;
    label: string;
    neighborhood: string;
  };
  weather?: {
    condition: string;
    playability: {
      label: string;
      status: "ideal" | "wind" | "rain" | "cold" | "hot";
    };
    precipChance: number;
    tempC?: number;
    tempF?: number;
    windKmh: number;
  };
};

export type CourtDirections = {
  drive?: { distanceKm: number; minutes: number };
  walk?: { distanceKm: number; minutes: number };
};

export type GeoPoint = {
  accuracy?: number;
  latitude: number;
  longitude: number;
};

export async function discoverTennisCourts(options: {
  city?: string;
  kind?: CourtKind;
  origin?: GeoPoint;
  radiusKm: number;
}): Promise<{ courts: DiscoveredCourt[]; origin?: GeoPoint; source: string }> {
  const params = new URLSearchParams({
    action: "courts",
    kind: options.kind ?? "all",
    radiusKm: String(Math.max(1, Math.min(50, Math.round(options.radiusKm))))
  });
  if (options.origin) {
    params.set("lat", String(options.origin.latitude));
    params.set("lng", String(options.origin.longitude));
  }
  if (options.city?.trim()) {
    params.set("city", options.city.trim());
  }

  try {
    const res = await fetch(`/api/discover?${params.toString()}`);
    const contentType = res.headers.get("content-type") || "";
    if (res.ok && contentType.includes("application/json")) {
      const data = (await res.json()) as {
        courts?: DiscoveredCourt[];
        origin?: GeoPoint;
        source?: string;
      };
      if (Array.isArray(data.courts) && data.courts.length > 0) {
        return {
          courts: dedupeCourts(data.courts),
          origin: data.origin ?? options.origin,
          source: data.source || "google-maps"
        };
      }
    }
  } catch {
    // Fall back to direct OpenStreetMap Overpass below
  }

  let resolvedOrigin = options.origin;
  if (!resolvedOrigin && options.city?.trim()) {
    resolvedOrigin = await geocodeCityOsm(options.city.trim());
  }
  if (!resolvedOrigin) {
    return { courts: [], origin: undefined, source: "openstreetmap" };
  }

  const osmCourts = await fetchOverpassCourts(resolvedOrigin, options.radiusKm, options.kind);
  return {
    courts: osmCourts,
    origin: resolvedOrigin,
    source: "openstreetmap"
  };
}

export async function discoverLocationContext(origin: GeoPoint): Promise<LocationContext> {
  try {
    const res = await fetch(
      `/api/discover?action=context&lat=${encodeURIComponent(origin.latitude)}&lng=${encodeURIComponent(origin.longitude)}`
    );
    const contentType = res.headers.get("content-type") || "";
    if (res.ok && contentType.includes("application/json")) {
      const data = (await res.json()) as LocationContext;
      if (data.area || data.weather) return data;
    }
  } catch {
    // Fallback below
  }

  const [area, weather] = await Promise.all([
    reverseGeocodeClient(origin).catch(() => undefined),
    fetchOpenMeteoClient(origin).catch(() => undefined)
  ]);

  return { area, weather };
}

export async function discoverCourtDirections(from: GeoPoint, to: { lat: number; lng: number }): Promise<CourtDirections> {
  try {
    const res = await fetch(
      `/api/discover?action=directions&fromLat=${encodeURIComponent(from.latitude)}&fromLng=${encodeURIComponent(from.longitude)}&toLat=${encodeURIComponent(to.lat)}&toLng=${encodeURIComponent(to.lng)}`
    );
    const contentType = res.headers.get("content-type") || "";
    if (res.ok && contentType.includes("application/json")) {
      const data = (await res.json()) as CourtDirections;
      if (data.walk || data.drive) return data;
    }
  } catch {
    // Fallback below
  }

  const [walk, drive] = await Promise.all([
    fetchOsrmClient("foot", from, to).catch(() => undefined),
    fetchOsrmClient("car", from, to).catch(() => undefined)
  ]);

  return { walk, drive };
}

async function geocodeCityOsm(city: string): Promise<GeoPoint | undefined> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)}&format=json&limit=1`
  );
  if (!res.ok) return undefined;
  const rows = (await res.json()) as Array<{ lat?: string; lon?: string }>;
  const lat = Number(rows?.[0]?.lat);
  const lng = Number(rows?.[0]?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  return { latitude: lat, longitude: lng };
}

async function reverseGeocodeClient(origin: GeoPoint): Promise<LocationContext["area"] | undefined> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(origin.latitude)}&lon=${encodeURIComponent(origin.longitude)}&format=json`
  );
  if (!res.ok) return undefined;
  const data = (await res.json()) as {
    address?: Record<string, string>;
    display_name?: string;
  };
  const addr = data?.address || {};
  const neighborhood = addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || addr.park || "";
  const city = addr.city || addr.town || addr.village || addr.municipality || addr.county || "";
  const region = addr.state || addr.region || "";
  const label = [neighborhood, city].filter(Boolean).join(", ") || [city, region].filter(Boolean).join(", ");
  return {
    label: label || data?.display_name?.split(",").slice(0, 2).join(",").trim() || "Nearby area",
    city,
    neighborhood,
    countryCode: addr.country_code || ""
  };
}

async function fetchOpenMeteoClient(origin: GeoPoint): Promise<LocationContext["weather"] | undefined> {
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(origin.latitude)}&longitude=${encodeURIComponent(origin.longitude)}&current=temperature_2m,precipitation_probability,weather_code,wind_speed_10m&hourly=precipitation_probability&forecast_days=1&timezone=auto`
  );
  if (!res.ok) return undefined;
  const data = (await res.json()) as {
    current?: {
      precipitation_probability?: number;
      temperature_2m?: number;
      weather_code?: number;
      wind_speed_10m?: number;
    };
    hourly?: { precipitation_probability?: number[] };
  };
  const cur = data.current || {};
  const tempC = typeof cur.temperature_2m === "number" ? Math.round(cur.temperature_2m) : undefined;
  const windKmh = typeof cur.wind_speed_10m === "number" ? Math.round(cur.wind_speed_10m) : 0;
  const precipChance =
    typeof cur.precipitation_probability === "number"
      ? Math.round(cur.precipitation_probability)
      : typeof data.hourly?.precipitation_probability?.[0] === "number"
        ? Math.round(data.hourly.precipitation_probability[0])
        : 0;
  const code = typeof cur.weather_code === "number" ? cur.weather_code : 0;

  return {
    tempC,
    tempF: tempC !== undefined ? Math.round((tempC * 9) / 5 + 32) : undefined,
    windKmh,
    precipChance,
    condition: code === 0 ? "Clear sky" : code <= 3 ? "Partly cloudy" : code >= 51 ? "Wet / Rain" : "Cloudy",
    playability:
      code >= 51 || precipChance >= 55
        ? { status: "rain", label: "Rain risk · Try indoor courts" }
        : windKmh >= 28
          ? { status: "wind", label: "Windy · Tough toss & lobs" }
          : (tempC ?? 18) <= 4
            ? { status: "cold", label: "Cold · Layer up or go indoor" }
            : (tempC ?? 18) >= 33
              ? { status: "hot", label: "Hot · Hydrate & shade breaks" }
              : { status: "ideal", label: "Ideal for outdoor tennis" }
  };
}

async function fetchOsrmClient(
  profile: "foot" | "car",
  from: GeoPoint,
  to: { lat: number; lng: number }
): Promise<{ distanceKm: number; minutes: number } | undefined> {
  const service = profile === "foot" ? "routed-foot" : "routed-car";
  const res = await fetch(
    `https://routing.openstreetmap.de/${service}/route/v1/driving/${from.longitude},${from.latitude};${to.lng},${to.lat}?overview=false`
  );
  if (!res.ok) return undefined;
  const data = (await res.json()) as { routes?: Array<{ distance: number; duration: number }> };
  const route = data.routes?.[0];
  if (!route) return undefined;
  return {
    distanceKm: Math.round((route.distance / 1000) * 10) / 10,
    minutes: Math.max(1, Math.round(route.duration / 60))
  };
}

async function fetchOverpassCourts(
  origin: GeoPoint,
  radiusKm: number,
  kind: CourtKind = "all"
): Promise<DiscoveredCourt[]> {
  const radiusMeters = Math.round(Math.max(1, Math.min(25, radiusKm)) * 1000);
  const query =
    kind === "clubs"
      ? `
    [out:json][timeout:18];
    (
      nwr["club"~"tennis|racquet"](around:${radiusMeters},${origin.latitude},${origin.longitude});
      nwr["leisure"="sports_centre"]["sport"~"tennis"](around:${radiusMeters},${origin.latitude},${origin.longitude});
    );
    out center tags 30;
  `
      : `
    [out:json][timeout:18];
    (
      nwr["sport"~"(^|;|,)tennis(;|,|$)"](around:${radiusMeters},${origin.latitude},${origin.longitude});
      nwr["leisure"="pitch"]["sport"="tennis"](around:${radiusMeters},${origin.latitude},${origin.longitude});
      nwr["leisure"="sports_centre"]["sport"~"tennis"](around:${radiusMeters},${origin.latitude},${origin.longitude});
    );
    out center tags 40;
  `;

  const response = await fetch("https://overpass-api.de/api/interpreter", {
    body: new URLSearchParams({ data: query }).toString(),
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    method: "POST"
  });

  if (!response.ok) return [];
  const payload = (await response.json()) as {
    elements?: Array<{
      center?: { lat?: number; lon?: number };
      id: number;
      lat?: number;
      lon?: number;
      tags?: Record<string, string>;
      type: string;
    }>;
  };

  const courts = (payload.elements ?? []).flatMap((element): DiscoveredCourt[] => {
    const lat = typeof element.lat === "number" ? element.lat : element.center?.lat;
    const lng = typeof element.lon === "number" ? element.lon : element.center?.lon;
    if (typeof lat !== "number" || typeof lng !== "number") return [];
    const distanceKm = haversineKm(origin.latitude, origin.longitude, lat, lng);
    if (distanceKm > radiusKm) return [];

    const tags = element.tags ?? {};
    const name = tags.name?.trim() || tags.operator?.trim() || tags.club?.trim() || "Tennis court";
    const details =
      [
        tags.surface,
        tags.access && tags.access !== "yes" ? tags.access : undefined,
        tags.indoor === "yes" ? "indoor" : undefined,
        tags.lit === "yes" ? "lights" : undefined
      ]
        .filter(Boolean)
        .join(" · ") || undefined;

    return [
      {
        details,
        distance: `${distanceKm.toFixed(distanceKm < 10 ? 1 : 0)} km`,
        distanceKm,
        id: `${element.type}-${element.id}`,
        lat,
        lng,
        name,
        source: "openstreetmap"
      }
    ];
  });

  return dedupeCourts(courts).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 20);
}

function dedupeCourts(courts: DiscoveredCourt[]): DiscoveredCourt[] {
  const seen = new Map<string, DiscoveredCourt>();
  for (const court of courts) {
    const key = `${court.name.toLowerCase()}-${court.lat.toFixed(4)}-${court.lng.toFixed(4)}`;
    const existing = seen.get(key);
    if (!existing || (court.rating && !existing.rating) || (court.details && !existing.details)) {
      seen.set(key, court);
    }
  }
  return [...seen.values()];
}

function haversineKm(latA: number, lngA: number, latB: number, lngB: number) {
  const earthRadiusKm = 6371;
  const dLat = ((latB - latA) * Math.PI) / 180;
  const dLng = ((lngB - lngA) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((latA * Math.PI) / 180) * Math.cos((latB * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
}

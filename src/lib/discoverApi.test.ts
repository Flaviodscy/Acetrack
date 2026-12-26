import { afterEach, describe, expect, it, vi } from "vitest";
import { discoverCourtDirections, discoverLocationContext, discoverTennisCourts } from "./discoverApi";

describe("discoverApi", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses /api/discover courts when available and deduplicates", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          source: "google-maps",
          origin: { latitude: 43.65, longitude: -79.38 },
          courts: [
            {
              id: "p1",
              name: "Moss Park Tennis Courts",
              lat: 43.655,
              lng: -79.372,
              distance: "0.8 km",
              distanceKm: 0.8,
              rating: 4.5,
              reviews: 42
            },
            {
              id: "p2",
              name: "Moss Park Tennis Courts",
              lat: 43.655,
              lng: -79.372,
              distance: "0.8 km",
              distanceKm: 0.8
            }
          ]
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    const result = await discoverTennisCourts({ city: "Toronto", radiusKm: 10 });
    expect(result.source).toBe("google-maps");
    expect(result.courts).toHaveLength(1);
    expect(result.courts[0].rating).toBe(4.5);
  });

  it("loads location context and directions from /api/discover", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          area: { label: "Downtown, Toronto", city: "Toronto", neighborhood: "Downtown", countryCode: "ca" },
          weather: {
            tempC: 21,
            tempF: 70,
            windKmh: 10,
            precipChance: 0,
            condition: "Clear sky",
            playability: { status: "ideal", label: "Ideal for outdoor tennis" }
          }
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          walk: { distanceKm: 1.1, minutes: 14 },
          drive: { distanceKm: 1.4, minutes: 4 }
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    const ctx = await discoverLocationContext({ latitude: 43.65, longitude: -79.38 });
    expect(ctx.area?.label).toBe("Downtown, Toronto");
    expect(ctx.weather?.playability.status).toBe("ideal");

    const dirs = await discoverCourtDirections(
      { latitude: 43.65, longitude: -79.38 },
      { lat: 43.655, lng: -79.372 }
    );
    expect(dirs.walk?.minutes).toBe(14);
    expect(dirs.drive?.minutes).toBe(4);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCourtWeather, TORONTO_COORDS } from "./courtWeather";

describe("courtWeather client", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("falls back to Toronto when geolocation is unavailable and caches for 15 minutes", async () => {
    const sample = {
      available: true,
      locationLabel: "Toronto",
      isFallbackLocation: true,
      tempC: 18,
      windKmh: 12,
      windCompass: "NW",
      precipNext3h: 10,
      condition: "Partly cloudy",
      playability: { status: "good" as const, label: "Good", detail: "Good conditions for outdoor play" },
      attribution: { label: "Open-Meteo (CC BY 4.0)", url: "https://open-meteo.com/" }
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(sample), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );

    const first = await fetchCourtWeather();
    expect(first?.available).toBe(true);
    expect(first?.locationLabel).toBe(TORONTO_COORDS.label);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("fallback=1");

    // Second call hits 15-minute local cache
    const cached = await fetchCourtWeather();
    expect(cached?.tempC).toBe(18);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Force refresh falls back gracefully to cached data on error
    fetchMock.mockRejectedValueOnce(new Error("Offline"));
    const fallback = await fetchCourtWeather({ force: true });
    expect(fallback?.playability?.label).toBe("Good");
  });
});

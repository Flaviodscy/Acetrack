import { useEffect, useState } from "react";
import { CloudRain, CloudSun, Droplets, MapPin, RefreshCw, Sun, Wind } from "lucide-react";
import { fetchCourtWeather, type CourtWeatherData } from "../lib/courtWeather";

export function CourtWeatherCard() {
  const [weather, setWeather] = useState<CourtWeatherData | undefined>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchCourtWeather()
      .then((data) => {
        if (active) setWeather(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function refresh() {
    setLoading(true);
    try {
      const data = await fetchCourtWeather({ force: true });
      if (data) setWeather(data);
    } finally {
      setLoading(false);
    }
  }

  if (!loading && !weather?.available) return null;

  const status = weather?.playability?.status ?? "good";
  const StatusIcon = status === "rain" ? CloudRain : status === "windy" ? Wind : weather?.condition === "Clear" ? Sun : CloudSun;

  return (
    <article className="court-weather-card" aria-label="Outdoor Court Weather">
      <div className="court-weather-head">
        <div className="court-weather-title">
          <MapPin size={14} aria-hidden="true" />
          <strong>{weather?.locationLabel || "Court Weather"}</strong>
          {weather?.isFallbackLocation && <span className="court-weather-fallback">default</span>}
        </div>
        <button
          type="button"
          className="court-weather-refresh"
          onClick={() => void refresh()}
          disabled={loading}
          aria-label="Refresh weather"
        >
          <RefreshCw size={14} className={loading ? "spin-icon" : undefined} />
        </button>
      </div>

      {loading && !weather?.available ? (
        <p className="court-weather-muted">Checking outdoor conditions…</p>
      ) : (
        <>
          <div className="court-weather-main">
            <div className="court-weather-temp-block">
              <span className="court-weather-temp">
                {weather?.tempC !== null && weather?.tempC !== undefined ? `${weather.tempC}°C` : "—"}
              </span>
              <span className="court-weather-condition">{weather?.condition || "Outdoor"}</span>
            </div>

            <span className={`court-weather-badge is-${status}`}>
              <StatusIcon size={14} aria-hidden="true" />
              <span>{weather?.playability?.label || "Good"}</span>
            </span>
          </div>

          <div className="court-weather-metrics">
            <span className="court-weather-metric">
              <Wind size={13} aria-hidden="true" />
              <span>
                {weather?.windKmh ?? 0} km/h {weather?.windCompass || ""}
              </span>
            </span>
            <span className="court-weather-metric">
              <Droplets size={13} aria-hidden="true" />
              <span>{weather?.precipNext3h ?? 0}% rain (3h)</span>
            </span>
          </div>

          <div className="court-weather-attribution">
            <a
              href={weather?.attribution?.url || "https://open-meteo.com/"}
              target="_blank"
              rel="noopener noreferrer"
            >
              Weather by {weather?.attribution?.label || "Open-Meteo (CC BY 4.0)"}
            </a>
          </div>
        </>
      )}
    </article>
  );
}
